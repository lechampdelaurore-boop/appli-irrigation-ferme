/**
 * Le champ de chiffre des réglages (cahier des charges, § 6), commun à la
 * carte du matériel, aux surfaces, au programmateur du soir et aux alertes
 * météo : une saisie refusée reste à l'écran, avec ce qu'il faut écrire.
 */
import { useId, useState } from 'preact/hooks';
import { lireReglage, useMagasin } from '../donnees/contexte.ts';
import { ecrireNombre, INCONNU, lireNombre } from '../metier/nombres.ts';
import { estReglageValide, messageDeRefus, REGLAGES, type DefinitionNombre } from '../metier/reglages.ts';

const COLLECTION = 'reglages';

/** Un champ de chiffre lié à un réglage : la saisie est vérifiée, puis gardée dans l'appareil. */
export function useChampNombre(cle: string) {
  const magasin = useMagasin();
  const definition = REGLAGES.get(cle) as DefinitionNombre;
  const valeur = lireReglage(magasin, cle) as number | null;
  const [texte, setTexte] = useState<string | null>(null);
  const [refuse, setRefuse] = useState(false);
  const idMessage = useId();

  const proprietes = {
    value: texte ?? (valeur === null ? '' : ecrireNombre(valeur)),
    inputMode: 'decimal' as const,
    autoComplete: 'off',
    placeholder: INCONNU,
    'aria-invalid': refuse,
    'aria-describedby': refuse ? idMessage : undefined,
    onInput: (evenement: Event) => setTexte((evenement.currentTarget as HTMLInputElement).value),
    onChange: (evenement: Event) => {
      const lecture = lireNombre((evenement.currentTarget as HTMLInputElement).value);
      if (!lecture.ok || !estReglageValide(cle, lecture.valeur)) {
        setRefuse(true);
        return;
      }
      setRefuse(false);
      setTexte(null);
      if (lecture.valeur !== valeur) void magasin.modifier(COLLECTION, cle, lecture.valeur);
    },
  };
  const message = refuse ? (
    <p id={idMessage} class="refus" role="alert">
      {messageDeRefus(definition)}
    </p>
  ) : null;
  return { proprietes, refuse, message };
}
