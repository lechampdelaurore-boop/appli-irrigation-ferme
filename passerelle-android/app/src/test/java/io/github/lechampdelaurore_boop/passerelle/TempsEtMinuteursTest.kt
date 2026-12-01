package io.github.lechampdelaurore_boop.passerelle

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Duration
import java.time.ZoneId
import java.time.ZonedDateTime

class TempsTest {
    private val maintenant = 1_783_436_400_000L

    @Test
    fun `la durée confiée à l'Horloge est arrondie à la seconde la plus proche`() {
        assertEquals(2580, Temps.secondesPourHorloge(maintenant + Duration.ofMinutes(43).toMillis(), maintenant))
        assertEquals(10, Temps.secondesPourHorloge(maintenant + 10_499, maintenant))
        assertEquals(11, Temps.secondesPourHorloge(maintenant + 10_500, maintenant))
    }

    @Test
    fun `la durée confiée à l'Horloge reste entre 1 seconde et 24 heures`() {
        assertEquals(1, Temps.secondesPourHorloge(maintenant + 200, maintenant))
        assertEquals(1, Temps.secondesPourHorloge(maintenant - 5_000, maintenant))
        val unJour = Duration.ofHours(24)
        assertEquals(unJour.seconds.toInt(), Temps.secondesPourHorloge(maintenant + unJour.toMillis() * 2, maintenant))
    }

    @Test
    fun `l'heure s'écrit à la française, dans le fuseau du téléphone`() {
        val paris = ZoneId.of("Europe/Paris")
        val ete = ZonedDateTime.of(2026, 7, 7, 15, 42, 30, 0, paris).toInstant().toEpochMilli()
        assertEquals("15 h 42", Temps.texteHeure(ete, paris))
        val hiver = ZonedDateTime.of(2026, 12, 2, 7, 5, 0, 0, paris).toInstant().toEpochMilli()
        assertEquals("7 h 05", Temps.texteHeure(hiver, paris))
    }
}

class MinuteursTest {
    private val maintenant = 1_783_436_400_000L
    private val dansUneMinute = maintenant + Duration.ofMinutes(1).toMillis()

    @Test
    fun `un minuteur enregistré se relit à l'identique, même avec un nom difficile`() {
        val minuteurs =
            listOf(
                MinuteurEnregistre("b1n", "B1 nord | sud & 100 % « test »", dansUneMinute, Sonnerie.PASSERELLE),
                MinuteurEnregistre("t3", "T3", dansUneMinute, Sonnerie.PASSERELLE, sonneDepuisMs = dansUneMinute + 1),
                MinuteurEnregistre("h1", "", dansUneMinute, Sonnerie.HORLOGE),
            )
        for (minuteur in minuteurs) assertEquals(minuteur, MinuteurEnregistre.decoder(minuteur.encoder()))
    }

    @Test
    fun `un enregistrement abîmé est ignoré, jamais inventé`() {
        assertNull(MinuteurEnregistre.decoder(""))
        assertNull(MinuteurEnregistre.decoder("2|a|A|1|passerelle|"))
        assertNull(MinuteurEnregistre.decoder("1|a|A|demain|passerelle|"))
        assertNull(MinuteurEnregistre.decoder("1|a|A|1|sirene|"))
        assertNull(MinuteurEnregistre.decoder("1|a|A|1|passerelle|hier"))
        assertNull(MinuteurEnregistre.decoder("1|a|%ZZ|1|passerelle|"))
        assertNull(MinuteurEnregistre.decoder("1|a|A|1|passerelle"))
    }

    @Test
    fun `les alarmes qui sonnent et celles à venir ne concernent que la passerelle`() {
        val sonneDepuisLongtemps = MinuteurEnregistre("a", "A", maintenant, Sonnerie.PASSERELLE, sonneDepuisMs = maintenant)
        val sonneDepuisPeu = MinuteurEnregistre("b", "B", maintenant, Sonnerie.PASSERELLE, sonneDepuisMs = maintenant + 5)
        val plusTard = MinuteurEnregistre("c", "C", dansUneMinute + 10, Sonnerie.PASSERELLE)
        val bientot = MinuteurEnregistre("d", "D", dansUneMinute, Sonnerie.PASSERELLE)
        val horloge = MinuteurEnregistre("e", "E", dansUneMinute, Sonnerie.HORLOGE)
        val liste = listOf(plusTard, sonneDepuisPeu, horloge, bientot, sonneDepuisLongtemps)
        assertEquals(listOf(sonneDepuisLongtemps, sonneDepuisPeu), Minuteurs.sonnantes(liste))
        assertEquals(listOf(bientot, plusTard), Minuteurs.enAttente(liste))
    }

    @Test
    fun `après un redémarrage, aucune alarme n'est perdue`() {
        val aVenir = MinuteurEnregistre("a", "A", dansUneMinute, Sonnerie.PASSERELLE)
        assertEquals(dansUneMinute, Minuteurs.prochainDeclenchementMs(aVenir, maintenant))
        val passeePendantLeRedemarrage = aVenir.copy(finMs = maintenant - 1)
        assertEquals(maintenant + Minuteurs.RELANCE.toMillis(), Minuteurs.prochainDeclenchementMs(passeePendantLeRedemarrage, maintenant))
        val quiSonnait = aVenir.copy(sonneDepuisMs = maintenant - 10)
        assertEquals(maintenant + Minuteurs.RELANCE.toMillis(), Minuteurs.prochainDeclenchementMs(quiSonnait, maintenant))
    }

    @Test
    fun `un minuteur de l'Horloge est oublié un jour après sa fin, jamais une alarme de la passerelle`() {
        val horloge = MinuteurEnregistre("h", "H", maintenant, Sonnerie.HORLOGE)
        val unJour = Minuteurs.CONSERVATION_HORLOGE.toMillis()
        assertFalse(Minuteurs.perime(horloge, maintenant + unJour))
        assertTrue(Minuteurs.perime(horloge, maintenant + unJour + 1))
        assertFalse(Minuteurs.perime(horloge.copy(sonnerie = Sonnerie.PASSERELLE), maintenant + unJour * 30))
    }
}
