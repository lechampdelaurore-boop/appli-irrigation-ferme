package io.github.lechampdelaurore_boop.passerelle

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.Duration

/** Le format du lien entre l'appli et la passerelle (contrat écrit dans passerelle-android/README.md). */
class LienTest {
    private val maintenant = 1_783_436_400_000L
    private val dansQuaranteTroisMinutes = maintenant + Duration.ofMinutes(43).toMillis()

    private fun refus(texte: String): Refus? = (Lien.lire(texte, maintenant) as? Lecture.Refusee)?.refus

    private fun demande(texte: String): Demande {
        val lecture = Lien.lire(texte, maintenant)
        check(lecture is Lecture.Valide) { "lien refusé : $lecture" }
        return lecture.demande
    }

    @Test
    fun `un minuteur sans façon de sonner va à l'Horloge, comme le prévoit D-004`() {
        val lu = demande("irrigation-ferme://minuteur?v=1&id=b1n-0712&fin=$dansQuaranteTroisMinutes&nom=B1%20nord")
        assertEquals(
            Demande.Demarrer(listOf(Minuteur("b1n-0712", dansQuaranteTroisMinutes, "B1 nord")), Sonnerie.HORLOGE),
            lu,
        )
    }

    @Test
    fun `plusieurs minuteurs passent dans un seul lien, dans l'ordre`() {
        val fin2 = dansQuaranteTroisMinutes + Duration.ofMinutes(5).toMillis()
        val lu = demande("irrigation-ferme://minuteur?v=1&id=t3&fin=$dansQuaranteTroisMinutes&nom=T3&id=t4&fin=$fin2&nom=T4&sonnerie=passerelle")
        assertEquals(
            Demande.Demarrer(listOf(Minuteur("t3", dansQuaranteTroisMinutes, "T3"), Minuteur("t4", fin2, "T4")), Sonnerie.PASSERELLE),
            lu,
        )
    }

    @Test
    fun `le nom manquant devient Irrigation, les caractères de contrôle sont ôtés`() {
        val sansNom = demande("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes") as Demande.Demarrer
        assertEquals(Lien.NOM_PAR_DEFAUT, sansNom.minuteurs.single().nom)
        val sale = demande("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes&nom=%0AB2%09sud%0D") as Demande.Demarrer
        assertEquals("B2sud", sale.minuteurs.single().nom)
        val plus = demande("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes&nom=T1+goutte-%C3%A0-goutte") as Demande.Demarrer
        assertEquals("T1 goutte-à-goutte", plus.minuteurs.single().nom)
    }

    @Test
    fun `arrêter un ou plusieurs minuteurs`() {
        assertEquals(Demande.Arreter(listOf("t3")), demande("irrigation-ferme://arreter?v=1&id=t3"))
        assertEquals(Demande.Arreter(listOf("t3", "t4")), demande("irrigation-ferme://arreter?id=t3&id=t4"))
    }

    @Test
    fun `le schéma et l'action se lisent sans tenir compte des majuscules`() {
        assertEquals(Demande.Arreter(listOf("x")), demande("IRRIGATION-FERME://Arreter?id=x"))
    }

    @Test
    fun `un lien inconnu ou abîmé ne règle rien`() {
        assertEquals(Refus.LIEN_INCONNU, refus("https://exemple.fr/minuteur?id=a&fin=$dansQuaranteTroisMinutes"))
        assertEquals(Refus.LIEN_INCONNU, refus("irrigation-ferme://pause?id=a"))
        assertEquals(Refus.LIEN_INCONNU, refus("irrigation-ferme://minuteur ?id=a"))
        assertEquals(Refus.VERSION, refus("irrigation-ferme://minuteur?v=2&id=a&fin=$dansQuaranteTroisMinutes"))
        assertEquals(Refus.IDENTIFIANT, refus("irrigation-ferme://minuteur?fin=$dansQuaranteTroisMinutes"))
        assertEquals(Refus.IDENTIFIANT, refus("irrigation-ferme://minuteur?id=a%20b&fin=$dansQuaranteTroisMinutes"))
        assertEquals(Refus.IDENTIFIANT, refus("irrigation-ferme://arreter?id=" + "x".repeat(65)))
        assertEquals(Refus.IDENTIFIANT_EN_DOUBLE, refus("irrigation-ferme://arreter?id=a&id=a"))
        assertEquals(Refus.FIN_ABSENTE, refus("irrigation-ferme://minuteur?id=a"))
        assertEquals(Refus.FIN_ABSENTE, refus("irrigation-ferme://minuteur?id=a&fin=demain"))
        assertEquals(Refus.FIN_ABSENTE, refus("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes&id=b"))
        assertEquals(Refus.NOMS_INCOMPLETS, refus("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes&nom=A&id=b&fin=$dansQuaranteTroisMinutes"))
        assertEquals(Refus.SONNERIE_INCONNUE, refus("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes&sonnerie=sirene"))
    }

    @Test
    fun `une fin déjà passée ou à plus de 24 heures est refusée`() {
        assertEquals(Refus.FIN_PASSEE, refus("irrigation-ferme://minuteur?id=a&fin=$maintenant"))
        val tropLoin = maintenant + Lien.DUREE_MAX.toMillis() + 1
        assertEquals(Refus.FIN_TROP_LOINTAINE, refus("irrigation-ferme://minuteur?id=a&fin=$tropLoin"))
        val justeVingtQuatreHeures = maintenant + Lien.DUREE_MAX.toMillis()
        assertEquals(null, refus("irrigation-ferme://minuteur?id=a&fin=$justeVingtQuatreHeures"))
    }

    @Test
    fun `un nom de plus de 60 caractères est refusé`() {
        val nom = "B".repeat(Lien.NOM_LONGUEUR_MAX)
        assertEquals(null, refus("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes&nom=$nom"))
        assertEquals(Refus.NOM_TROP_LONG, refus("irrigation-ferme://minuteur?id=a&fin=$dansQuaranteTroisMinutes&nom=${nom}B"))
    }

    @Test
    fun `au plus 50 minuteurs par lien`() {
        fun lien(nombre: Int) = "irrigation-ferme://arreter?" + (1..nombre).joinToString("&") { "id=z$it" }
        assertEquals(null, refus(lien(Lien.MINUTEURS_MAX)))
        assertEquals(Refus.TROP_DE_MINUTEURS, refus(lien(Lien.MINUTEURS_MAX + 1)))
    }

    @Test
    fun `le lien écrit se relit à l'identique`() {
        val demarrer =
            Demande.Demarrer(
                listOf(
                    Minuteur("b1n", dansQuaranteTroisMinutes, "B1 nord & sud"),
                    Minuteur("t2_ga", dansQuaranteTroisMinutes + 1, "T2 goutte-à-goutte (100 %)"),
                ),
                Sonnerie.PASSERELLE,
            )
        assertEquals(Lecture.Valide(demarrer), Lien.lire(Lien.ecrire(demarrer), maintenant))
        val arreter = Demande.Arreter(listOf("b1n", "t2_ga"))
        assertEquals(Lecture.Valide(arreter), Lien.lire(Lien.ecrire(arreter), maintenant))
    }

    @Test
    fun `les paramètres gardent toutes leurs valeurs, dans l'ordre`() {
        assertEquals(mapOf("a" to listOf("1", "3"), "b" to listOf("2"), "c" to listOf("")), Lien.parametres("a=1&b=2&&a=3&c"))
        assertEquals(emptyMap<String, List<String>>(), Lien.parametres(null))
        assertEquals(mapOf("ok" to listOf("1")), Lien.parametres("ok=1&mauvais=%ZZ"))
    }
}
