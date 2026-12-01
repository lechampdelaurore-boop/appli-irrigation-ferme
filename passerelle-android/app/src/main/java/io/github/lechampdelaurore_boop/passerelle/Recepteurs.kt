package io.github.lechampdelaurore_boop.passerelle

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/** Reçoit l'heure venue d'une alarme de la passerelle et lance la sonnerie. */
class AlarmeRecepteur : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ACTION_SONNER) return
        val id = intent.getStringExtra(EXTRA_ID) ?: return
        Log.i(JOURNAL, "Heure de l'alarme venue : $id")
        try {
            context.startForegroundService(SonnerieService.intention(context, SonnerieService.ACTION_SONNER, id))
        } catch (e: IllegalStateException) {
            // Ne devrait pas arriver : une alarme `setAlarmClock` autorise ce lancement.
            Log.e(JOURNAL, "Android refuse de lancer la sonnerie : $id", e)
        }
    }

    companion object {
        const val ACTION_SONNER = "io.github.lechampdelaurore_boop.passerelle.SONNER"
        const val EXTRA_ID = "id"
    }
}

/**
 * Après un redémarrage du téléphone (même avant le premier déverrouillage)
 * ou une mise à jour de la passerelle, Android a oublié les alarmes : on les
 * reprogramme toutes depuis le registre.
 */
class DemarrageRecepteur : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_LOCKED_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            -> {
                Log.i(JOURNAL, "Reprise des alarmes après ${intent.action}")
                Programmateur.reprogrammerTout(context, System.currentTimeMillis())
            }
        }
    }
}
