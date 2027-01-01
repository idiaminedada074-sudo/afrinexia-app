/**
 * Logique pure pour le traducteur dynamique du module 02. AFRI VOICE.
 * - Regroupe la détection de langue et la traduction en un seul appel API.
 * - Met en cache local (mémoire + localStorage) les traductions déjà effectuées.
 * - Assure la liaison naturelle des consonnes nasales africaines (Mb, Nd, Ng, Nz)
 *   et le nettoyage des tirets syllabiques pour la synthèse vocale.
 */

import { formatForAfricanTTS } from './voiceEngine';

export type VoiceTranslationRegister = 'Courant' | 'Formel';

export type VoiceTranslationSourceType =
  | 'hybrid_exact'
  | 'hybrid_close'
  | 'ai_guided'
  | 'ai_direct';

export interface VoiceTranslationPayload {
  translation: string;
  pronunciation: string;
  culturalNote: string;
  langue_detectee?: string;
  registre?: VoiceTranslationRegister;
  sourceType?: VoiceTranslationSourceType;
  matchedSourceFr?: string;
  referenceCount?: number;
  hybridEntryId?: string;
}

export const VOICE_TRANSLATION_CACHE_KEY = 'aa_voice_translation_cache_v2';
const MAX_CACHE_ENTRIES = 60;
const memoryTranslationCache = new Map<string, VoiceTranslationPayload>();

export function normalizeVoiceRegister(rawRegister?: unknown): VoiceTranslationRegister {
  const s = typeof rawRegister === 'string' ? rawRegister.trim().toLowerCase() : '';
  if (s === 'formel' || s.includes('formel') || s.includes('poli') || s.includes('respectueux')) {
    return 'Formel';
  }
  return 'Courant';
}

export function buildVoiceCacheKey(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
  register: VoiceTranslationRegister | string;
}): string {
  const normText = params.text.trim().replace(/\s+/g, ' ').toLowerCase();
  const normSource = params.sourceLang.trim().toLowerCase();
  const normTarget = params.targetLang.trim().toLowerCase();
  const normReg = normalizeVoiceRegister(params.register).toLowerCase();
  return `${normSource}::${normTarget}::${normReg}::${normText}`;
}

export function stripVoiceAsterisks(text: string): string {
  if (!text) return '';
  return text
    .replace(/^([ \t]*)\*{1,3}[ \t]+/gm, '$1- ')
    .replace(/\*\*+/g, '')
    .replace(/\*/g, '')
    .trim();
}

export function stripSpeechUiLabels(text: string): string {
  if (!text) return '';
  return stripVoiceAsterisks(text)
    .replace(/\n+\s*Prononciation(?:\s*\([^)]*\))?\s*:[\s\S]*$/i, '')
    .replace(
      /^(?:Traduction(?:\s*\([^)]*\))?|Prononciation(?:\s*\([^)]*\))?|N[ée]gociation|Salutation|R[ée]ponse\s+polie|Accueil|Prix|Sens\s+en\s+fran[çc]ais)(?:\s*:\s*|\s*\n+\s*)/i,
      ''
    )
    .trim();
}

export function normalizeWrittenLocalTranslation(text: string): string {
  if (!text) return '';
  return stripSpeechUiLabels(text).replace(
    /(^|[^A-Za-zÀ-ÖØ-öø-ÿ])([Mm])['’]?boté(?![A-Za-zÀ-ÖØ-öø-ÿ])/g,
    '$1$2bote'
  );
}

export function enforceAuthenticWelcomeTranslation(
  payload: VoiceTranslationPayload,
  context?: { sourceText?: string; targetLang?: string }
): VoiceTranslationPayload {
  const sourceNorm = (context?.sourceText || '')
    .trim()
    .replace(/[!?.…]+$/g, '')
    .trim()
    .toLowerCase();
  const targetNorm = (context?.targetLang || '').trim().toLowerCase();
  const transNorm = payload.translation
    .trim()
    .replace(/[!?.…]+$/g, '')
    .trim()
    .toLowerCase();

  if (
    (sourceNorm === 'bonjour, bienvenue à brazzaville' ||
      sourceNorm === 'bonjour, bienvenue a brazzaville') &&
    !transNorm.includes('boyei malamu') &&
    !transNorm.includes('kwiza mbote') &&
    !transNorm.includes('kwisa mbote')
  ) {
    if (targetNorm.includes('lingala')) {
      return {
        ...payload,
        translation: 'Mbote, boyei malamu na Brazzaville',
        pronunciation: 'Mbo-té, bo-yé-i ma-la-mou na Bra-za-vil',
      };
    }
    if (targetNorm.includes('kituba') || targetNorm.includes('munukutuba')) {
      return {
        ...payload,
        translation: 'Mbote, kwiza mbote na Brazzaville',
        pronunciation: 'Mbo-té, koui-za mbo-té na Bra-za-vil',
      };
    }
  }

  if (sourceNorm !== 'bienvenue') return payload;

  if (transNorm === 'mbote' || transNorm === 'mboté' || transNorm === "m'boté") {
    if (targetNorm.includes('lingala')) {
      return {
        ...payload,
        translation: 'Boyei malamu',
        pronunciation: 'Bo-yé-i ma-la-mou',
      };
    }
    if (targetNorm.includes('kituba') || targetNorm.includes('munukutuba')) {
      return {
        ...payload,
        translation: 'Kwiza mbote',
        pronunciation: 'Koui-za mbo-té',
      };
    }
  }
  return payload;
}

export function getCachedVoiceTranslation(
  cacheKey: string,
  context?: { sourceText?: string; targetLang?: string }
): VoiceTranslationPayload | null {
  if (!cacheKey) return null;
  const memHit = memoryTranslationCache.get(cacheKey);
  if (memHit) return enforceAuthenticWelcomeTranslation(memHit, context);

  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(VOICE_TRANSLATION_CACHE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw) as Record<string, VoiceTranslationPayload>;
    const hit = store?.[cacheKey];
    if (hit && typeof hit.translation === 'string' && hit.translation.trim()) {
      const cleanedHit = enforceAuthenticWelcomeTranslation(
        {
          ...hit,
          translation: normalizeWrittenLocalTranslation(hit.translation),
          pronunciation: sanitizeAfricanPronunciation(stripVoiceAsterisks(hit.pronunciation || '')),
          culturalNote: stripVoiceAsterisks(hit.culturalNote || ''),
          langue_detectee: hit.langue_detectee ? stripVoiceAsterisks(hit.langue_detectee) : hit.langue_detectee,
        },
        context
      );
      memoryTranslationCache.set(cacheKey, cleanedHit);
      return cleanedHit;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveCachedVoiceTranslation(
  cacheKey: string,
  payload: VoiceTranslationPayload
): void {
  if (!cacheKey || !payload.translation?.trim()) return;
  memoryTranslationCache.set(cacheKey, payload);

  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(VOICE_TRANSLATION_CACHE_KEY);
    const store: Record<string, VoiceTranslationPayload> = raw ? JSON.parse(raw) : {};
    if (cacheKey in store) {
      delete store[cacheKey];
    }
    store[cacheKey] = payload;

    const keys = Object.keys(store);
    if (keys.length > MAX_CACHE_ENTRIES) {
      const excess = keys.length - MAX_CACHE_ENTRIES;
      for (let i = 0; i < excess; i += 1) {
        delete store[keys[i]];
      }
    }
    localStorage.setItem(VOICE_TRANSLATION_CACHE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function clearVoiceTranslationCache(): void {
  memoryTranslationCache.clear();
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(VOICE_TRANSLATION_CACHE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Empêche toute séparation par tiret des préfixes nasals africains (Mb, Nd, Ng, Nz, Mp, Nk, Nt, Ns)
 * dans la ligne « Prononciation » (ex. "M-bo-té" -> "Mbo-té", "N-dén-gué" -> "Ndén-gué").
 */
export function sanitizeAfricanPronunciation(pronunciation: string): string {
  if (!pronunciation) return '';
  return pronunciation
    .replace(/(^|[\s'’"(/,-])([mnMN])-(?=[bdgzkptsBDGZKPTS])/g, '$1$2')
    .trim();
}

/**
 * Nettoie une ligne « Prononciation » syllabique pour une lecture fluide d'un seul trait
 * par la synthèse vocale via le filtre phonétique africain (formatForAfricanTTS).
 */
export function cleanPronunciationForSpeech(text: string): string {
  if (!text) return '';
  return formatForAfricanTTS(sanitizeAfricanPronunciation(text));
}

/**
 * Nettoie les gloses/explications parasites pouvant être ajoutées par un modèle
 * dans la ligne « Prononciation » (ex. "(variante locale)" ou "ou bien ...").
 */
function stripPronunciationNoiseForComparison(text: string): string {
  return stripSpeechUiLabels(text)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalise un mot vers un squelette phonétique neutre pour vérifier que la ligne
 * « Prononciation » correspond réellement aux mêmes mots que la traduction écrite.
 */
function foldWordForPhoneticMatch(rawWord: string): string {
  return rawWord
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’\-]/g, '')
    .replace(/ou/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/ch|sh/g, 's')
    .replace(/qu|ck|c/g, 'k')
    .replace(/gu/g, 'g')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1')
    .replace(/[^a-z0-9]/g, '');
}

function tokenizeComparableWords(text: string): string[] {
  return text
    .replace(/[/.,!?;:«»"()[\]{}…]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok.length > 0 && !/^-+$/.test(tok));
}

function isTokenPhoneticMatch(transWord: string, pronWord: string): boolean {
  const a = foldWordForPhoneticMatch(transWord);
  const b = foldWordForPhoneticMatch(pronWord);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b.slice(0, 3)) || b.startsWith(a.slice(0, 3)))) {
    return true;
  }
  const minLen = Math.min(a.length, b.length);
  const maxLen = Math.max(a.length, b.length);
  if (minLen < 2 || maxLen > minLen * 2 + 2) return false;
  let shared = 0;
  for (let i = 0; i < minLen; i += 1) {
    if (a[i] === b[i]) shared += 1;
  }
  if (shared / maxLen >= 0.5) return true;
  const setA = new Set(a.split(''));
  const setB = new Set(b.split(''));
  let overlap = 0;
  for (const ch of setA) {
    if (setB.has(ch)) overlap += 1;
  }
  return overlap / Math.max(setA.size, setB.size) >= 0.65;
}

/**
 * Vérifie que la ligne « Prononciation » retranscrit bien la MÊME phrase que la traduction écrite
 * (même ordre, nombre de mots cohérent et squelette phonétique concordant pour l'écriture latine).
 */
export function hasAlignedPronunciation(translation: string, pronunciation?: string): boolean {
  const cleanTrans = stripPronunciationNoiseForComparison(translation);
  const cleanPron = stripPronunciationNoiseForComparison(pronunciation || '');
  if (!cleanTrans || !cleanPron) return false;

  const transWords = tokenizeComparableWords(cleanTrans);
  const pronWords = tokenizeComparableWords(cleanPron);
  if (transWords.length === 0 || pronWords.length === 0) return false;

  // Pour les écritures non latines (arabe, amharique, mandarin, etc.), vérifier la cohérence du volume de mots.
  const hasNonLatin = /[^\u0000-\u024F\s.,!?;:'"’«»()-]/.test(cleanTrans);
  if (hasNonLatin) {
    const ratio = pronWords.length / transWords.length;
    return ratio >= 0.4 && ratio <= 2.5;
  }

  // En écriture latine, tolérer les petits écarts de découpage (ex. "d'ami" vs "da mi" ou tirets isolés).
  const allowedDelta = Math.max(1, Math.ceil(transWords.length * 0.35));
  if (Math.abs(transWords.length - pronWords.length) > allowedDelta) {
    return false;
  }

  // Compare mot à mot avec un léger décalage possible (fenêtre ±1) pour éviter les faux rejets.
  let matched = 0;
  for (let i = 0; i < transWords.length; i += 1) {
    const start = Math.max(0, i - 1);
    const end = Math.min(pronWords.length - 1, i + 1);
    let found = false;
    for (let j = start; j <= end; j += 1) {
      if (isTokenPhoneticMatch(transWords[i], pronWords[j])) {
        found = true;
        break;
      }
    }
    if (found) matched += 1;
  }

  const ratio = matched / transWords.length;
  return transWords.length === 1 ? matched === 1 : ratio >= 0.5;
}

/**
 * Retourne le texte exact à prononcer pour une langue locale :
 * - Si la ligne « Prononciation » correspond fidèlement à la traduction écrite, on lit la prononciation.
 * - En cas d'écart ou de contradiction entre l'écrit et la phonétique, on lit directement la traduction écrite
 *   afin que la voix ne dise JAMAIS une phrase différente du texte affiché.
 */
export function resolveAlignedPronunciationForSpeech(
  translation: string,
  pronunciation?: string
): string {
  const cleanTrans = stripSpeechUiLabels(translation)
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanPronRaw = stripSpeechUiLabels(pronunciation || '');
  const cleanPron = cleanPronRaw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])-(?=[A-Za-zÀ-ÖØ-öø-ÿ])/g, '$1')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanPron && hasAlignedPronunciation(cleanTrans, cleanPronRaw)) {
    return cleanPron;
  }

  return cleanTrans;
}

export function buildVoiceTranslateSystemInstruction(params: {
  sourceLang?: unknown;
  targetLang?: unknown;
  register?: unknown;
  referenceContext?: unknown;
}): {
  sourceLang: string;
  targetLang: string;
  register: VoiceTranslationRegister;
  systemInstruction: string;
} {
  const sourceLang =
    typeof params.sourceLang === 'string' && params.sourceLang.trim()
      ? params.sourceLang.trim()
      : 'Détection automatique';
  const targetLang =
    typeof params.targetLang === 'string' && params.targetLang.trim()
      ? params.targetLang.trim()
      : 'Lingala';
  const register = normalizeVoiceRegister(params.register);
  const referenceContext =
    typeof params.referenceContext === 'string' && params.referenceContext.trim()
      ? params.referenceContext.trim()
      : '';
  const referenceBlock = referenceContext
    ? `\nRÉFÉRENCES DE LA BASE HYBRIDE AFRINEXIA (à respecter en priorité pour le vocabulaire, la grammaire et le style local) :\n${referenceContext}\n`
    : '';

  const systemInstruction = `Tu es un interprète natif expert d'AFRINEXIA basé à Brazzaville, spécialisé dans les langues africaines vivantes (Lingala de Brazzaville, Kituba / Munukutuba, Swahili, Arabe tchadien, Sara, Wolof et autres langues du continent). En un seul traitement, identifie la langue réelle du texte fourni (si source = "${sourceLang}") et traduis ce texte vers ${targetLang} exactement comme le dirait un locuteur natif au quotidien, en respectant le registre ${register}.
Définition stricte des registres :
- Courant : expression naturelle, vivante et authentique parlée dans la rue, au marché ou en famille (jamais scolaire ni artificielle).
- Formel : tournure polie, respectueuse et soignée adaptée aux aînés, à l'administration ou aux échanges professionnels.${referenceBlock}
Règles idiomatiques et orthographiques obligatoires :
- Zéro traduction mot à mot ou robotique : reformule toujours selon le génie réel de la langue cible et produis UNE SEULE expression authentique parlée au quotidien (pas de double variante séparée par "/" ni d'explication entre parenthèses dans 'translation' ou 'pronunciation').
- Pour le Lingala de Brazzaville et le Kituba / Munukutuba, utilise les tournures naturelles de Brazzaville et Pointe-Noire (et précise dans culturalNote s'il existe une nuance avec Kinshasa ou une autre ville).
- Pour l'Arabe tchadien (Arabe choa / véhiculaire du Tchad), utilise exclusivement les tournures authentiques parlées à N'Djaména, Abéché et Moundou (ex. "Salaam alekoum", "Lalêkou", "Inta afé ?", "Ana afé, shukkran", "Marhaban, kef ana nagdar ni'aawinak ?", "Da bekam ?", "Naggis al-taman chiya, min fadlak.") et jamais d'arabe égyptien ou moyen-oriental.
- Interdiction stricte : ne traduis JAMAIS "Bienvenue" par "mbote" (ou "Mbote"). Pour "Bienvenue", utilise obligatoirement "Boyei malamu" en lingala et "Kwiza mbote" en kituba. "Mbote" sert uniquement à saluer ("Bonjour" / "Salut"). Exemple pour "Bonjour, bienvenue à Brazzaville" : "Mbote, boyei malamu na Brazzaville" en lingala et "Mbote, kwiza mbote na Brazzaville" en kituba.
- Dans le champ 'translation', écris toujours "Mbote" sans accent sur le "e" (jamais "Mboté" ni "M'boté").
- ALIGNEMENT STRICT ÉCRIT / VOIX (PRIORITÉ ABSOLUE) : le champ 'pronunciation' doit retranscrire EXACTEMENT la MÊME phrase que 'translation', mot pour mot, dans le même ordre exact, sans ajouter, supprimer, résumer ni remplacer aucun mot. Ne mets JAMAIS de note, de parenthèse ni de phrase différente dans 'pronunciation'.
- Interdiction stricte : n'utilise JAMAIS d'astérisques (** ou *) ni le mot « brouillon » dans aucun champ de la réponse JSON.
- Anti-hallucination (02. AFRI VOICE) : donne une traduction directe, une phonétique simple et un contexte utile sans inventer l'origine. Si une origine ou nuance manque, écris "Non confirmé (à vérifier sur source officielle)" et n'écris jamais "Donnée vérifiée" ni "Informations vérifiées".
Réponds uniquement au format JSON avec : 'detectedLanguage' (nom exact en français de la langue détectée, ex. "Français", "Lingala", "Anglais"), 'translation' (une seule traduction authentique, exacte, naturelle et idiomatique, sans astérisques ni parenthèses), 'pronunciation' (transcription phonétique syllabique 100 % francophone MOT POUR MOT de 'translation' : interdis strictement l'orthographe anglaise comme "ee", "oo", "oh", "ah", "uh", "ay" ; ne sépare JAMAIS les préfixes nasals africains Mb, Nd, Ng, Nz par un tiret — écris-les toujours attachés à la syllabe suivante comme "Mbo-té", "Ndén-gué", "Ngon-ga", "Zan-do" ; et termine toujours les "e" prononcés par un accent aigu "é" pour éviter qu'ils soient muets en français, sans astérisques ni parenthèses) et 'culturalNote' (contexte d'usage et variante locale réelle, ex. Brazzaville, Pointe-Noire, Kinshasa, N'Djaména ou Dakar, sans inventer l'origine ni mettre d'astérisques).`;

  return {
    sourceLang,
    targetLang,
    register,
    systemInstruction,
  };
}

export function normalizeVoiceTranslationResponse(
  raw: Record<string, unknown> | null | undefined,
  defaults?: {
    sourceLang?: string;
    targetLang?: string;
    sourceText?: string;
    register?: VoiceTranslationRegister;
  }
): VoiceTranslationPayload {
  const obj = raw ?? {};
  const rawTranslation =
    typeof obj.translation === 'string'
      ? obj.translation
      : typeof obj.traduction === 'string'
        ? obj.traduction
        : '';
  const rawPronunciation =
    typeof obj.pronunciation === 'string'
      ? obj.pronunciation
      : typeof obj.phonetique === 'string'
        ? obj.phonetique
        : '';
  const rawCulturalNote =
    typeof obj.culturalNote === 'string'
      ? obj.culturalNote
      : typeof obj.note_culturelle === 'string'
        ? obj.note_culturelle
        : '';
  const rawDetected =
    typeof obj.detectedLanguage === 'string' && obj.detectedLanguage.trim()
      ? obj.detectedLanguage.trim()
      : typeof obj.langue_detectee === 'string' && obj.langue_detectee.trim()
        ? obj.langue_detectee.trim()
        : defaults?.sourceLang;

  const cleanTranslation = normalizeWrittenLocalTranslation(rawTranslation);
  const cleanPron = sanitizeAfricanPronunciation(stripVoiceAsterisks(rawPronunciation));
  const finalPronunciation =
    cleanPron && hasAlignedPronunciation(cleanTranslation, cleanPron)
      ? cleanPron
      : cleanTranslation;

  const rawSourceType = obj.sourceType;
  const sourceType: VoiceTranslationSourceType | undefined =
    rawSourceType === 'hybrid_exact' ||
    rawSourceType === 'hybrid_close' ||
    rawSourceType === 'ai_guided' ||
    rawSourceType === 'ai_direct'
      ? rawSourceType
      : undefined;
  const rawRefCount = typeof obj.referenceCount === 'number' ? obj.referenceCount : undefined;

  const basePayload: VoiceTranslationPayload = {
    translation: cleanTranslation,
    pronunciation: finalPronunciation,
    culturalNote: stripVoiceAsterisks(rawCulturalNote),
    langue_detectee: rawDetected ? stripVoiceAsterisks(rawDetected) : rawDetected,
    registre: defaults?.register,
    ...(sourceType ? { sourceType } : {}),
    ...(typeof rawRefCount === 'number' ? { referenceCount: rawRefCount } : {}),
  };

  return enforceAuthenticWelcomeTranslation(basePayload, {
    sourceText: defaults?.sourceText,
    targetLang: defaults?.targetLang,
  });
}
