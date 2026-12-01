package io.github.lechampdelaurore_boop.passerelle

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.provider.AlarmClock
import android.util.Log

/**
 * L'Horloge du téléphone (Samsung ou autre), réglée par les demandes
 * standard d'Android. Chrome ne sait pas les envoyer lui-même (essai 1 du
 * 1er décembre) ; la passerelle, oui.
 */
class Horloge(private val context: Context) {
    /** Vrai si une appli Horloge accepte qu'on lui règle un minuteur. */
    fun existe(): Boolean = intentionMinuteur(1, "").resolveActivity(context.packageManager) != null

    /** Demande à l'Horloge un minuteur de [secondes] nommé [nom], sans ouvrir son écran si elle le permet. */
    fun regler(secondes: Int, nom: String): Boolean =
        try {
            context.startActivity(intentionMinuteur(secondes, nom))
            Log.i(JOURNAL, "Minuteur de $secondes s confié à l'Horloge : $nom")
            true
        } catch (e: ActivityNotFoundException) {
            Log.e(JOURNAL, "Aucune Horloge pour le minuteur : $nom", e)
            false
        } catch (e: SecurityException) {
            Log.e(JOURNAL, "L'Horloge refuse le minuteur : $nom", e)
            false
        }

    /** Ouvre la liste des minuteurs de l'Horloge, pour en arrêter un à la main. */
    fun ouvrirMinuteurs(): Boolean =
        try {
            context.startActivity(Intent(AlarmClock.ACTION_SHOW_TIMERS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (e: ActivityNotFoundException) {
            Log.e(JOURNAL, "L'Horloge ne sait pas montrer ses minuteurs", e)
            false
        }

    private fun intentionMinuteur(secondes: Int, nom: String): Intent =
        Intent(AlarmClock.ACTION_SET_TIMER)
            .putExtra(AlarmClock.EXTRA_LENGTH, secondes)
            .putExtra(AlarmClock.EXTRA_MESSAGE, nom)
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
