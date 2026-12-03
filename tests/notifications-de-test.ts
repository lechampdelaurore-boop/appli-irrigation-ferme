/**
 * Un appareil abonné, pour les essais des notifications (D-035) : ses clés,
 * tirées au hasard comme le ferait son navigateur, et de quoi lire les
 * messages chiffrés que le serveur lui envoie (RFC 8291, côté appareil),
 * écrit à part de serveur/web-push.ts pour le vérifier de l'autre côté.
 * Sert aux tests et aux parcours navigateur (e2e/notifications.spec.ts).
 */
import { depuisBase64url, versBase64url } from '../src/donnees/base64url.ts';

export type AppareilDEssai = { p256dh: string; auth: string; privee: CryptoKey };

const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const;

/** Un appareil neuf : une paire de clés P-256 et un secret d'authentification de 16 octets. */
export async function nouvelAppareil(): Promise<AppareilDEssai> {
  const paire = await crypto.subtle.generateKey(P256, true, ['deriveBits']);
  const publique = new Uint8Array(await crypto.subtle.exportKey('raw', paire.publicKey));
  return { p256dh: versBase64url(publique), auth: versBase64url(crypto.getRandomValues(new Uint8Array(16))), privee: paire.privateKey };
}

/** L'appareil des exemples de la RFC 8291 (annexe A) : des valeurs publiées, qui ne protègent rien. */
export async function appareilDeLaRfc(p256dh: string, privee: string, auth: string): Promise<AppareilDEssai> {
  const publique = depuisBase64url(p256dh);
  if (!publique) throw new Error('clé illisible');
  const jwk: JsonWebKey = { kty: 'EC', crv: 'P-256', d: privee, x: versBase64url(publique.slice(1, 33)), y: versBase64url(publique.slice(33, 65)) };
  return { p256dh, auth, privee: await crypto.subtle.importKey('jwk', jwk, P256, false, ['deriveBits']) };
}

async function hkdf(sel: Uint8Array<ArrayBuffer>, cle: Uint8Array<ArrayBuffer>, info: string | Uint8Array<ArrayBuffer>, octets: number) {
  const base = await crypto.subtle.importKey('raw', cle, 'HKDF', false, ['deriveBits']);
  const infos = typeof info === 'string' ? new TextEncoder().encode(info) : info;
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sel, info: infos }, base, octets * 8));
}

/** Déchiffre un message reçu (RFC 8291 et RFC 8188) ; une erreur s'il n'est pas pour cet appareil. */
export async function dechiffrer(corps: Uint8Array, appareil: AppareilDEssai): Promise<string> {
  const sel = corps.slice(0, 16);
  const longueurDeLaCle = corps[20] ?? 0;
  const cleDuServeur = corps.slice(21, 21 + longueurDeLaCle);
  const chiffre = corps.slice(21 + longueurDeLaCle);
  const cleDeLAppareil = depuisBase64url(appareil.p256dh);
  const secret = depuisBase64url(appareil.auth);
  if (!cleDeLAppareil || !secret) throw new Error('appareil illisible');
  const publiqueDuServeur = await crypto.subtle.importKey('raw', cleDuServeur, P256, false, []);
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: publiqueDuServeur }, appareil.privee, 256));
  const info = new Uint8Array([...new TextEncoder().encode('WebPush: info\0'), ...cleDeLAppareil, ...cleDuServeur]);
  const ikm = await hkdf(secret, partage, info, 32);
  const cleDeContenu = await crypto.subtle.importKey('raw', await hkdf(sel, ikm, 'Content-Encoding: aes128gcm\0', 16), 'AES-GCM', false, ['decrypt']);
  const clair = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await hkdf(sel, ikm, 'Content-Encoding: nonce\0', 12) }, cleDeContenu, chiffre));
  // Le dernier enregistrement finit par 0x02, suivi éventuellement de zéros de bourrage.
  let fin = clair.length - 1;
  while (fin >= 0 && clair[fin] === 0) fin -= 1;
  if (clair[fin] !== 2) throw new Error('délimiteur absent');
  return new TextDecoder().decode(clair.slice(0, fin));
}
