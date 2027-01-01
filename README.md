# PulseFit — PWA de Coaching Sportif Adaptatif

**PulseFit** est une Progressive Web App (PWA) mobile-first optimisée pour iOS Safari, 100 % gratuite, statique (GitHub Pages), hors-ligne et sans serveur backend payant.

## Fonctionnalités clés

- **Onboarding adaptatif en 7 étapes** : identité & temps assis, expérience & objectifs, benchmarks max + exercices libres, bilan mobilité & articulations sensibles, matériel maison & **Mode Silencieux (zéro saut)**, planning + autres sports + récupération, et repère privé « Photo Jour 1 » (100 % hors du site).
- **Bibliothèque de 196 exercices** (90 sans matériel, 106 avec) : recherche instantanée, filtres par matériel, groupe musculaire, niveau et mode silencieux, substitutions 1-clic (plus facile / plus dur / doux articulations).
- **Un tutoriel animé propre à chaque exercice** : mannequin 3D dessiné en SVG (zéro image externe), muscles actifs, respiration, 3 angles de vue et caméra libre à 360° (glisser, pincer ou molette, double-tap pour réinitialiser), comparaison « Bon / Erreur », vitesses 0,5× à 1,5×, pause automatique hors écran et respect de « Réduire les animations ».
- **Moteur de recommandation explicable** : chaque réponse influence réellement les exercices, l'échauffement, le volume, les repos et la répartition autour de tes autres sports.
- **Surcharge progressive automatique** après chaque séance via évaluation RPE (`Trop facile`, `Parfait`, `Difficile`, `Échec`).
- **Écran de séance actif fiable sur iOS** :
  - Check-in énergie express (`En feu` / `Normal` / `Fatigué`)
  - **Screen Wake Lock API** (écran actif pendant la séance)
  - Chronomètre de repos calculé par timestamp (`targetEndTime - Date.now()`) + bips **Web Audio API**
  - Validation série par série ou validation groupée avec toast « Annuler » 4s
  - Séance interrompue reprise au même endroit
- **Apparence Sombre, Claire ou Auto**.
- **Local-First & Synchro Google Drive** (`sport_pwa_data.json` via GIS OAuth 2.0, scope `drive.file`, détection de conflits + export/import JSON).
- **Pont Apple Santé** via Raccourcis iOS (`shortcuts://run-shortcut` et import `?healthImport=`).

## Développement local

```bash
npm install
npm run dev
npm run build
npm run verify
```

`npm run verify` contrôle que les programmes générés n'ont pas changé, puis vérifie tout le catalogue et chaque animation (articulations, appuis au sol, sens de l'effort, respiration).

### Ajouter un exercice

1. La fiche dans `src/data/exercisesPlus.ts` (le générateur de programmes n'utilise que les 100 exercices d'origine).
2. Le guide de coaching dans `src/data/coachingPlus*.ts` : 4 étapes, 3 erreurs.
3. Le mouvement dans `src/rig/moves/` : une pose par étape.
4. `npm run verify` signale tout oubli.

## Déploiement

Consulte [SETUP_GUIDE.md](./SETUP_GUIDE.md) pour activer GitHub Pages, configurer ton `GOOGLE_CLIENT_ID` et créer le raccourci Apple Santé `LogSportSante`.
