import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

/**
 * Le script du job « Déploiement Cloudflare » (D-011) : le journal d'un dépôt
 * public ne montre ni l'identifiant du compte ni une adresse électronique, et
 * une erreur de déploiement reste lisible par une annotation.
 */

const script = fileURLToPath(new URL('../scripts/deployer.sh', import.meta.url));
const IDENTIFIANT = '0123456789abcdef0123456789abcdef';
const ADRESSE = 'porteur@exemple.fr';

const dossiers: string[] = [];
after(() => {
  for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true });
});

/** Lance le script avec un faux `pnpm` qui écrit `sortie` et rend `code`. */
function deployer(sortie: string, code: number, identifiant?: string) {
  const dossier = mkdtempSync(join(tmpdir(), 'deployer-'));
  dossiers.push(dossier);
  writeFileSync(join(dossier, 'sortie.txt'), sortie);
  const faux = join(dossier, 'pnpm');
  writeFileSync(
    faux,
    [
      '#!/usr/bin/env bash',
      'echo "compte:${CLOUDFLARE_ACCOUNT_ID-absent}"',
      `cat "${join(dossier, 'sortie.txt')}"`,
      `exit ${code}`,
      '',
    ].join('\n'),
  );
  chmodSync(faux, 0o755);
  const env: NodeJS.ProcessEnv = { PATH: `${dossier}:${process.env.PATH ?? ''}` };
  if (identifiant !== undefined) env.CLOUDFLARE_ACCOUNT_ID = identifiant;
  const resultat = spawnSync('bash', [script], { env, encoding: 'utf8' });
  return { code: resultat.status, lignes: resultat.stdout.split('\n'), erreurs: resultat.stderr };
}

const REFUS = [
  `✘ [ERROR] A request to the Cloudflare API (/accounts/${IDENTIFIANT}/workers/services/appli) failed.`,
  '  Authentication error [code: 10000]',
  `👋 You are logged in with an User API Token, associated with the email ${ADRESSE}.`,
  '\u001b[31mTéléversement interrompu à 50 %\u001b[39m',
  '',
].join('\n');

describe('scripts/deployer.sh', () => {
  it('masque l’identifiant du compte et l’adresse, et recopie l’erreur en annotation', () => {
    const { code, lignes, erreurs } = deployer(REFUS, 1, IDENTIFIANT);
    assert.equal(code, 1, erreurs);
    // GitHub masque l'identifiant après `add-mask` ; le script le masque aussi.
    assert.deepEqual(
      lignes.filter((ligne) => ligne.includes(IDENTIFIANT)),
      [`::add-mask::${IDENTIFIANT}`],
    );
    assert.ok(lignes.every((ligne) => !ligne.includes(ADRESSE)));
    assert.ok(lignes.some((ligne) => ligne.includes('associated with the email <adresse masquée>.')));
    assert.ok(lignes.includes('compte:***'));

    const annotations = lignes.filter((ligne) => ligne.startsWith('::error title=Déploiement Cloudflare::'));
    assert.equal(annotations.length, 1);
    const annotation = annotations[0] ?? '';
    assert.ok(annotation.includes('/accounts/***/workers/services/appli'));
    assert.ok(annotation.includes('Authentication error [code: 10000]%0A'));
    assert.ok(annotation.includes('Téléversement interrompu à 50 %25%0A'));
    assert.ok(!annotation.includes('\u001b'));
    assert.ok(!annotation.includes(ADRESSE));
  });

  it('retire une variable d’identifiant vide, que Wrangler prendrait pour un identifiant', () => {
    const { code, lignes } = deployer(REFUS, 1, '');
    assert.equal(code, 1);
    assert.ok(lignes.includes('compte:absent'));
    assert.ok(lignes.every((ligne) => !ligne.startsWith('::add-mask::')));
  });

  it('annonce l’adresse et la version déployées, et rend le code de Wrangler', () => {
    const sortie = [
      'Uploaded appli-irrigation-ferme (2.10 sec)',
      'Deployed appli-irrigation-ferme triggers (0.80 sec)',
      '  https://appli-irrigation-ferme.exemple.workers.dev',
      'Current Version ID: 11111111-2222-3333-4444-555555555555',
      '',
    ].join('\n');
    const { code, lignes } = deployer(sortie, 0, IDENTIFIANT);
    assert.equal(code, 0);
    assert.ok(lignes.every((ligne) => !ligne.startsWith('::error')));
    assert.ok(
      lignes.includes(
        '::notice title=Appli déployée::  https://appli-irrigation-ferme.exemple.workers.dev%0A' +
          'Current Version ID: 11111111-2222-3333-4444-555555555555%0A',
      ),
    );
  });
});
