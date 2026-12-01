# Polices de l'appli

Les trois polices de la charte du module, reprises par le cahier des charges
de l'appli (§ 7 bis), et réduites pour tenir le budget du § 7 quinquies
(polices : 100 Ko au plus en tout). Chacune est sous la licence SIL Open
Font License 1.1 : son texte et sa ligne de copyright sont dans le `OFL.txt`
de son dossier ; chaque police réduite porte aussi, dans ses métadonnées, sa
ligne de copyright, la mention de la licence et son adresse (noms 0, 13 et
14), puisque le site la sert seule.

| Dossier | Police | Emploi | Graisses | Poids |
| --- | --- | --- | --- | --- |
| `bricolage-grotesque/` | Bricolage Grotesque | titres | 300 à 700 | 35,9 Ko |
| `dm-sans/` | DM Sans | boutons, onglets, menus | 400 à 700 | 21,3 Ko |
| `open-sans/` | Open Sans | texte courant | 400 à 700 | 25,7 Ko |

Total : 82,9 Ko.

## Origine et réduction

Source : les polices du module (dépôt `module-irrigation-otf-public`, dossier
`public/fonts`), elles-mêmes tirées des polices variables de `google/fonts`
(dossiers `ofl/bricolagegrotesque`, `ofl/dmsans`, `ofl/opensans`).

Réduction faite le 1er décembre 2026 par `scripts/reduce-fonts.py` (Python 3,
fonttools 4.69.1 et brotli) :

- caractères : le français seulement (latin de base et latin-1, Œ œ Ÿ, espaces
  fines, tirets, apostrophe et guillemets typographiques, points de
  suspension, €, signe moins, ≤ ≥) ;
- un seul axe variable gardé, la graisse, de 300 ou 400 à 700 ; les autres
  axes figés : Bricolage Grotesque en taille optique 24 et chasse 100, DM Sans
  en taille optique 16, Open Sans en chasse 100 ;
- chiffres tabulaires gardés (`tnum`, quand la police les a) pour le minuteur
  et les tableaux.

La réduction est une modification permise par l'OFL (FAQ 2.2) ; aucune des
trois polices ne déclare de nom réservé.

Pour refaire la réduction :

```sh
python3 scripts/reduce-fonts.py <dossier public/fonts du module> src/polices
```
