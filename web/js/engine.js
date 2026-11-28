// engine.js — Moteur de découpage et de colorisation CaméléMots (Syllabes & Phrases)
(function (global) {
    'use strict';

    const DEFAULT_COLOR_1 = '#2C3E50';
    const DEFAULT_COLOR_2 = '#E67E22';
    const MUTE_COLOR = '#A8B0B8';

    const BASE_VOWELS = 'aeiouéèêëàâîïôùûüœæ';
    const ALL_VOWELS_AND_H = BASE_VOWELS + 'y' + 'h';

    // Regex pour séparer les mots (avec apostrophes internes) de la ponctuation et des espaces
    const chars = 'a-zA-Z0-9àâäéèêëîïôöùûüÿçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜŸÇŒÆ';
    const wordRegex = new RegExp(
        `(\\[[^\\]]*\\])|([${chars}]+(?:['’][${chars}]+)*)|([^${chars}]+)`,
        'g'
    );

    // Groupes de consonnes inséparables en attaque de syllabe (français)
    const ONSETS_3 = new Set(['chr', 'phr', 'thr', 'chl', 'phl']);
    const ONSETS_2 = new Set([
        'ch', 'ph', 'th', 'gn', 'rh',
        'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr', 'vr'
    ]);

    // Groupes de 2 consonnes + liquide qui provoquent une diérèse devant i+voyelle (fé-vri-er, ta-bli-er)
    const LIQUID_BLENDS = new Set([
        'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr', 'vr'
    ]);

    // Paires de voyelles inséparables (digrammes vocaliques et semi-voyelles)
    const INDIVISIBLE_VOWEL_PAIRS = new Set([
        'ou', 'où', 'oû',
        'au', 'eu', 'eû', 'œu',
        'ai', 'aî', 'ei', 'eî',
        'oi', 'oî', 'ui', 'uî',
        'oê'
    ]);

    const N_LIAISON_WORDS = new Set([
        'un', 'on', 'en', 'mon', 'ton', 'son', 'bon', 'bien', 'rien', 'aucun'
    ]);

    const TDP_LIAISON_WHITELIST = new Set([
        'est', "c'est", "n'est", "s'est", "qu'est",
        'ont', 'sont', 'font', 'vont',
        'tout', 'petit', 'grand', 'quand',
        'faut', 'veut', 'peut', 'fait', 'dit', 'met', 'part', 'sort',
        'avant', 'devant', 'pendant', 'comment', 'dont',
        'mot', 'beaucoup', 'trop', 'long'
    ]);

    // Mots courants commençant par un H aspiré (empêche la liaison)
    const H_ASPIRE_WORDS = new Set([
        'hibou', 'hiboux', 'hérisson', 'hérissons', 'haricot', 'haricots',
        'héros', 'haut', 'haute', 'hauts', 'hautes', 'hauteur', 'hauteurs',
        'haie', 'haies', 'hamac', 'hamacs', 'hamster', 'hamsters',
        'hasard', 'hâte', 'hache', 'haches', 'halle', 'halles', 'halte',
        'handicap', 'handicaps', 'hangar', 'hangars', 'hardi', 'harpe',
        'hurler', 'hurle', 'hurlent', 'hutte', 'huttes', 'houx', 'honte',
        'hoquet', 'hors', 'huit', 'huitième', 'hiberner'
    ]);

    // Mots courts sans lettres muettes en finale (hors liaison)
    const SHORT_NO_SILENT = new Set([
        'le', 'de', 'ce', 'je', 'me', 'te', 'se', 'ne', 'que', 'et', 'cet',
        'les', 'des', 'ces', 'mes', 'tes', 'ses', 'es',
        'est', "c'est", "n'est", "s'est", "qu'est"
    ]);

    // Mots courants dont la consonne finale [s,t,d,x,p,g,z] se prononce
    const PRONOUNCED_FINAL_EXCEPTIONS = new Set([
        'ours', 'bus', 'fils', 'sens', 'os', 'maïs', 'vis', 'mars', 'oasis',
        'tennis', 'cactus', 'virus', 'campus', 'bonus', 'lotus', 'iris', 'lys',
        'ananas', 'sept', 'huit', 'net', 'chut', 'but', 'dot', 'mat', 'brut',
        'yaourt', 'sud', 'gaz', 'quiz', 'jazz', 'cap', 'stop', 'top', 'bip',
        'six', 'dix', 'index', 'box', 'sphinx', 'lynx'
    ]);

    // Exceptions pour ne pas griser -ent sur certains noms/adjectifs
    const PRONOUNCED_ENT_EXCEPTIONS = new Set([
        'excellent', 'confluent', 'affluent', 'influent', 'couvent'
    ]);

    // Verbes très fréquents en -ntent dont le -ent est muet
    const SILENT_NTENT_VERBS = new Set([
        'chantent', 'montent', 'racontent', 'comptent', 'inventent',
        'plantent', 'sentent', 'mentent', 'tentent', 'présentent',
        'descendent', 'entendent', 'attendent', 'répondent', 'vendent', 'rendent'
    ]);

    function isBaseVowel(ch) {
        return ch.length === 1 && BASE_VOWELS.includes(ch.toLowerCase());
    }

    function canMakeLiaison(word) {
        const lower = word.toLowerCase().replace(/’/g, "'");
        if (lower === 'et') return false;
        if (/[sxz]$/i.test(lower)) return true;
        if (lower.endsWith('n')) return N_LIAISON_WORDS.has(lower);
        return TDP_LIAISON_WHITELIST.has(lower);
    }

    function blocksLiaison(nextWord) {
        const lower = nextWord.toLowerCase().replace(/’/g, "'");
        return H_ASPIRE_WORDS.has(lower);
    }

    function isSilentVerbEnt(lowerWord) {
        if (PRONOUNCED_ENT_EXCEPTIONS.has(lowerWord)) return false;
        if (SILENT_NTENT_VERBS.has(lowerWord)) return true;
        return /(?:aient|ouent|uent|issent|ennent|onnent|annent|illent|ettent|assent|essent|ossent|ussent|ellent|chent|gnent|rlent|rvent|rdent|rtent|mbent|mpent|ngent|ugent|uvent|ivent|avent|èvent|êvent|utent|stent|ctent)$/i.test(
            lowerWord
        );
    }

    function analyzeSuffix(word, hasLiaison) {
        const lowerWord = word.toLowerCase().replace(/’/g, "'");

        if (['le', 'de', 'ce', 'je', 'me', 'te', 'se', 'ne', 'que', 'et', 'cet'].includes(lowerWord)) {
            return { silentLen: 0, liaisonLen: 0 };
        }

        if (['est', "c'est", "n'est", "s'est", "qu'est"].includes(lowerWord)) {
            if (hasLiaison) return { silentLen: 0, liaisonLen: 1 };
            return { silentLen: 0, liaisonLen: 0 };
        }

        if (['les', 'des', 'ces', 'mes', 'tes', 'ses', 'es'].includes(lowerWord)) {
            if (hasLiaison) return { silentLen: 0, liaisonLen: 1 };
            return { silentLen: 0, liaisonLen: 0 };
        }

        if (PRONOUNCED_FINAL_EXCEPTIONS.has(lowerWord)) {
            return { silentLen: 0, liaisonLen: 0 };
        }

        if (/(ez|ed|er)$/i.test(lowerWord)) {
            if (hasLiaison && (lowerWord.endsWith('z') || lowerWord.endsWith('r'))) {
                return { silentLen: 0, liaisonLen: 1 };
            }
            return { silentLen: 0, liaisonLen: 0 };
        }

        // Terminaison verbale muette -ent (ex: apprennent, mûrissent, chantent, jouaient)
        if (lowerWord.length > 4 && isSilentVerbEnt(lowerWord)) {
            if (hasLiaison) {
                return { silentLen: 2, liaisonLen: 1 }; // "en" muet, "t" liaison
            }
            return { silentLen: 3, liaisonLen: 0 }; // "ent" muet
        }

        const match = lowerWord.match(/(es?|[stdxpgz]+)$/i);
        if (match) {
            // Éviter de griser l'intégralité d'un mot d'une seule lettre (ex: "à", "a")
            if (match[1].length >= lowerWord.length) {
                return { silentLen: 0, liaisonLen: 0 };
            }
            if (hasLiaison) {
                return { silentLen: match[1].length - 1, liaisonLen: 1 };
            }
            return { silentLen: match[1].length, liaisonLen: 0 };
        }

        if (hasLiaison && lowerWord.endsWith('n')) {
            return { silentLen: 0, liaisonLen: 1 };
        }

        return { silentLen: 0, liaisonLen: 0 };
    }

    /**
     * Découpe un mot simple (sans apostrophe) en unités phonologiques C (consonne) et V (voyelle).
     */
    function tokenizePhonological(word) {
        const lower = word.toLowerCase();
        const units = [];
        let i = 0;

        while (i < word.length) {
            const ch = lower[i];
            const next = lower[i + 1] || '';
            const next2 = lower[i + 2] || '';

            // "qu" + voyelle -> digramme consonantique
            if (ch === 'q' && next === 'u' && next2 && (isBaseVowel(next2) || next2 === 'y')) {
                units.push({ type: 'C', text: word.slice(i, i + 2), start: i, end: i + 2 });
                i += 2;
                continue;
            }

            // "gu" + e/é/è/ê/i/î/y -> digramme consonantique (guitare, langue, fatigue, guêpe)
            if (ch === 'g' && next === 'u' && next2 && 'eéèêiîy'.includes(next2)) {
                units.push({ type: 'C', text: word.slice(i, i + 2), start: i, end: i + 2 });
                i += 2;
                continue;
            }

            // "ge" + a/à/â/o/ô -> digramme consonantique (mangea, pigeon, orangeade, geôle)
            if (ch === 'g' && next === 'e' && next2 && 'aàâoô'.includes(next2)) {
                units.push({ type: 'C', text: word.slice(i, i + 2), start: i, end: i + 2 });
                i += 2;
                continue;
            }

            // "y" devant une voyelle = attaque consonantique (crayon, voyage, joyeux, yeux, yoga)
            // sinon "y" = voyelle (stylo, pyjama, lycée, cygne)
            if (ch === 'y') {
                const type = next && isBaseVowel(next) ? 'C' : 'V';
                units.push({ type, text: word[i], start: i, end: i + 1 });
                i += 1;
                continue;
            }

            if (isBaseVowel(ch)) {
                units.push({ type: 'V', text: word[i], start: i, end: i + 1 });
            } else {
                units.push({ type: 'C', text: word[i], start: i, end: i + 1 });
            }
            i += 1;
        }

        return units;
    }

    // Exceptions où "ieu" ou "ia" forment une seule syllabe
    const IEU_SINGLE_SYL = new Set([
        'mieux', 'vieux', 'cieux', 'dieu', 'dieux', 'lieu', 'lieux',
        'milieu', 'milieux', 'banlieue', 'banlieues', 'pieu', 'pieux', 'pieuvre', 'pieuvres'
    ]);
    const IA_SINGLE_SYL = new Set([
        'diable', 'diables', 'viande', 'viandes', 'fiacre', 'fiacres'
    ]);

    /**
     * Détermine si deux voyelles consécutives forment un hiatus (2 syllabes distinctes).
     */
    function shouldSplitVowelPair(vUnits, idx, prevConsText, silentStartOffset, fullWordLower) {
        const u1 = vUnits[idx];
        const u2 = vUnits[idx + 1];
        const uPrev = idx > 0 ? vUnits[idx - 1] : null;
        const uNext = idx + 2 < vUnits.length ? vUnits[idx + 2] : null;

        const v1 = u1.text.toLowerCase();
        const v2 = u2.text.toLowerCase();
        const vPrev = uPrev ? uPrev.text.toLowerCase() : '';
        const vNext = uNext ? uNext.text.toLowerCase() : '';

        // Ne jamais séparer une voyelle finale qui appartient déjà à la terminaison muette (-e, -es, -ent)
        if (u2.start >= silentStartOffset) {
            return false;
        }

        // Trigrammes inséparables : eau, oeu, oei
        if (v1 === 'e' && v2 === 'a' && vNext === 'u') return false;
        if (v1 === 'o' && v2 === 'e' && (vNext === 'u' || vNext === 'i')) return false;

        // Digrammes vocaliques inséparables (ou, au, eu, ai, ei, oi, ui, ...)
        if (INDIVISIBLE_VOWEL_PAIRS.has(v1 + v2)) return false;

        // Voyelle accentuée é/è/ê suivie d'une autre voyelle prononcée -> hiatus (caméléon, géant, océan, créer, théâtre, vidéo)
        if ('éèê'.includes(v1)) return true;

        // Tréma ou à/â en 2e position -> hiatus (Noël, maïs, naïf, héroïque, théâtre)
        if ('ëïüàâ'.includes(v2)) return true;

        // Voyelle suivie de é/è/ê (sauf i + é/è après consonne simple : lumière, rivière, papier)
        if ('éèê'.includes(v2)) {
            if (v1 === 'i') {
                const last2 = prevConsText.slice(-2).toLowerCase();
                return LIQUID_BLENDS.has(last2); // pri-ère, fé-vri-er
            }
            return true; // a-é-rer, po-ème, po-ète, co-é-qui-pier
        }

        // Cas de la voyelle "i" suivie d'une autre voyelle
        if (v1 === 'i') {
            const last2 = prevConsText.slice(-2).toLowerCase();
            // Diérèse après groupe consonne + liquide (fé-vri-er, ta-bli-er, ou-bli-er, tri-angle)
            if (LIQUID_BLENDS.has(last2)) return true;

            // i + u : toujours 2 syllabes (a-qua-ri-um, po-di-um, re-li-ure)
            if (v2 === 'u' || v2 === 'û') return true;

            // i + eu : 2 syllabes dans les mots polysyllabiques (cu-ri-eux, sé-ri-eux, dé-li-ci-eux, fu-ri-eux)
            if (v2 === 'e' && vNext === 'u' && !IEU_SINGLE_SYL.has(fullWordLower)) {
                return true;
            }

            // i + o : 2 syllabes (li-on, a-vi-on, ca-mi-on, vi-o-lon, ra-di-o) sauf -tion / -sion / -xion
            if (v2 === 'o' || v2 === 'ô') {
                const lastCons = prevConsText.slice(-1).toLowerCase();
                const isTionSion =
                    (lastCons === 't' || lastCons === 's' || lastCons === 'x') &&
                    /^ion/i.test(fullWordLower.slice(u1.start));
                if (!isTionSion) return true;
            }

            // i + a : 2 syllabes (pi-a-no, ma-ri-age, di-a-mant, gé-ni-al, li-ai-son) sauf diable/viande/fiacre
            if (v2 === 'a' && !IA_SINGLE_SYL.has(fullWordLower)) {
                return true;
            }

            return false; // papier, cahier, lumière, ciel, bien, chien, assiette
        }

        // u + a/e/o -> hiatus (sa-lu-er, nu-age, du-el, cru-el, si-tu-a-tion, jou-er, mou-ette)
        if (v1 === 'u' && 'aeoô'.includes(v2)) {
            if (vPrev === 'o') {
                return prevConsText.length > 0;
            }
            if (vPrev !== 'a' && vPrev !== 'e') {
                return true;
            }
        }

        // Hiatus classiques entre voyelles ouvertes/moyennes (cacao, koala, oasis, zoo, alcool, extraordinaire)
        if (['ao', 'oa', 'aa', 'oo', 'ea', 'eo', 'ee'].includes(v1 + v2)) {
            return true;
        }

        return false;
    }

    /**
     * Sépare une séquence de consonnes entre deux noyaux vocaliques selon la règle d'attaque maximale en français.
     * Retourne le nombre d'unités consonantiques qui ferment la syllabe précédente (coda).
     */
    function getCodaCount(cUnits) {
        const m = cUnits.length;
        if (m <= 1) return 0; // 1 consonne va toujours à la syllabe suivante (V-CV)

        // Vérifier une attaque inséparable de 3 lettres (chr, phr, thr, chl, phl)
        if (m >= 3) {
            const a = cUnits[m - 3].text;
            const b = cUnits[m - 2].text;
            const c = cUnits[m - 1].text;
            if (a.length === 1 && b.length === 1 && c.length === 1) {
                if (ONSETS_3.has((a + b + c).toLowerCase())) {
                    return m - 3;
                }
            }
        }

        // Vérifier une attaque inséparable de 2 lettres (ch, ph, th, gn, rh, bl, br, cl, cr, dr, fl, fr, gl, gr, pl, pr, tr, vr)
        const prev = cUnits[m - 2].text;
        const last = cUnits[m - 1].text;
        if (prev.length === 1 && last.length === 1) {
            if (ONSETS_2.has((prev + last).toLowerCase())) {
                return m - 2;
            }
        }

        // Sinon (y compris consonnes doubles mm, ll, ss, rr, tt, pp, nn... et groupes st, sp, rd, rt...) :
        // seule la dernière consonne ouvre la syllabe suivante.
        return m - 1;
    }

    /**
     * Découpe un mot simple (sans apostrophe) en syllabes orales/pédagogiques.
     */
    function syllabifyPlainWord(word, totalSuffixLen) {
        if (!word) return [];

        const fullWordLower = word.toLowerCase();
        const units = tokenizePhonological(word);
        const silentStartOffset = word.length - totalSuffixLen;

        // 1. Regrouper les unités en blocs de C et de noyaux V (en coupant les hiatus)
        const segments = []; // { type: 'C' | 'N', units: [...] }
        let i = 0;

        while (i < units.length) {
            if (units[i].type === 'C') {
                const cList = [];
                while (i < units.length && units[i].type === 'C') {
                    cList.push(units[i]);
                    i++;
                }
                segments.push({ type: 'C', units: cList });
            } else {
                const vRun = [];
                while (i < units.length && units[i].type === 'V') {
                    vRun.push(units[i]);
                    i++;
                }

                const prevSeg = segments[segments.length - 1];
                const prevConsText =
                    prevSeg && prevSeg.type === 'C'
                        ? prevSeg.units.map((u) => u.text).join('')
                        : '';

                let currentNucleus = [vRun[0]];
                for (let k = 0; k < vRun.length - 1; k++) {
                    if (shouldSplitVowelPair(vRun, k, prevConsText, silentStartOffset, fullWordLower)) {
                        segments.push({ type: 'N', units: currentNucleus });
                        currentNucleus = [vRun[k + 1]];
                    } else {
                        currentNucleus.push(vRun[k + 1]);
                    }
                }
                segments.push({ type: 'N', units: currentNucleus });
            }
        }

        // Repérer les indices de tous les noyaux vocaliques
        const nucleusIndices = [];
        segments.forEach((seg, idx) => {
            if (seg.type === 'N') nucleusIndices.push(idx);
        });

        // Mot sans voyelle (ex: nombres, sigles "km")
        if (nucleusIndices.length === 0) {
            return [{ text: word, units }];
        }

        // 2. Construire les syllabes en répartissant les consonnes entre noyaux consécutifs
        const syllables = [];
        let pendingOnsetUnits = [];

        // Consonnes initiales avant le premier noyau
        if (nucleusIndices[0] > 0) {
            pendingOnsetUnits = segments[0].units.slice();
        }

        for (let n = 0; n < nucleusIndices.length; n++) {
            const nIdx = nucleusIndices[n];
            const sylUnits = pendingOnsetUnits.concat(segments[nIdx].units);
            pendingOnsetUnits = [];

            if (n < nucleusIndices.length - 1) {
                const nextNIdx = nucleusIndices[n + 1];
                if (nextNIdx === nIdx + 2 && segments[nIdx + 1].type === 'C') {
                    const cUnits = segments[nIdx + 1].units;
                    const codaCount = getCodaCount(cUnits);
                    for (let c = 0; c < codaCount; c++) {
                        sylUnits.push(cUnits[c]);
                    }
                    pendingOnsetUnits = cUnits.slice(codaCount);
                }
            } else {
                // Consonnes finales après le dernier noyau
                for (let tail = nIdx + 1; tail < segments.length; tail++) {
                    sylUnits.push(...segments[tail].units);
                }
            }

            syllables.push({
                text: sylUnits.map((u) => u.text).join(''),
                units: sylUnits
            });
        }

        // 3. Syllabation orale : si la dernière syllabe ne contient plus aucune voyelle prononcée
        // une fois les lettres muettes retirées (ex: pom-mes -> pomm[es], si-len-ce -> si-lenc[e],
        // fa-ti-gue -> fa-tigu[e], mû-ris-sent -> mû-riss[ent]), on la fusionne avec la syllabe précédente
        // pour ne jamais isoler une consonne seule dans une autre couleur.
        if (syllables.length >= 2 && totalSuffixLen > 0) {
            const lastSyl = syllables[syllables.length - 1];
            const hasPronouncedVowel = lastSyl.units.some(
                (u) => u.type === 'V' && u.start < silentStartOffset
            );
            if (!hasPronouncedVowel) {
                const prevSyl = syllables[syllables.length - 2];
                prevSyl.text += lastSyl.text;
                prevSyl.units = prevSyl.units.concat(lastSyl.units);
                syllables.pop();
            }
        }

        return syllables;
    }

    /**
     * Découpe un mot français complet (y compris avec apostrophes : l'orange, s'arrête, aujourd'hui).
     */
    function syllabifyWord(word, totalSuffixLen) {
        const apostropheMatch = word.match(/^([^'’]+['’])(.+)$/);
        if (!apostropheMatch) {
            return syllabifyPlainWord(word, totalSuffixLen).map((s) => s.text);
        }

        const leftWithApos = apostropheMatch[1]; // ex: "l'", "s'", "aujourd'", "presqu'"
        const rightPart = apostropheMatch[2];    // ex: "orange", "arrête", "hui", "île"
        const leftBare = leftWithApos.slice(0, -1);
        const aposChar = leftWithApos.slice(-1);

        const rightSyllables = syllabifyWord(rightPart, totalSuffixLen);
        if (rightSyllables.length === 0) {
            return [word];
        }

        // Cas simple : élision d'une consonne sans voyelle (l', d', s', j', m', t', n', c', qu')
        const leftHasVowel =
            /[aeiouyéèêëàâîïôùûüœæ]/i.test(leftBare) &&
            !/^qu$/i.test(leftBare);

        if (!leftHasVowel) {
            rightSyllables[0] = leftWithApos + rightSyllables[0];
            return rightSyllables;
        }

        // Cas composé avec voyelle à gauche (aujourd'hui -> au-jour-d'hui, presqu'île -> pres-qu'île, quelqu'un -> quel-qu'un)
        const trailingElision = leftBare.match(/^(.*?)(qu|[^aeiouyéèêëàâîïôùûüœæ])$/i);
        if (trailingElision && trailingElision[1].length > 0) {
            const leftPrefix = trailingElision[1];
            const elidedOnset = trailingElision[2] + aposChar;
            const leftSyllables = syllabifyPlainWord(leftPrefix, 0).map((s) => s.text);
            rightSyllables[0] = elidedOnset + rightSyllables[0];
            return leftSyllables.concat(rightSyllables);
        }

        const leftSyllables = syllabifyPlainWord(leftBare, 0).map((s) => s.text);
        if (leftSyllables.length > 0) {
            leftSyllables[leftSyllables.length - 1] += aposChar;
        }
        return leftSyllables.concat(rightSyllables);
    }

    /**
     * Repère un H initial muet (y compris juste après une apostrophe : l'homme, d'hier, l'histoire).
     * Retourne { beforeH, hChar, afterH } ou null.
     */
    function extractInitialSilentH(firstSyllable) {
        const match = firstSyllable.match(/^((?:[a-zA-Z]+['’])?)(h)(.*)$/i);
        if (!match) return null;
        return {
            beforeH: match[1],
            hChar: match[2],
            afterH: match[3]
        };
    }

    function buildSyllableFragment(text, options, state) {
        const {
            color1 = DEFAULT_COLOR_1,
            color2 = DEFAULT_COLOR_2,
            showSilentLetters = true,
            showLiaisons = true
        } = options;

        const fragment = document.createDocumentFragment();
        const tokens = [];
        let match;

        wordRegex.lastIndex = 0;
        while ((match = wordRegex.exec(text)) !== null) {
            if (match[1]) {
                tokens.push({ type: 'nonWord', text: match[1] });
            } else if (match[2]) {
                tokens.push({ type: 'word', text: match[2] });
            } else if (match[3]) {
                tokens.push({ type: 'nonWord', text: match[3] });
            }
        }

        // Détection des liaisons
        if (showLiaisons) {
            for (let i = 0; i < tokens.length - 2; i++) {
                if (
                    tokens[i].type === 'word' &&
                    tokens[i + 1].type === 'nonWord' &&
                    tokens[i + 2].type === 'word'
                ) {
                    const wA = tokens[i].text.toLowerCase();
                    const nw = tokens[i + 1].text;
                    const wB = tokens[i + 2].text;

                    if (
                        canMakeLiaison(wA) &&
                        /^[ \u00A0]+$/.test(nw) &&
                        ALL_VOWELS_AND_H.includes(wB.charAt(0).toLowerCase()) &&
                        !blocksLiaison(wB)
                    ) {
                        tokens[i].hasLiaison = true;
                        tokens[i + 1].isLiaisonSpace = true;
                    }
                }
            }
        }

        tokens.forEach((token) => {
            if (token.type === 'word') {
                const suffix = analyzeSuffix(token.text, Boolean(token.hasLiaison));
                const totalLogicalSuffix = suffix.silentLen + suffix.liaisonLen;
                const displaySilentLen = showSilentLetters ? suffix.silentLen : 0;
                const displayLiaisonLen = showLiaisons ? suffix.liaisonLen : 0;

                const parts = syllabifyWord(token.text, totalLogicalSuffix);

                parts.forEach((part, index) => {
                    const isFirst = index === 0;
                    const isLast = index === parts.length - 1;

                    const span = document.createElement('span');
                    span.className = 'cm-syllable';
                    span.style.color = state.syllableToggle ? color1 : color2;

                    let beforeH = '';
                    let hPrefix = '';
                    let currentPart = part;
                    let silentText = '';
                    let liaisonText = '';

                    // H initial muet (hibou, histoire, l'homme, aujourd'hui)
                    if ((isFirst || /['’]h/i.test(currentPart)) && showSilentLetters) {
                        const hInfo = extractInitialSilentH(currentPart);
                        if (hInfo) {
                            beforeH = hInfo.beforeH;
                            hPrefix = hInfo.hChar;
                            currentPart = hInfo.afterH;
                        }
                    }

                    // Lettres muettes et lettre de liaison sur la dernière syllabe
                    if (isLast) {
                        const totalDisplayLen = displaySilentLen + displayLiaisonLen;
                        if (totalDisplayLen > 0 && currentPart.length >= totalDisplayLen) {
                            liaisonText =
                                displayLiaisonLen > 0
                                    ? currentPart.slice(currentPart.length - displayLiaisonLen)
                                    : '';
                            silentText =
                                displaySilentLen > 0
                                    ? currentPart.slice(
                                          currentPart.length - totalDisplayLen,
                                          currentPart.length - displayLiaisonLen
                                      )
                                    : '';
                            currentPart = currentPart.slice(0, currentPart.length - totalDisplayLen);
                        }
                    }

                    if (beforeH) {
                        span.appendChild(document.createTextNode(beforeH));
                    }

                    if (hPrefix) {
                        const muteSpan = document.createElement('span');
                        muteSpan.className = 'cm-silent';
                        muteSpan.textContent = hPrefix;
                        muteSpan.style.color = MUTE_COLOR;
                        span.appendChild(muteSpan);
                    }

                    if (currentPart) {
                        span.appendChild(document.createTextNode(currentPart));
                    }

                    if (silentText) {
                        const muteSpan = document.createElement('span');
                        muteSpan.className = 'cm-silent';
                        muteSpan.textContent = silentText;
                        muteSpan.style.color = MUTE_COLOR;
                        span.appendChild(muteSpan);
                    }

                    if (liaisonText) {
                        // La consonne de liaison reste prononcée (non grisée) et garde la couleur
                        // de sa propre syllabe pour ne jamais couper visuellement un mot comme "les" ou "un".
                        const liaisonSpan = document.createElement('span');
                        liaisonSpan.className = 'cm-liaison-letter';
                        liaisonSpan.textContent = liaisonText;
                        span.appendChild(liaisonSpan);
                    }

                    if (beforeH.length > 0 || currentPart.length > 0 || liaisonText.length > 0) {
                        state.syllableToggle = !state.syllableToggle;
                    }
                    fragment.appendChild(span);
                });
            } else if (token.type === 'nonWord') {
                if (token.isLiaisonSpace) {
                    const liaisonSpan = document.createElement('span');
                    liaisonSpan.className = 'cm-liaison-arc';
                    liaisonSpan.textContent = '‿';
                    liaisonSpan.style.color = MUTE_COLOR;

                    fragment.appendChild(liaisonSpan);
                    fragment.appendChild(document.createTextNode('\u200B'));

                    if (token.text.length > 1) {
                        fragment.appendChild(document.createTextNode(token.text.slice(1)));
                    }
                } else {
                    fragment.appendChild(document.createTextNode(token.text));
                }
            }
        });

        return fragment;
    }

    function buildSegmentsFragment(text, options, state) {
        const {
            color1 = DEFAULT_COLOR_1,
            color2 = DEFAULT_COLOR_2
        } = options;

        const fragment = document.createDocumentFragment();
        const parts = text.split(/([.,;:!?…()]+[\s\u00A0]*)/);
        let endedWithPunctuation = false;

        parts.forEach((part) => {
            if (!part) return;

            const isPunctuation = /^[.,;:!?…()]+[\s\u00A0]*$/.test(part);
            const hasOpeningParen = /\(/.test(part);

            if (isPunctuation && hasOpeningParen) {
                state.segmentToggle = !state.segmentToggle;
            }

            const span = document.createElement('span');
            span.className = 'cm-segment';
            span.style.color = state.segmentToggle ? color1 : color2;
            span.textContent = part;
            fragment.appendChild(span);

            if (isPunctuation && !hasOpeningParen) {
                state.segmentToggle = !state.segmentToggle;
                endedWithPunctuation = true;
            } else {
                endedWithPunctuation = false;
            }
        });

        if (!endedWithPunctuation && text.trim().length > 0) {
            state.segmentToggle = !state.segmentToggle;
        }

        return fragment;
    }

    /**
     * Rend un texte brut dans un conteneur DOM selon les options CaméléMots.
     */
    function renderText(rawText, container, options = {}) {
        const mode = options.mode || 'syllables';
        const color1 = options.color1 || DEFAULT_COLOR_1;
        const normalized = (rawText || '').replace(/\r\n/g, '\n');

        container.innerHTML = '';

        if (!normalized.trim()) {
            return;
        }

        const state = {
            syllableToggle: true,
            segmentToggle: true
        };

        const blocks = normalized.split(/\n{2,}/);
        const outerFragment = document.createDocumentFragment();

        blocks.forEach((block) => {
            const p = document.createElement('p');
            p.className = 'cm-paragraph';

            const lines = block.split('\n');
            lines.forEach((line, lineIdx) => {
                if (lineIdx > 0) {
                    p.appendChild(document.createElement('br'));
                }

                if (mode === 'none') {
                    const span = document.createElement('span');
                    span.style.color = color1;
                    span.textContent = line;
                    p.appendChild(span);
                } else if (mode === 'segments') {
                    p.appendChild(buildSegmentsFragment(line, options, state));
                } else {
                    p.appendChild(buildSyllableFragment(line, options, state));
                }
            });

            outerFragment.appendChild(p);
        });

        container.appendChild(outerFragment);
    }

    global.CameleMotsEngine = {
        DEFAULT_COLOR_1,
        DEFAULT_COLOR_2,
        MUTE_COLOR,
        syllabifyWord,
        analyzeSuffix,
        renderText
    };
})(window);
