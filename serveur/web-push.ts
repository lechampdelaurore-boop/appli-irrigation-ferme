/**
 * Les notifications « Web Push » (RFC 8030), envoyées par le serveur même
 * appli fermée (cahier des charges, § 4.7 ; D-035). Chaque message est
 * chiffré pour un seul appareil abonné (RFC 8291, codage « aes128gcm » de
 * la RFC 8188) et signé au nom de l'appli (RFC 8292, « VAPID ») ; le service
 * de notification du navigateur (Google pour Chrome) le remet sans pouvoir
 * le lire. Tout passe par la cryptographie standard (`crypto.subtle`), la
 * même chez Cloudflare et dans Node : aucun paquet ajouté.
 *
 * La clé de signature de l'appli est tirée au hasard par le serveur lui-même,
 * au premier besoin, et gardée dans sa base (serveur/veille.ts) : personne ne
 * la voit, rien à saisir.
 */
import { depuisBase64url, versBase64url, type Octets } from '../src/donnees/base64url.ts';
import { MILLISECONDES_PAR_SECONDE, SECONDES_PAR_HEURE } from '../src/metier/temps.ts';

const BITS_PAR_OCTET = 8;
/** Une clé publique P-256 « non compressée » : l'octet 4, puis 32 octets pour x et 32 pour y. */
const OCTETS_D_UNE_CLE_PUBLIQUE = 65;
const MARQUE_NON_COMPRESSEE = 0x04;
const OCTETS_D_UNE_COORDONNEE = 32;
/** Le secret d'authentification d'un abonnement (« auth »). */
const OCTETS_DU_SECRET = 16;
const OCTETS_DU_SEL = 16;
const OCTETS_DU_SECRET_PARTAGE = 32;
const OCTETS_DE_LA_CLE_DE_CONTENU = 16;
const OCTETS_DU_NONCE = 12;
const OCTETS_DU_SCEAU = 16;
const OCTETS_DE_LA_TAILLE = 4;
/** Taille d'enregistrement annoncée (RFC 8291, § 4) : un seul enregistrement suffit toujours ici. */
const TAILLE_D_ENREGISTREMENT = 4096;
/** Le dernier (et seul) enregistrement finit par cet octet (RFC 8188, § 2). */
const FIN_DU_DERNIER_ENREGISTREMENT = 0x02;
/** Le plus long message qui tient dans un seul enregistrement. */
const MESSAGE_MAX_OCTETS = TAILLE_D_ENREGISTREMENT - OCTETS_DU_SCEAU - 1;

const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const;
const SIGNATURE = { name: 'ECDSA', namedCurve: 'P-256' } as const;

const texte = (t: string): Octets => new TextEncoder().encode(t);

function joindre(...morceaux: readonly Uint8Array[]): Octets {
  const resultat = new Uint8Array(morceaux.reduce((total, morceau) => total + morceau.byteLength, 0));
  let position = 0;
  for (const morceau of morceaux) {
    resultat.set(morceau, position);
    position += morceau.byteLength;
  }
  return resultat;
}

/** HKDF à SHA-256 (RFC 5869) : extraction puis expansion, `octets` octets. */
async function hkdf(sel: Octets, cle: Octets, info: Octets, octets: number): Promise<Octets> {
  const base = await crypto.subtle.importKey('raw', cle, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sel, info }, base, octets * BITS_PAR_OCTET));
}

/** Les deux clés d'un abonnement, telles que le navigateur les donne (base64url). */
export type Abonnement = { adresse: string; p256dh: string; auth: string };

/** Pour les essais seulement : la paire de clés éphémère et le sel, d'ordinaire tirés au hasard à chaque message. */
export type Hasard = { paire: CryptoKeyPair; sel: Octets };

/**
 * Chiffre un message pour un abonnement (RFC 8291, § 3 et § 4) : un secret
 * partagé par Diffie-Hellman entre une clé éphémère du serveur et celle de
 * l'appareil, mêlé au secret d'authentification de l'abonnement, donne la
 * clé et le nonce d'AES-GCM. Rend le corps à envoyer : en-tête (sel, taille
 * d'enregistrement, clé publique éphémère), puis le message chiffré.
 */
export async function chiffrer(message: Octets, abonnement: Pick<Abonnement, 'p256dh' | 'auth'>, hasard?: Hasard): Promise<Octets> {
  if (message.byteLength > MESSAGE_MAX_OCTETS) throw new RangeError('Message trop long pour une notification');
  const cleDeLAppareil = depuisBase64url(abonnement.p256dh);
  const secret = depuisBase64url(abonnement.auth);
  if (!cleDeLAppareil || !secret) throw new TypeError('Clés d’abonnement illisibles');
  const paire = hasard?.paire ?? (await crypto.subtle.generateKey(P256, false, ['deriveBits']));
  const sel = hasard?.sel ?? crypto.getRandomValues(new Uint8Array(OCTETS_DU_SEL));
  const cleEphemere = new Uint8Array(await crypto.subtle.exportKey('raw', paire.publicKey));
  const publiqueDeLAppareil = await crypto.subtle.importKey('raw', cleDeLAppareil, P256, false, []);
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: publiqueDeLAppareil }, paire.privateKey, OCTETS_DU_SECRET_PARTAGE * BITS_PAR_OCTET));
  const ikm = await hkdf(secret, partage, joindre(texte('WebPush: info\0'), cleDeLAppareil, cleEphemere), OCTETS_DU_SECRET_PARTAGE);
  const cleDeContenu = await hkdf(sel, ikm, texte('Content-Encoding: aes128gcm\0'), OCTETS_DE_LA_CLE_DE_CONTENU);
  const nonce = await hkdf(sel, ikm, texte('Content-Encoding: nonce\0'), OCTETS_DU_NONCE);
  const aes = await crypto.subtle.importKey('raw', cleDeContenu, 'AES-GCM', false, ['encrypt']);
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, joindre(message, Uint8Array.of(FIN_DU_DERNIER_ENREGISTREMENT))));
  const taille = new Uint8Array(OCTETS_DE_LA_TAILLE);
  new DataView(taille.buffer).setUint32(0, TAILLE_D_ENREGISTREMENT);
  return joindre(sel, taille, Uint8Array.of(cleEphemere.byteLength), cleEphemere, chiffre);
}

/** La clé de signature de l'appli : sa moitié privée, et sa moitié publique telle que les navigateurs la demandent. */
export type CleDeSignature = { privee: CryptoKey; publique: Octets };

/** Une nouvelle clé de signature, tirée au hasard, à garder telle quelle (JWK). */
export async function nouvelleCleDeSignature(): Promise<JsonWebKey> {
  const paire = await crypto.subtle.generateKey(SIGNATURE, true, ['sign', 'verify']);
  return crypto.subtle.exportKey('jwk', paire.privateKey);
}

/** La clé de signature gardée (JWK), prête à signer ; la moitié publique se déduit de x et y. */
export async function lireCleDeSignature(jwk: JsonWebKey): Promise<CleDeSignature> {
  const x = depuisBase64url(jwk.x ?? '');
  const y = depuisBase64url(jwk.y ?? '');
  if (x?.byteLength !== OCTETS_D_UNE_COORDONNEE || y?.byteLength !== OCTETS_D_UNE_COORDONNEE) throw new TypeError('Clé de signature illisible');
  const privee = await crypto.subtle.importKey('jwk', jwk, SIGNATURE, false, ['sign']);
  return { privee, publique: joindre(Uint8Array.of(MARQUE_NON_COMPRESSEE), x, y) };
}

/** La signature d'un message vaut 12 heures (RFC 8292, § 2 : 24 heures au plus). */
const VALIDITE_DE_LA_SIGNATURE_S = 12 * SECONDES_PAR_HEURE;

/**
 * L'en-tête « Authorization » d'un envoi (RFC 8292) : un jeton signé (JWT,
 * ES256) qui nomme le service de notification visé, une échéance et un
 * contact, puis la clé publique de l'appli.
 */
export async function enTeteVapid(adresse: string, cle: CleDeSignature, contact: string, maintenant: number): Promise<string> {
  const enTete = versBase64url(texte(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const echeance = Math.floor(maintenant / MILLISECONDES_PAR_SECONDE) + VALIDITE_DE_LA_SIGNATURE_S;
  const contenu = versBase64url(texte(JSON.stringify({ aud: new URL(adresse).origin, exp: echeance, sub: contact })));
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle.privee, texte(`${enTete}.${contenu}`)));
  return `vapid t=${enTete}.${contenu}.${versBase64url(signature)}, k=${versBase64url(cle.publique)}`;
}

/** Les services de notification des navigateurs : Chrome (Google), Firefox, Safari, Edge. Aucune autre adresse n'est jamais appelée. */
const SERVICES_DE_NOTIFICATION = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];
const ADRESSE_MAX = 1000;
/** Les essais locaux remplacent le service de notification par un faux, sur cette machine (e2e/notifications.spec.ts). */
const MACHINE_LOCALE = '127.0.0.1';

/** Vrai pour l'adresse d'un abonnement chez un service de notification connu ; en essai local, aussi un faux service sur cette machine. */
export function estAdresseDeNotification(x: unknown, essai: boolean): x is string {
  if (typeof x !== 'string' || x.length > ADRESSE_MAX || !URL.canParse(x)) return false;
  const adresse = new URL(x);
  if (adresse.username !== '' || adresse.password !== '') return false;
  if (essai && adresse.protocol === 'http:' && adresse.hostname === MACHINE_LOCALE) return true;
  return adresse.protocol === 'https:' && adresse.port === '' && SERVICES_DE_NOTIFICATION.some((service) => service.test(adresse.hostname));
}

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/**
 * L'abonnement envoyé par un appareil, tel que le donne son navigateur
 * (`PushSubscription.toJSON()`), vérifié ; `null` s'il est mal formé.
 */
export function lireLAbonnement(x: unknown, essai: boolean): Abonnement | null {
  if (!estObjet(x) || !estObjet(x.keys)) return null;
  const { endpoint } = x;
  const { p256dh, auth } = x.keys;
  if (!estAdresseDeNotification(endpoint, essai) || typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  const cle = depuisBase64url(p256dh);
  if (cle?.byteLength !== OCTETS_D_UNE_CLE_PUBLIQUE || cle[0] !== MARQUE_NON_COMPRESSEE) return null;
  if (depuisBase64url(auth)?.byteLength !== OCTETS_DU_SECRET) return null;
  return { adresse: endpoint, p256dh, auth };
}

/** Vrai si la clé de l'appareil est bien un point de la courbe P-256 (sinon, aucun message ne pourrait lui être chiffré). */
export async function estUneClePublique(p256dh: string): Promise<boolean> {
  const cle = depuisBase64url(p256dh);
  if (!cle) return false;
  try {
    await crypto.subtle.importKey('raw', cle, P256, false, []);
    return true;
  } catch {
    return false;
  }
}

/** `fetch`, ou son remplaçant dans les essais. */
export type Telecharger = (adresse: string, init: RequestInit) => Promise<Response>;

/** Ce que devient un envoi : remis au service, abonnement disparu (à oublier), ou à refaire plus tard. */
export type Issue = 'remise' | 'abonnement-perdu' | 'a-refaire';

export type Envoi = {
  cle: CleDeSignature;
  contact: string;
  maintenant: number;
  /** Combien de secondes le service garde le message pour un appareil éteint ou sans réseau. */
  garde: number;
  /** Une notification de même sujet, pas encore remise, est remplacée (RFC 8030, § 5.4). */
  sujet: string;
  telecharger: Telecharger;
  essai: boolean;
};

/** Au-delà, l'envoi est abandonné, et refait à la veille suivante. */
const DELAI_MAX_MS = 10 * MILLISECONDES_PAR_SECONDE;
/**
 * Les réponses qui disent que l'abonnement n'existe plus (404, 410), ou
 * qu'il a été pris avec une autre clé de l'appli (401, 403) : il est oublié,
 * et l'appareil se réabonne à sa prochaine ouverture (src/donnees/notifications.ts).
 */
const ABONNEMENT_PERDU: ReadonlySet<number> = new Set([401, 403, 404, 410]);

/** Envoie un message chiffré à un abonnement. Rien n'est jamais envoyé à une adresse inconnue. */
export async function envoyerUneNotification(abonnement: Abonnement, message: Octets, envoi: Envoi): Promise<Issue> {
  if (!estAdresseDeNotification(abonnement.adresse, envoi.essai)) return 'abonnement-perdu';
  let reponse: Response;
  try {
    const corps = await chiffrer(message, abonnement);
    reponse = await envoi.telecharger(abonnement.adresse, {
      method: 'POST',
      headers: {
        Authorization: await enTeteVapid(abonnement.adresse, envoi.cle, envoi.contact, envoi.maintenant),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(envoi.garde),
        // Remise tout de suite, même téléphone en veille : une alerte n'attend pas (§ 4.7, « dès que possible »).
        Urgency: 'high',
        Topic: envoi.sujet,
      },
      body: corps,
      signal: AbortSignal.timeout(DELAI_MAX_MS),
    });
  } catch {
    return 'a-refaire';
  }
  if (reponse.ok) return 'remise';
  return ABONNEMENT_PERDU.has(reponse.status) ? 'abonnement-perdu' : 'a-refaire';
}
