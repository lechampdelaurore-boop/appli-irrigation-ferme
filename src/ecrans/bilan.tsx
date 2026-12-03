/**
 * La page « Bilan de saison » (cahier des charges, § 4.9 ; maquette version
 * 17 ; D-029), ouverte depuis la Semaine : la période (la saison en cours,
 * l'année précédente, les 12 derniers mois) ; les m³ estimés des arrosages
 * et les m³ lus aux deux compteurs, deux suivis séparés ; les mm et les m³
 * par zone et par façon ; l'export du bilan en tableur. Les chiffres
 * viennent de src/metier/bilan.ts.
 */
import { useState } from 'preact/hooks';
import { bilanGarde } from '../donnees/bilan.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { ecrireMmDArrosage, nomDeLaFacon } from '../metier/arrosages.ts';
import {
  ecrireLeCompteurDuBilan,
  ecrireLesMmInconnus,
  ecrireLeTotalDuBilan,
  ecrireM3DeLaLigne,
  ecrireTotalM3,
  etendueDuBilan,
  nomDeLaPeriodeDuBilan,
  PERIODES_DU_BILAN,
  type LigneDuBilan,
  type PeriodeDuBilan,
} from '../metier/bilan.ts';
import { ecrireJourMoisAnnee } from '../metier/calendrier.ts';
import { capitale, jourEnChiffres } from '../metier/dates.ts';
import { ecrireNombre, INCONNU } from '../metier/nombres.ts';
import { BoutonExport } from './export.tsx';

/** Une ligne « Par zone » : la zone, sa façon et sa surface ; ses mm et ses m³. */
function LigneDeZone({ ligne }: { ligne: LigneDuBilan }) {
  const inconnus = ecrireLesMmInconnus(ligne);
  return (
    <li class="releve">
      <div>
        <span class="releve-titre">{ligne.zone.nom}</span>{' '}
        <span class={ligne.facon === 'aspersion' ? 'etiquette grise' : 'etiquette eau'}>{nomDeLaFacon(ligne.facon).toLowerCase()}</span>
        <div class="releve-detail">{ligne.surfaceM2 === null ? 'surface non renseignée' : `${ecrireNombre(ligne.surfaceM2)} m²`}</div>
        {inconnus && <div class="releve-detail alerte">{capitale(inconnus)}</div>}
      </div>
      <div class="bilan-chiffres">
        <b>{`${ecrireMmDArrosage(ligne.mm)} mm`}</b>
        <div class="releve-detail">{ecrireM3DeLaLigne(ligne.m3)}</div>
      </div>
    </li>
  );
}

export function EcranBilan({ maintenant }: { maintenant: Date }) {
  const magasin = useMagasin();
  const [periode, setPeriode] = useState<PeriodeDuBilan>('saison');
  const aujourdHui = jourEnChiffres(maintenant);
  const etendue = etendueDuBilan(periode, aujourdHui);
  const { lignes, total, compteurs } = bilanGarde(magasin, etendue, maintenant.getTime());

  return (
    <>
      <div class="pilules" role="group" aria-label="Période du bilan">
        {PERIODES_DU_BILAN.map((p) => (
          <button key={p} type="button" aria-pressed={p === periode} onClick={() => setPeriode(p)}>
            {nomDeLaPeriodeDuBilan(p, aujourdHui)}
          </button>
        ))}
      </div>
      <p class="sous">{`Du ${ecrireJourMoisAnnee(etendue.du)} au ${ecrireJourMoisAnnee(etendue.au)}.`}</p>
      <div class="bilan-grille">
        <section class="bloc" aria-labelledby="titre-bilan-arrosages">
          <h2 id="titre-bilan-arrosages">Arrosages</h2>
          <div class="tuiles">
            <div class="tuile eau">
              <div class="tuile-chiffre">{ecrireTotalM3(total.m3)}</div>
              <div class="tuile-texte">{ecrireLeTotalDuBilan(total)}</div>
            </div>
          </div>
          {/* Les espaces insécables gardent « — » entier en bout de ligne. */}
          <p class="sous">{`Une zone sans surface renseignée compte «\u00a0${INCONNU}\u00a0». Surfaces dans les réglages.`}</p>
        </section>
        <section class="bloc" aria-labelledby="titre-bilan-compteurs">
          <h2 id="titre-bilan-compteurs">Compteurs</h2>
          <div class="tuiles">
            {compteurs.map((c) => (
              <div key={c.compteur} class="tuile">
                <div class="tuile-chiffre">{ecrireTotalM3(c.m3)}</div>
                <div class="tuile-texte">{ecrireLeCompteurDuBilan(c)}</div>
              </div>
            ))}
          </div>
          <p class="sous">Deux suivis séparés : les m³ estimés des arrosages ne sont pas rapprochés des compteurs.</p>
        </section>
      </div>
      <section class="bloc" aria-labelledby="titre-bilan-zones">
        <h2 id="titre-bilan-zones">Par zone</h2>
        {lignes.length === 0 ? (
          <p class="sous">Aucun arrosage fait sur cette période.</p>
        ) : (
          <ul class="releves">
            {lignes.map((l) => (
              <LigneDeZone key={`${l.facon}.${l.zone.id}`} ligne={l} />
            ))}
          </ul>
        )}
      </section>
      <BoutonExport key={periode} sorte="bilan" classe="bouton contour plein" periode={etendue}>
        Exporter le bilan en tableur
      </BoutonExport>
    </>
  );
}
