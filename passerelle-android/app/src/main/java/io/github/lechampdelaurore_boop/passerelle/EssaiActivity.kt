package io.github.lechampdelaurore_boop.passerelle

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.time.Duration
import java.time.ZoneId

/**
 * L'écran de la passerelle (son icône) : vérifier les réglages du téléphone
 * et faire les essais du prototype (recette § 8 point 1). Les essais passent
 * par le même chemin que les liens de l'appli.
 */
class EssaiActivity : Activity() {
    private val minuterie = Handler(Looper.getMainLooper())
    private val rafraichir =
        object : Runnable {
            override fun run() {
                afficherEnAttente()
                minuterie.postDelayed(this, RAFRAICHISSEMENT.toMillis())
            }
        }
    private lateinit var compteRendu: TextView
    private lateinit var listeEnAttente: LinearLayout
    private lateinit var aucuneEnAttente: TextView
    private lateinit var toutAnnuler: Button
    private var notificationsDejaDemandees = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activite_essai)
        Canaux.creer(this)
        findViewById<TextView>(R.id.essai_version).text = getString(R.string.essai_version, BuildConfig.VERSION_NAME)
        compteRendu = findViewById(R.id.compte_rendu)
        listeEnAttente = findViewById(R.id.liste_en_attente)
        aucuneEnAttente = findViewById(R.id.aucune_en_attente)
        toutAnnuler = findViewById(R.id.bouton_tout_annuler)
        findViewById<Button>(R.id.bouton_notifications).setOnClickListener { demanderNotifications() }
        findViewById<Button>(R.id.bouton_plein_ecran).setOnClickListener { ouvrirReglagePleinEcran() }
        findViewById<Button>(R.id.bouton_batterie).setOnClickListener { demanderBatterieSansRestriction() }
        findViewById<Button>(R.id.bouton_essai_horloge).setOnClickListener { essayer(Sonnerie.HORLOGE, 1) }
        findViewById<Button>(R.id.bouton_essai_horloge_deux).setOnClickListener { essayer(Sonnerie.HORLOGE, 2) }
        findViewById<Button>(R.id.bouton_essai_passerelle).setOnClickListener { essayer(Sonnerie.PASSERELLE, 1) }
        findViewById<Button>(R.id.bouton_essai_passerelle_deux).setOnClickListener { essayer(Sonnerie.PASSERELLE, 2) }
        toutAnnuler.setOnClickListener { annulerToutesEnAttente() }
    }

    override fun onResume() {
        super.onResume()
        // Une alarme qui sonne se montre d'abord (utile si les notifications sont refusées).
        if (Minuteurs.sonnantes(Registre(this).tous()).isNotEmpty()) {
            startActivity(Intent(this, SonnerieActivity::class.java))
        }
        afficherReglages()
        minuterie.post(rafraichir)
    }

    override fun onPause() {
        minuterie.removeCallbacks(rafraichir)
        super.onPause()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        afficherReglages()
    }

    private fun essayer(sonnerie: Sonnerie, nombre: Int) {
        val maintenant = System.currentTimeMillis()
        val minuteurs =
            (1..nombre).map { rang ->
                Minuteur(
                    id = "essai-$maintenant-$rang",
                    finMs = maintenant + DELAI_ESSAI.toMillis() + ECART_ENTRE_ESSAIS.toMillis() * (rang - 1),
                    nom = if (nombre == 1) getString(R.string.essai_nom) else getString(R.string.essai_nom_rang, rang),
                )
            }
        val lien = Lien.ecrire(Demande.Demarrer(minuteurs, sonnerie))
        Log.i(JOURNAL, "Essai depuis l'écran de la passerelle : $lien")
        val message = Traitement.appliquer(this, lien, maintenant)
        compteRendu.text = getString(R.string.essai_compte_rendu, message)
        compteRendu.visibility = View.VISIBLE
        afficherEnAttente()
    }

    private fun annulerToutesEnAttente() {
        Minuteurs.enAttente(Registre(this).tous()).forEach { Programmateur.annuler(this, it.id) }
        afficherEnAttente()
    }

    private fun afficherEnAttente() {
        val enAttente = Minuteurs.enAttente(Registre(this).tous())
        listeEnAttente.removeAllViews()
        for (minuteur in enAttente) {
            val ligne = layoutInflater.inflate(R.layout.ligne_en_attente, listeEnAttente, false) as TextView
            ligne.text = getString(R.string.ligne_en_attente, minuteur.nom, Temps.texteHeure(minuteur.finMs, ZoneId.systemDefault()))
            listeEnAttente.addView(ligne)
        }
        aucuneEnAttente.visibility = if (enAttente.isEmpty()) View.VISIBLE else View.GONE
        toutAnnuler.visibility = if (enAttente.isEmpty()) View.GONE else View.VISIBLE
    }

    private fun afficherReglages() {
        val notifications = getSystemService(NotificationManager::class.java)
        montrer(R.id.etat_notifications, R.id.bouton_notifications, notifications.areNotificationsEnabled(), R.string.etat_notifications_ok, R.string.etat_notifications_non)
        val pleinEcran = Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || notifications.canUseFullScreenIntent()
        montrer(R.id.etat_plein_ecran, R.id.bouton_plein_ecran, pleinEcran, R.string.etat_plein_ecran_ok, R.string.etat_plein_ecran_non)
        val batterie = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)
        montrer(R.id.etat_batterie, R.id.bouton_batterie, batterie, R.string.etat_batterie_ok, R.string.etat_batterie_non)
    }

    private fun montrer(idTexte: Int, idBouton: Int, regle: Boolean, texteRegle: Int, texteARegler: Int) {
        findViewById<TextView>(idTexte).setText(if (regle) texteRegle else texteARegler)
        findViewById<Button>(idBouton).visibility = if (regle) View.GONE else View.VISIBLE
    }

    private fun demanderNotifications() {
        val aDemander =
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                !notificationsDejaDemandees &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        if (aDemander) {
            notificationsDejaDemandees = true
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), DEMANDE_NOTIFICATIONS)
        } else {
            ouvrir(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
        }
    }

    private fun ouvrirReglagePleinEcran() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ouvrir(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$packageName")))
        }
    }

    // La passerelle s'installe à la main, hors Play Store : cette demande est permise
    // et elle évite qu'une économie de batterie de Samsung retarde l'alarme.
    @SuppressLint("BatteryLife")
    private fun demanderBatterieSansRestriction() {
        val demande = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))
        if (!ouvrir(demande)) ouvrir(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
    }

    private fun ouvrir(intention: Intent): Boolean =
        try {
            startActivity(intention)
            true
        } catch (e: ActivityNotFoundException) {
            Log.w(JOURNAL, "Réglage introuvable : ${intention.action}", e)
            false
        }

    private companion object {
        const val DEMANDE_NOTIFICATIONS = 1

        /** Le temps de fermer l'appli et de verrouiller le téléphone avant que ça sonne. */
        val DELAI_ESSAI: Duration = Duration.ofMinutes(2)
        val ECART_ENTRE_ESSAIS: Duration = Duration.ofSeconds(15)
        val RAFRAICHISSEMENT: Duration = Duration.ofSeconds(1)
    }
}
