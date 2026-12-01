package io.github.lechampdelaurore_boop.passerelle

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import java.io.IOException
import java.time.Duration

/**
 * La sonnerie de la passerelle : son en boucle sur le canal « alarme » du
 * téléphone (comme un réveil, il passe le mode silencieux et « Ne pas
 * déranger »), vibration, et écran d'arrêt par-dessus l'écran verrouillé.
 *
 * Règle d'arrêt (cahier des charges § 4.2) : elle ne s'arrête jamais toute
 * seule, ni au bout d'un temps ni quand l'écran se rallume ; seul l'appui
 * sur « Arrêt » l'arrête. Plusieurs alarmes qui sonnent ensemble partagent un
 * seul son et un seul écran (« Arrêter tout » et arrêt par ligne).
 */
class SonnerieService : Service() {
    private var lecteur: MediaPlayer? = null
    private var secours: Ringtone? = null
    private var vibreur: Vibrator? = null
    private var focus: AudioFocusRequest? = null
    private var volumeAvant: Int? = null
    private var verrou: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val registre = Registre(this)
        val action = intent?.action
        val id = intent?.getStringExtra(EXTRA_ID)
        when (action) {
            ACTION_SONNER -> if (id != null) registre.marquerSonnante(id, System.currentTimeMillis())
            ACTION_ARRETER -> if (id != null) registre.supprimer(id)
            ACTION_ARRETER_TOUT -> Minuteurs.sonnantes(registre.tous()).forEach { registre.supprimer(it.id) }
        }
        val sonnantes = Minuteurs.sonnantes(registre.tous())
        // Android exige le premier plan de tout service lancé pour sonner, même s'il n'a plus rien à faire.
        if (sonnantes.isNotEmpty() || action == ACTION_SONNER) passerAuPremierPlan(sonnantes)
        if (sonnantes.isEmpty()) {
            Log.i(JOURNAL, "Plus aucune alarme ne sonne : arrêt de la sonnerie")
            couperSon()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        sonner()
        Log.i(JOURNAL, "Sonnerie en cours : ${sonnantes.joinToString { it.id }}")
        return START_STICKY
    }

    override fun onDestroy() {
        couperSon()
        super.onDestroy()
    }

    private fun passerAuPremierPlan(sonnantes: List<MinuteurEnregistre>) {
        Canaux.creer(this)
        val notification = notification(sonnantes)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (e: RuntimeException) {
            Log.e(JOURNAL, "Android refuse le premier plan de la sonnerie", e)
        }
    }

    private fun notification(sonnantes: List<MinuteurEnregistre>): Notification {
        val ecran =
            PendingIntent.getActivity(
                this,
                0,
                Intent(this, SonnerieActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
        val arretTout = PendingIntent.getService(this, 1, intention(this, ACTION_ARRETER_TOUT, null), PendingIntent.FLAG_IMMUTABLE)
        // Si la notification est balayée, elle revient : l'alarme, elle, sonne toujours.
        val reafficher = PendingIntent.getService(this, 2, intention(this, ACTION_REAFFICHER, null), PendingIntent.FLAG_IMMUTABLE)
        val libelleArret = getString(if (sonnantes.size > 1) R.string.bouton_arreter_tout else R.string.bouton_arret)
        val constructeur =
            Notification.Builder(this, Canaux.ALARME)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(getString(R.string.sonnerie_titre))
                .setContentText(sonnantes.joinToString(SEPARATEUR_NOMS) { it.nom })
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(ecran)
                .setFullScreenIntent(ecran, true)
                .setDeleteIntent(reafficher)
                .addAction(Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_notification), libelleArret, arretTout).build())
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            constructeur.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        }
        return constructeur.build()
    }

    private fun sonner() {
        if (lecteur != null || secours != null) return
        val audio = getSystemService(AudioManager::class.java)
        // Volume de l'alarme au maximum pendant qu'elle sonne ; le volume d'avant revient à l'arrêt.
        volumeAvant = audio.getStreamVolume(AudioManager.STREAM_ALARM)
        try {
            audio.setStreamVolume(AudioManager.STREAM_ALARM, audio.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0)
        } catch (e: SecurityException) {
            Log.w(JOURNAL, "Volume de l'alarme non modifiable", e)
        }
        val attributs = attributsAlarme()
        val demandeFocus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attributs).build()
        audio.requestAudioFocus(demandeFocus)
        focus = demandeFocus
        lecteur = creerLecteur(attributs)
        if (lecteur == null) sonnerieDeSecours(attributs)
        vibrer()
        verrou =
            getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "passerelle:sonnerie").apply {
                setReferenceCounted(false)
                acquire(DUREE_VERROU.toMillis())
            }
    }

    /** Le son de la passerelle (bips d'alarme fournis avec elle), en boucle. */
    private fun creerLecteur(attributs: AudioAttributes): MediaPlayer? {
        val nouveau = MediaPlayer()
        return try {
            nouveau.setAudioAttributes(attributs)
            resources.openRawResourceFd(R.raw.alarme).use { fichier ->
                nouveau.setDataSource(fichier.fileDescriptor, fichier.startOffset, fichier.length)
            }
            nouveau.isLooping = true
            nouveau.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK)
            nouveau.setOnErrorListener { lecteurEnErreur, quoi, extra ->
                Log.e(JOURNAL, "Lecteur du son en erreur ($quoi, $extra) : son de secours")
                lecteurEnErreur.release()
                lecteur = null
                sonnerieDeSecours(attributsAlarme())
                true
            }
            nouveau.prepare()
            nouveau.start()
            Log.i(JOURNAL, "Son de l'alarme lancé, en boucle, sur le canal alarme")
            nouveau
        } catch (e: IOException) {
            Log.e(JOURNAL, "Son de la passerelle illisible", e)
            nouveau.release()
            null
        } catch (e: IllegalStateException) {
            Log.e(JOURNAL, "Lecteur du son indisponible", e)
            nouveau.release()
            null
        }
    }

    /** Si le son de la passerelle ne se lit pas : la sonnerie d'alarme du téléphone, en boucle. */
    private fun sonnerieDeSecours(attributs: AudioAttributes) {
        val adresse =
            RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        val sonnerie = RingtoneManager.getRingtone(this, adresse)
        if (sonnerie == null) {
            Log.e(JOURNAL, "Aucun son de secours : il reste la vibration et l'écran")
            return
        }
        sonnerie.audioAttributes = attributs
        sonnerie.isLooping = true
        sonnerie.play()
        secours = sonnerie
        Log.w(JOURNAL, "Son de secours lancé : sonnerie d'alarme du téléphone")
    }

    private fun vibrer() {
        val appareil =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                getSystemService(VibratorManager::class.java).defaultVibrator
            } else {
                getSystemService(Vibrator::class.java)
            }
        if (appareil == null || !appareil.hasVibrator()) return
        val effet = VibrationEffect.createWaveform(longArrayOf(0L, VIBRATION.toMillis(), PAUSE_VIBRATION.toMillis()), 0)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            appareil.vibrate(effet, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
        } else {
            @Suppress("DEPRECATION")
            appareil.vibrate(effet, attributsAlarme())
        }
        vibreur = appareil
    }

    private fun couperSon() {
        lecteur?.let { enCours ->
            try {
                enCours.stop()
            } catch (e: IllegalStateException) {
                Log.w(JOURNAL, "Lecteur déjà arrêté", e)
            }
            enCours.release()
        }
        lecteur = null
        secours?.stop()
        secours = null
        vibreur?.cancel()
        vibreur = null
        val audio = getSystemService(AudioManager::class.java)
        focus?.let { audio.abandonAudioFocusRequest(it) }
        focus = null
        volumeAvant?.let { volume ->
            try {
                audio.setStreamVolume(AudioManager.STREAM_ALARM, volume, 0)
            } catch (e: SecurityException) {
                Log.w(JOURNAL, "Volume de l'alarme non rendu", e)
            }
        }
        volumeAvant = null
        verrou?.let { if (it.isHeld) it.release() }
        verrou = null
    }

    private fun attributsAlarme(): AudioAttributes =
        AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

    companion object {
        const val ACTION_SONNER = "io.github.lechampdelaurore_boop.passerelle.action.SONNER"
        const val ACTION_ARRETER = "io.github.lechampdelaurore_boop.passerelle.action.ARRETER"
        const val ACTION_ARRETER_TOUT = "io.github.lechampdelaurore_boop.passerelle.action.ARRETER_TOUT"
        const val ACTION_REAFFICHER = "io.github.lechampdelaurore_boop.passerelle.action.REAFFICHER"
        const val EXTRA_ID = "id"

        private const val NOTIFICATION_ID = 1
        private const val SEPARATEUR_NOMS = " · "
        private val VIBRATION: Duration = Duration.ofMillis(800)
        private val PAUSE_VIBRATION: Duration = Duration.ofMillis(400)

        /** Garde-fou exigé par Android pour le maintien en éveil ; le son, lui, ne s'arrête qu'à « Arrêt ». */
        private val DUREE_VERROU: Duration = Duration.ofHours(12)

        fun intention(context: Context, action: String, id: String?): Intent {
            val intention = Intent(context, SonnerieService::class.java).setAction(action)
            if (id != null) intention.putExtra(EXTRA_ID, id)
            return intention
        }
    }
}
