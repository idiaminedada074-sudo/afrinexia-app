/**
 * Pré-filtrage intelligent, regroupement par consensus et diagnostic AFRI IA
 * pour la file « Suggestions linguistiques reçues » du Module 12 (AFRI MANAGEMENT).
 */

import { CENTRAL_LANGUAGE_CATALOG } from './ecosystem';
import type { LanguageSuggestionItem, PhraseUsageKey } from './voiceCommunityHelpers';

export type SuggestionBlockReason = 'empty' | 'url' | 'gibberish' | 'offensive';

export type SuggestionDiagnosticLevel =
  | 'coherent'
  | 'regional_variant'
  | 'incoherent_mix';

export interface SuggestionDiagnostic {
  level: SuggestionDiagnosticLevel;
  badgeLabel: string;
  reason: string;
}

export interface GroupedLanguageSuggestion {
  groupKey: string;
  representative: LanguageSuggestionItem;
  suggestionIds: string[];
  consensusCount: number;
  cities: string[];
  diagnostic: SuggestionDiagnostic;
}

export interface FilteredSuggestionsResult {
  groups: GroupedLanguageSuggestion[];
  blockedCount: number;
  blockedReasons: SuggestionBlockReason[];
  totalPendingAnalyzed: number;
}

const URL_PATTERN =
  /(?:https?:\/\/|ftp:\/\/|www\.|wa\.me\/|t\.me\/|bit\.ly\/|\b[a-z0-9-]{2,}\.(?:com|net|org|fr|cg|io|co|biz|info|xyz|tk|me|ly|app|africa)\b)/i;

const OFFENSIVE_WORDS_REGEX =
  /\b(?:connard|connards|connasse|salope|salopes|putain|pute|encule|enculer|encules|batard|batards|fdp|ntm|merde|fuck|fucking|bitch|asshole|motherfucker|nigger|nigga|shit|idiot|idiots|imbecile|zoba|libolo|masoko)\b/i;

const KEYBOARD_MASH_REGEX =
  /(?:asdf|qsdf|azerty|qwerty|zxcv|hjkl|wxcv|fghj|dfgh|jklm|qwer|tyui|uiop|ghjk)/i;

const NON_LATIN_SCRIPT_REGEX =
  /[\u0600-\u06FF\u1200-\u137F\u2D30-\u2D7F\u4E00-\u9FFF]/;

const LATIN_VOWEL_REGEX = /[aeiouyàâäéèêëîïôöùûüɔɛəɨʉœæ]/i;
const CONSONANT_RUN_REGEX = /[bcdfghjklmnpqrstvwxz]{5,}/i;

function stripDiacritics(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function normalizeConsensusExpression(value: string): string {
  return stripDiacritics(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[?!.,;:«»"']+$/g, '')
    .replace(/^[«»"']+/g, '')
    .trim();
}

function isGibberishText(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;

  // Caractères de lettre Unicode (toutes écritures confondues)
  const letters = trimmed.match(/\p{L}/gu) || [];
  if (letters.length < 2) return true;

  // Répétition abusive du même caractère (4+ fois de suite, ex. "aaaaa", "zzzzz")
  if (/(.)\1{3,}/u.test(trimmed.replace(/\s+/g, ''))) {
    return true;
  }

  // Séquences clavier aléatoires
  if (KEYBOARD_MASH_REGEX.test(trimmed)) {
    return true;
  }

  // Taux anormal de symboles spéciaux / chiffres (hors écritures non latines et prix FCFA)
  const nonLatin = NON_LATIN_SCRIPT_REGEX.test(trimmed);
  if (!nonLatin) {
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    for (const tok of tokens) {
      const cleanTok = tok.replace(/[?!.,;:'"’«»\-/()]/g, '');
      if (!cleanTok) continue;
      // Mot mêlant lettres et chiffres aléatoires (ex: a8f3k9z)
      if (/[a-zA-Z]/.test(cleanTok) && /\d/.test(cleanTok) && !/^\d+(?:fcfa|cfa|f|e|er|eme)$/i.test(cleanTok)) {
        return true;
      }
      if (cleanTok.length >= 6 && /^[\p{Script=Latin}]+$/u.test(cleanTok)) {
        if (!LATIN_VOWEL_REGEX.test(cleanTok)) {
          return true;
        }
        if (CONSONANT_RUN_REGEX.test(cleanTok)) {
          return true;
        }
      }
    }

    const weirdChars =
      trimmed.match(/[^\p{L}\p{M}\p{N}\s?!.,;:'"’«»\-/()%+]/gu) || [];
    if (weirdChars.length >= 3 || weirdChars.length / trimmed.length > 0.3) {
      return true;
    }
  }

  return false;
}

export function checkSuggestionBlockStatus(
  item: Pick<LanguageSuggestionItem, 'suggestedExpression' | 'speakerCity'>
): { blocked: boolean; reason?: SuggestionBlockReason } {
  const expr = (item.suggestedExpression || '').trim();
  const city = (item.speakerCity || '').trim();

  if (!expr || (expr.match(/\p{L}/gu) || []).length < 2) {
    return { blocked: true, reason: 'empty' };
  }

  if (URL_PATTERN.test(expr) || URL_PATTERN.test(city)) {
    return { blocked: true, reason: 'url' };
  }

  const normalizedCombined = `${stripDiacritics(expr)} ${stripDiacritics(city)}`;
  if (OFFENSIVE_WORDS_REGEX.test(normalizedCombined)) {
    return { blocked: true, reason: 'offensive' };
  }

  if (isGibberishText(expr)) {
    return { blocked: true, reason: 'gibberish' };
  }

  return { blocked: false };
}

interface LanguageMarkerRule {
  family: string;
  label: string;
  langIds: string[];
  markers: RegExp;
}

const LANGUAGE_MARKER_RULES: LanguageMarkerRule[] = [
  {
    family: 'lingala',
    label: 'Lingala',
    langIds: ['lin', 'lin-bz'],
    markers: /\b(?:sango nini|talo boni|nazali|malamu|boyei|kosalisa|kokende|eloko|ndenge|mbote na|nalingi|kitoko|pona nini|ndeko|koka|te mpona)\b/i,
  },
  {
    family: 'kituba',
    label: 'Kituba / Munukutuba',
    langIds: ['mkw', 'kik'],
    markers: /\b(?:inki mutindu|ntalu ikwa|munu kele|munu lenda|kwiza|sadisa|kima|kukwenda|mbote na nge|beto|yandi|zola|ikwa|bwe)\b/i,
  },
  {
    family: 'swahili',
    label: 'Swahili',
    langIds: ['swh'],
    markers: /\b(?:habari yako|bei gani|karibu|tafadhali|asante|nzuri|shilingi|naweza|kusaidia|punguza|sawa sawa)\b/i,
  },
  {
    family: 'wolof',
    label: 'Wolof',
    langIds: ['wol'],
    markers: /\b(?:nanga def|mangi fi|naata|naata la|jerejef|wanni|dalal|ak jamm|waaw|baax na)\b/i,
  },
  {
    family: 'manding',
    label: 'Bambara / Dioula',
    langIds: ['bam', 'dyu'],
    markers: /\b(?:i ni ce|i ka kene|aw ni ce|songo|joli|dooni|togo|here|bɛɛ|kɛnɛ)\b/i,
  },
  {
    family: 'hausa',
    label: 'Hausa',
    langIds: ['hau'],
    markers: /\b(?:sannu|ina kwana|nawa ne|lafiya|na gode|rage|barka da)\b/i,
  },
  {
    family: 'yoruba',
    label: 'Yoruba',
    langIds: ['yor'],
    markers: /\b(?:bawo ni|e kaaro|elo ni|dakun|e se|o dabo|se alafia)\b/i,
  },
  {
    family: 'arabe_tchad',
    label: 'Arabe tchadien',
    langIds: ['shu'],
    markers: /\b(?:lalekou|inta afe|da bekam|ni'aawinak|niaawinak|naggis|al-taman|chiya)\b/i,
  },
  {
    family: 'sara',
    label: 'Sara (Ngambay)',
    langIds: ['sba'],
    markers: /\b(?:i bi koo|ba go|ngambay|lale)\b/i,
  },
];

const PURE_FRENCH_SENTENCE_REGEX =
  /\b(?:bonjour|combien coute|je voudrais|s il vous plait|merci beaucoup|bienvenue|comment allez|puis-je vous aider|reduisez le prix|au revoir)\b/i;

const PURE_ENGLISH_SENTENCE_REGEX =
  /\b(?:hello how are you|how much is this|please reduce the price|thank you very much|can i help you|good morning|welcome friend)\b/i;

const EGYPTIAN_LEVANTINE_ARABIC_REGEX =
  /\b(?:izzayak|ezayak|bikam dah|low samaht|kwayyis|izzayek|amil eh)\b/i;

const CITY_COUNTRY_ZONE_MATCHES: Array<{ cities: RegExp; langIds: string[] }> = [
  {
    cities: /\b(?:brazzaville|poto-poto|bacongo|moungali|ouenze|talangai|makelekele|mfilou|madibou|djiri|pointe-noire|dolisie|nkayi|ouesso|owando|impfondo|sibiti|madingou|kinkala|pool|bouenza|niari)\b/i,
    langIds: ['lin', 'lin-bz', 'mkw', 'kik', 'fra'],
  },
  {
    cities: /\b(?:kinshasa|lubumbashi|goma|bukavu|matadi|kananga|mbuji-mayi|kisangani|boma)\b/i,
    langIds: ['lin', 'lua', 'swh', 'kik', 'fra'],
  },
  {
    cities: /\b(?:ndjamena|n'djamena|abeche|moundou|sarh|mongo|bongor|doba|kelo|tchad)\b/i,
    langIds: ['shu', 'sba', 'arb', 'fra'],
  },
  {
    cities: /\b(?:dakar|thies|saint-louis|touba|ziguinchor|kaolack|senegal|banjul)\b/i,
    langIds: ['wol', 'ful', 'snk', 'fra'],
  },
  {
    cities: /\b(?:bamako|sikasso|segou|ouagadougou|bobo-dioulasso|abidjan|bouake|korhogo|kankan|conakry)\b/i,
    langIds: ['bam', 'dyu', 'mos', 'ful', 'bib', 'snk', 'fra'],
  },
  {
    cities: /\b(?:lagos|kano|abuja|ibadan|niamey|zinder|maradi|accra|kumasi|lome|cotonou)\b/i,
    langIds: ['hau', 'yor', 'ibo', 'aka', 'ewe', 'kbp', 'ful', 'eng', 'fra'],
  },
  {
    cities: /\b(?:nairobi|mombasa|dar es salaam|arusha|kampala|kigali|bujumbura|addis|mogadishu|asmara|moroni|antananarivo)\b/i,
    langIds: ['swh', 'kin', 'run', 'amh', 'orm', 'tir', 'tig', 'som', 'aar', 'mlg', 'zdj', 'eng', 'fra'],
  },
  {
    cities: /\b(?:bangui|yaounde|douala|garoua|maroua|libreville|malabo)\b/i,
    langIds: ['sag', 'ful', 'shu', 'fra', 'esp'],
  },
  {
    cities: /\b(?:johannesburg|cape town|durban|pretoria|luanda|maputo|harare|lusaka|lilongwe|gaborone|maseru|mbabane|windhoek)\b/i,
    langIds: ['zul', 'xho', 'afr', 'por', 'sna', 'nde', 'nya', 'tsn', 'sot', 'ssw', 'nso', 'tso', 'ven', 'toi', 'kck', 'nmq', 'ndc', 'seh', 'eng'],
  },
  {
    cities: /\b(?:casablanca|rabat|alger|tunis|le caire|tripoli|nouakchott)\b/i,
    langIds: ['arb', 'zgh', 'mey', 'fra'],
  },
];

function doesCityMatchTargetLanguage(speakerCity: string, langId: string): boolean {
  const normCity = stripDiacritics(speakerCity || '');
  if (!normCity) return false;

  for (const mapping of CITY_COUNTRY_ZONE_MATCHES) {
    if (mapping.cities.test(normCity)) {
      if (mapping.langIds.includes(langId)) {
        return true;
      }
    }
  }

  const catalogEntry = CENTRAL_LANGUAGE_CATALOG.find((l) => l.id === langId);
  if (catalogEntry) {
    const normRegion = stripDiacritics(catalogEntry.region);
    const cityWords = normCity.split(/[\s,/-]+/).filter((w) => w.length >= 4);
    if (cityWords.some((w) => normRegion.includes(w))) {
      return true;
    }
  }

  return false;
}

function sharesTargetVocabulary(currentExpression: string, suggestedExpression: string): boolean {
  const currTokens = stripDiacritics(currentExpression)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
  const suggTokens = new Set(
    stripDiacritics(suggestedExpression)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3)
  );
  return currTokens.some((tok) => suggTokens.has(tok));
}

function isSemanticContextMismatch(phraseKey: PhraseUsageKey, normalizedExpr: string): boolean {
  const isPurePriceQuery = /\b(?:bekam|talo boni|ntalu ikwa|bei gani|combien|how much|elo ni|nawa ne|naata)\b/i.test(
    normalizedExpr
  );
  const isGreeting = /\b(?:mbote|bonjour|hello|salaam|salam|lale|sannu|habari|nanga def|i ni ce|marhaba)\b/i.test(
    normalizedExpr
  );
  if ((phraseKey === 'salutation' || phraseKey === 'accueil') && isPurePriceQuery && !isGreeting) {
    return true;
  }
  const isPureFarewell = /\b(?:au revoir|goodbye|o dabo|kwaheri)\b/i.test(normalizedExpr);
  if (phraseKey === 'prix' && isPureFarewell) {
    return true;
  }
  return false;
}

export function classifySuggestionDiagnostic(
  item: LanguageSuggestionItem,
  consensusCount = 1,
  cities: string[] = [item.speakerCity]
): SuggestionDiagnostic {
  const normSuggested = normalizeConsensusExpression(item.suggestedExpression);
  const normCurrent = normalizeConsensusExpression(item.currentExpression);
  const strippedSuggested = stripDiacritics(item.suggestedExpression);

  // 1. Suggestion identique sans amélioration
  if (normSuggested && normSuggested === normCurrent) {
    return {
      level: 'incoherent_mix',
      badgeLabel: '🔴 Alerte mélange / Incohérent',
      reason: 'La proposition est identique à la phrase actuelle sans amélioration détectée.',
    };
  }

  // 2. Vérification écriture non-latine incompatible
  const hasArabicScript = /[\u0600-\u06FF]/.test(item.suggestedExpression);
  if (hasArabicScript && !['arb', 'shu', 'mey'].includes(item.langId)) {
    return {
      level: 'incoherent_mix',
      badgeLabel: '🔴 Alerte mélange / Incohérent',
      reason: `L’écriture arabe détectée ne correspond pas à l’alphabet usuel de ${item.langName}.`,
    };
  }
  const hasEthiopicScript = /[\u1200-\u137F]/.test(item.suggestedExpression);
  if (hasEthiopicScript && !['amh', 'tir', 'tig'].includes(item.langId)) {
    return {
      level: 'incoherent_mix',
      badgeLabel: '🔴 Alerte mélange / Incohérent',
      reason: `L’alphabet éthiopien détecté ne correspond pas à ${item.langName}.`,
    };
  }

  // 3. Vérification stricte anti-mélange linguistique
  if (item.langId === 'shu' && EGYPTIAN_LEVANTINE_ARABIC_REGEX.test(strippedSuggested)) {
    return {
      level: 'incoherent_mix',
      badgeLabel: '🔴 Alerte mélange / Incohérent',
      reason: 'Tournure d’arabe moyen-oriental ou égyptien détectée au lieu de l’arabe tchadien authentique.',
    };
  }

  if (item.langId !== 'fra' && PURE_FRENCH_SENTENCE_REGEX.test(strippedSuggested)) {
    // Vérifie qu'il ne s'agit pas simplement d'un emprunt isolé dans une phrase locale
    const targetRule = LANGUAGE_MARKER_RULES.find((r) => r.langIds.includes(item.langId));
    if (!targetRule || !targetRule.markers.test(strippedSuggested)) {
      return {
        level: 'incoherent_mix',
        badgeLabel: '🔴 Alerte mélange / Incohérent',
        reason: `Phrase rédigée en français au lieu de la langue cible (${item.langName}).`,
      };
    }
  }

  if (item.langId !== 'eng' && PURE_ENGLISH_SENTENCE_REGEX.test(strippedSuggested)) {
    return {
      level: 'incoherent_mix',
      badgeLabel: '🔴 Alerte mélange / Incohérent',
      reason: `Phrase rédigée en anglais au lieu de la langue cible (${item.langName}).`,
    };
  }

  for (const rule of LANGUAGE_MARKER_RULES) {
    if (!rule.langIds.includes(item.langId) && rule.markers.test(strippedSuggested)) {
      return {
        level: 'incoherent_mix',
        badgeLabel: '🔴 Alerte mélange / Incohérent',
        reason: `Mélange linguistique détecté : mots de ${rule.label} dans une fiche ${item.langName}.`,
      };
    }
  }

  // 4. Vérification contexte sémantique (ex. prix proposé pour une salutation)
  if (isSemanticContextMismatch(item.phraseKey, strippedSuggested)) {
    return {
      level: 'incoherent_mix',
      badgeLabel: '🔴 Alerte mélange / Incohérent',
      reason: `Traduction hors-sujet pour le contexte « ${item.phraseContext} ».`,
    };
  }

  // 5. Évaluation Cohérent vs Variante régionale
  const cityMatches = cities.some((c) => doesCityMatchTargetLanguage(c, item.langId));
  const targetRule = LANGUAGE_MARKER_RULES.find((r) => r.langIds.includes(item.langId));
  const hasTargetMarkers = Boolean(targetRule && targetRule.markers.test(strippedSuggested));
  const sharesVocab = sharesTargetVocabulary(item.currentExpression, item.suggestedExpression);
  const hasCleanPhonetic = Boolean(item.suggestedPhonetic && item.suggestedPhonetic.trim().length >= 3);

  if (consensusCount >= 2 && (cityMatches || hasTargetMarkers || sharesVocab)) {
    return {
      level: 'coherent',
      badgeLabel: '🟢 Cohérent (Recommandé)',
      reason: `Validé par ${consensusCount} locuteurs et conforme au vocabulaire ${item.langName}.`,
    };
  }

  if (consensusCount >= 2) {
    return {
      level: 'coherent',
      badgeLabel: '🟢 Cohérent (Recommandé)',
      reason: `Consensus de ${consensusCount} utilisateurs concordants sur cette tournure ${item.langName}.`,
    };
  }

  if (cityMatches && (hasTargetMarkers || sharesVocab) && hasCleanPhonetic) {
    return {
      level: 'coherent',
      badgeLabel: '🟢 Cohérent (Recommandé)',
      reason: `Vocabulaire et orthographe cohérents avec ${item.langName} et la ville (${item.speakerCity}).`,
    };
  }

  return {
    level: 'regional_variant',
    badgeLabel: '🟡 Variante régionale',
    reason: cityMatches
      ? `Tournure locale spécifique à ${item.speakerCity} proposée par un locuteur unique — à confirmer.`
      : `Variante dialectale ou familière soumise depuis ${item.speakerCity} — à confirmer par un second locuteur.`,
  };
}

export function groupAndFilterPendingSuggestions(
  items: LanguageSuggestionItem[]
): FilteredSuggestionsResult {
  const pending = items.filter(
    (item) => item.status === 'pending' || item.status === 'in_review'
  );
  const blockedReasons: SuggestionBlockReason[] = [];
  const validPending: LanguageSuggestionItem[] = [];

  for (const item of pending) {
    const blockCheck = checkSuggestionBlockStatus(item);
    if (blockCheck.blocked) {
      if (blockCheck.reason) blockedReasons.push(blockCheck.reason);
      continue;
    }
    validPending.push(item);
  }

  const groupMap = new Map<string, LanguageSuggestionItem[]>();
  for (const item of validPending) {
    const key = `${item.langId}::${item.phraseKey}::${normalizeConsensusExpression(item.suggestedExpression)}`;
    const bucket = groupMap.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      groupMap.set(key, [item]);
    }
  }

  const groups: GroupedLanguageSuggestion[] = [];
  for (const [groupKey, groupItems] of groupMap.entries()) {
    const representative = groupItems[0];
    const suggestionIds = groupItems.map((it) => it.id);
    const cities: string[] = [];
    for (const it of groupItems) {
      const cleanCity = (it.speakerCity || '').trim();
      if (cleanCity && !cities.some((c) => c.toLowerCase() === cleanCity.toLowerCase())) {
        cities.push(cleanCity);
      }
    }
    const consensusCount = groupItems.length;
    const diagnostic = classifySuggestionDiagnostic(representative, consensusCount, cities);
    groups.push({
      groupKey,
      representative,
      suggestionIds,
      consensusCount,
      cities,
      diagnostic,
    });
  }

  // Met en avant les propositions avec consensus multiple puis ordre de réception
  groups.sort((a, b) => b.consensusCount - a.consensusCount);

  return {
    groups,
    blockedCount: blockedReasons.length,
    blockedReasons,
    totalPendingAnalyzed: pending.length,
  };
}

export function formatTwoSimpleFrenchSentences(raw: string): string {
  const cleaned = raw
    .replace(/\*\*+/g, '')
    .replace(/\*/g, '')
    .replace(/^[-•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 2) {
    return sentences.join(' ');
  }
  return `${sentences[0]} ${sentences[1]}`;
}

export function buildLocalFallbackSuggestionReview(group: GroupedLanguageSuggestion): string {
  const { representative, consensusCount, cities, diagnostic } = group;
  const cityLabel = cities.join(', ') || representative.speakerCity;

  if (diagnostic.level === 'incoherent_mix') {
    return `La proposition « ${representative.suggestedExpression} » pour ${representative.langName} est moins fiable que la phrase actuelle car ${diagnostic.reason.charAt(0).toLowerCase()}${diagnostic.reason.slice(1)} Il est préférable d’ignorer cette soumission ou de conserver « ${representative.currentExpression} » afin d’éviter toute confusion entre langues.`;
  }

  if (diagnostic.level === 'coherent') {
    const consensusText =
      consensusCount >= 2
        ? `appuyée par un consensus de ${consensusCount} locuteurs (${cityLabel})`
        : `cohérente avec l’usage courant à ${cityLabel}`;
    return `La tournure proposée « ${representative.suggestedExpression} » est plus naturelle pour le contexte « ${representative.phraseContext} » en ${representative.langName} et reste ${consensusText}. Vous pouvez l’approuver pour remplacer « ${representative.currentExpression} » dans AFRI VOICE.`;
  }

  return `La proposition « ${representative.suggestedExpression} » reflète une variante locale de ${representative.langName} recueillie à ${cityLabel}, potentiellement plus familière que « ${representative.currentExpression} ». Comme elle repose sur une seule soumission à ce stade, vérifiez avec un second locuteur avant de remplacer la fiche officielle.`;
}
