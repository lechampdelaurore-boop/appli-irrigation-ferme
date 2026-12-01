package io.github.lechampdelaurore_boop.passerelle

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log

/**
 * Programme les alarmes de la passerelle avec `setAlarmClock` : c'est la
 * sorte d'alarme réservée aux réveils, qui sonne à l'heure exacte même
 * écran verrouillé, appli fermée et en économie de batterie.
 */
object Programmateur {
    /** Programme (ou reprogramme) l'alarme de [minuteur] à [declenchementMs] ; faux si Android la refuse. */
    fun programmer(context: Context, minuteur: MinuteurEnregistre, declenchementMs: Long = minuteur.finMs): Boolean {
        val gestionnaire = context.getSystemService(AlarmManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !gestionnaire.canScheduleExactAlarms()) {
            Log.e(JOURNAL, "Alarmes exactes refusées par Android : ${minuteur.id} non programmé")
            return false
        }
        Registre(context).enregistrer(minuteur)
        val affichage =
            PendingIntent.getActivity(context, 0, Intent(context, EssaiActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return try {
            gestionnaire.setAlarmClock(AlarmManager.AlarmClockInfo(declenchementMs, affichage), intentionSonner(context, minuteur.id))
            Log.i(JOURNAL, "Alarme de la passerelle programmée : ${minuteur.id} à $declenchementMs")
            true
        } catch (e: SecurityException) {
            Log.e(JOURNAL, "Alarme refusée par Android : ${minuteur.id}", e)
            Registre(context).supprimer(minuteur.id)
            false
        }
    }

    /** Annule une alarme de la passerelle qui n'a pas encore sonné. */
    fun annuler(context: Context, id: String) {
        context.getSystemService(AlarmManager::class.java).cancel(intentionSonner(context, id))
        Registre(context).supprimer(id)
        Log.i(JOURNAL, "Alarme de la passerelle annulée : $id")
    }

    /**
     * Reprogramme toutes les alarmes de la passerelle, après un redémarrage du
     * téléphone ou une mise à jour de la passerelle : aucune n'est perdue.
     */
    fun reprogrammerTout(context: Context, maintenantMs: Long) {
        val registre = Registre(context)
        registre.oublierPerimes(maintenantMs)
        registre.tous().filter { it.sonnerie == Sonnerie.PASSERELLE }.forEach { minuteur ->
            programmer(context, minuteur, Minuteurs.prochainDeclenchementMs(minuteur, maintenantMs))
        }
    }

    private fun intentionSonner(context: Context, id: String): PendingIntent {
        val intention =
            Intent(context, AlarmeRecepteur::class.java)
                .setAction(AlarmeRecepteur.ACTION_SONNER)
                // Une adresse par minuteur : chaque alarme reste distincte des autres.
                .setData(Uri.Builder().scheme(SCHEMA_INTERNE).authority(Lien.ACTION_MINUTEUR).appendPath(id).build())
                .putExtra(AlarmeRecepteur.EXTRA_ID, id)
        return PendingIntent.getBroadcast(context, 0, intention, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private const val SCHEMA_INTERNE = "passerelle-alarme"
}
