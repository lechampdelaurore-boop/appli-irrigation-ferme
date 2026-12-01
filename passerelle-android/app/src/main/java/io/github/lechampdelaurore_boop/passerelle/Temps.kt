package io.github.lechampdelaurore_boop.passerelle

import java.time.Duration
import java.time.Instant
import java.time.ZoneId

/** Calculs et textes de temps de la passerelle, sans Android (testés seuls). */
object Temps {
    private val UNE_SECONDE: Duration = Duration.ofSeconds(1)

    /**
     * Durée à donner à l'Horloge pour qu'elle sonne à [finMs] : arrondie à la
     * seconde la plus proche, au moins 1 seconde, au plus 24 heures.
     */
    fun secondesPourHorloge(finMs: Long, maintenantMs: Long): Int {
        val restant = Duration.ofMillis(finMs - maintenantMs)
        val arrondi = restant.plus(UNE_SECONDE.dividedBy(2))
        val secondes = Math.floorDiv(arrondi.toMillis(), UNE_SECONDE.toMillis())
        return secondes.coerceIn(UNE_SECONDE.seconds, Lien.DUREE_MAX.seconds).toInt()
    }

    /** « 15 h 42 » : l'heure de [instantMs] dans le fuseau [zone]. */
    fun texteHeure(instantMs: Long, zone: ZoneId): String {
        val heure = Instant.ofEpochMilli(instantMs).atZone(zone)
        return "${heure.hour} h ${deuxChiffres(heure.minute.toLong())}"
    }

    private fun deuxChiffres(nombre: Long): String = nombre.toString().padStart(2, '0')
}
