// app.js — Contrôleur de l'interface CaméléMots (Web, Windows .exe, Android Play Store)
(function () {
    'use strict';

    const STORAGE_KEY = 'camelemots_web_state_v1';
    const PRIMARY_COLOR = '#2C3E50';
    const FREE_ACCENT_COLOR = '#E67E22';

    const FONT_CATALOG = {
        sans: [
            { id: 'lexend', label: 'Lexend (Lecture fluide)', css: "'Lexend', Verdana, sans-serif", pro: false },
            { id: 'verdana', label: 'Verdana (Classique)', css: 'Verdana, Geneva, sans-serif', pro: false },
            { id: 'arial', label: 'Arial (Simple)', css: 'Arial, Helvetica, sans-serif', pro: false },
            { id: 'andika', label: 'Andika (Écriture scolaire)', css: "'Andika', 'Comic Sans MS', sans-serif", pro: true },
            { id: 'atkinson', label: 'Atkinson Hyperlegible', css: "'Atkinson Hyperlegible', Tahoma, sans-serif", pro: true }
        ],
        serif: [
            { id: 'georgia', label: 'Georgia (Confort écran)', css: 'Georgia, serif', pro: true },
            { id: 'merriweather', label: 'Merriweather (Chaleureuse)', css: "'Merriweather', Georgia, serif", pro: true },
            { id: 'lora', label: 'Lora (Livre jeunesse)', css: "'Lora', Georgia, serif", pro: true },
            { id: 'times', label: 'Times New Roman (Classique)', css: "'Times New Roman', Times, serif", pro: true }
        ]
    };

    const SAMPLE_TEXTS = [
        `Le petit caméléon curieux

Dans un grand arbre près du jardin, un petit caméléon observe les enfants qui apprennent à lire. Chaque matin, il change doucement de couleur (du bleu au vert, puis à l'orange) pour saluer ses amis.

Les oiseaux chantent dans les branches, les pommes mûrissent au soleil, et le hibou se repose en silence. Quelle belle histoire à découvrir ensemble !`,

        `La promenade en forêt

Hier après-midi, les élèves ont marché sur un sentier recouvert de feuilles dorées. Ils ont aperçu un écureuil agile, trois champignons cachés sous la mousse et un ruisseau très clair.

Quand le vent souffle doucement, on entend les arbres murmurer. Chacun prend son temps : on respire à chaque virgule, puis on s'arrête au point.`
    ];

    const DEFAULT_STATE = {
        text: SAMPLE_TEXTS[0],
        mode: 'syllables', // 'syllables' | 'segments' | 'none'
        fontCategory: 'sans', // 'sans' | 'serif'
        fontId: 'lexend',
        lastSansFont: 'lexend',
        lastSerifFont: 'georgia',
        fontSize: 26,
        accentColor: FREE_ACCENT_COLOR,
        showSilentLetters: true,
        showLiaisons: true,
        spacing: 'relaxed', // 'normal' | 'relaxed' | 'wide'
        paper: 'cream', // 'white' | 'cream' | 'sepia'
        focusMode: false,
        menuOpen: true
    };

    let state = loadState();
    let sampleIndex = 0;
    let authSnapshot = window.CameleMotsAuth ? window.CameleMotsAuth.getState() : { subscription: { isPro: false } };

    // Références DOM
    const dom = {
        toolbarMenu: document.getElementById('toolbarMenu'),
        toggleMenuBtn: document.getElementById('toggleMenuBtn'),
        toggleMenuLabel: document.getElementById('toggleMenuLabel'),
        workspace: document.getElementById('workspace'),
        sourceText: document.getElementById('sourceText'),
        readingSheet: document.getElementById('readingSheet'),
        readingOutput: document.getElementById('readingOutput'),
        emptyState: document.getElementById('emptyState'),
        readerMeta: document.getElementById('readerMeta'),
        readingLegend: document.getElementById('readingLegend'),
        textStats: document.getElementById('textStats'),

        modeButtons: document.querySelectorAll('[data-mode]'),
        fontCategoryButtons: document.querySelectorAll('[data-font-category]'),
        fontSelect: document.getElementById('fontSelect'),

        fontSizeDown: document.getElementById('fontSizeDown'),
        fontSizeUp: document.getElementById('fontSizeUp'),
        fontSizeRange: document.getElementById('fontSizeRange'),
        fontSizeValue: document.getElementById('fontSizeValue'),

        colorGroup: document.getElementById('colorGroup'),
        colorDots: document.querySelectorAll('.color-dot'),

        syllableOptions: document.getElementById('syllableOptions'),
        toggleSilent: document.getElementById('toggleSilent'),
        toggleLiaisons: document.getElementById('toggleLiaisons'),

        spacingButtons: document.querySelectorAll('[data-spacing]'),
        paperDots: document.querySelectorAll('.paper-dot'),

        libraryBtn: document.getElementById('libraryBtn'),
        toggleFocusBtn: document.getElementById('toggleFocusBtn'),
        toggleFocusLabel: document.getElementById('toggleFocusLabel'),
        backToEditBtn: document.getElementById('backToEditBtn'),
        printBtn: document.getElementById('printBtn'),

        accountBtn: document.getElementById('accountBtn'),
        accountAvatar: document.getElementById('accountAvatar'),
        accountBtnLabel: document.getElementById('accountBtnLabel'),
        accountPlanPill: document.getElementById('accountPlanPill'),

        sampleBtn: document.getElementById('sampleBtn'),
        emptySampleBtn: document.getElementById('emptySampleBtn'),
        pasteBtn: document.getElementById('pasteBtn'),
        clearBtn: document.getElementById('clearBtn'),

        // Modale Compte & Abonnement
        accountModal: document.getElementById('accountModal'),
        upgradeContextMsg: document.getElementById('upgradeContextMsg'),
        demoBanner: document.getElementById('demoBanner'),
        toggleDemoProBtn: document.getElementById('toggleDemoProBtn'),
        authSignedOutView: document.getElementById('authSignedOutView'),
        authSignedInView: document.getElementById('authSignedInView'),
        googleSignInBtn: document.getElementById('googleSignInBtn'),
        magicLinkForm: document.getElementById('magicLinkForm'),
        magicLinkEmail: document.getElementById('magicLinkEmail'),
        userCardName: document.getElementById('userCardName'),
        userCardEmail: document.getElementById('userCardEmail'),
        userCardStatus: document.getElementById('userCardStatus'),
        refreshSubBtn: document.getElementById('refreshSubBtn'),
        manageBillingBtn: document.getElementById('manageBillingBtn'),
        signOutBtn: document.getElementById('signOutBtn'),
        authFeedback: document.getElementById('authFeedback'),
        proCtaRow: document.getElementById('proCtaRow'),
        checkoutMonthlyBtn: document.getElementById('checkoutMonthlyBtn'),
        checkoutYearlyBtn: document.getElementById('checkoutYearlyBtn'),

        // Modale Bibliothèque Cloud
        libraryModal: document.getElementById('libraryModal'),
        saveCloudTextForm: document.getElementById('saveCloudTextForm'),
        cloudTextTitle: document.getElementById('cloudTextTitle'),
        libraryFeedback: document.getElementById('libraryFeedback'),
        cloudTextList: document.getElementById('cloudTextList')
    };

    function isPro() {
        return Boolean(authSnapshot?.subscription?.isPro);
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { ...DEFAULT_STATE };
            const parsed = JSON.parse(raw);
            return { ...DEFAULT_STATE, ...parsed };
        } catch {
            return { ...DEFAULT_STATE };
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Ignorer si le stockage local est bloqué
        }
    }

    function getCurrentFont() {
        const list = FONT_CATALOG[state.fontCategory] || FONT_CATALOG.sans;
        return list.find((f) => f.id === state.fontId) || list[0];
    }

    /**
     * Si l'utilisateur repasse sur le plan Gratuit, on remet proprement les options Pro
     * sur leur équivalent Gratuit sans jamais perdre son texte.
     */
    function enforcePlanLimits() {
        if (isPro()) return false;
        let changed = false;

        if (state.mode === 'segments') {
            state.mode = 'syllables';
            changed = true;
        }
        if (state.fontCategory === 'serif') {
            state.fontCategory = 'sans';
            state.fontId = 'lexend';
            changed = true;
        } else {
            const currentFont = getCurrentFont();
            if (currentFont.pro) {
                state.fontId = 'lexend';
                changed = true;
            }
        }
        if (state.accentColor !== FREE_ACCENT_COLOR) {
            state.accentColor = FREE_ACCENT_COLOR;
            changed = true;
        }
        if (state.spacing === 'wide') {
            state.spacing = 'relaxed';
            changed = true;
        }
        if (state.paper === 'sepia') {
            state.paper = 'cream';
            changed = true;
        }

        return changed;
    }

    function requirePro(featureLabel) {
        if (isPro()) return true;
        openAccountModal(`La fonctionnalité « ${featureLabel} » est incluse dans CaméléMots Pro.`);
        return false;
    }

    function populateFontSelect() {
        const list = FONT_CATALOG[state.fontCategory] || FONT_CATALOG.sans;
        const proUser = isPro();
        dom.fontSelect.innerHTML = '';

        list.forEach((font) => {
            const opt = document.createElement('option');
            opt.value = font.id;
            opt.textContent = font.pro && !proUser ? `${font.label} · PRO` : font.label;
            dom.fontSelect.appendChild(opt);
        });

        const current = getCurrentFont();
        state.fontId = current.id;
        dom.fontSelect.value = current.id;
    }

    function updateStats() {
        const trimmed = state.text.trim();
        const words = trimmed ? trimmed.split(/\s+/).length : 0;
        const chars = state.text.length;
        const wordLabel = words > 1 ? 'mots' : 'mot';
        const charLabel = chars > 1 ? 'caractères' : 'caractère';
        dom.textStats.textContent = `${words} ${wordLabel} · ${chars} ${charLabel}`;
    }

    function updateLegend() {
        const c1 = PRIMARY_COLOR;
        const c2 = state.accentColor;

        if (state.mode === 'syllables') {
            const items = [
                `<span class="legend-item"><span class="legend-swatch" style="background:${c1}"></span><span class="legend-sample" style="color:${c1}">Syl</span><span class="legend-sample" style="color:${c2}">la</span><span class="legend-sample" style="color:${c1}">bes</span> alternées</span>`
            ];
            if (state.showSilentLetters) {
                items.push(
                    `<span class="legend-item"><span class="legend-swatch" style="background:#A8B0B8"></span>Lettres muettes en gris</span>`
                );
            }
            if (state.showLiaisons) {
                items.push(
                    `<span class="legend-item"><strong style="color:#94A3B8">‿</strong> Liaison sonore</span>`
                );
            }
            dom.readingLegend.innerHTML = items.join('');
        } else if (state.mode === 'segments') {
            dom.readingLegend.innerHTML = `
                <span class="legend-item"><span class="legend-swatch" style="background:${c1}"></span>1<sup>er</sup> groupe de souffle</span>
                <span class="legend-item"><span class="legend-swatch" style="background:${c2}"></span>2<sup>e</sup> groupe (changement à chaque ponctuation)</span>
            `;
        } else {
            dom.readingLegend.innerHTML = `
                <span class="legend-item">Affichage sans découpage couleur — seule la mise en forme (police, taille, espacement) est appliquée.</span>
            `;
        }
    }

    function applyAuthUI() {
        const pro = isPro();
        const user = authSnapshot?.user;
        const sub = authSnapshot?.subscription || {};

        document.body.classList.toggle('is-pro', pro);

        // Bouton Compte dans le header
        if (user) {
            dom.accountBtnLabel.textContent = user.name.split(' ')[0] || 'Compte';
            if (user.avatarUrl) {
                dom.accountAvatar.innerHTML = `<img src="${user.avatarUrl}" alt="">`;
            } else {
                dom.accountAvatar.textContent = (user.name || user.email || 'U').charAt(0).toUpperCase();
            }
            dom.accountPlanPill.hidden = !pro;
        } else {
            dom.accountBtnLabel.textContent = 'Connexion';
            dom.accountAvatar.textContent = '👤';
            dom.accountPlanPill.hidden = true;
        }

        // Indicateurs visuels Pro sur les pastilles couleur & papier
        dom.colorDots.forEach((dot) => {
            const locked = !pro && dot.dataset.color !== FREE_ACCENT_COLOR;
            dot.classList.toggle('pro-locked', locked);
        });
        dom.paperDots.forEach((dot) => {
            const locked = !pro && dot.dataset.paper === 'sepia';
            dot.classList.toggle('pro-locked', locked);
        });

        // Contenu de la modale Compte
        dom.demoBanner.hidden = !authSnapshot?.demoMode;
        if (authSnapshot?.demoMode) {
            dom.toggleDemoProBtn.textContent = pro ? 'Repasser en Gratuit (aperçu)' : 'Simuler un compte Pro';
        }

        dom.authSignedOutView.hidden = Boolean(user);
        dom.authSignedInView.hidden = !user;

        if (user) {
            dom.userCardName.textContent = user.name || 'Utilisateur';
            dom.userCardEmail.textContent = user.email || '';

            if (pro) {
                const dateText = sub.currentPeriodEnd
                    ? ` · jusqu'au ${new Date(sub.currentPeriodEnd).toLocaleDateString('fr-FR')}`
                    : '';
                const offlineNote = sub.fromOfflineCache ? ' (vérifié hors-ligne)' : '';
                dom.userCardStatus.textContent = `Abonné CaméléMots Pro${dateText}${offlineNote}`;
            } else {
                dom.userCardStatus.textContent = 'Formule Gratuite';
            }

            dom.manageBillingBtn.hidden = !pro || Boolean(authSnapshot?.demoMode);
        }

        dom.proCtaRow.hidden = pro;
    }

    function applyUIState() {
        document.documentElement.style.setProperty('--accent-color', state.accentColor);

        // Mode de découpage
        dom.modeButtons.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.mode === state.mode);
        });

        // Options spécifiques aux syllabes et couleurs
        dom.syllableOptions.classList.toggle('hidden-options', state.mode !== 'syllables');
        dom.colorGroup.classList.toggle('dimmed', state.mode === 'none');
        dom.toggleSilent.checked = state.showSilentLetters;
        dom.toggleLiaisons.checked = state.showLiaisons;

        // Catégorie de police
        dom.fontCategoryButtons.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.fontCategory === state.fontCategory);
        });
        populateFontSelect();

        // Taille du texte
        dom.fontSizeRange.value = String(state.fontSize);
        dom.fontSizeValue.textContent = `${state.fontSize} px`;
        dom.readingOutput.style.fontSize = `${state.fontSize}px`;

        // Police appliquée
        const font = getCurrentFont();
        dom.readingOutput.style.fontFamily = font.css;

        // Couleurs d'accent
        dom.colorDots.forEach((dot) => {
            dot.classList.toggle('active', dot.dataset.color === state.accentColor);
        });

        // Espacement & Fond papier
        dom.spacingButtons.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.spacing === state.spacing);
        });
        dom.paperDots.forEach((dot) => {
            dot.classList.toggle('active', dot.dataset.paper === state.paper);
        });

        dom.readingSheet.className = `reading-sheet paper-${state.paper} spacing-${state.spacing}`;

        // Menu déroulant pliable
        dom.toolbarMenu.classList.toggle('collapsed', !state.menuOpen);
        document.body.classList.toggle('menu-collapsed', !state.menuOpen);
        dom.toggleMenuBtn.setAttribute('aria-expanded', String(state.menuOpen));
        dom.toggleMenuLabel.textContent = state.menuOpen ? 'Masquer le menu' : 'Réglages';

        // Mode Lecture seul (Focus)
        dom.workspace.classList.toggle('focus-mode', state.focusMode);
        dom.toggleFocusBtn.classList.toggle('active', state.focusMode);
        dom.toggleFocusLabel.textContent = state.focusMode ? 'Afficher l’éditeur' : 'Mode lecture seul';
        dom.backToEditBtn.hidden = !state.focusMode;

        // Récapitulatif du lecteur
        const modeLabels = {
            syllables: 'Par syllabes',
            segments: 'Par phrases',
            none: 'Texte normal'
        };
        const categoryLabel = state.fontCategory === 'serif' ? 'Avec sérif' : 'Sans sérif';
        const shortFontName = font.label.split(' (')[0];
        dom.readerMeta.textContent = `${modeLabels[state.mode]} · ${shortFontName} (${categoryLabel}) · ${state.fontSize} px`;

        updateLegend();
        applyAuthUI();
    }

    function renderReading() {
        const hasText = state.text.trim().length > 0;
        dom.emptyState.hidden = hasText;
        dom.readingOutput.hidden = !hasText;

        if (hasText) {
            window.CameleMotsEngine.renderText(state.text, dom.readingOutput, {
                mode: state.mode,
                color1: PRIMARY_COLOR,
                color2: state.accentColor,
                showSilentLetters: state.showSilentLetters,
                showLiaisons: state.showLiaisons
            });
        } else {
            dom.readingOutput.innerHTML = '';
        }

        updateStats();
    }

    function syncAndSave(shouldReRender = true) {
        applyUIState();
        if (shouldReRender) {
            renderReading();
        }
        saveState();
    }

    function setFontSize(newSize) {
        const clamped = Math.max(16, Math.min(56, newSize));
        state.fontSize = clamped;
        syncAndSave(false);
    }

    function loadSampleText() {
        sampleIndex = (sampleIndex + 1) % SAMPLE_TEXTS.length;
        const nextText = state.text.trim() === '' ? SAMPLE_TEXTS[0] : SAMPLE_TEXTS[sampleIndex];
        state.text = nextText;
        dom.sourceText.value = nextText;
        syncAndSave(true);
    }

    // ==================== Modales ====================
    function showFeedback(el, text, isError = false) {
        if (!text) {
            el.hidden = true;
            return;
        }
        el.textContent = text;
        el.classList.toggle('error', isError);
        el.hidden = false;
    }

    function openAccountModal(contextMessage = '') {
        showFeedback(dom.authFeedback, '');
        if (contextMessage) {
            dom.upgradeContextMsg.textContent = contextMessage;
            dom.upgradeContextMsg.hidden = false;
        } else {
            dom.upgradeContextMsg.hidden = true;
        }
        applyAuthUI();
        dom.accountModal.hidden = false;
    }

    function closeModal(modalEl) {
        if (modalEl) modalEl.hidden = true;
    }

    async function renderCloudList() {
        dom.cloudTextList.innerHTML = '<div class="cloud-empty">Chargement de vos textes...</div>';
        const items = await window.CameleMotsAuth.listSavedTexts();

        if (!items.length) {
            dom.cloudTextList.innerHTML =
                '<div class="cloud-empty">Aucun texte sauvegardé pour le moment. Enregistrez votre texte actuel ci-dessus pour le retrouver sur Windows et Android !</div>';
            return;
        }

        dom.cloudTextList.innerHTML = '';
        items.forEach((item) => {
            const row = document.createElement('div');
            row.className = 'cloud-item';

            const info = document.createElement('div');
            info.className = 'cloud-item-info';

            const title = document.createElement('div');
            title.className = 'cloud-item-title';
            title.textContent = item.title;

            const meta = document.createElement('div');
            meta.className = 'cloud-item-meta';
            const dateStr = item.updated_at ? new Date(item.updated_at).toLocaleDateString('fr-FR') : '';
            meta.textContent = `${dateStr} · ${item.content.trim().split(/\s+/).length} mots`;

            info.appendChild(title);
            info.appendChild(meta);

            const actions = document.createElement('div');
            actions.className = 'cloud-item-actions';

            const openBtn = document.createElement('button');
            openBtn.type = 'button';
            openBtn.className = 'chip-btn';
            openBtn.textContent = 'Ouvrir';
            openBtn.addEventListener('click', () => {
                state.text = item.content;
                dom.sourceText.value = item.content;
                if (item.reading_mode && (item.reading_mode !== 'segments' || isPro())) {
                    state.mode = item.reading_mode;
                }
                syncAndSave(true);
                closeModal(dom.libraryModal);
            });

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'chip-btn chip-btn-danger';
            delBtn.textContent = 'Supprimer';
            delBtn.addEventListener('click', async () => {
                await window.CameleMotsAuth.deleteCloudText(item.id);
                renderCloudList();
            });

            actions.appendChild(openBtn);
            actions.appendChild(delBtn);

            row.appendChild(info);
            row.appendChild(actions);
            dom.cloudTextList.appendChild(row);
        });
    }

    async function openLibraryModal() {
        if (!requirePro('Bibliothèque Cloud (Android & Windows)')) return;
        showFeedback(dom.libraryFeedback, '');
        const firstLine = (state.text || '').trim().split('\n')[0] || '';
        dom.cloudTextTitle.value = firstLine.slice(0, 60);
        dom.libraryModal.hidden = false;
        await renderCloudList();
    }

    function bindEvents() {
        // Saisie en direct
        dom.sourceText.addEventListener('input', () => {
            state.text = dom.sourceText.value;
            renderReading();
            saveState();
        });

        // Mode de découpage
        dom.modeButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                const targetMode = btn.dataset.mode;
                if (targetMode === 'segments' && !requirePro('Découpage par phrases')) return;
                state.mode = targetMode;
                syncAndSave(true);
            });
        });

        // Catégorie de police
        dom.fontCategoryButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextCategory = btn.dataset.fontCategory;
                if (nextCategory === 'serif' && !requirePro('Polices Avec sérif')) return;
                if (nextCategory === state.fontCategory) return;

                state.fontCategory = nextCategory;
                state.fontId = nextCategory === 'serif' ? state.lastSerifFont : state.lastSansFont;
                syncAndSave(false);
            });
        });

        // Police précise
        dom.fontSelect.addEventListener('change', () => {
            const list = FONT_CATALOG[state.fontCategory] || FONT_CATALOG.sans;
            const chosen = list.find((f) => f.id === dom.fontSelect.value);
            if (chosen && chosen.pro && !requirePro(`Police ${chosen.label}`)) {
                dom.fontSelect.value = state.fontId;
                return;
            }
            state.fontId = dom.fontSelect.value;
            if (state.fontCategory === 'serif') {
                state.lastSerifFont = state.fontId;
            } else {
                state.lastSansFont = state.fontId;
            }
            syncAndSave(false);
        });

        // Taille de la police
        dom.fontSizeRange.addEventListener('input', () => {
            setFontSize(parseInt(dom.fontSizeRange.value, 10));
        });
        dom.fontSizeDown.addEventListener('click', () => setFontSize(state.fontSize - 2));
        dom.fontSizeUp.addEventListener('click', () => setFontSize(state.fontSize + 2));

        // Palette des 7 couleurs
        dom.colorDots.forEach((dot) => {
            dot.addEventListener('click', () => {
                const targetColor = dot.dataset.color;
                if (targetColor !== FREE_ACCENT_COLOR && !requirePro('Palette complète des 7 couleurs')) {
                    return;
                }
                state.accentColor = targetColor;
                syncAndSave(true);
            });
        });

        // Options syllabes
        dom.toggleSilent.addEventListener('change', () => {
            state.showSilentLetters = dom.toggleSilent.checked;
            syncAndSave(true);
        });
        dom.toggleLiaisons.addEventListener('change', () => {
            state.showLiaisons = dom.toggleLiaisons.checked;
            syncAndSave(true);
        });

        // Espacement
        dom.spacingButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.dataset.spacing === 'wide' && !requirePro('Espacement très aéré')) return;
                state.spacing = btn.dataset.spacing;
                syncAndSave(false);
            });
        });

        // Fond de feuille
        dom.paperDots.forEach((dot) => {
            dot.addEventListener('click', () => {
                if (dot.dataset.paper === 'sepia' && !requirePro('Fond Sépia doux')) return;
                state.paper = dot.dataset.paper;
                syncAndSave(false);
            });
        });

        // Menu pliable
        dom.toggleMenuBtn.addEventListener('click', () => {
            state.menuOpen = !state.menuOpen;
            syncAndSave(false);
        });

        // Bibliothèque Cloud
        dom.libraryBtn.addEventListener('click', openLibraryModal);

        // Mode lecture seul (Focus)
        dom.toggleFocusBtn.addEventListener('click', () => {
            state.focusMode = !state.focusMode;
            syncAndSave(false);
        });
        dom.backToEditBtn.addEventListener('click', () => {
            state.focusMode = false;
            syncAndSave(false);
            dom.sourceText.focus();
        });

        // Impression / PDF
        dom.printBtn.addEventListener('click', () => {
            if (!requirePro('Impression & Export PDF')) return;
            window.print();
        });

        // Compte
        dom.accountBtn.addEventListener('click', () => openAccountModal());

        // Fermeture des modales (croix, clic fond, Échap)
        document.querySelectorAll('[data-close-modal]').forEach((btn) => {
            btn.addEventListener('click', () => {
                closeModal(document.getElementById(btn.dataset.closeModal));
            });
        });

        [dom.accountModal, dom.libraryModal].forEach((modal) => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeModal(modal);
            });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (!dom.accountModal.hidden) {
                    closeModal(dom.accountModal);
                    return;
                }
                if (!dom.libraryModal.hidden) {
                    closeModal(dom.libraryModal);
                    return;
                }
                if (state.focusMode) {
                    state.focusMode = false;
                    syncAndSave(false);
                }
            }
        });

        // Actions Authentification & Paiement Stripe
        dom.googleSignInBtn.addEventListener('click', async () => {
            showFeedback(dom.authFeedback, '');
            const res = await window.CameleMotsAuth.signInWithGoogle();
            if (!res.ok) showFeedback(dom.authFeedback, res.error, true);
        });

        dom.magicLinkForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const res = await window.CameleMotsAuth.signInWithMagicLink(dom.magicLinkEmail.value);
            showFeedback(dom.authFeedback, res.ok ? res.message : res.error, !res.ok);
        });

        dom.refreshSubBtn.addEventListener('click', async () => {
            await window.CameleMotsAuth.refreshSubscription();
            showFeedback(dom.authFeedback, 'Statut d’abonnement actualisé.');
        });

        dom.manageBillingBtn.addEventListener('click', async () => {
            const res = await window.CameleMotsAuth.openBillingPortal();
            if (!res.ok) showFeedback(dom.authFeedback, res.error, true);
        });

        dom.signOutBtn.addEventListener('click', async () => {
            await window.CameleMotsAuth.signOut();
            showFeedback(dom.authFeedback, 'Vous êtes déconnecté.');
        });

        dom.checkoutMonthlyBtn.addEventListener('click', async () => {
            const res = await window.CameleMotsAuth.startCheckout('monthly');
            if (!res.ok) showFeedback(dom.authFeedback, res.error, true);
        });

        dom.checkoutYearlyBtn.addEventListener('click', async () => {
            const res = await window.CameleMotsAuth.startCheckout('yearly');
            if (!res.ok) showFeedback(dom.authFeedback, res.error, true);
        });

        dom.toggleDemoProBtn.addEventListener('click', () => {
            window.CameleMotsAuth.toggleDemoPro();
        });

        // Enregistrement dans la Bibliothèque Cloud
        dom.saveCloudTextForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const res = await window.CameleMotsAuth.saveCloudText({
                title: dom.cloudTextTitle.value,
                content: state.text,
                readingMode: state.mode
            });
            if (res.ok) {
                showFeedback(dom.libraryFeedback, 'Texte enregistré dans votre bibliothèque cloud !');
                dom.cloudTextTitle.value = '';
                renderCloudList();
            } else {
                showFeedback(dom.libraryFeedback, res.error || 'Erreur lors de l’enregistrement.', true);
            }
        });

        // Actions éditeur
        dom.sampleBtn.addEventListener('click', loadSampleText);
        dom.emptySampleBtn.addEventListener('click', loadSampleText);

        dom.clearBtn.addEventListener('click', () => {
            state.text = '';
            dom.sourceText.value = '';
            dom.sourceText.focus();
            syncAndSave(true);
        });

        dom.pasteBtn.addEventListener('click', async () => {
            if (navigator.clipboard && navigator.clipboard.readText) {
                try {
                    const clipText = await navigator.clipboard.readText();
                    if (clipText) {
                        state.text = clipText;
                        dom.sourceText.value = clipText;
                        syncAndSave(true);
                        return;
                    }
                } catch {
                    // Fallback
                }
            }
            dom.sourceText.focus();
            dom.sourceText.select();
        });
    }

    async function init() {
        dom.sourceText.value = state.text;
        bindEvents();

        if (window.CameleMotsAuth) {
            window.CameleMotsAuth.subscribe((nextAuth) => {
                authSnapshot = nextAuth;
                const adjusted = enforcePlanLimits();
                applyUIState();
                if (adjusted) {
                    renderReading();
                    saveState();
                }
            });
            await window.CameleMotsAuth.init();
            authSnapshot = window.CameleMotsAuth.getState();
        }

        enforcePlanLimits();
        applyUIState();
        renderReading();
    }

    init();
})();
