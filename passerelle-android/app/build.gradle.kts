plugins {
    id("com.android.application")
}

val versionCodePasserelle = providers.gradleProperty("passerelle.versionCode").get().toInt()
val versionNamePasserelle = providers.gradleProperty("passerelle.versionName").get()

// Clé de signature fournie par la CI au moment de construire, jamais écrite dans le dépôt (D-012).
val cleFichier = providers.environmentVariable("PASSERELLE_CLE_FICHIER").orNull
val cleMotDePasse = providers.environmentVariable("PASSERELLE_CLE_MOT_DE_PASSE").orNull
val cleAlias = providers.environmentVariable("PASSERELLE_CLE_ALIAS").orNull
val cleFournie = cleFichier != null && cleMotDePasse != null && cleAlias != null

android {
    namespace = "io.github.lechampdelaurore_boop.passerelle"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.lechampdelaurore_boop.passerelle"
        minSdk = 29
        targetSdk = 36
        versionCode = versionCodePasserelle
        versionName = versionNamePasserelle
    }

    signingConfigs {
        create("release") {
            if (cleFournie) {
                storeFile = file(cleFichier!!)
                storePassword = cleMotDePasse
                keyAlias = cleAlias
                keyPassword = cleMotDePasse
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            if (cleFournie) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    lint {
        abortOnError = true
        warningsAsErrors = true
        checkReleaseBuilds = true
        checkDependencies = true
        textReport = true
        // Installée à la main, sans Play Store, et construite par la CI avec des versions fixées :
        // les avis « version plus récente disponible » ne sont pas des défauts de la passerelle.
        disable += setOf("OldTargetApi", "GradleDependency", "AndroidGradlePluginVersion", "NewerVersionAvailable")
    }
}

kotlin {
    compilerOptions {
        allWarningsAsErrors.set(true)
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}
