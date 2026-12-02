/**
 * La carte « Météo » des réglages (cahier des charges, § 4.1 et § 6 ;
 * maquette version 17) : la commune de la météo, cherchée par son nom chez
 * Open-Meteo puis choisie d'un toucher dans la liste. Le modèle de prévision
 * est fixe : il n'y a rien à choisir.
 */
import { useRef, useState } from 'preact/hooks';
import { useMagasin, useMeteo } from '../donnees/contexte.ts';
import { chercherCommunes } from '../donnees/meteo.ts';
import { LETTRES_MIN_D_UNE_RECHERCHE, NOM_DE_COMMUNE_MAX, type Lieu } from '../metier/meteo.ts';
import { pluriel } from '../metier/nombres.ts';
import { CLE_COMMUNE } from '../metier/reglages.ts';

type Recherche =
  | { quoi: 'repos' }
  | { quoi: 'trop-court' }
  | { quoi: 'en-cours' }
  | { quoi: 'trouvees'; nom: string; communes: Lieu[] }
  | { quoi: 'hors-reseau' }
  | { quoi: 'erreur' }
  | { quoi: 'choisie'; nom: string };

/** Ce que dit la carte sous le champ ; rien au repos. */
function message(recherche: Recherche): string {
  switch (recherche.quoi) {
    case 'trop-court':
      return `Écrivez au moins ${LETTRES_MIN_D_UNE_RECHERCHE} lettres du nom de la commune.`;
    case 'en-cours':
      return 'Recherche…';
    case 'trouvees':
      return recherche.communes.length === 0
        ? `Aucune commune trouvée pour « ${recherche.nom} ». Vérifiez l’orthographe, ou écrivez seulement le début du nom.`
        : `${pluriel(recherche.communes.length, 'commune trouvée', 'communes trouvées')} : touchez la vôtre.`;
    case 'hors-reseau':
      return 'Pas de réseau : chercher une commune demande le réseau. Réessayez une fois le réseau revenu.';
    case 'erreur':
      return 'Open-Meteo n’a pas répondu comme prévu. Réessayez plus tard.';
    case 'choisie':
      return `Commune enregistrée : ${recherche.nom}. La météo de la page Météo est la sienne.`;
    default:
      return '';
  }
}

export function CarteMeteo() {
  const magasin = useMagasin();
  const lieu = useMeteo().lieu;
  const [nom, setNom] = useState('');
  const [recherche, setRecherche] = useState<Recherche>({ quoi: 'repos' });
  // Seule la dernière recherche compte, même si une plus ancienne répond après elle.
  const derniere = useRef(0);

  async function chercher(evenement: Event) {
    evenement.preventDefault();
    const cherche = nom.trim();
    const numero = ++derniere.current;
    if (cherche.length < LETTRES_MIN_D_UNE_RECHERCHE) {
      setRecherche({ quoi: 'trop-court' });
      return;
    }
    setRecherche({ quoi: 'en-cours' });
    const resultat = await chercherCommunes(cherche);
    if (numero !== derniere.current) return;
    setRecherche('echec' in resultat ? { quoi: resultat.echec } : { quoi: 'trouvees', nom: cherche, communes: resultat.communes });
  }

  async function choisir(commune: Lieu) {
    derniere.current += 1;
    await magasin.modifier('reglages', CLE_COMMUNE, commune);
    setNom('');
    setRecherche({ quoi: 'choisie', nom: commune.nom });
  }

  return (
    <section class="bloc" aria-labelledby="titre-meteo">
      <h2 id="titre-meteo">Météo</h2>
      <p>
        {lieu ? (
          <>
            {'Commune : '}
            <b>{lieu.nom}</b>
            {lieu.precision && ` (${lieu.precision})`}
          </>
        ) : (
          'Aucune commune choisie : la page Météo attend la vôtre.'
        )}
      </p>
      <form class="pile" role="search" aria-label="Chercher une commune" onSubmit={(evenement) => void chercher(evenement)}>
        <div class="champ">
          <label for="commune">{lieu ? 'Changer de commune : son nom' : 'Votre commune : son nom'}</label>
          <input
            id="commune"
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={NOM_DE_COMMUNE_MAX}
            value={nom}
            onInput={(evenement) => setNom((evenement.currentTarget as HTMLInputElement).value)}
          />
        </div>
        <button type="submit" class="bouton plein" disabled={recherche.quoi === 'en-cours'}>
          Chercher
        </button>
      </form>
      <p role="status" class={recherche.quoi === 'choisie' ? 'statut' : 'sous'}>
        {message(recherche)}
      </p>
      {recherche.quoi === 'trouvees' && recherche.communes.length > 0 && (
        <ul class="communes" aria-label="Communes trouvées">
          {recherche.communes.map((commune, i) => (
            <li key={`${i}-${commune.latitude},${commune.longitude}`}>
              <button type="button" class="bouton contour plein commune" onClick={() => void choisir(commune)}>
                <span class="commune-nom">{commune.nom}</span>
                {commune.precision && (
                  <>
                    {' '}
                    <span class="commune-precision">{commune.precision}</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p class="sous">
        Source : Open-Meteo, gratuite. Le modèle de prévision est fixe, le même pour toute l’appli : « Automatique » d’Open-Meteo, le choix par défaut du
        module. Il n’y a pas de choix à faire ici.
      </p>
    </section>
  );
}
