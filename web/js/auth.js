// auth.js — Gestionnaire unifié Authentification (Google OAuth2 / Email), Abonnement Pro & Bibliothèque Cloud
(function (global) {
    'use strict';

    const SUB_CACHE_KEY = 'camelemots_sub_cache_v1';
    const DEMO_STATE_KEY = 'camelemots_demo_auth_v1';
    const DEMO_TEXTS_KEY = 'camelemots_demo_cloud_texts_v1';

    const config = global.CameleMotsConfig;
    let supabaseClient = null;
    const listeners = new Set();

    function detectPlatform() {
        if (global.cameleMotsDesktop) return 'desktop';
        if (
            global.Capacitor &&
            typeof global.Capacitor.isNativePlatform === 'function' &&
            global.Capacitor.isNativePlatform()
        ) {
            return 'android';
        }
        return 'web';
    }

    const platform = detectPlatform();

    const authState = {
        platform,
        isConfigured: Boolean(config && config.isConfigured()),
        isLoading: true,
        user: null, // { id, email, name, avatarUrl }
        subscription: {
            isPro: false,
            plan: 'free',
            status: 'inactive',
            provider: 'stripe',
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
            fromOfflineCache: false
        },
        demoMode: !(config && config.isConfigured())
    };

    function notify() {
        const snapshot = getState();
        listeners.forEach((cb) => {
            try {
                cb(snapshot);
            } catch (err) {
                console.error('Auth listener error:', err);
            }
        });
    }

    function getState() {
        return {
            ...authState,
            user: authState.user ? { ...authState.user } : null,
            subscription: { ...authState.subscription }
        };
    }

    function subscribe(cb) {
        listeners.add(cb);
        return () => listeners.delete(cb);
    }

    function readSubCache(userId) {
        try {
            const raw = localStorage.getItem(SUB_CACHE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed.userId !== userId) return null;

            const graceMs = (config.OFFLINE_GRACE_DAYS || 7) * 24 * 60 * 60 * 1000;
            if (Date.now() - parsed.cachedAt > graceMs) return null;

            if (parsed.currentPeriodEnd && new Date(parsed.currentPeriodEnd) <= new Date()) {
                return null;
            }
            return parsed;
        } catch {
            return null;
        }
    }

    function writeSubCache(userId, sub) {
        try {
            localStorage.setItem(
                SUB_CACHE_KEY,
                JSON.stringify({
                    userId,
                    isPro: sub.isPro,
                    plan: sub.plan,
                    status: sub.status,
                    provider: sub.provider,
                    currentPeriodEnd: sub.currentPeriodEnd,
                    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
                    cachedAt: Date.now()
                })
            );
        } catch {
            // Ignorer si stockage indisponible
        }
    }

    function clearSubCache() {
        try {
            localStorage.removeItem(SUB_CACHE_KEY);
        } catch {
            // Ignorer
        }
    }

    function mapSupabaseUser(sbUser) {
        if (!sbUser) return null;
        const meta = sbUser.user_metadata || {};
        return {
            id: sbUser.id,
            email: sbUser.email || '',
            name: meta.full_name || meta.name || (sbUser.email ? sbUser.email.split('@')[0] : 'Utilisateur'),
            avatarUrl: meta.avatar_url || meta.picture || ''
        };
    }

    function computeIsPro(row) {
        if (!row) return false;
        const activeStatus = row.status === 'active' || row.status === 'trialing';
        if (!activeStatus) return false;
        if (row.current_period_end) {
            return new Date(row.current_period_end) > new Date();
        }
        return true;
    }

    async function refreshSubscription() {
        if (authState.demoMode) {
            loadDemoState();
            notify();
            return authState.subscription;
        }

        if (!supabaseClient || !authState.user) {
            authState.subscription = {
                isPro: false,
                plan: 'free',
                status: 'inactive',
                provider: 'stripe',
                currentPeriodEnd: null,
                cancelAtPeriodEnd: false,
                fromOfflineCache: false
            };
            notify();
            return authState.subscription;
        }

        try {
            const { data, error } = await supabaseClient
                .from('subscriptions')
                .select('plan, status, provider, current_period_end, cancel_at_period_end')
                .eq('user_id', authState.user.id)
                .maybeSingle();

            if (error) throw error;

            const isPro = computeIsPro(data);
            authState.subscription = {
                isPro,
                plan: data?.plan || 'free',
                status: data?.status || 'inactive',
                provider: data?.provider || 'stripe',
                currentPeriodEnd: data?.current_period_end || null,
                cancelAtPeriodEnd: Boolean(data?.cancel_at_period_end),
                fromOfflineCache: false
            };

            writeSubCache(authState.user.id, authState.subscription);
        } catch (err) {
            // Mode hors-ligne : vérifier le cache signé par période de grâce
            const cached = readSubCache(authState.user.id);
            if (cached) {
                authState.subscription = {
                    isPro: cached.isPro,
                    plan: cached.plan,
                    status: cached.status,
                    provider: cached.provider,
                    currentPeriodEnd: cached.currentPeriodEnd,
                    cancelAtPeriodEnd: cached.cancelAtPeriodEnd,
                    fromOfflineCache: true
                };
            } else {
                console.warn('Impossible de vérifier l’abonnement en ligne :', err);
            }
        }

        notify();
        return authState.subscription;
    }

    async function handleOAuthCallbackUrl(callbackUrl) {
        if (!supabaseClient || !callbackUrl) return;
        try {
            const url = new URL(callbackUrl);
            const code = url.searchParams.get('code');
            if (code) {
                await supabaseClient.auth.exchangeCodeForSession(code);
                return;
            }
            const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
            const accessToken = hashParams.get('access_token');
            const refreshToken = hashParams.get('refresh_token');
            if (accessToken && refreshToken) {
                await supabaseClient.auth.setSession({
                    access_token: accessToken,
                    refresh_token: refreshToken
                });
            }
        } catch (err) {
            console.error('Erreur lors du retour OAuth2 :', err);
        }
    }

    function openExternalUrl(url) {
        if (platform === 'desktop' && global.cameleMotsDesktop?.openExternal) {
            global.cameleMotsDesktop.openExternal(url);
            return;
        }
        if (platform === 'android' && global.Capacitor?.Plugins?.Browser?.open) {
            global.Capacitor.Plugins.Browser.open({ url });
            return;
        }
        global.location.href = url;
    }

    async function signInWithGoogle() {
        if (authState.demoMode) {
            setDemoAccount({ signedIn: true, isPro: authState.subscription.isPro });
            return { ok: true, demo: true };
        }
        if (!supabaseClient) {
            return { ok: false, error: 'SDK Supabase indisponible (vérifiez votre connexion internet).' };
        }

        const redirectTo =
            platform === 'desktop'
                ? config.OAUTH_REDIRECTS.desktop
                : platform === 'android'
                  ? config.OAUTH_REDIRECTS.android
                  : `${global.location.origin}${global.location.pathname}`;

        const useExternalBrowser = platform === 'desktop' || platform === 'android';

        const { data, error } = await supabaseClient.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo,
                skipBrowserRedirect: useExternalBrowser,
                queryParams: {
                    prompt: 'select_account'
                }
            }
        });

        if (error) {
            return { ok: false, error: error.message };
        }

        if (useExternalBrowser && data?.url) {
            openExternalUrl(data.url);
        }

        return { ok: true };
    }

    async function signInWithMagicLink(email) {
        const cleaned = (email || '').trim();
        if (!cleaned || !cleaned.includes('@')) {
            return { ok: false, error: 'Veuillez entrer une adresse e-mail valide.' };
        }

        if (authState.demoMode) {
            setDemoAccount({ signedIn: true, email: cleaned, isPro: authState.subscription.isPro });
            return { ok: true, demo: true, message: 'Connecté en mode aperçu local.' };
        }
        if (!supabaseClient) {
            return { ok: false, error: 'SDK Supabase indisponible.' };
        }

        const redirectTo =
            platform === 'desktop'
                ? config.OAUTH_REDIRECTS.desktop
                : platform === 'android'
                  ? config.OAUTH_REDIRECTS.android
                  : `${global.location.origin}${global.location.pathname}`;

        const { error } = await supabaseClient.auth.signInWithOtp({
            email: cleaned,
            options: { emailRedirectTo: redirectTo }
        });

        if (error) return { ok: false, error: error.message };
        return {
            ok: true,
            message: 'Lien de connexion envoyé ! Vérifiez votre boîte e-mail.'
        };
    }

    async function signOut() {
        if (authState.demoMode) {
            setDemoAccount({ signedIn: false, isPro: false });
            return;
        }
        if (supabaseClient) {
            await supabaseClient.auth.signOut();
        }
        clearSubCache();
        authState.user = null;
        authState.subscription = {
            isPro: false,
            plan: 'free',
            status: 'inactive',
            provider: 'stripe',
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
            fromOfflineCache: false
        };
        notify();
    }

    async function startCheckout(billingPeriod = 'monthly') {
        if (authState.demoMode) {
            setDemoAccount({ signedIn: true, isPro: true, plan: billingPeriod === 'yearly' ? 'pro_yearly' : 'pro_monthly' });
            return { ok: true, demo: true };
        }

        if (!authState.user || !supabaseClient) {
            return { ok: false, error: 'Veuillez d’abord vous connecter.' };
        }

        // Sur Android distribué via le Google Play Store, Google impose Google Play Billing (ex: via RevenueCat)
        if (platform === 'android' && global.CameleMotsPlayBilling?.purchase) {
            try {
                await global.CameleMotsPlayBilling.purchase(billingPeriod, authState.user.id);
                await refreshSubscription();
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err?.message || 'Achat Google Play annulé.' };
            }
        }

        const { data, error } = await supabaseClient.functions.invoke('create-checkout-session', {
            body: {
                billingPeriod,
                returnUrl:
                    platform === 'web'
                        ? `${global.location.origin}${global.location.pathname}`
                        : config.APP_PUBLIC_URL
            }
        });

        if (error || !data?.url) {
            return { ok: false, error: data?.error || error?.message || 'Impossible de lancer le paiement.' };
        }

        openExternalUrl(data.url);
        return { ok: true };
    }

    async function openBillingPortal() {
        if (authState.demoMode) {
            return {
                ok: false,
                error: 'En mode aperçu local, utilisez le bouton « Simuler Gratuit / Pro » ci-dessous.'
            };
        }
        if (!authState.user || !supabaseClient) {
            return { ok: false, error: 'Veuillez d’abord vous connecter.' };
        }

        const { data, error } = await supabaseClient.functions.invoke('create-portal-session', {
            body: {
                returnUrl:
                    platform === 'web'
                        ? `${global.location.origin}${global.location.pathname}`
                        : config.APP_PUBLIC_URL
            }
        });

        if (error || !data?.url) {
            return {
                ok: false,
                error: data?.error || error?.message || 'Impossible d’ouvrir le portail de gestion.'
            };
        }

        openExternalUrl(data.url);
        return { ok: true };
    }

    // ==================== Bibliothèque Cloud (Pro) ====================
    async function listSavedTexts() {
        if (!authState.subscription.isPro) return [];

        if (authState.demoMode) {
            try {
                return JSON.parse(localStorage.getItem(DEMO_TEXTS_KEY) || '[]');
            } catch {
                return [];
            }
        }

        if (!supabaseClient || !authState.user) return [];

        const { data, error } = await supabaseClient
            .from('saved_texts')
            .select('id, title, content, reading_mode, updated_at')
            .order('updated_at', { ascending: false })
            .limit(50);

        if (error) {
            console.error('Erreur chargement bibliothèque cloud :', error);
            return [];
        }
        return data || [];
    }

    async function saveCloudText({ title, content, readingMode = 'syllables' }) {
        if (!authState.subscription.isPro) {
            return { ok: false, error: 'La sauvegarde cloud est réservée à CaméléMots Pro.' };
        }

        const cleanTitle = (title || '').trim() || 'Texte sans titre';
        const cleanContent = (content || '').trim();
        if (!cleanContent) {
            return { ok: false, error: 'Le texte est vide.' };
        }

        if (authState.demoMode) {
            const list = await listSavedTexts();
            const entry = {
                id: 'demo-' + Date.now(),
                title: cleanTitle,
                content: cleanContent,
                reading_mode: readingMode,
                updated_at: new Date().toISOString()
            };
            list.unshift(entry);
            localStorage.setItem(DEMO_TEXTS_KEY, JSON.stringify(list.slice(0, 50)));
            return { ok: true, data: entry };
        }

        if (!supabaseClient || !authState.user) {
            return { ok: false, error: 'Connexion requise.' };
        }

        const { data, error } = await supabaseClient
            .from('saved_texts')
            .insert({
                user_id: authState.user.id,
                title: cleanTitle,
                content: cleanContent,
                reading_mode: readingMode
            })
            .select()
            .single();

        if (error) return { ok: false, error: error.message };
        return { ok: true, data };
    }

    async function deleteCloudText(id) {
        if (authState.demoMode) {
            const list = (await listSavedTexts()).filter((item) => item.id !== id);
            localStorage.setItem(DEMO_TEXTS_KEY, JSON.stringify(list));
            return { ok: true };
        }
        if (!supabaseClient || !authState.user) return { ok: false };

        const { error } = await supabaseClient.from('saved_texts').delete().eq('id', id);
        return { ok: !error, error: error?.message };
    }

    // ==================== Mode Aperçu Local (Démo avant configuration Supabase) ====================
    function loadDemoState() {
        try {
            const raw = localStorage.getItem(DEMO_STATE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            authState.user = parsed.signedIn
                ? {
                      id: 'demo-user',
                      email: parsed.email || 'enseignant@exemple.fr',
                      name: parsed.name || 'Compte Aperçu',
                      avatarUrl: ''
                  }
                : null;
            authState.subscription = {
                isPro: Boolean(parsed.isPro),
                plan: parsed.isPro ? parsed.plan || 'pro_monthly' : 'free',
                status: parsed.isPro ? 'active' : 'inactive',
                provider: 'stripe',
                currentPeriodEnd: parsed.isPro
                    ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
                    : null,
                cancelAtPeriodEnd: false,
                fromOfflineCache: false
            };
        } catch {
            // Ignorer
        }
    }

    function setDemoAccount({ signedIn, email, isPro, plan }) {
        const next = {
            signedIn: signedIn !== undefined ? signedIn : Boolean(authState.user),
            email: email || authState.user?.email || 'enseignant@exemple.fr',
            name: 'Compte Aperçu',
            isPro: isPro !== undefined ? isPro : authState.subscription.isPro,
            plan: plan || authState.subscription.plan || 'pro_monthly'
        };
        try {
            localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(next));
        } catch {
            // Ignorer
        }
        loadDemoState();
        notify();
    }

    function toggleDemoPro() {
        if (!authState.demoMode) return;
        const nextPro = !authState.subscription.isPro;
        setDemoAccount({ signedIn: true, isPro: nextPro });
    }

    // ==================== Initialisation ====================
    async function init() {
        if (authState.demoMode) {
            loadDemoState();
            authState.isLoading = false;
            notify();
            return;
        }

        if (!global.supabase || typeof global.supabase.createClient !== 'function') {
            console.warn('SDK Supabase non chargé (hors-ligne ?). Bascule en mode local.');
            authState.demoMode = true;
            loadDemoState();
            authState.isLoading = false;
            notify();
            return;
        }

        supabaseClient = global.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: platform === 'web',
                flowType: 'pkce'
            }
        });

        // Écouter les retours OAuth2 natifs (Electron Windows & Capacitor Android)
        if (platform === 'desktop' && global.cameleMotsDesktop?.onAuthCallback) {
            global.cameleMotsDesktop.onAuthCallback((url) => handleOAuthCallbackUrl(url));
        }
        if (platform === 'android' && global.Capacitor?.Plugins?.App?.addListener) {
            global.Capacitor.Plugins.App.addListener('appUrlOpen', async ({ url }) => {
                if (url && url.startsWith('com.camelemots.app://')) {
                    await handleOAuthCallbackUrl(url);
                    if (global.Capacitor?.Plugins?.Browser?.close) {
                        global.Capacitor.Plugins.Browser.close().catch(() => {});
                    }
                }
            });
        }

        supabaseClient.auth.onAuthStateChange(async (_event, session) => {
            authState.user = mapSupabaseUser(session?.user || null);
            await refreshSubscription();
        });

        const { data } = await supabaseClient.auth.getSession();
        authState.user = mapSupabaseUser(data?.session?.user || null);
        await refreshSubscription();

        // Actualiser le statut quand l'utilisateur revient après un paiement Stripe
        global.addEventListener('focus', () => {
            if (authState.user) {
                refreshSubscription();
            }
        });

        authState.isLoading = false;
        notify();
    }

    global.CameleMotsAuth = {
        init,
        getState,
        subscribe,
        signInWithGoogle,
        signInWithMagicLink,
        signOut,
        refreshSubscription,
        startCheckout,
        openBillingPortal,
        listSavedTexts,
        saveCloudText,
        deleteCloudText,
        toggleDemoPro
    };
})(window);
