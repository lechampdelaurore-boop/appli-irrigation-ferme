package io.github.lechampdelaurore_boop.passerelle

import java.net.URLDecoder
import java.net.URLEncoder
import java.time.Duration

/**
 * Un minuteur connu de la passerelle. Il est enregistré dans le téléphone pour
 * survivre à la fermeture de l'appli et au redémarrage du téléphone.
 */
data class MinuteurEnregistre(
    val id: String,
    val nom: String,
    val finMs: Long,
    val sonnerie: Sonnerie,
    /** Heure où l'alarme de la passerelle a commencé à sonner ; nulle tant qu'elle n'a pas sonné. */
    val sonneDepuisMs: Long? = null,
) {
    val sonne: Boolean get() = sonneDepuisMs != null

    fun encoder(): String =
        listOf(FORMAT, id, URLEncoder.encode(nom, ENCODAGE), finMs.toString(), sonnerie.code, sonneDepuisMs?.toString().orEmpty())
            .joinToString(SEPARATEUR)

    companion object {
        private const val FORMAT = "1"
        private const val SEPARATEUR = "|"
        private const val ENCODAGE = "UTF-8"
        private const val NOMBRE_DE_CHAMPS = 6

        /** Relit [encoder] ; un texte abîmé donne null, jamais un minuteur inventé. */
        fun decoder(texte: String): MinuteurEnregistre? {
            val champs = texte.split(SEPARATEUR)
            if (champs.size != NOMBRE_DE_CHAMPS || champs[0] != FORMAT) return null
            val nom =
                try {
                    URLDecoder.decode(champs[2], ENCODAGE)
                } catch (e: IllegalArgumentException) {
                    return null
                }
            val finMs = champs[3].toLongOrNull() ?: return null
            val sonnerie = Sonnerie.depuisCode(champs[4]) ?: return null
            val sonneDepuisMs = if (champs[5].isEmpty()) null else champs[5].toLongOrNull() ?: return null
            return MinuteurEnregistre(champs[1], nom, finMs, sonnerie, sonneDepuisMs)
        }
    }
}

/** Règles sur la liste des minuteurs, sans Android (testées seules). */
object Minuteurs {
    /** Délai minimal avant de (re)déclencher une alarme reprogrammée. */
    val RELANCE: Duration = Duration.ofSeconds(1)

    /** Un minuteur confié à l'Horloge n'est gardé qu'un jour après sa fin (pour reconnaître son « arrêter »). */
    val CONSERVATION_HORLOGE: Duration = Duration.ofDays(1)

    /** Les alarmes de la passerelle qui sonnent, la plus ancienne d'abord. */
    fun sonnantes(liste: List<MinuteurEnregistre>): List<MinuteurEnregistre> =
        liste.filter { it.sonnerie == Sonnerie.PASSERELLE && it.sonne }.sortedBy { it.sonneDepuisMs }

    /** Les alarmes de la passerelle à venir, la plus proche d'abord. */
    fun enAttente(liste: List<MinuteurEnregistre>): List<MinuteurEnregistre> =
        liste.filter { it.sonnerie == Sonnerie.PASSERELLE && !it.sonne }.sortedBy { it.finMs }

    /**
     * Heure à laquelle reprogrammer une alarme de la passerelle (après un
     * redémarrage ou une mise à jour) : une alarme qui sonnait, ou dont l'heure
     * est passée pendant ce temps, sonne tout de suite ; jamais elle n'est perdue.
     */
    fun prochainDeclenchementMs(minuteur: MinuteurEnregistre, maintenantMs: Long): Long {
        val auPlusTot = maintenantMs + RELANCE.toMillis()
        return if (minuteur.sonne) auPlusTot else maxOf(minuteur.finMs, auPlusTot)
    }

    /** Vrai pour un minuteur de l'Horloge fini depuis plus d'un jour : on peut l'oublier. */
    fun perime(minuteur: MinuteurEnregistre, maintenantMs: Long): Boolean =
        minuteur.sonnerie == Sonnerie.HORLOGE && maintenantMs > minuteur.finMs + CONSERVATION_HORLOGE.toMillis()
}
