// content.js — Extension Chrome CaméléMots
function handleMessage(request, sender, sendResponse) {
    if (request.action === "updateSettings") {
        chrome.storage.sync.get({
            isEnabled: true,
            readingMode: 'syllables',
            accentColor: '#E67E22'
        }, (data) => {
            if (data.isEnabled) {
                currentReadingMode = data.readingMode;
                color2 = data.accentColor;
                removeColorization();
                runAll();
            } else {
                removeColorization();
            }
        });
    }
}

if (window.cameleMotsLoaded) {
    // Déjà chargé, le listener est déjà actif
} else {
    window.cameleMotsLoaded = true;
    chrome.runtime.onMessage.addListener(handleMessage);

    const color1 = "#2C3E50";
    let color2 = "#E67E22";
    const MUTE_COLOR = "#B0B0B0";

    const BASE_VOWELS = 'aeiouéèêëàâîïôùûüœæ';
    const ALL_VOWELS_AND_H = BASE_VOWELS + 'yh';

    const chars = "a-zA-Z0-9àâäéèêëîïôöùûüÿçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜŸÇŒÆ";
    const wordRegex = new RegExp(`(\\[[^\\]]*\\])|([${chars}]+(?:['’][${chars}]+)*)|([^${chars}]+)`, 'g');

    const ONSETS_3 = new Set(['chr', 'phr', 'thr', 'chl', 'phl']);
    const ONSETS_2 = new Set([
        'ch', 'ph', 'th', 'gn', 'rh',
        'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr', 'vr'
    ]);
    const LIQUID_BLENDS = new Set([
        'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr', 'vr'
    ]);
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
    const H_ASPIRE_WORDS = new Set([
        'hibou', 'hiboux', 'hérisson', 'hérissons', 'haricot', 'haricots',
        'héros', 'haut', 'haute', 'hauts', 'hautes', 'hauteur', 'hauteurs',
        'haie', 'haies', 'hamac', 'hamacs', 'hamster', 'hamsters',
        'hasard', 'hâte', 'hache', 'haches', 'halle', 'halles', 'halte',
        'handicap', 'handicaps', 'hangar', 'hangars', 'hardi', 'harpe',
        'hurler', 'hurle', 'hurlent', 'hutte', 'huttes', 'houx', 'honte',
        'hoquet', 'hors', 'huit', 'huitième', 'hiberner'
    ]);
    const PRONOUNCED_FINAL_EXCEPTIONS = new Set([
        'ours', 'bus', 'fils', 'sens', 'os', 'maïs', 'vis', 'mars', 'oasis',
        'tennis', 'cactus', 'virus', 'campus', 'bonus', 'lotus', 'iris', 'lys',
        'ananas', 'sept', 'huit', 'net', 'chut', 'but', 'dot', 'mat', 'brut',
        'yaourt', 'sud', 'gaz', 'quiz', 'jazz', 'cap', 'stop', 'top', 'bip',
        'six', 'dix', 'index', 'box', 'sphinx', 'lynx'
    ]);
    const PRONOUNCED_ENT_EXCEPTIONS = new Set([
        'excellent', 'confluent', 'affluent', 'influent', 'couvent'
    ]);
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
        if (lowerWord.length > 4 && isSilentVerbEnt(lowerWord)) {
            if (hasLiaison) return { silentLen: 2, liaisonLen: 1 };
            return { silentLen: 3, liaisonLen: 0 };
        }

        const match = lowerWord.match(/(es?|[stdxpgz]+)$/i);
        if (match) {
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

    function tokenizePhonological(word) {
        const lower = word.toLowerCase();
        const units = [];
        let i = 0;

        while (i < word.length) {
            const ch = lower[i];
            const next = lower[i + 1] || '';
            const next2 = lower[i + 2] || '';

            if (ch === 'q' && next === 'u' && next2 && (isBaseVowel(next2) || next2 === 'y')) {
                units.push({ type: 'C', text: word.slice(i, i + 2), start: i, end: i + 2 });
                i += 2;
                continue;
            }
            if (ch === 'g' && next === 'u' && next2 && 'eéèêiîy'.includes(next2)) {
                units.push({ type: 'C', text: word.slice(i, i + 2), start: i, end: i + 2 });
                i += 2;
                continue;
            }
            if (ch === 'g' && next === 'e' && next2 && 'aàâoô'.includes(next2)) {
                units.push({ type: 'C', text: word.slice(i, i + 2), start: i, end: i + 2 });
                i += 2;
                continue;
            }
            if (ch === 'y') {
                const type = next && isBaseVowel(next) ? 'C' : 'V';
                units.push({ type, text: word[i], start: i, end: i + 1 });
                i += 1;
                continue;
            }
            units.push({ type: isBaseVowel(ch) ? 'V' : 'C', text: word[i], start: i, end: i + 1 });
            i += 1;
        }
        return units;
    }

    const IEU_SINGLE_SYL = new Set([
        'mieux', 'vieux', 'cieux', 'dieu', 'dieux', 'lieu', 'lieux',
        'milieu', 'milieux', 'banlieue', 'banlieues', 'pieu', 'pieux', 'pieuvre', 'pieuvres'
    ]);
    const IA_SINGLE_SYL = new Set([
        'diable', 'diables', 'viande', 'viandes', 'fiacre', 'fiacres'
    ]);

    function shouldSplitVowelPair(vUnits, idx, prevConsText, silentStartOffset, fullWordLower) {
        const u1 = vUnits[idx];
        const u2 = vUnits[idx + 1];
        const uPrev = idx > 0 ? vUnits[idx - 1] : null;
        const uNext = idx + 2 < vUnits.length ? vUnits[idx + 2] : null;

        const v1 = u1.text.toLowerCase();
        const v2 = u2.text.toLowerCase();
        const vPrev = uPrev ? uPrev.text.toLowerCase() : '';
        const vNext = uNext ? uNext.text.toLowerCase() : '';

        if (u2.start >= silentStartOffset) return false;
        if (v1 === 'e' && v2 === 'a' && vNext === 'u') return false;
        if (v1 === 'o' && v2 === 'e' && (vNext === 'u' || vNext === 'i')) return false;
        if (INDIVISIBLE_VOWEL_PAIRS.has(v1 + v2)) return false;
        if ('éèê'.includes(v1)) return true;
        if ('ëïüàâ'.includes(v2)) return true;

        if ('éèê'.includes(v2)) {
            if (v1 === 'i') {
                return LIQUID_BLENDS.has(prevConsText.slice(-2).toLowerCase());
            }
            return true;
        }
        if (v1 === 'i') {
            if (LIQUID_BLENDS.has(prevConsText.slice(-2).toLowerCase())) return true;
            if (v2 === 'u' || v2 === 'û') return true;
            if (v2 === 'e' && vNext === 'u' && !IEU_SINGLE_SYL.has(fullWordLower)) return true;
            if (v2 === 'o' || v2 === 'ô') {
                const lastCons = prevConsText.slice(-1).toLowerCase();
                const isTionSion =
                    (lastCons === 't' || lastCons === 's' || lastCons === 'x') &&
                    /^ion/i.test(fullWordLower.slice(u1.start));
                if (!isTionSion) return true;
            }
            if (v2 === 'a' && !IA_SINGLE_SYL.has(fullWordLower)) return true;
            return false;
        }
        if (v1 === 'u' && 'aeoô'.includes(v2)) {
            if (vPrev === 'o') return prevConsText.length > 0;
            if (vPrev !== 'a' && vPrev !== 'e') return true;
        }
        if (['ao', 'oa', 'aa', 'oo', 'ea', 'eo', 'ee'].includes(v1 + v2)) {
            return true;
        }
        return false;
    }

    function getCodaCount(cUnits) {
        const m = cUnits.length;
        if (m <= 1) return 0;

        if (m >= 3) {
            const a = cUnits[m - 3].text;
            const b = cUnits[m - 2].text;
            const c = cUnits[m - 1].text;
            if (a.length === 1 && b.length === 1 && c.length === 1) {
                if (ONSETS_3.has((a + b + c).toLowerCase())) return m - 3;
            }
        }
        const prev = cUnits[m - 2].text;
        const last = cUnits[m - 1].text;
        if (prev.length === 1 && last.length === 1) {
            if (ONSETS_2.has((prev + last).toLowerCase())) return m - 2;
        }
        return m - 1;
    }

    function syllabifyPlainWord(word, totalSuffixLen) {
        if (!word) return [];

        const fullWordLower = word.toLowerCase();
        const units = tokenizePhonological(word);
        const silentStartOffset = word.length - totalSuffixLen;
        const segments = [];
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

        const nucleusIndices = [];
        segments.forEach((seg, idx) => {
            if (seg.type === 'N') nucleusIndices.push(idx);
        });

        if (nucleusIndices.length === 0) {
            return [{ text: word, units }];
        }

        const syllables = [];
        let pendingOnsetUnits = nucleusIndices[0] > 0 ? segments[0].units.slice() : [];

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
                for (let tail = nIdx + 1; tail < segments.length; tail++) {
                    sylUnits.push(...segments[tail].units);
                }
            }

            syllables.push({
                text: sylUnits.map((u) => u.text).join(''),
                units: sylUnits
            });
        }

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

    function syllabifyWord(word, totalSuffixLen) {
        const apostropheMatch = word.match(/^([^'’]+['’])(.+)$/);
        if (!apostropheMatch) {
            return syllabifyPlainWord(word, totalSuffixLen).map((s) => s.text);
        }

        const leftWithApos = apostropheMatch[1];
        const rightPart = apostropheMatch[2];
        const leftBare = leftWithApos.slice(0, -1);
        const aposChar = leftWithApos.slice(-1);

        const rightSyllables = syllabifyWord(rightPart, totalSuffixLen);
        if (rightSyllables.length === 0) return [word];

        const leftHasVowel =
            /[aeiouyéèêëàâîïôùûüœæ]/i.test(leftBare) &&
            !/^qu$/i.test(leftBare);

        if (!leftHasVowel) {
            rightSyllables[0] = leftWithApos + rightSyllables[0];
            return rightSyllables;
        }

        const trailingElision = leftBare.match(/^(.*?)(qu|[^aeiouyéèêëàâîïôùûüœæ])$/i);
        if (trailingElision && trailingElision[1].length > 0) {
            const leftSyllables = syllabifyPlainWord(trailingElision[1], 0).map((s) => s.text);
            rightSyllables[0] = trailingElision[2] + aposChar + rightSyllables[0];
            return leftSyllables.concat(rightSyllables);
        }

        const leftSyllables = syllabifyPlainWord(leftBare, 0).map((s) => s.text);
        if (leftSyllables.length > 0) {
            leftSyllables[leftSyllables.length - 1] += aposChar;
        }
        return leftSyllables.concat(rightSyllables);
    }

    function extractInitialSilentH(syllable) {
        const match = syllable.match(/^((?:[a-zA-Z]+['’])?)(h)(.*)$/i);
        if (!match) return null;
        return { beforeH: match[1], hChar: match[2], afterH: match[3] };
    }

    let globalSegmentToggle = true;

    function processTextNodeSegments(node) {
        const text = node.nodeValue;
        if (!text.trim() && text.length > 0) {
            const span = document.createElement('span');
            span.setAttribute('data-syllable', 'true');
            span.style.color = globalSegmentToggle ? color1 : color2;
            span.textContent = text;
            if (node.parentNode) node.parentNode.replaceChild(span, node);
            return;
        }

        const fragment = document.createDocumentFragment();
        const parts = text.split(/([.,;:!?…()]+[\s\u00A0]*)/);

        parts.forEach(part => {
            if (!part) return;

            const isPunctuation = /^[.,;:!?…()]+[\s\u00A0]*$/.test(part);
            const hasOpeningParen = /\(/.test(part);

            if (isPunctuation && hasOpeningParen) {
                globalSegmentToggle = !globalSegmentToggle;
            }

            const span = document.createElement('span');
            span.setAttribute('data-syllable', 'true');
            span.style.color = globalSegmentToggle ? color1 : color2;
            span.textContent = part;
            fragment.appendChild(span);

            if (isPunctuation && !hasOpeningParen) {
                globalSegmentToggle = !globalSegmentToggle;
            }
        });

        if (node.parentNode) {
            node.parentNode.replaceChild(fragment, node);
        }
    }

    function processTextNode(node) {
        const text = node.nodeValue;
        if (!text.trim()) return;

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

        for (let i = 0; i < tokens.length - 2; i++) {
            if (tokens[i].type === 'word' && tokens[i + 1].type === 'nonWord' && tokens[i + 2].type === 'word') {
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

        let wordToggle = true;

        tokens.forEach(token => {
            if (token.type === 'word') {
                const { silentLen, liaisonLen } = analyzeSuffix(token.text, Boolean(token.hasLiaison));
                const totalSuffixLen = silentLen + liaisonLen;
                const parts = syllabifyWord(token.text, totalSuffixLen);

                parts.forEach((part, index) => {
                    const isFirst = (index === 0);
                    const isLast = (index === parts.length - 1);

                    const span = document.createElement('span');
                    span.setAttribute('data-syllable', 'true');
                    span.style.color = wordToggle ? color1 : color2;

                    let beforeH = '';
                    let prefix = '';
                    let currentPart = part;
                    let silentText = '';
                    let liaisonText = '';

                    if (isFirst || /['’]h/i.test(currentPart)) {
                        const hInfo = extractInitialSilentH(currentPart);
                        if (hInfo) {
                            beforeH = hInfo.beforeH;
                            prefix = hInfo.hChar;
                            currentPart = hInfo.afterH;
                        }
                    }

                    if (isLast && totalSuffixLen > 0 && currentPart.length >= totalSuffixLen) {
                        liaisonText = liaisonLen > 0 ? currentPart.slice(currentPart.length - liaisonLen) : '';
                        silentText = silentLen > 0
                            ? currentPart.slice(currentPart.length - totalSuffixLen, currentPart.length - liaisonLen)
                            : '';
                        currentPart = currentPart.slice(0, currentPart.length - totalSuffixLen);
                    }

                    if (beforeH) {
                        span.appendChild(document.createTextNode(beforeH));
                    }
                    if (prefix) {
                        const muteSpan = document.createElement('span');
                        muteSpan.textContent = prefix;
                        muteSpan.style.color = MUTE_COLOR;
                        span.appendChild(muteSpan);
                    }
                    if (currentPart) {
                        span.appendChild(document.createTextNode(currentPart));
                    }
                    if (silentText) {
                        const muteSpan = document.createElement('span');
                        muteSpan.textContent = silentText;
                        muteSpan.style.color = MUTE_COLOR;
                        span.appendChild(muteSpan);
                    }
                    if (liaisonText) {
                        const liaisonSpan = document.createElement('span');
                        liaisonSpan.textContent = liaisonText;
                        span.appendChild(liaisonSpan);
                    }

                    if (beforeH.length > 0 || currentPart.length > 0 || liaisonText.length > 0) {
                        wordToggle = !wordToggle;
                    }
                    fragment.appendChild(span);
                });
            } else if (token.type === 'nonWord') {
                if (token.isLiaisonSpace) {
                    const liaisonSpan = document.createElement('span');
                    liaisonSpan.textContent = "‿";
                    liaisonSpan.style.color = MUTE_COLOR;
                    liaisonSpan.setAttribute('data-syllable', 'true');

                    fragment.appendChild(liaisonSpan);
                    fragment.appendChild(document.createTextNode("\u200B"));

                    if (token.text.length > 1) {
                        fragment.appendChild(document.createTextNode(token.text.slice(1)));
                    }
                } else {
                    fragment.appendChild(document.createTextNode(token.text));
                }
            }
        });

        if (node.parentNode) {
            node.parentNode.replaceChild(fragment, node);
        }
    }

    function colorizeTree(root) {
        const treeWalker = document.createTreeWalker(
            root,
            NodeFilter.SHOW_TEXT,
            {
                acceptNode: function (node) {
                    if (node.parentNode) {
                        const tag = node.parentNode.nodeName.toLowerCase();
                        if (['script', 'style', 'noscript', 'code', 'textarea', 'sup', 'sub'].includes(tag) ||
                            node.parentNode.isContentEditable) {
                            return NodeFilter.FILTER_REJECT;
                        }
                        if (node.parentNode.hasAttribute('data-syllable') ||
                            node.parentNode.closest('[data-syllable]')) {
                            return NodeFilter.FILTER_REJECT;
                        }
                    }
                    return NodeFilter.FILTER_ACCEPT;
                }
            },
            false
        );

        const nodes = [];
        while (treeWalker.nextNode()) {
            nodes.push(treeWalker.currentNode);
        }

        nodes.forEach(node => {
            if (currentReadingMode === 'segments') {
                processTextNodeSegments(node);
            } else {
                processTextNode(node);
            }
        });
    }

    let observer;
    let timeoutId = null;
    let currentReadingMode = 'syllables';

    function initObserver() {
        observer = new MutationObserver((mutations) => {
            clearTimeout(timeoutId);

            timeoutId = setTimeout(() => {
                observer.disconnect();

                const nodesToProcess = [];

                for (const mutation of mutations) {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (!node.hasAttribute('data-syllable') && !node.closest('[data-syllable]')) {
                                nodesToProcess.push(node);
                            }
                        } else if (node.nodeType === Node.TEXT_NODE) {
                            if (node.parentNode && !node.parentNode.closest('[data-syllable]')) {
                                nodesToProcess.push(node);
                            }
                        }
                    }
                }

                nodesToProcess.forEach(node => {
                    if (node.nodeType === Node.TEXT_NODE) {
                        if (node.parentNode && !node.parentNode.closest('[data-syllable]')) {
                            if (currentReadingMode === 'segments') {
                                processTextNodeSegments(node);
                            } else {
                                processTextNode(node);
                            }
                        }
                    } else {
                        colorizeTree(node);
                    }
                });

                if (document.body) {
                    observer.observe(document.body, { childList: true, subtree: true });
                }
            }, 100);
        });

        if (document.body) {
            observer.observe(document.body, { childList: true, subtree: true });
        }
    }

    function removeColorization() {
        if (observer) observer.disconnect();
        const elements = document.querySelectorAll('[data-syllable]');
        elements.forEach(el => {
            const text = el.textContent === '‿' ? ' ' : el.textContent;
            const textNode = document.createTextNode(text);
            if (el.parentNode) {
                el.parentNode.replaceChild(textNode, el);
            }
        });
        document.body.normalize();
    }

    function runAll() {
        if (observer) observer.disconnect();
        globalSegmentToggle = true;
        colorizeTree(document.body);

        if (!observer) {
            initObserver();
        } else if (document.body) {
            observer.observe(document.body, { childList: true, subtree: true });
        }
    }

    function initExtension() {
        chrome.storage.sync.get({
            isEnabled: true,
            readingMode: 'syllables',
            accentColor: '#E67E22'
        }, (data) => {
            if (data.isEnabled) {
                currentReadingMode = data.readingMode;
                color2 = data.accentColor;
                runAll();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initExtension);
    } else {
        initExtension();
    }
}
