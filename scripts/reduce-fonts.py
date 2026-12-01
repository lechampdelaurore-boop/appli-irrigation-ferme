"""Réduit les trois polices de la charte pour l'appli (cahier des charges, § 7 quinquies).

Budget : 100 Ko au plus pour les trois polices. Chaque police garde un seul
axe variable, la graisse (« une variable chacune »), et les seuls caractères
du français ; les autres axes sont figés. Les chiffres tabulaires (tnum) sont
gardés pour le minuteur et les tableaux.

Source : les polices du module (dépôt module-irrigation-otf-public, dossier
public/fonts), elles-mêmes tirées de google/fonts sous licence SIL OFL 1.1.
La réduction est une modification permise par l'OFL (FAQ 2.2) : les polices
réduites restent sous OFL, avec leur ligne de copyright, et reçoivent la
mention de licence et son adresse dans leurs métadonnées (noms 13 et 14).

Usage (Python 3 avec fonttools et brotli) :
    python3 scripts/reduce-fonts.py <dossier public/fonts du module> src/polices
"""

import argparse
import pathlib

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

LICENCE = (
    "This Font Software is licensed under the SIL Open Font License, Version 1.1. "
    "This license is available with a FAQ at: https://openfontlicense.org"
)
LICENCE_URL = "https://openfontlicense.org"

# Le français : latin de base, latin-1 (accents, « », °, ×, espace insécable),
# Œ œ Ÿ, espaces fines, trait d'union insécable, tirets, apostrophe et
# guillemets typographiques, puce, points de suspension, €, signe moins, ≤ ≥.
CARACTERES = (
    list(range(0x20, 0x7F))
    + list(range(0xA0, 0x100))
    + [0x152, 0x153, 0x178, 0x2009, 0x2011, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A,
       0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x202F, 0x2039, 0x203A, 0x20AC,
       0x2212, 0x2264, 0x2265]
)

# (police source, police réduite, axes : une valeur fige l'axe, un couple le borne)
POLICES = [
    ("bricolage-grotesque/BricolageGrotesque-latin.woff2",
     "bricolage-grotesque/BricolageGrotesque-fr.woff2",
     {"wght": (300, 700), "opsz": 24, "wdth": 100}),
    ("dm-sans/DMSans-latin.woff2",
     "dm-sans/DMSans-fr.woff2",
     {"wght": (400, 700), "opsz": 16}),
    ("open-sans/OpenSans-latin.woff2",
     "open-sans/OpenSans-fr.woff2",
     {"wght": (400, 700), "wdth": 100}),
]


def reduire(source: pathlib.Path, destination: pathlib.Path, axes: dict) -> int:
    police = TTFont(source, lazy=False)
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features.extend(["tnum", "lnum", "pnum", "case"])
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.notdef_outline = True
    sous_ensemble = subset.Subsetter(options)
    sous_ensemble.populate(unicodes=CARACTERES)
    sous_ensemble.subset(police)
    police = instancer.instantiateVariableFont(police, axes)
    police["name"].setName(LICENCE, 13, 3, 1, 0x409)
    police["name"].setName(LICENCE_URL, 14, 3, 1, 0x409)
    police.flavor = "woff2"
    destination.parent.mkdir(parents=True, exist_ok=True)
    police.save(destination)
    return destination.stat().st_size


def main() -> None:
    arguments = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    arguments.add_argument("source", type=pathlib.Path)
    arguments.add_argument("destination", type=pathlib.Path)
    dossiers = arguments.parse_args()
    total = 0
    for source, destination, axes in POLICES:
        taille = reduire(dossiers.source / source, dossiers.destination / destination, axes)
        total += taille
        print(f"{destination}: {taille / 1024:.1f} Ko")
    print(f"Total : {total / 1024:.1f} Ko")


if __name__ == "__main__":
    main()
