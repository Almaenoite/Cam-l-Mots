// config.js — Configuration Supabase & Stripe pour CaméléMots (Web, Windows .exe, Android Play Store)
// Remplacez les valeurs ci-dessous par celles de votre projet Supabase (voir docs/DEPLOIEMENT_ANDROID_WINDOWS.md).
// Tant que les clés ne sont pas renseignées, l'application fonctionne en mode démo local sans erreur.
(function (global) {
    'use strict';

    const CONFIG = {
        SUPABASE_URL: 'https://mpolvlyenxmxazkjrhlu.supabase.co',
        SUPABASE_ANON_KEY: 'sb_publishable_6eNww4iNxFAnjYL2hXmzFg_c4NISJL0',

        // URL publique de votre app web (utilisée pour le retour Stripe Checkout / Portail Client)
        APP_PUBLIC_URL: 'https://camelemots.faunedamental.fr/',

        // Schémas de redirection OAuth2 (Google) par plateforme
        OAUTH_REDIRECTS: {
            desktop: 'camelemots://auth-callback',
            android: 'fr.faunedamental.camelemots://auth-callback'
        },

        // Libellés tarifaires affichés dans la fenêtre d'abonnement (les vrais prix sont dans Stripe)
        PRICING: {
            monthlyLabel: '2,95 € / mois',
            yearlyLabel: '29,95 € / an',
            yearlySavings: 'Économisez 15 %'
        },

        // Durée de grâce hors-ligne (en jours) pour les abonnés Pro sans connexion en classe
        OFFLINE_GRACE_DAYS: 7,

        isConfigured() {
            return (
                Boolean(this.SUPABASE_URL) &&
                Boolean(this.SUPABASE_ANON_KEY) &&
                !this.SUPABASE_URL.includes('VOTRE-PROJET') &&
                !this.SUPABASE_ANON_KEY.includes('VOTRE_CLE')
            );
        }
    };

    global.CameleMotsConfig = CONFIG;
})(window);
