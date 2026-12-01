package io.github.lechampdelaurore_boop.passerelle

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import android.window.OnBackInvokedDispatcher
import java.time.Duration
import java.time.ZoneId

/** Le canal de notification de l'alarme (créé une fois ; son et vibration sont joués par la passerelle). */
object Canaux {
    const val ALARME = "alarme"

    fun creer(context: Context) {
        val canal =
            NotificationChannel(ALARME, context.getString(R.string.canal_alarme_nom), NotificationManager.IMPORTANCE_HIGH).apply {
                description = context.getString(R.string.canal_alarme_description)
                setSound(null, null)
                enableVibration(false)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setShowBadge(false)
            }
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(canal)
    }
}

/**
 * Reçoit les liens de l'appli (Chrome les lui passe) : rien ne s'affiche,
 * sauf une courte phrase de confirmation, puis on revient à l'appli.
 */
class LienActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val texte = intent?.dataString
        val message =
            if (texte == null) {
                getString(R.string.refus_lien_inconnu)
            } else {
                Traitement.appliquer(this, texte, System.currentTimeMillis())
            }
        Toast.makeText(applicationContext, message, Toast.LENGTH_LONG).show()
        finish()
    }
}

/**
 * L'écran d'arrêt : il s'affiche par-dessus l'écran verrouillé, allume
 * l'écran et le garde allumé. Un appui sur « Arrêt » arrête une ligne ;
 * « Arrêter tout » arrête toutes celles qui sonnent. « Retour » ne fait rien.
 */
class SonnerieActivity : Activity() {
    private val minuterie = Handler(Looper.getMainLooper())
    private val rafraichir =
        object : Runnable {
            override fun run() {
                afficher()
                minuterie.postDelayed(this, RAFRAICHISSEMENT.toMillis())
            }
        }
    private lateinit var lignes: LinearLayout
    private lateinit var arreterTout: Button
    private var idsAffiches: List<String> = emptyList()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setShowWhenLocked(true)
        setTurnScreenOn(true)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        volumeControlStream = AudioManager.STREAM_ALARM
        setContentView(R.layout.activite_sonnerie)
        lignes = findViewById(R.id.sonnerie_lignes)
        arreterTout = findViewById(R.id.sonnerie_arreter_tout)
        arreterTout.setOnClickListener { envoyer(SonnerieService.ACTION_ARRETER_TOUT, null) }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            // « Retour » n'arrête pas l'alarme : seul « Arrêt » l'arrête (cahier des charges § 4.2).
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) {
                Log.i(JOURNAL, "« Retour » ignoré pendant que l'alarme sonne")
            }
        }
    }

    override fun onResume() {
        super.onResume()
        minuterie.post(rafraichir)
    }

    override fun onPause() {
        minuterie.removeCallbacks(rafraichir)
        super.onPause()
    }

    private fun afficher() {
        val sonnantes = Minuteurs.sonnantes(Registre(this).tous())
        if (sonnantes.isEmpty()) {
            finish()
            return
        }
        // Rien ne change à l'écran tant que les mêmes alarmes sonnent : l'écran reste calme
        // et lisible par les outils d'accessibilité.
        if (sonnantes.map { it.id } != idsAffiches) construireLignes(sonnantes)
    }

    private fun construireLignes(sonnantes: List<MinuteurEnregistre>) {
        lignes.removeAllViews()
        for (minuteur in sonnantes) {
            val ligne = layoutInflater.inflate(R.layout.ligne_sonnerie, lignes, false)
            ligne.findViewById<TextView>(R.id.ligne_nom).text = minuteur.nom
            ligne.findViewById<TextView>(R.id.ligne_fin).text =
                getString(R.string.sonnerie_fin, Temps.texteHeure(minuteur.finMs, ZoneId.systemDefault()))
            val bouton = ligne.findViewById<Button>(R.id.ligne_arret)
            bouton.contentDescription = getString(R.string.description_arret, minuteur.nom)
            bouton.setOnClickListener { envoyer(SonnerieService.ACTION_ARRETER, minuteur.id) }
            lignes.addView(ligne)
        }
        arreterTout.visibility = if (sonnantes.size > 1) View.VISIBLE else View.GONE
        idsAffiches = sonnantes.map { it.id }
    }

    private fun envoyer(action: String, id: String?) {
        Log.i(JOURNAL, "Appui sur l'écran d'arrêt : $action ${id.orEmpty()}")
        try {
            startService(SonnerieService.intention(this, action, id))
        } catch (e: IllegalStateException) {
            Log.e(JOURNAL, "Arrêt impossible à transmettre", e)
        }
        minuterie.postDelayed({ afficher() }, REACTION.toMillis())
    }

    private companion object {
        val RAFRAICHISSEMENT: Duration = Duration.ofSeconds(1)
        val REACTION: Duration = Duration.ofMillis(300)
    }
}
