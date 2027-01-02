# Guide de configuration rapide — PulseFit PWA

Ce guide explique comment activer GitHub Pages, la synchronisation Google Drive et le pont Apple Santé sur iPhone, et comment installer l'application iOS (`.ipa`).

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

**Envoi automatique** : PulseFit lance ce raccourci tout seul à la fin de chaque séance (désactivable dans **Réglages → Pont Apple Santé**). Ajoute l'action **Ouvrir l'app → PulseFit** à la toute fin du raccourci pour revenir tout seul dans l'application.

*(Optionnel — import inverse depuis Apple Santé vers PulseFit)* : crée un raccourci qui rassemble tes pas / FC repos / calories du jour en JSON et ouvre l'URL :
`https://rc66chpy4m-oss.github.io/pulsefit-pwa/?healthImport={"date":"2026-12-31","steps":8500,"restingHeartRate":60,"activeCalories":390}`
(ou colle simplement le JSON dans **Stats → Données Apple Santé → Importer / Coller**).

---

## 4. Installer l'application iOS (`PulseFit-unsigned.ipa`)

Le fichier est compilé automatiquement sur un Mac de GitHub à chaque `push` sur `main` (workflow `.github/workflows/build-ios-ipa.yml`). Il n'est **pas signé** : un iPhone ne l'accepte qu'après signature.

### Le télécharger

- **Artifact** : onglet [Actions](https://github.com/rc66chpy4m-oss/pulsefit-pwa/actions/workflows/build-ios-ipa.yml) → dernier build vert → **Artifacts** → `PulseFit-unsigned-ipa`. Il faut être connecté à GitHub ; le fichier arrive dans un `.zip` à décompresser.
- **Lien direct** (sans connexion, aussi depuis l'iPhone) : **Actions → Build iOS IPA → Run workflow**, coche **« Publier aussi une GitHub Release »**, puis ouvre [Releases](https://github.com/rc66chpy4m-oss/pulsefit-pwa/releases). Un tag `v1.3.0` poussé sur le dépôt fait la même chose.

### Le signer et l'installer depuis Windows

1. Installe [Sideloadly](https://sideloadly.io) (ou AltStore), et iTunes dans la version qu'il demande.
2. Branche l'iPhone, glisse `PulseFit-unsigned.ipa` dans Sideloadly, indique ton identifiant Apple, puis **Start**.
3. Sur l'iPhone : **Réglages → Général → VPN et gestion de l'appareil** → fais confiance à ton identifiant.
4. Active **Réglages → Confidentialité et sécurité → Mode développeur** (iOS 16 et plus), puis redémarre.

> Avec un compte Apple gratuit, la signature dure **7 jours** : resigne l'app avant la fin, **sans la supprimer**, pour garder tes données.

### Ce qui change par rapport à la version Safari

- **Données séparées** : l'app ne voit pas les données de la version Safari. Transfère-les une fois avec **Réglages → Exporter JSON** dans Safari, puis **Importer JSON** dans l'app.
- **Google Drive indisponible** : Google bloque sa connexion dans les apps installées. Tes données sont enregistrées sur l'iPhone, avec une copie dans les fichiers de l'app. Sauvegarde-les de temps en temps avec **Exporter JSON**.
- **Apple Santé** fonctionne avec le raccourci `LogSportSante`, lancé tout seul à la fin de chaque séance. Pour l'import inverse, ton raccourci doit ouvrir `pulsefit://?healthImport=…` au lieu de l'adresse web.

---

## 5. Coach caméra IA

- **Toute la séance** : **Aujourd'hui → Lancer l'entraînement en mode Caméra IA**. Chaque série se valide toute seule (objectif atteint, ou 4 secondes immobile), puis le repos et la série suivante s'enchaînent. **Quitter caméra / Mode manuel** continue la même séance au doigt.
- **Un seul exercice** : **Compter à la caméra IA**, disponible sur les 196 exercices. Hors séance : **Caméra libre** et **Objectif du jour**, ou **Stats → Test Max avec la caméra IA**.
- **Pompes** : pose l'iPhone au sol devant toi ou de profil, incliné vers toi. La tête et les épaules suffisent. Pareil pour tirer, pousser et les exercices de bras, à 1 ou 2 m.
- **Jambes** : à environ 2 m, avec épaules, hanches et genoux visibles.
- **Planche** : iPhone au sol, de profil ou de trois quarts, avec épaules et avant-bras visibles. Après le 3, 2, 1, le chrono ne tourne que si tu restes décollé du sol : sinon il se coupe aussitôt et affiche **« Posé au sol — chrono en pause »**. Remets-toi en place, il repart tout seul.
- **Ce qui est dessiné est ce qui est vu** : un membre caché, flou ou hors de l'image n'est ni dessiné, ni utilisé pour compter.
- La **jauge de 0 à 100 %** montre ce que la caméra lit : une répétition compte quand elle dépasse le trait, puis revient au départ. Une demi-répétition ne compte pas, et un message dit quoi corriger.
- **Sensibilité** : **Strict** par défaut. **Tolérant** demande un peu moins d'amplitude : garde-le pour dépanner, quand l'iPhone ne peut pas être mieux placé.
- L'analyse se fait entièrement sur l'appareil : aucune image n'est enregistrée ni envoyée. Dans la version web, le modèle (environ 16 Mo) se télécharge à la première utilisation puis marche hors-ligne ; l'app iOS le contient déjà.
