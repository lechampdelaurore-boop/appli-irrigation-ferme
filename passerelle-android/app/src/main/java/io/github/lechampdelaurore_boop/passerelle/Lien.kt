package io.github.lechampdelaurore_boop.passerelle

import java.net.URI
import java.net.URISyntaxException
import java.net.URLDecoder
import java.net.URLEncoder
import java.time.Duration

/**
 * Qui fait sonner l'alarme de fin de minuteur (cahier des charges § 4.2, étage D).
 */
enum class Sonnerie(val code: String) {
    /** L'Horloge du téléphone règle et fait sonner son propre minuteur (D-004, choix par défaut). */
    HORLOGE("horloge"),

    /** La passerelle sonne elle-même, jusqu'à l'appui sur « Arrêt » (secours mis à l'essai). */
    PASSERELLE("passerelle");

    companion object {
        fun depuisCode(code: String): Sonnerie? = entries.firstOrNull { it.code == code }
    }
}

/** Un minuteur demandé par l'appli : il se termine à [finMs] (heure du téléphone, en ms depuis 1970). */
data class Minuteur(val id: String, val finMs: Long, val nom: String)

/** Ce que l'appli demande à la passerelle par un lien. */
sealed interface Demande {
    /** « Démarrer » : un ou plusieurs minuteurs d'un coup (goutte-à-goutte cochés ensemble, § 4.2 ter). */
    data class Demarrer(val minuteurs: List<Minuteur>, val sonnerie: Sonnerie) : Demande

    /** « Arrêter plus tôt » ou « Arrêter tout » dans l'appli : ces minuteurs ne doivent plus sonner. */
    data class Arreter(val ids: List<String>) : Demande
}

/** Pourquoi un lien est refusé ; chaque raison a son message à l'écran. */
enum class Refus {
    LIEN_INCONNU,
    VERSION,
    IDENTIFIANT,
    IDENTIFIANT_EN_DOUBLE,
    TROP_DE_MINUTEURS,
    FIN_ABSENTE,
    FIN_PASSEE,
    FIN_TROP_LOINTAINE,
    NOMS_INCOMPLETS,
    NOM_TROP_LONG,
    SONNERIE_INCONNUE,
}

sealed interface Lecture {
    data class Valide(val demande: Demande) : Lecture

    data class Refusee(val refus: Refus) : Lecture
}

/**
 * Le lien entre l'appli web et la passerelle. Son format est un contrat, écrit
 * aussi dans `passerelle-android/README.md`. Exemples :
 *
 * `irrigation-ferme://minuteur?v=1&id=b1n-0712&fin=1783436520000&nom=B1%20nord`
 * `irrigation-ferme://minuteur?v=1&id=t3&fin=1783436520000&nom=T3&id=t4&fin=1783436580000&nom=T4&sonnerie=passerelle`
 * `irrigation-ferme://arreter?v=1&id=t3&id=t4`
 *
 * Plusieurs minuteurs passent dans un seul lien, car Chrome n'ouvre qu'une
 * appli par appui. Les `id`, `fin` et `nom` vont ensemble, dans l'ordre.
 * Cette partie ne dépend pas d'Android : elle est testée seule.
 */
object Lien {
    const val SCHEMA = "irrigation-ferme"
    const val VERSION = "1"
    const val ACTION_MINUTEUR = "minuteur"
    const val ACTION_ARRETER = "arreter"
    const val NOM_PAR_DEFAUT = "Irrigation"
    const val NOM_LONGUEUR_MAX = 60

    /** Au plus 50 minuteurs par lien (la ferme a 31 emplacements). */
    const val MINUTEURS_MAX = 50

    /** Le minuteur le plus long qu'on accepte (c'est aussi la limite de l'Horloge d'Android). */
    val DUREE_MAX: Duration = Duration.ofHours(24)

    private val ID_VALIDE = Regex("^[A-Za-z0-9_-]{1,64}$")

    /** Nom d'encodage (la variante avec `Charset` n'existe qu'à partir d'Android 13). */
    private const val ENCODAGE = "UTF-8"

    fun lire(texte: String, maintenantMs: Long): Lecture {
        val uri =
            try {
                URI(texte)
            } catch (e: URISyntaxException) {
                return Lecture.Refusee(Refus.LIEN_INCONNU)
            }
        if (!SCHEMA.equals(uri.scheme, ignoreCase = true)) return Lecture.Refusee(Refus.LIEN_INCONNU)
        val action = uri.host?.lowercase() ?: return Lecture.Refusee(Refus.LIEN_INCONNU)
        if (action != ACTION_MINUTEUR && action != ACTION_ARRETER) return Lecture.Refusee(Refus.LIEN_INCONNU)
        val parametres = parametres(uri.rawQuery)
        val version = parametres["v"]?.firstOrNull()
        if (version != null && version != VERSION) return Lecture.Refusee(Refus.VERSION)
        val ids = parametres["id"].orEmpty()
        if (ids.isEmpty() || ids.any { !ID_VALIDE.matches(it) }) return Lecture.Refusee(Refus.IDENTIFIANT)
        if (ids.size > MINUTEURS_MAX) return Lecture.Refusee(Refus.TROP_DE_MINUTEURS)
        if (ids.toSet().size != ids.size) return Lecture.Refusee(Refus.IDENTIFIANT_EN_DOUBLE)
        return if (action == ACTION_MINUTEUR) {
            lireMinuteurs(ids, parametres, maintenantMs)
        } else {
            Lecture.Valide(Demande.Arreter(ids))
        }
    }

    private fun lireMinuteurs(ids: List<String>, parametres: Map<String, List<String>>, maintenantMs: Long): Lecture {
        val fins = parametres["fin"].orEmpty().map { it.toLongOrNull() }
        if (fins.size != ids.size || fins.any { it == null }) return Lecture.Refusee(Refus.FIN_ABSENTE)
        val finsMs = fins.filterNotNull()
        if (finsMs.any { it <= maintenantMs }) return Lecture.Refusee(Refus.FIN_PASSEE)
        if (finsMs.any { it - maintenantMs > DUREE_MAX.toMillis() }) return Lecture.Refusee(Refus.FIN_TROP_LOINTAINE)
        val nomsLus = parametres["nom"].orEmpty()
        if (nomsLus.isNotEmpty() && nomsLus.size != ids.size) return Lecture.Refusee(Refus.NOMS_INCOMPLETS)
        val noms = ids.indices.map { rang -> nomsLus.getOrElse(rang) { "" }.filterNot { it.isISOControl() }.trim() }
        if (noms.any { it.length > NOM_LONGUEUR_MAX }) return Lecture.Refusee(Refus.NOM_TROP_LONG)
        val codeSonnerie = parametres["sonnerie"]?.firstOrNull()
        val sonnerie =
            if (codeSonnerie == null) {
                Sonnerie.HORLOGE
            } else {
                Sonnerie.depuisCode(codeSonnerie) ?: return Lecture.Refusee(Refus.SONNERIE_INCONNUE)
            }
        val minuteurs = ids.indices.map { rang -> Minuteur(ids[rang], finsMs[rang], noms[rang].ifEmpty { NOM_PAR_DEFAUT }) }
        return Lecture.Valide(Demande.Demarrer(minuteurs, sonnerie))
    }

    /** Paramètres d'une requête `a=1&b=2&a=3`, chaque nom avec ses valeurs dans l'ordre. */
    fun parametres(requete: String?): Map<String, List<String>> {
        if (requete.isNullOrEmpty()) return emptyMap()
        val resultat = linkedMapOf<String, MutableList<String>>()
        for (morceau in requete.split('&')) {
            if (morceau.isEmpty()) continue
            val egal = morceau.indexOf('=')
            val nom = decoder(if (egal < 0) morceau else morceau.substring(0, egal)) ?: continue
            val valeur = decoder(if (egal < 0) "" else morceau.substring(egal + 1)) ?: continue
            resultat.getOrPut(nom) { mutableListOf() }.add(valeur)
        }
        return resultat
    }

    private fun decoder(texte: String): String? =
        try {
            URLDecoder.decode(texte, ENCODAGE)
        } catch (e: IllegalArgumentException) {
            null
        }

    private fun encoder(texte: String): String = URLEncoder.encode(texte, ENCODAGE).replace("+", "%20")

    /** Le lien qu'envoie l'appli pour démarrer des minuteurs (servira à l'étape 6 et aux essais). */
    fun ecrire(demande: Demande.Demarrer): String =
        "$SCHEMA://$ACTION_MINUTEUR?v=$VERSION" +
            demande.minuteurs.joinToString("") { "&id=${encoder(it.id)}&fin=${it.finMs}&nom=${encoder(it.nom)}" } +
            "&sonnerie=${demande.sonnerie.code}"

    fun ecrire(demande: Demande.Arreter): String =
        "$SCHEMA://$ACTION_ARRETER?v=$VERSION" + demande.ids.joinToString("") { "&id=${encoder(it)}" }
}
