# CaméléMots 🦎 — Outil d'aide à la lecture multiplateforme

**CaméléMots** accompagne les enfants, parents, enseignants et AESH dans l'apprentissage de la lecture sur **Web**, **Windows (`.exe`)**, **Android (Google Play Store)** et **Extension Chrome**, à partir d'une base de code partagée.

---

## 📁 Arborescence du projet

```text
Lecture par syllabes/
├── README.md                              ← Guide général du projet
├── package.json                           ← Scripts de build Windows (.exe) & Android (Capacitor)
├── capacitor.config.json                  ← Configuration Android (pointe vers web/)
├── web/                                   ← CODE PARTAGÉ (Web + Windows .exe + Android)
│   ├── index.html                         ← Interface principale + modales Compte & Cloud
│   ├── manifest.json                      ← Métadonnées d'application
│   ├── css/style.css                      ← Styles, menu pliable, modales & impression PDF
│   ├── js/
│   │   ├── config.js                      ← Clés Supabase / Stripe (mode aperçu local intégré)
│   │   ├── engine.js                      ← Moteur de découpage (syllabes, phrases, muettes, liaisons)
│   │   ├── auth.js                        ← Google OAuth2, vérification abonnement Pro & Cloud
│   │   └── app.js                         ← Contrôleur UI + gestion Freemium / Pro
│   └── assets/                            ← Logo et icônes
├── desktop/                               ← Wrapper Windows (.exe via Electron)
│   ├── main.js                            ← Fenêtre native, protocole camelemots://
│   └── preload.js                         ← Pont sécurisé Electron ↔ web/
├── mobile/                                ← Projet Android généré par Capacitor (Play Store .aab)
├── backend/                               ← Backend sécurisé Supabase + Stripe
│   └── supabase/
│       ├── migrations/001_init.sql        ← Tables profiles, subscriptions, saved_texts + RLS
│       └── functions/
│           ├── create-checkout-session/   ← Création de session Stripe Checkout
│           ├── create-portal-session/     ← Portail client Stripe (factures / annulation)
│           └── stripe-webhook/            ← Vérification serveur & mise à jour de l'abonnement
├── extension/                             ← Extension Chrome autonome (Manifest V3)
├── assets/                                ← Logos HD sources
├── docs/
│   ├── DEPLOIEMENT_ANDROID_WINDOWS.md     ← Guide complet Supabase, Stripe, .exe et Play Store
│   └── post_linkedin.txt                  ← Post de présentation
└── archives/                              ← Anciens exports (.zip) et scripts
```

---

## ✨ Modèle Freemium intégré

- **Gratuit (sans compte requis)** : découpage **par syllabes** (lettres muettes grisées + liaisons `‿`), mode normal, polices **Sans sérif** (*Lexend, Verdana, Arial*), taille jusqu'à `56 px`, menu pliable et mode lecture seul.
- **CaméléMots Pro (compte synchronisé Windows & Android)** : découpage **par phrases**, polices **Avec sérif** + **Andika** & **Atkinson Hyperlegible**, palette complète des **7 couleurs**, espacement très aéré & fond sépia, **Impression / Export PDF**, et **Bibliothèque Cloud** synchronisée entre vos appareils.

---

## 🚀 Tester immédiatement (sans installation)

Double-cliquez sur **`web/index.html`** : l'application démarre en **mode aperçu local** tant que vos clés Supabase ne sont pas renseignées dans `web/js/config.js`. Cliquez sur **Connexion** en haut à droite pour tester le passage entre **Gratuit** et **Pro** en un clic.

Pour activer **Google OAuth2**, **Stripe**, compiler le **`.exe` Windows** et publier sur le **Google Play Store**, suivez le guide complet : [docs/DEPLOIEMENT_ANDROID_WINDOWS.md](docs/DEPLOIEMENT_ANDROID_WINDOWS.md).
