"""Fabrique le son de la passerelle : app/src/main/res/raw/alarme.wav.

Quatre bips d'alarme (2 000 Hz, avec un peu d'harmonique pour porter sur un
haut-parleur de téléphone), puis un silence ; la passerelle joue ce motif en
boucle jusqu'à l'appui sur « Arrêt ». Lancer depuis passerelle-android/ :
    python3 outils/son_alarme.py [fichier de sortie]
La CI le relance dans un fichier à part et vérifie qu'il est identique à celui
du dépôt : le son livré vient bien de ce programme.
"""

import math
import struct
import sys
import wave

SORTIE_PAR_DEFAUT = "app/src/main/res/raw/alarme.wav"

TAUX = 22050  # échantillons par seconde
FREQUENCE = 2000.0  # Hz
AMPLITUDE = 0.85
FONDU = 0.004  # s, évite les claquements
BIP = 0.12  # s
ENTRE_BIPS = 0.07  # s
APRES_BIPS = 0.55  # s
NOMBRE_DE_BIPS = 4


def bip(duree):
    n = int(TAUX * duree)
    fondu = int(TAUX * FONDU)
    sortie = []
    for i in range(n):
        enveloppe = min(1.0, i / fondu, (n - 1 - i) / fondu)
        onde = math.sin(2 * math.pi * FREQUENCE * i / TAUX) + 0.3 * math.sin(4 * math.pi * FREQUENCE * i / TAUX)
        sortie.append(AMPLITUDE * enveloppe * onde / 1.3)
    return sortie


def silence(duree):
    return [0.0] * int(TAUX * duree)


def main(chemin):
    echantillons = []
    for _ in range(NOMBRE_DE_BIPS):
        echantillons += bip(BIP) + silence(ENTRE_BIPS)
    echantillons += silence(APRES_BIPS)
    with wave.open(chemin, "wb") as fichier:
        fichier.setnchannels(1)
        fichier.setsampwidth(2)
        fichier.setframerate(TAUX)
        fichier.writeframes(b"".join(struct.pack("<h", int(max(-1.0, min(1.0, e)) * 32767)) for e in echantillons))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else SORTIE_PAR_DEFAUT)
