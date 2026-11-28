# CaméléMots — Outil d'aide à la lecture par syllabes

**CaméléMots** fait partie de la suite d'applications éducatives [**Faunedamental**](https://faunedamental.fr/). Il accompagne les enfants, parents, enseignants et AESH dans l'apprentissage de la lecture (avec un soin particulier pour les élèves DYS) sur **Web**, **Windows (`.exe`)**, **Android** et **Extension Chrome**, à partir d'une base de code partagée (`web/`).

## Accès à l'application

- **Portail Faunedamental :** [faunedamental.fr/camelemots](https://faunedamental.fr/camelemots/)
- **Application Web (Cloudflare) :** [camelemots.faunedamental.fr](https://camelemots.faunedamental.fr/)

## Fonctionnalités et modèle Freemium

- **Gratuit (sans compte requis) :**
  - Découpage automatique **par syllabes** en couleurs alternées.
  - Lettres muettes grisées et repérage des liaisons (`‿`).
  - Polices lisibles sans sérif (*Lexend*, *Verdana*, *Arial*), taille réglable jusqu'à `56 px`, menu pliable et mode lecture épuré.
- **Pass Éducatif Pro (`2,95 € / mois` ou `29,95 € / an`, -15 %) :**
  - Découpage **par phrases** en couleurs alternées.
  - Polices adaptées supplémentaires (*Andika*, *Atkinson Hyperlegible*, polices avec sérif), palette complète des **7 couleurs**, espacement très aéré et fond papier sépia.
  - **Impression et export PDF** des textes adaptés.
  - **Bibliothèque Cloud** synchronisée entre vos appareils.
  - **Un seul compte Google et un seul abonnement** valables sur **CaméléMots**, **Calculosore**, **Léoparle** et toutes les applications Faunedamental (avec grâce hors-ligne de 7 jours).

## Arborescence

```text
├── web/                    ← Application Web partagée (site, Electron, Capacitor)
│   ├── index.html
│   ├── manifest.json
│   ├── css/style.css
│   ├── js/
│   │   ├── config.js       ← Configuration publique Supabase / URLs
│   │   ├── engine.js       ← Moteur de syllabation, muettes et liaisons
│   │   ├── auth.js         ← Compte Google, statut Pro & bibliothèque cloud
│   │   └── app.js          ← Interface et réglages d'accessibilité
│   └── assets/             ← Logo et icônes
├── desktop/                ← Wrapper Windows (.exe via Electron)
├── mobile/                 ← Cible Android (Capacitor)
├── extension/              ← Extension Chrome autonome (Manifest V3)
├── wrangler.jsonc          ← Configuration de déploiement Cloudflare Workers
├── capacitor.config.json   ← Configuration mobile Capacitor
└── package.json            ← Scripts de build desktop & mobile
```

## Tester en local et déployer

- **Test rapide :** ouvrez directement `web/index.html` dans votre navigateur (ou lancez un petit serveur statique sur `web/`).
- **Déploiement Web (Cloudflare) :** le fichier `wrangler.jsonc` est configuré pour publier automatiquement le dossier `./web` sur **Cloudflare Workers** à chaque `git push` sur `main`.

## Contact

Questions, retours d'enseignants ou demandes d'améliorations : **faunedamental@gmail.com** — [faunedamental.fr](https://faunedamental.fr/)
