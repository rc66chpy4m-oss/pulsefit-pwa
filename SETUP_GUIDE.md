# Guide de configuration rapide — PulseFit PWA

Ce guide explique en 3 étapes simples comment activer GitHub Pages, la synchronisation Google Drive et le pont Apple Santé sur iPhone.

---

## 1. Activer GitHub Pages sur le dépôt `pulsefit-pwa`

1. Ouvre ton dépôt GitHub : `https://github.com/rc66chpy4m-oss/pulsefit-pwa`
2. Va dans **Settings** → **Pages**.
3. Sous **Build and deployment → Source**, choisis **GitHub Actions**.
4. À chaque `push` sur `main`, le workflow `.github/workflows/deploy.yml` compile automatiquement l'application et la publie sur :
   `https://rc66chpy4m-oss.github.io/pulsefit-pwa/`

> **Installer sur iPhone** : ouvre ce lien dans **Safari**, touche le bouton **Partager**, puis **Sur l’écran d’accueil**.

---

## 2. Créer ton `GOOGLE_CLIENT_ID` (OAuth 2.0 Web public)

> **Sécurité** : ne partage et ne commite **jamais** de Client Secret. Une PWA statique utilise uniquement le **Client ID public** avec le scope minimal `https://www.googleapis.com/auth/drive.file`.

1. Va sur [Google Cloud Console](https://console.cloud.google.com/) et crée un nouveau projet (ex : `PulseFit`).
2. Active l'API : **API et services → Bibliothèque → Google Drive API → Activer**.
3. Configure l'écran de consentement OAuth (**Écran d’autorisation OAuth**) :
   - Type : **Externe** (en mode test, ajoute ton adresse Gmail dans « Utilisateurs tests »).
   - Scope à ajouter : `https://www.googleapis.com/auth/drive.file`.
4. Crée l'identifiant : **Identifiants → Créer des identifiants → ID client OAuth**.
   - Type d'application : **Application Web**.
   - **Origines JavaScript autorisées** :
     - `https://rc66chpy4m-oss.github.io`
     - `http://localhost:5173` *(pour tester en local)*
5. Copie l'ID généré (`xxxx.apps.googleusercontent.com`) :
   - Soit directement dans **PulseFit → Réglages → GOOGLE_CLIENT_ID** (sauvegardé dans ton navigateur),
   - Soit dans le fichier `src/config.ts` (`DEFAULT_GOOGLE_CLIENT_ID`).

---

## 3. Relier PulseFit à Apple Santé (Raccourci iOS en 3 blocs)

Sur ton iPhone, ouvre l'app **Raccourcis** et crée un raccourci nommé exactement **`LogSportSante`** *(modifiable dans PulseFit → Réglages)* :

1. **Obtenir un dictionnaire à partir de l’entrée** : `Entrée du raccourci`
   *(PulseFit envoie le JSON : `workoutType`, `startDate`, `durationMinutes`, `estimatedCalories`, `totalReps`, `notes`).*
2. **Calculer / Préparer les valeurs** : récupère `startDate`, `durationMinutes` (en minutes) et `estimatedCalories` (en kcal) depuis le dictionnaire avec l'action **Obtenir la valeur du dictionnaire**.
3. **Consigner un entraînement** *(app Santé)* :
   - Activité : `Entraînement fonctionnel`
   - Début : valeur `startDate`
   - Durée : valeur `durationMinutes` minutes
   - Énergie active : valeur `estimatedCalories` kcal

*(Optionnel — import inverse depuis Apple Santé vers PulseFit)* : crée un raccourci qui rassemble tes pas / FC repos / calories du jour en JSON et ouvre l'URL :
`https://rc66chpy4m-oss.github.io/pulsefit-pwa/?healthImport={"date":"2026-12-31","steps":8500,"restingHeartRate":60,"activeCalories":390}`
(ou colle simplement le JSON dans **Stats → Données Apple Santé → Importer / Coller**).
