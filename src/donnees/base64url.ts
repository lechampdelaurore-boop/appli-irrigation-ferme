/**
 * L'écriture « base64url » (RFC 4648, § 5, sans « = » final) : des octets
 * écrits en lettres, chiffres, « - » et « _ », sans rien qui gêne dans une
 * adresse ou un en-tête. C'est celle des clés des notifications (RFC 8291 et
 * RFC 8292), du côté de l'appli comme du serveur (serveur/web-push.ts).
 */

/** Des octets dans leur propre mémoire : ce que la cryptographie du navigateur accepte. */
export type Octets = Uint8Array<ArrayBuffer>;

const BASE64URL = /^[A-Za-z0-9_-]*$/;
const GROUPE = 4;

/** « BP4z9KsN… » : des octets écrits en base64url. */
export function versBase64url(octets: Uint8Array): string {
  let binaire = '';
  for (const octet of octets) binaire += String.fromCharCode(octet);
  return btoa(binaire).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Les octets d'un texte base64url ; `null` s'il est mal écrit. */
export function depuisBase64url(texte: string): Octets | null {
  if (!BASE64URL.test(texte)) return null;
  const base64 = texte.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((GROUPE - (texte.length % GROUPE)) % GROUPE);
  try {
    return Uint8Array.from(atob(base64), (lettre) => lettre.charCodeAt(0));
  } catch {
    return null;
  }
}
