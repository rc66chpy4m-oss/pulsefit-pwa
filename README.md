# PulseFit — PWA de Coaching Sportif Adaptatif

**PulseFit** est une Progressive Web App (PWA) mobile-first optimisée pour iOS Safari, 100 % gratuite, statique (GitHub Pages), hors-ligne et sans serveur backend payant.

## Fonctionnalités clés

- **Onboarding adaptatif en 7 étapes** : identité & temps assis, expérience & objectifs, benchmarks max + exercices libres, bilan mobilité & articulations sensibles, matériel maison & **Mode Silencieux (zéro saut)**, planning + autres sports + récupération, et repère privé « Photo Jour 1 » (100 % hors du site).
- **Bibliothèque de 196 exercices** (89 sans matériel, 107 avec) : recherche instantanée, filtres par matériel, groupe musculaire, niveau et mode silencieux, substitutions 1-clic (plus facile / plus dur / doux articulations).
- **Un tutoriel animé propre à chaque exercice** : mannequin 3D dessiné en SVG (zéro image externe), muscles actifs, respiration, 3 angles de vue et caméra libre à 360° (glisser, pincer ou molette, double-tap pour réinitialiser), comparaison « Bon / Erreur », vitesses 0,5× à 1,5×, pause automatique hors écran et respect de « Réduire les animations ».
- **Moteur de recommandation explicable** : chaque réponse influence réellement les exercices, l'échauffement, le volume, les repos et la répartition autour de tes autres sports.
- **Surcharge progressive automatique** après chaque séance via évaluation RPE (`Trop facile`, `Parfait`, `Difficile`, `Échec`).
- **Écran de séance actif fiable sur iOS** :
  - Check-in énergie express (`En feu` / `Normal` / `Fatigué`)
  - **Screen Wake Lock API** (écran actif pendant la séance)
  - Chronomètre de repos calculé par timestamp (`targetEndTime - Date.now()`) + bips **Web Audio API**
  - Validation série par série ou validation groupée avec toast « Annuler » 4s
  - Séance interrompue reprise au même endroit
- **Coach caméra IA, 100 % sur l'appareil** (MediaPipe Pose Landmarker, hors-ligne) sur **les 196 exercices** : répétitions comptées de face comme de profil (le haut du corps suffit pour pousser et tirer) et seulement si elles sont complètes, chrono des maintiens coupé dès que le corps se repose au sol, aucun membre deviné dessiné ni utilisé, jauge de mouvement, sensibilité Strict / Tolérant, conseils affichés et dits en français, Test Max et défi du jour.
- **Entraînement complet mains libres** : la caméra enchaîne séries, repos et exercices jusqu'à la fin de la séance, avec annonces vocales ; on revient au mode manuel à tout moment sans rien perdre.
- **Application iOS** (Capacitor) compilée par GitHub Actions en `PulseFit-unsigned.ipa`, à signer soi-même.
- **Apparence Sombre, Claire ou Auto**.
- **Local-First & Synchro Google Drive** (`sport_pwa_data.json` via GIS OAuth 2.0, scope `drive.file`, détection de conflits + export/import JSON).
- **Pont Apple Santé** via Raccourcis iOS, lancé automatiquement à la fin de chaque séance (`shortcuts://run-shortcut` et import `?healthImport=`).

## Développement local

```bash
npm install
npm run dev
npm run build       # site GitHub Pages
npm run build:ios   # fichiers de l'application iOS, puis : npx cap sync ios
npm run verify
```

`npm run verify` contrôle que les programmes générés n'ont pas changé, puis vérifie tout le catalogue et chaque animation (articulations, appuis au sol, sens de l'effort, respiration). Il fait aussi rejouer des centaines de séries au mannequin 3D devant une caméra virtuelle, sous plusieurs angles et téléphone au sol, et de vraies détections MediaPipe enregistrées, pour contrôler le coach caméra (`src/engine/poseCoach.ts`) : ce qui doit compter compte, et ce qui ne doit pas compter (demi-répétitions, planche effondrée, buste penché, hochement de tête, jambes inventées) donne zéro.

`@mediapipe/tasks-vision` est volontairement fixé en **0.10.35** : les versions 1.x envoient des statistiques d'utilisation à Google. `npm run verify` échoue si une mise à jour les réintroduit.

### Ajouter un exercice

1. La fiche dans `src/data/exercisesPlus.ts` (le générateur de programmes n'utilise que les 100 exercices d'origine).
2. Le guide de coaching dans `src/data/coachingPlus*.ts` : 4 étapes, 3 erreurs.
3. Le mouvement dans `src/rig/moves/` : une pose par étape.
4. Ce que la caméra doit surveiller, dans `src/data/cameraCoach.ts`.
5. `npm run verify` signale tout oubli.

## Déploiement

Consulte [SETUP_GUIDE.md](./SETUP_GUIDE.md) pour activer GitHub Pages, configurer ton `GOOGLE_CLIENT_ID` et créer le raccourci Apple Santé `LogSportSante`, et pour installer l'application iOS.
