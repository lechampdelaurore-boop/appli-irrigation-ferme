package io.github.lechampdelaurore_boop.passerelle

import android.app.NotificationManager
import android.content.Context
import android.util.Log
import java.time.ZoneId

/**
 * Fait ce que demande un lien de l'appli et renvoie la phrase à montrer.
 * L'écran d'essai passe par ici aussi : il essaie exactement le même chemin
 * que les liens venus de Chrome.
 */
object Traitement {
    fun appliquer(context: Context, texte: String, maintenantMs: Long): String =
        when (val lecture = Lien.lire(texte, maintenantMs)) {
            is Lecture.Refusee -> {
                Log.w(JOURNAL, "Lien refusé (${lecture.refus}) : $texte")
                context.getString(messageDuRefus(lecture.refus))
            }
            is Lecture.Valide ->
                when (val demande = lecture.demande) {
                    is Demande.Demarrer -> demarrer(context, demande, maintenantMs)
                    is Demande.Arreter -> arreter(context, demande)
                }
        }

    private fun demarrer(context: Context, demande: Demande.Demarrer, maintenantMs: Long): String {
        val registre = Registre(context)
        registre.oublierPerimes(maintenantMs)
        val premiereFin = Temps.texteHeure(demande.minuteurs.minOf { it.finMs }, ZoneId.systemDefault())
        val nombre = demande.minuteurs.size
        return when (demande.sonnerie) {
            Sonnerie.HORLOGE -> {
                val horloge = Horloge(context)
                if (!horloge.existe()) {
                    Log.w(JOURNAL, "Aucune Horloge ne se laisse régler sur ce téléphone : rien n'est réglé")
                    return context.getString(R.string.horloge_absente)
                }
                val confies =
                    demande.minuteurs.count { minuteur ->
                        val reglee = horloge.regler(Temps.secondesPourHorloge(minuteur.finMs, maintenantMs), minuteur.nom)
                        if (reglee) {
                            registre.enregistrer(MinuteurEnregistre(minuteur.id, minuteur.nom, minuteur.finMs, Sonnerie.HORLOGE))
                        }
                        reglee
                    }
                if (confies == nombre) {
                    context.resources.getQuantityString(R.plurals.horloge_confies, nombre, nombre, premiereFin)
                } else {
                    context.getString(R.string.horloge_incomplete, confies, nombre)
                }
            }
            Sonnerie.PASSERELLE -> {
                val reglees =
                    demande.minuteurs.count { minuteur ->
                        Programmateur.programmer(
                            context,
                            MinuteurEnregistre(minuteur.id, minuteur.nom, minuteur.finMs, Sonnerie.PASSERELLE),
                        )
                    }
                val message =
                    if (reglees == nombre) {
                        context.resources.getQuantityString(R.plurals.alarmes_reglees, nombre, nombre, premiereFin)
                    } else {
                        context.getString(R.string.alarmes_refusees, reglees, nombre)
                    }
                val notifications = context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()
                if (notifications) message else context.getString(R.string.message_et_conseil, message, context.getString(R.string.conseil_notifications))
            }
        }
    }

    private fun arreter(context: Context, demande: Demande.Arreter): String {
        val registre = Registre(context)
        var arretes = 0
        var horlogeAOuvrir = false
        for (id in demande.ids) {
            val minuteur = registre.lire(id) ?: continue
            arretes++
            when {
                minuteur.sonnerie == Sonnerie.HORLOGE -> {
                    registre.supprimer(id)
                    horlogeAOuvrir = true
                }
                minuteur.sonne -> context.startService(SonnerieService.intention(context, SonnerieService.ACTION_ARRETER, id))
                else -> Programmateur.annuler(context, id)
            }
        }
        if (arretes == 0) return context.getString(R.string.arret_deja_fini)
        val message = context.resources.getQuantityString(R.plurals.minuteurs_arretes, arretes, arretes)
        if (!horlogeAOuvrir) return message
        Horloge(context).ouvrirMinuteurs()
        return context.getString(R.string.message_et_conseil, message, context.getString(R.string.conseil_arret_horloge))
    }

    private fun messageDuRefus(refus: Refus): Int =
        when (refus) {
            Refus.LIEN_INCONNU -> R.string.refus_lien_inconnu
            Refus.VERSION -> R.string.refus_version
            Refus.FIN_PASSEE -> R.string.refus_fin_passee
            Refus.FIN_TROP_LOINTAINE -> R.string.refus_fin_trop_lointaine
            Refus.NOM_TROP_LONG -> R.string.refus_nom_trop_long
            Refus.SONNERIE_INCONNUE -> R.string.refus_sonnerie_inconnue
            Refus.IDENTIFIANT,
            Refus.IDENTIFIANT_EN_DOUBLE,
            Refus.TROP_DE_MINUTEURS,
            Refus.FIN_ABSENTE,
            Refus.NOMS_INCOMPLETS,
            -> R.string.refus_lien_abime
        }
}
