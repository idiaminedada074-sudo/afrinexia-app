/**
 * Logique pure pour le traducteur dynamique du module 02. AFRI VOICE.
 * - Regroupe la détection de langue et la traduction en un seul appel API.
 * - Met en cache local (mémoire + localStorage) les traductions déjà effectuées.
 * - Assure la liaison naturelle des consonnes nasales africaines (Mb, Nd, Ng, Nz)
 *   et le nettoyage des tirets syllabiques pour la synthèse vocale.
 */

import { formatForAfricanTTS } from './voiceEngine';

export type VoiceTranslationRegister = 'Courant' | 'Formel';

export interface VoiceTranslationPayload {
  translation: string;
  pronunciation: string;
  culturalNote: string;
  langue_detectee?: string;
  registre?: VoiceTranslationRegister;
}

export const VOICE_TRANSLATION_CACHE_KEY = 'aa_voice_translation_cache_v1';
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

export function buildVoiceTranslateSystemInstruction(params: {
  sourceLang?: unknown;
  targetLang?: unknown;
  register?: unknown;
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

  const systemInstruction = `Tu es un expert linguistique d'AFRINEXIA à Brazzaville. En un seul traitement, identifie la langue réelle du texte fourni (si source = "${sourceLang}") et traduis fidèlement et naturellement ce texte vers ${targetLang} en respectant le registre ${register}.
Règles idiomatiques et orthographiques obligatoires :
- Pour les langues locales comme le Lingala et le Kituba, utilise toujours les expressions courantes, naturelles et authentiques parlées à Brazzaville plutôt que des traductions littérales mot à mot.
- Pour l'Arabe tchadien (Arabe choa / véhiculaire du Tchad), utilise exclusivement les tournures authentiques parlées à N'Djaména, Abéché et Moundou (ex. "Salaam alekoum", "Lalêkou", "Inta afé ?", "Ana afé, shukkran", "Marhaban, kef ana nagdar ni'aawinak ?", "Da bekam ?", "Naggis al-taman chiya, min fadlak.") et jamais d'arabe égyptien ou moyen-oriental.
- Interdiction stricte : ne traduis JAMAIS "Bienvenue" par "mbote" (ou "Mbote"). Pour "Bienvenue", utilise obligatoirement "Boyei malamu" en lingala et "Kwiza mbote" en kituba. "Mbote" sert uniquement à saluer ("Bonjour" / "Salut"). Exemple pour "Bonjour, bienvenue à Brazzaville" : "Mbote, boyei malamu na Brazzaville" en lingala et "Mbote, kwiza mbote na Brazzaville" en kituba.
- Dans le champ 'translation', écris toujours "Mbote" sans accent sur le "e" (jamais "Mboté" ni "M'boté").
- Interdiction stricte : n'utilise JAMAIS d'astérisques (** ou *) ni le mot « brouillon » dans aucun champ de la réponse JSON.
- Anti-hallucination (02. AFRI VOICE) : donne une traduction directe, une phonétique simple et un contexte utile sans inventer l'origine. Si une origine ou nuance manque, écris "Non confirmé (à vérifier sur source officielle)" et n'écris jamais "Donnée vérifiée" ni "Informations vérifiées".
Réponds uniquement au format JSON avec : 'detectedLanguage' (nom exact en français de la langue détectée, ex. "Français", "Lingala", "Anglais"), 'translation' (traduction exacte, naturelle et idiomatique, sans astérisques), 'pronunciation' (transcription phonétique syllabique 100 % francophone pour un lecteur francophone : interdis strictement l'orthographe anglaise comme "ee", "oo", "oh", "ah", "uh", "ay" ; ne sépare JAMAIS les préfixes nasals africains Mb, Nd, Ng, Nz par un tiret — interdis absolument "M-bo-té" ou "N-de-ngué", écris-les toujours attachés à la syllabe suivante comme "Mbo-té", "Ndén-gué", "Ngon-ga", "Zan-do" ; et termine toujours les "e" prononcés par un accent aigu "é" pour éviter qu'ils soient muets en français, exemple : "Mbo-té, lo-bi o-ko-za-la na zan-do To-tal", sans astérisques) et 'culturalNote' (courte note utile sur l'usage réel du terme traduit sans inventer l'origine, sans astérisques).`;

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

  const basePayload: VoiceTranslationPayload = {
    translation: normalizeWrittenLocalTranslation(rawTranslation),
    pronunciation: sanitizeAfricanPronunciation(stripVoiceAsterisks(rawPronunciation)),
    culturalNote: stripVoiceAsterisks(rawCulturalNote),
    langue_detectee: rawDetected ? stripVoiceAsterisks(rawDetected) : rawDetected,
    registre: defaults?.register,
  };

  return enforceAuthenticWelcomeTranslation(basePayload, {
    sourceText: defaults?.sourceText,
    targetLang: defaults?.targetLang,
  });
}
