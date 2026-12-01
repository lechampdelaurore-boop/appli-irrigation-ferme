# Journal des changements

Les changements significatifs sont regroupés ici. L'historique Git reste la
source détaillée commit par commit.

## Non publié

### Ajouté

- **Création du dépôt** le 1er décembre 2026 : dépôt public, README en
  français, licence PolyForm Shield 1.0.0 (D-002). `main` protégée par un jeu
  de règles GitHub (PR obligatoire, ni suppression ni poussée forcée).
- **Registres initiaux** : `AGENTS.md`, `docs/ETAT_DU_PROJET.md`,
  `docs/ROADMAP.md`, `docs/DECISIONS.md` (D-001 à D-010) et ce journal, d'après
  le cahier des charges version 3 et la maquette version 17 validée le 1er
  décembre 2026 à 21 h 56.

- **Socle technique** (#2, fusionné le 1er décembre 2026) : outils, CI à trois
  jobs, page d'accueil vide, polices, charte, logo, hébergement Cloudflare
  préparé. Le déploiement attend le jeton d'API Cloudflare.

### Sécurité

- **Journal du déploiement filtré** (#3, D-011) : `scripts/deployer.sh`
  masque l'identifiant du compte Cloudflare et toute adresse électronique dans
  le journal public du job, recopie une erreur de déploiement dans une
  annotation et annonce l'adresse et la version déployées. Jeton de
  déploiement à droits minimaux.

Aucun code métier n'existe encore.
