package io.github.lechampdelaurore_boop.passerelle

import android.content.Context
import android.content.SharedPreferences
import android.util.Log

/** Étiquette des messages de la passerelle dans le journal d'Android (lue par l'essai sur téléphone virtuel). */
const val JOURNAL = "Passerelle"

/**
 * Les minuteurs connus de la passerelle, gardés dans la mémoire du téléphone
 * « protégée par l'appareil » : elle se lit avant le premier déverrouillage,
 * pour qu'une alarme sonne même juste après un redémarrage. Rien ne quitte le
 * téléphone (la passerelle n'a pas accès au réseau).
 */
class Registre(context: Context) {
    private val preferences: SharedPreferences =
        context.createDeviceProtectedStorageContext().getSharedPreferences(FICHIER, Context.MODE_PRIVATE)

    fun tous(): List<MinuteurEnregistre> =
        preferences.all.values.mapNotNull { valeur -> (valeur as? String)?.let(MinuteurEnregistre::decoder) }

    fun lire(id: String): MinuteurEnregistre? = preferences.getString(cle(id), null)?.let(MinuteurEnregistre::decoder)

    fun enregistrer(minuteur: MinuteurEnregistre) = ecrire { putString(cle(minuteur.id), minuteur.encoder()) }

    fun supprimer(id: String) = ecrire { remove(cle(id)) }

    /** Note qu'une alarme sonne, sans changer l'heure de début si elle sonnait déjà. */
    fun marquerSonnante(id: String, maintenantMs: Long): MinuteurEnregistre? {
        val minuteur = lire(id) ?: return null
        if (minuteur.sonne) return minuteur
        val sonnant = minuteur.copy(sonneDepuisMs = maintenantMs)
        enregistrer(sonnant)
        return sonnant
    }

    fun oublierPerimes(maintenantMs: Long) {
        tous().filter { Minuteurs.perime(it, maintenantMs) }.forEach { supprimer(it.id) }
    }

    private fun ecrire(modification: SharedPreferences.Editor.() -> Unit) {
        val editeur = preferences.edit()
        editeur.modification()
        // Écriture immédiate sur le disque : une alarme ne doit pas se perdre si l'appli est tuée.
        val reussie = editeur.commit()
        if (!reussie) Log.e(JOURNAL, "Écriture du registre des minuteurs échouée")
    }

    private fun cle(id: String) = "minuteur.$id"

    private companion object {
        const val FICHIER = "registre-minuteurs"
    }
}
