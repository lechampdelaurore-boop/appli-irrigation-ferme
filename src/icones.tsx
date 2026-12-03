/**
 * Icônes au trait de la maquette version 17 (charte, § 7 bis), en SVG dans la
 * page : aucun fichier à charger, aucune image lourde (§ 7 quinquies).
 */
const TRACES = {
  meteo: <path d="M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 8.5 4.8 4.8 0 0 1 17 18z" />,
  semaine: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  compteurs: (
    <>
      <path d="M4 17a8 8 0 1 1 16 0" />
      <path d="M12 17l4-6" />
    </>
  ),
  // Trois curseurs (piste 2, choisie par le porteur le 3 décembre 2026, D-038), au trait de 2 comme sa
  // maquette. Les traits s'arrêtent au milieu du cercle des pastilles, qui les cache : vides, elles
  // prennent la couleur du fond, quel qu'il soit (barre du haut, menu, bouton vert, survol).
  reglages: (
    <g stroke-width="2">
      <path d="M4 6.5h2.4M11.6 6.5H20M4 12h8.9M18.1 12H20M4 17.5h1.4M10.6 17.5H20" />
      <circle cx="9" cy="6.5" r="2.6" />
      <circle cx="15.5" cy="12" r="2.6" />
      <circle cx="8" cy="17.5" r="2.6" />
    </g>
  ),
  retour: <path d="M15 5l-7 7 7 7" />,
  ouvrir: <path d="M9 5l7 7-7 7" />,
  info: <path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" />,
  horsReseau: <path d="M3 3l18 18M8.5 8.5A7 7 0 0 0 5 12M12 18.5h.01M2 8.8a15 15 0 0 1 4-2.4M10 5.1a15 15 0 0 1 12 3.7" />,
  goutte: <path d="M12 3c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0C6 10.2 8.5 7.2 12 3z" />,
  actualiser: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  crayon: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  croix: <path d="M6 6l12 12M18 6L6 18" />,
  soleil: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5" />
    </>
  ),
  pluie: (
    <>
      <path d="M7 14a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 4.5 4.8 4.8 0 0 1 17 14z" />
      <path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" />
    </>
  ),
  neige: (
    <>
      <path d="M7 14a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 4.5 4.8 4.8 0 0 1 17 14z" />
      <path d="M8 18h.01M12 18h.01M16 18h.01M10 21h.01M14 21h.01" />
    </>
  ),
  orage: (
    <>
      <path d="M7 14a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 4.5 4.8 4.8 0 0 1 17 14z" />
      <path d="M13 15l-2 3.5h3L12 22" />
    </>
  ),
  horloge: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  aspersion: <path d="M12 21v-7M12 14c-2-4-4-5-7-5M12 14c2-4 4-5 7-5M12 14V6" />,
  goutteAGoutte: <path d="M3 8h18M3 16h18M7 8v8M12 8v8M17 8v8" />,
  coche: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  deplacer: <path d="M4 8h14l-3-3M20 16H6l3 3" />,
  lune: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
} as const;

export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, petite = false }: { nom: NomIcone; petite?: boolean }) {
  return (
    <svg class={petite ? 'icone icone-petite' : 'icone'} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {TRACES[nom]}
    </svg>
  );
}
