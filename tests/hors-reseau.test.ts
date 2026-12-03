/**
 * L'ouverture sans réseau (cahier des charges, § 7 et § 7 quinquies) : ce que
 * le service worker fait de chaque demande (src/hors-reseau/regles.ts) et la
 * préparation de sa réserve à la compilation (scripts/reserve.ts). Le service
 * worker lui-même tourne dans les parcours navigateur (e2e/hors-reseau.spec.ts).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { ADRESSE_DU_SERVICE_WORKER, inscrireLeServiceWorker } from '../src/hors-reseau/inscription.ts';
import { estUneAncienneReserve, nomDeLaReserve, traitement } from '../src/hors-reseau/regles.ts';
import { empreinte, fichiersAGarder, preparerServiceWorker } from '../scripts/reserve.ts';

const ORIGINE = 'https://appli.ferme.test';

function demande(chemin: string, autres: { method?: string; mode?: RequestMode; cache?: RequestCache } = {}) {
  return { url: new URL(chemin, ORIGINE).href, method: autres.method ?? 'GET', mode: autres.mode ?? 'cors', cache: autres.cache ?? 'default' };
}

describe('ce que le service worker fait de chaque demande', () => {
  it('toute adresse de l’appli ouverte comme une page reçoit la page gardée', () => {
    for (const chemin of ['/', '/reglages', '/semaine?jour=2', '/adresse-inconnue']) {
      assert.equal(traitement(demande(chemin, { mode: 'navigate' }), ORIGINE), 'page', chemin);
    }
  });

  it('les fichiers de l’appli viennent de la réserve', () => {
    assert.equal(traitement(demande('/assets/index-abc.js'), ORIGINE), 'fichier');
    assert.equal(traitement(demande('/manifest.webmanifest'), ORIGINE), 'fichier');
  });

  it('le serveur et la connexion par code passent toujours par le réseau, même ouverts comme une page', () => {
    for (const chemin of ['/api/synchro/recevoir?depuis=0', '/api/connexion', '/cdn-cgi/access/login', '/cdn-cgi/access/logout']) {
      assert.equal(traitement(demande(chemin), ORIGINE), 'reseau', chemin);
      assert.equal(traitement(demande(chemin, { mode: 'navigate' }), ORIGINE), 'reseau', `${chemin} (page)`);
    }
  });

  it('ni un envoi, ni un autre site, ni une demande réservée au cache du navigateur', () => {
    assert.equal(traitement(demande('/api/synchro/envoyer', { method: 'POST' }), ORIGINE), 'reseau');
    assert.equal(traitement(demande('/', { method: 'HEAD', mode: 'navigate' }), ORIGINE), 'reseau');
    assert.equal(traitement({ ...demande('/'), url: 'https://autre.exemple/assets/x.js' }, ORIGINE), 'reseau');
    assert.equal(traitement(demande('/assets/x.js', { cache: 'only-if-cached', mode: 'no-cors' }), ORIGINE), 'reseau');
  });

  it('une nouvelle version efface les réserves des anciennes, et seulement elles', () => {
    const actuelle = nomDeLaReserve('b2');
    assert.equal(actuelle, 'irrigation-b2');
    assert.equal(estUneAncienneReserve(nomDeLaReserve('a1'), actuelle), true);
    assert.equal(estUneAncienneReserve(actuelle, actuelle), false);
    assert.equal(estUneAncienneReserve('autre-chose', actuelle), false, 'une réserve qui n’est pas la nôtre reste');
  });
});

const PAGE = `<!doctype html><html><head>
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials" />
</head><body></body></html>`;

const COMPILATION = [
  '_headers',
  'apple-touch-icon.png',
  'assets/index-b.js',
  'assets/Police-a.woff2',
  'assets/index-c.css',
  'favicon.ico',
  'favicon.svg',
  'icones/icone-512.png',
  'index.html',
  'manifest.webmanifest',
  'robots.txt',
  'sw.js',
];

describe('la réserve préparée à la compilation', () => {
  it('garde la page à l’adresse « / », tout assets/, et les icônes de l’onglet et le manifeste', () => {
    assert.deepEqual(fichiersAGarder(COMPILATION, PAGE), [
      { adresse: '/', chemin: 'index.html' },
      { adresse: '/assets/Police-a.woff2', chemin: 'assets/Police-a.woff2' },
      { adresse: '/assets/index-b.js', chemin: 'assets/index-b.js' },
      { adresse: '/assets/index-c.css', chemin: 'assets/index-c.css' },
      { adresse: '/favicon.ico', chemin: 'favicon.ico' },
      { adresse: '/favicon.svg', chemin: 'favicon.svg' },
      { adresse: '/manifest.webmanifest', chemin: 'manifest.webmanifest' },
    ]);
  });

  it('refuse une compilation sans page, ou qui n’a pas un fichier nommé par la page', () => {
    assert.throws(() => fichiersAGarder(['assets/index-b.js'], PAGE), /n’a pas de page index\.html/);
    assert.throws(() => fichiersAGarder(['index.html', 'favicon.ico', 'favicon.svg'], PAGE), /La page nomme manifest\.webmanifest, absent/);
  });

  it('la version change dès qu’un contenu ou une adresse change, pas avec l’ordre', () => {
    const octets = (texte: string) => new TextEncoder().encode(texte);
    const a = { adresse: '/', contenu: octets('<html>1</html>') };
    const b = { adresse: '/assets/index-b.js', contenu: octets('code') };
    const version = empreinte([a, b]);
    assert.match(version, /^[0-9a-f]{12}$/);
    assert.equal(empreinte([b, a]), version);
    assert.notEqual(empreinte([{ ...a, contenu: octets('<html>2</html>') }, b]), version);
    assert.notEqual(empreinte([a, { ...b, adresse: '/assets/index-d.js' }]), version);
  });

  it('inscrit la version et les fichiers dans le service worker compilé, quels que soient ses guillemets', () => {
    const adresses = ['/', '/assets/index-b.js'];
    for (const code of [
      'const V=`irrigation-__VERSION_DE_L_APPLI__`,F=JSON.parse(`__FICHIERS_DE_L_APPLI__`);',
      'const V="irrigation-__VERSION_DE_L_APPLI__",F=JSON.parse("__FICHIERS_DE_L_APPLI__");',
      "const V='irrigation-__VERSION_DE_L_APPLI__',F=JSON.parse('__FICHIERS_DE_L_APPLI__');",
    ]) {
      const prepare = preparerServiceWorker(code, adresses, '0123456789ab');
      const [version, fichiers] = new Function(`${prepare} return [V, F];`)() as [string, string[]];
      assert.equal(version, 'irrigation-0123456789ab');
      assert.deepEqual(fichiers, adresses);
    }
  });

  it('s’arrête si un repère manque ou est en double, ou si la version est mal formée', () => {
    const complet = "const V='__VERSION_DE_L_APPLI__',F=JSON.parse('__FICHIERS_DE_L_APPLI__');";
    assert.throws(() => preparerServiceWorker("JSON.parse('__FICHIERS_DE_L_APPLI__')", ['/'], 'ab'), /Repère de version absent/);
    assert.throws(() => preparerServiceWorker("const V='__VERSION_DE_L_APPLI__';", ['/'], 'ab'), /Repère des fichiers absent/);
    assert.throws(() => preparerServiceWorker(`${complet}${complet}`, ['/'], 'ab'), /ou en double/);
    assert.throws(() => preparerServiceWorker(complet, ['/'], '"; alert(1); "'), /Version mal formée/);
  });

  it('s’arrête si le service worker compilé importe un fichier commun avec la page : il ne s’installerait pas', () => {
    const complet = "const V='__VERSION_DE_L_APPLI__',F=JSON.parse('__FICHIERS_DE_L_APPLI__');";
    for (const importe of ['import{t as e}from"./assets/notifications-Ab12.js";', "import './assets/commun.js';"]) {
      assert.throws(() => preparerServiceWorker(`${importe}${complet}`, ['/'], 'ab'), /fichier commun avec la page/, importe);
    }
    assert.doesNotThrow(() => preparerServiceWorker(`${complet}const A='/sw.js est son nom';`, ['/'], 'ab'));
  });

  it('le service worker de l’appli porte bien les deux repères', () => {
    const source = readFileSync(new URL('../src/hors-reseau/sw.ts', import.meta.url), 'utf8');
    assert.doesNotThrow(() => preparerServiceWorker(source, ['/'], 'ab'));
  });
});

/** Une fenêtre de navigateur simulée : ce que l'inscription a demandé, et le retour sur l'appli. */
function fenetre(options: { serviceWorker?: boolean; refus?: boolean; miseAJourRefusee?: boolean } = {}) {
  const journal: string[] = [];
  const ecouteurs: (() => void)[] = [];
  const document = { visibilityState: 'visible', addEventListener: (_type: 'visibilitychange', ecouteur: () => void) => void ecouteurs.push(ecouteur) };
  const inscription = {
    update: () => {
      journal.push('nouvelle version cherchée');
      return options.miseAJourRefusee ? Promise.reject(new Error('hors réseau')) : Promise.resolve();
    },
  };
  const serviceWorker = {
    register: (adresse: string) => {
      journal.push(`inscrit ${adresse}`);
      return options.refus ? Promise.reject(new Error('refusé')) : Promise.resolve(inscription);
    },
  };
  const navigator = options.serviceWorker === false ? {} : { serviceWorker };
  const revenir = (etat: string) => {
    document.visibilityState = etat;
    for (const ecouteur of ecouteurs) ecouteur();
  };
  return { fenetre: { navigator, document }, journal, ecouteurs, revenir };
}

describe('l’inscription du service worker', () => {
  it('inscrit /sw.js, puis cherche une nouvelle version à chaque retour sur l’appli', async () => {
    const f = fenetre();
    await inscrireLeServiceWorker(f.fenetre);
    assert.equal(ADRESSE_DU_SERVICE_WORKER, '/sw.js');
    f.revenir('hidden');
    f.revenir('visible');
    assert.deepEqual(f.journal, ['inscrit /sw.js', 'nouvelle version cherchée']);
  });

  it('un refus ou une recherche sans réseau ne gêne rien', async () => {
    const refusee = fenetre({ refus: true });
    await inscrireLeServiceWorker(refusee.fenetre);
    assert.equal(refusee.ecouteurs.length, 0);
    const sansReseau = fenetre({ miseAJourRefusee: true });
    await inscrireLeServiceWorker(sansReseau.fenetre);
    sansReseau.revenir('visible');
    await new Promise((fin) => setImmediate(fin));
    assert.deepEqual(sansReseau.journal, ['inscrit /sw.js', 'nouvelle version cherchée']);
  });

  it('un navigateur sans service worker : rien n’est fait', async () => {
    const f = fenetre({ serviceWorker: false });
    await inscrireLeServiceWorker(f.fenetre);
    assert.deepEqual(f.journal, []);
  });
});
