# PulseFit — PWA de Coaching Sportif Adaptatif

**PulseFit** est une Progressive Web App (PWA) mobile-first optimisée pour iOS Safari, 100 % gratuite, statique (GitHub Pages), hors-ligne et sans serveur backend payant.

## Fonctionnalités clés

- **Onboarding adaptatif en 7 étapes** : identité & temps assis, expérience & objectifs, benchmarks max + exercices libres, bilan mobilité & articulations sensibles, matériel maison & **Mode Silencieux (zéro saut)**, planning + autres sports + récupération, et repère privé « Photo Jour 1 » (100 % hors du site).
- **Bibliothèque de 54 exercices maison** avec **schémas vectoriels SVG natifs** (zéro image externe), respiration précise, tempo, erreurs fréquentes et substitutions 1-clic (plus facile / plus dur / doux articulations).
- **Moteur de recommandation explicable** : chaque réponse influence réellement les exercices, l'échauffement, le volume, les repos et la répartition autour de tes autres sports.
- **Surcharge progressive automatique** après chaque séance via évaluation RPE (`Trop facile`, `Parfait`, `Difficile`, `Échec`).
- **Écran de séance actif fiable sur iOS** :
  - Check-in énergie express (`En feu` / `Normal` / `Fatigué`)
  - **Screen Wake Lock API** (écran actif pendant la séance)
  - Chronomètre de repos calculé par timestamp (`targetEndTime - Date.now()`) + bips **Web Audio API**
  - Validation série par série ou validation groupée avec toast « Annuler » 4s
- **Local-First & Synchro Google Drive** (`sport_pwa_data.json` via GIS OAuth 2.0, scope `drive.file`, détection de conflits + export/import JSON).
- **Pont Apple Santé** via Raccourcis iOS (`shortcuts://run-shortcut` et import `?healthImport=`).

## Développement local

```bash
npm install
npm run dev
npm run build
```

## Déploiement

Consulte [SETUP_GUIDE.md](./SETUP_GUIDE.md) pour activer GitHub Pages, configurer ton `GOOGLE_CLIENT_ID` et créer le raccourci Apple Santé `LogSportSante`.
