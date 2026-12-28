/**
 * Logique pure et persistance locale pour la validation communautaire et la transparence
 * linguistique d'AFRI VOICE (Module 02) et d'AFRI MANAGEMENT (Module 12).
 */

import { appendAuditLog, formatTimestampNow } from './managementHelpers';
import {
  USAGE_KEYS_ORDER,
  VOICE_USAGES_LABELS,
  getUnifiedOfflineSamplePhrases,
  getZoneLangCodeForCatalogId,
  type UnifiedOfflineSamplePhrase,
  type ZoneExpressions,
} from './voiceZonesData';

export const LANG_SUGGESTIONS_STORAGE_KEY = 'afrinexia_lang_suggestions';
export const VOICE_LEXICON_OVERRIDES_STORAGE_KEY = 'afrinexia_voice_lexicon_overrides_v1';
export const VERIFIED_LANGUAGES_STORAGE_KEY = 'afrinexia_verified_languages_v1';

export type LanguageVerificationStatus = 'verified' | 'ai_draft';
export type PhraseUsageKey = keyof ZoneExpressions['usages'];

/**
 * Langues déjà contrôlées par défaut (Badge Vert : ✓ Vérifié par locuteur natif).
 * Correspond exactement aux 9 langues validées : Français, Anglais, Portugais, Espagnol,
 * Arabe, Lingala de Brazzaville, Kituba (Munukutuba), Swahili et Arabe tchadien.
 */
export const DEFAULT_VERIFIED_LANGUAGE_IDS: readonly string[] = [
  'fra',
  'eng',
  'por',
  'esp',
  'arb',
  'lin-bz',
  'mkw',
  'swh',
  'shu',
];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface LanguageSuggestionItem {
  id: string;
  langId: string;
  langName: string;
  phraseKey: PhraseUsageKey;
  phraseContext: string;
  currentExpression: string;
  currentPhonetic: string;
  suggestedExpression: string;
  suggestedPhonetic: string;
  speakerCity: string;
  status: 'pending' | 'in_review' | 'approved' | 'ignored';
  createdAt: string;
}

export interface VoicePhraseOverride {
  local: string;
  phonetic: string;
  updatedAt: string;
  speakerCity?: string;
}

export type VoiceLexiconOverridesMap = Record<
  string,
  Partial<Record<PhraseUsageKey, VoicePhraseOverride>>
>;

export const SUGGESTION_CONFIRMATION_MESSAGE =
  "Merci ! Votre proposition est transmise à l'équipe de validation AFRINEXIA.";

export function getDefaultLanguageVerificationStatus(
  langId: string
): LanguageVerificationStatus {
  return DEFAULT_VERIFIED_LANGUAGE_IDS.includes(langId) ? 'verified' : 'ai_draft';
}

export function loadApprovedVerifiedLanguageIds(storage: StorageLike | null): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(VERIFIED_LANGUAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
  } catch {
    return [];
  }
}

export function markLanguageAsVerified(storage: StorageLike | null, langId: string): string[] {
  const existing = loadApprovedVerifiedLanguageIds(storage);
  if (existing.includes(langId)) return existing;
  const next = [...existing, langId];
  if (storage) {
    try {
      storage.setItem(VERIFIED_LANGUAGES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export const LANG_STATUS_OVERRIDES_STORAGE_KEY = 'afrinexia_lang_status_overrides_v1';
export const HIDDEN_LANGUAGES_STORAGE_KEY = 'afrinexia_hidden_languages_v1';

export function loadLanguageStatusOverrides(
  storage: StorageLike | null
): Record<string, LanguageVerificationStatus> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(LANG_STATUS_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, LanguageVerificationStatus>;
  } catch {
    return {};
  }
}

export function saveLanguageStatusOverrides(
  storage: StorageLike | null,
  overrides: Record<string, LanguageVerificationStatus>
): void {
  if (!storage) return;
  try {
    storage.setItem(LANG_STATUS_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage errors
  }
}

export function setLanguageVerificationStatus(
  storage: StorageLike | null,
  langId: string,
  status: LanguageVerificationStatus
): Record<string, LanguageVerificationStatus> {
  const current = loadLanguageStatusOverrides(storage);
  const next = { ...current, [langId]: status };
  saveLanguageStatusOverrides(storage, next);
  if (status === 'verified') {
    markLanguageAsVerified(storage, langId);
  }
  return next;
}

export function loadHiddenLanguageIds(storage: StorageLike | null): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(HIDDEN_LANGUAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
  } catch {
    return [];
  }
}

export function saveHiddenLanguageIds(storage: StorageLike | null, ids: string[]): void {
  if (!storage) return;
  try {
    storage.setItem(HIDDEN_LANGUAGES_STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore storage errors
  }
}

export function hideLanguageFromCatalog(
  storage: StorageLike | null,
  langId: string,
  langName?: string
): string[] {
  const current = loadHiddenLanguageIds(storage);
  if (current.includes(langId)) return current;
  const next = [...current, langId];
  saveHiddenLanguageIds(storage, next);

  appendAuditLog(storage, {
    actor: 'Administrateur',
    category: 'MODULES',
    action: `Fiche linguistique masquée (${langName || langId})`,
    details: `Fiche ${langName || langId} masquée temporairement du catalogue public pour révision.`,
  });

  return next;
}

export function restoreLanguageToCatalog(
  storage: StorageLike | null,
  langId: string,
  langName?: string
): string[] {
  const current = loadHiddenLanguageIds(storage);
  if (!current.includes(langId)) return current;
  const next = current.filter((id) => id !== langId);
  saveHiddenLanguageIds(storage, next);

  appendAuditLog(storage, {
    actor: 'Administrateur',
    category: 'MODULES',
    action: `Fiche linguistique rétablie (${langName || langId})`,
    details: `Fiche ${langName || langId} rétablie dans le catalogue public d'AFRI VOICE.`,
  });

  return next;
}

export function getEffectiveLanguageVerificationStatus(
  langId: string,
  storage: StorageLike | null,
  approvedIdsOverride?: string[],
  statusOverridesOverride?: Record<string, LanguageVerificationStatus>
): LanguageVerificationStatus {
  const statusOverrides =
    statusOverridesOverride ?? loadLanguageStatusOverrides(storage);
  if (statusOverrides[langId]) {
    return statusOverrides[langId];
  }
  if (DEFAULT_VERIFIED_LANGUAGE_IDS.includes(langId)) {
    return 'verified';
  }
  const approved = approvedIdsOverride ?? loadApprovedVerifiedLanguageIds(storage);
  return approved.includes(langId) ? 'verified' : 'ai_draft';
}

export function loadVoiceLexiconOverrides(
  storage: StorageLike | null
): VoiceLexiconOverridesMap {
  if (!storage) return {};
  try {
    const raw = storage.getItem(VOICE_LEXICON_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as VoiceLexiconOverridesMap;
  } catch {
    return {};
  }
}

export function saveVoiceLexiconOverrides(
  storage: StorageLike | null,
  overrides: VoiceLexiconOverridesMap
): void {
  if (!storage) return;
  try {
    storage.setItem(VOICE_LEXICON_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage errors
  }
}

export function getPhraseKeyByIndex(index: number): PhraseUsageKey {
  return USAGE_KEYS_ORDER[index] || 'salutation';
}

export function getEffectiveOfflineSamplePhrases(
  catalogLangId: string,
  storage: StorageLike | null,
  overridesMap?: VoiceLexiconOverridesMap
): UnifiedOfflineSamplePhrase[] {
  const basePhrases = getUnifiedOfflineSamplePhrases(catalogLangId);
  const overrides = overridesMap ?? loadVoiceLexiconOverrides(storage);
  const langOverrides = overrides[catalogLangId];
  if (!langOverrides) return basePhrases;

  return basePhrases.map((phrase, idx) => {
    const key = getPhraseKeyByIndex(idx);
    const override = langOverrides[key];
    if (!override) return phrase;
    return {
      ...phrase,
      local: override.local || phrase.local,
      phonetic: override.phonetic || phrase.phonetic,
    };
  });
}

export function getEffectiveZoneExpressions(
  zoneLangCode: string,
  baseExpr: ZoneExpressions,
  storage: StorageLike | null,
  overridesMap?: VoiceLexiconOverridesMap
): ZoneExpressions {
  const overrides = overridesMap ?? loadVoiceLexiconOverrides(storage);
  const langOverrides = overrides[zoneLangCode];
  if (!langOverrides) return baseExpr;

  const nextUsages = { ...baseExpr.usages };
  const nextPhonetics = { ...baseExpr.phonetics };
  for (const key of USAGE_KEYS_ORDER) {
    const ov = langOverrides[key];
    if (ov) {
      if (ov.local) nextUsages[key] = ov.local;
      if (ov.phonetic) nextPhonetics[key] = ov.phonetic;
    }
  }
  return {
    ...baseExpr,
    usages: nextUsages,
    phonetics: nextPhonetics,
  };
}

export function loadLanguageSuggestions(
  storage: StorageLike | null
): LanguageSuggestionItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LANG_SUGGESTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LanguageSuggestionItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.langId === 'string' &&
        typeof item.suggestedExpression === 'string'
    );
  } catch {
    return [];
  }
}

export function saveLanguageSuggestionsList(
  storage: StorageLike | null,
  items: LanguageSuggestionItem[]
): void {
  if (!storage) return;
  try {
    storage.setItem(LANG_SUGGESTIONS_STORAGE_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore storage errors
  }
}

export function loadPendingLanguageSuggestions(
  storage: StorageLike | null
): LanguageSuggestionItem[] {
  return loadLanguageSuggestions(storage).filter(
    (item) => item.status === 'pending' || item.status === 'in_review'
  );
}

export function submitLanguageSuggestion(
  storage: StorageLike | null,
  input: {
    langId: string;
    langName: string;
    phraseKey: PhraseUsageKey;
    phraseContext?: string;
    currentExpression: string;
    currentPhonetic: string;
    suggestedExpression: string;
    suggestedPhonetic?: string;
    speakerCity: string;
  }
): { ok: boolean; error?: string; item?: LanguageSuggestionItem; items: LanguageSuggestionItem[] } {
  const cleanSuggested = input.suggestedExpression.trim();
  const cleanCity = input.speakerCity.trim();
  if (!cleanSuggested) {
    return {
      ok: false,
      error: "Veuillez saisir une expression locale authentique avant d'envoyer.",
      items: loadLanguageSuggestions(storage),
    };
  }
  if (!cleanCity) {
    return {
      ok: false,
      error: 'Veuillez indiquer votre ville ou région (ex. Brazzaville, N’Djaména, Dakar).',
      items: loadLanguageSuggestions(storage),
    };
  }

  const cleanPhonetic =
    (input.suggestedPhonetic || '').trim() || input.currentPhonetic.trim() || cleanSuggested;

  const newItem: LanguageSuggestionItem = {
    id: `lsug-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    langId: input.langId,
    langName: input.langName,
    phraseKey: input.phraseKey,
    phraseContext: input.phraseContext || VOICE_USAGES_LABELS[input.phraseKey] || input.phraseKey,
    currentExpression: input.currentExpression,
    currentPhonetic: input.currentPhonetic,
    suggestedExpression: cleanSuggested,
    suggestedPhonetic: cleanPhonetic,
    speakerCity: cleanCity,
    status: 'pending',
    createdAt: formatTimestampNow(),
  };

  const existing = loadLanguageSuggestions(storage);
  const next = [newItem, ...existing];
  saveLanguageSuggestionsList(storage, next);

  appendAuditLog(storage, {
    actor: `Communauté (${cleanCity})`,
    category: 'MODULES',
    action: `Suggestion linguistique proposée (${input.langName})`,
    details: `${newItem.phraseContext} : « ${cleanSuggested} »`,
  });

  return { ok: true, item: newItem, items: next };
}

export function approveLanguageSuggestionGroup(
  storage: StorageLike | null,
  suggestionIds: string[]
): {
  ok: boolean;
  suggestions: LanguageSuggestionItem[];
  overrides: VoiceLexiconOverridesMap;
  verifiedIds: string[];
} {
  const uniqueIds = Array.from(new Set(suggestionIds.filter(Boolean)));
  const suggestions = loadLanguageSuggestions(storage);
  const target = suggestions.find((s) => uniqueIds.includes(s.id));
  if (!target) {
    return {
      ok: false,
      suggestions,
      overrides: loadVoiceLexiconOverrides(storage),
      verifiedIds: loadApprovedVerifiedLanguageIds(storage),
    };
  }

  const overrides = loadVoiceLexiconOverrides(storage);
  const nextOverride: VoicePhraseOverride = {
    local: target.suggestedExpression,
    phonetic: target.suggestedPhonetic || target.currentPhonetic,
    updatedAt: formatTimestampNow(),
    speakerCity: target.speakerCity,
  };

  const nextOverrides: VoiceLexiconOverridesMap = {
    ...overrides,
    [target.langId]: {
      ...(overrides[target.langId] || {}),
      [target.phraseKey]: nextOverride,
    },
  };

  // Synchronise aussi la zone Fiche Pays & Zones si son code diffère de l'id catalogue (sauf lin-bz pour ne pas écraser lin)
  const zoneCode = getZoneLangCodeForCatalogId(target.langId);
  if (zoneCode && zoneCode !== target.langId && target.langId !== 'lin-bz') {
    nextOverrides[zoneCode] = {
      ...(nextOverrides[zoneCode] || {}),
      [target.phraseKey]: nextOverride,
    };
  }

  saveVoiceLexiconOverrides(storage, nextOverrides);
  setLanguageVerificationStatus(storage, target.langId, 'verified');
  const verifiedIds = loadApprovedVerifiedLanguageIds(storage);

  const idSet = new Set(uniqueIds);
  const nextSuggestions = suggestions.map((s) =>
    idSet.has(s.id) ? { ...s, status: 'approved' as const } : s
  );
  saveLanguageSuggestionsList(storage, nextSuggestions);

  const consensusNote =
    uniqueIds.length > 1 ? ` · Consensus de ${uniqueIds.length} utilisateurs validé` : '';
  appendAuditLog(storage, {
    actor: 'Administration / Fondateur',
    category: 'MODULES',
    action: `Suggestion linguistique approuvée (${target.langName})`,
    details: `${target.phraseContext} mis à jour : « ${target.suggestedExpression} » (${target.speakerCity}${consensusNote}) — Badge passé en Vérifié.`,
  });

  return {
    ok: true,
    suggestions: nextSuggestions,
    overrides: nextOverrides,
    verifiedIds,
  };
}

export function approveLanguageSuggestion(
  storage: StorageLike | null,
  suggestionId: string
): {
  ok: boolean;
  suggestions: LanguageSuggestionItem[];
  overrides: VoiceLexiconOverridesMap;
  verifiedIds: string[];
} {
  return approveLanguageSuggestionGroup(storage, [suggestionId]);
}

export function ignoreLanguageSuggestionGroup(
  storage: StorageLike | null,
  suggestionIds: string[]
): LanguageSuggestionItem[] {
  const uniqueIds = Array.from(new Set(suggestionIds.filter(Boolean)));
  const suggestions = loadLanguageSuggestions(storage);
  const target = suggestions.find((s) => uniqueIds.includes(s.id));
  if (!target) return suggestions;

  const idSet = new Set(uniqueIds);
  const nextSuggestions = suggestions.map((s) =>
    idSet.has(s.id) ? { ...s, status: 'ignored' as const } : s
  );
  saveLanguageSuggestionsList(storage, nextSuggestions);

  appendAuditLog(storage, {
    actor: 'Administration / Fondateur',
    category: 'MODÉRATION',
    action: `Suggestion linguistique ignorée (${target.langName})`,
    details: `${target.phraseContext} · Proposition de ${target.speakerCity}${
      uniqueIds.length > 1 ? ` (${uniqueIds.length} occurrences)` : ''
    } écartée.`,
  });

  return nextSuggestions;
}

export function ignoreLanguageSuggestion(
  storage: StorageLike | null,
  suggestionId: string
): LanguageSuggestionItem[] {
  return ignoreLanguageSuggestionGroup(storage, [suggestionId]);
}

export function markLanguageSuggestionInReviewGroup(
  storage: StorageLike | null,
  suggestionIds: string[]
): LanguageSuggestionItem[] {
  const uniqueIds = Array.from(new Set(suggestionIds.filter(Boolean)));
  const suggestions = loadLanguageSuggestions(storage);
  const target = suggestions.find((s) => uniqueIds.includes(s.id));
  if (!target) return suggestions;

  const idSet = new Set(uniqueIds);
  const nextSuggestions = suggestions.map((s) =>
    idSet.has(s.id) ? { ...s, status: 'in_review' as const } : s
  );
  saveLanguageSuggestionsList(storage, nextSuggestions);

  appendAuditLog(storage, {
    actor: 'Administration / Fondateur',
    category: 'MODÉRATION',
    action: `Suggestion linguistique mise en révision (${target.langName})`,
    details: `${target.phraseContext} · Conservée dans la file « En révision » pour examen ultérieur (${target.speakerCity}).`,
  });

  return nextSuggestions;
}

export function rejectLanguageSuggestionGroup(
  storage: StorageLike | null,
  suggestionIds: string[]
): LanguageSuggestionItem[] {
  const uniqueIds = Array.from(new Set(suggestionIds.filter(Boolean)));
  const suggestions = loadLanguageSuggestions(storage);
  const target = suggestions.find((s) => uniqueIds.includes(s.id));
  if (!target) return suggestions;

  const idSet = new Set(uniqueIds);
  const nextSuggestions = suggestions.filter((s) => !idSet.has(s.id));
  saveLanguageSuggestionsList(storage, nextSuggestions);

  appendAuditLog(storage, {
    actor: 'Administration / Fondateur',
    category: 'MODÉRATION',
    action: `Suggestion linguistique rejetée et supprimée (${target.langName})`,
    details: `${target.phraseContext} · Proposition de ${target.speakerCity}${
      uniqueIds.length > 1 ? ` (${uniqueIds.length} occurrences)` : ''
    } supprimée de la file.`,
  });

  return nextSuggestions;
}

export interface AdminLanguageEditPayload {
  langId: string;
  langName: string;
  status: LanguageVerificationStatus;
  phrases: Array<{
    key: PhraseUsageKey;
    context: string;
    local: string;
    phonetic: string;
  }>;
}

export function saveAdminLanguageEdit(
  storage: StorageLike | null,
  payload: AdminLanguageEditPayload
): {
  overrides: VoiceLexiconOverridesMap;
  statusOverrides: Record<string, LanguageVerificationStatus>;
} {
  const currentOverrides = loadVoiceLexiconOverrides(storage);
  const langOverrides = { ...(currentOverrides[payload.langId] || {}) };

  for (const p of payload.phrases) {
    langOverrides[p.key] = {
      local: p.local.trim(),
      phonetic: p.phonetic.trim(),
      updatedAt: formatTimestampNow(),
      speakerCity: 'Administration',
    };
  }

  const nextOverrides: VoiceLexiconOverridesMap = {
    ...currentOverrides,
    [payload.langId]: langOverrides,
  };

  // Synchronise aussi le code de zone si différent (ex. zone Sara sba)
  const zoneCode = getZoneLangCodeForCatalogId(payload.langId);
  if (zoneCode && zoneCode !== payload.langId && payload.langId !== 'lin-bz') {
    nextOverrides[zoneCode] = {
      ...(nextOverrides[zoneCode] || {}),
      ...langOverrides,
    };
  }

  saveVoiceLexiconOverrides(storage, nextOverrides);
  const statusOverrides = setLanguageVerificationStatus(storage, payload.langId, payload.status);

  appendAuditLog(storage, {
    actor: 'Administrateur',
    category: 'MODULES',
    action: `Fiche linguistique arrangée (${payload.langName})`,
    details: `Mise à jour directe des 5 phrases et statut passé en ${
      payload.status === 'verified' ? '✓ Vérifié par locuteur natif' : '⚙ Base IA · À affiner'
    }.`,
  });

  return { overrides: nextOverrides, statusOverrides };
}

