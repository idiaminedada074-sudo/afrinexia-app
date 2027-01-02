import { useState, useRef, useEffect } from 'react';
import {
  Volume2,
  Mic,
  Square,
  Search,
  Languages,
  WifiOff,
  ArrowLeftRight,
  Copy,
  Check,
  Info,
  Sparkles,
  X,
  RotateCcw,
  Sliders,
  EyeOff,
  Save,
  ChevronDown,
} from 'lucide-react';
import {
  CENTRAL_LANGUAGE_CATALOG,
  searchLanguageCatalog,
  type LanguageEntry,
  type UserCategory,
} from '../../utils/ecosystem';
import { callAfricaAiAgent } from '../../utils/africaAiClient';
import {
  hasNativeVoiceForLanguage,
  mapLanguageToStandardCode,
  speakEnhancedTextAsync,
} from '../../utils/voiceEngine';
import { requestMicrophonePermission } from '../../utils/permissions';
import { getSafeLocalStorage } from '../../utils/sessionPrefs';
import {
  SUGGESTION_CONFIRMATION_MESSAGE,
  getEffectiveLanguageVerificationStatus,
  getEffectiveOfflineSamplePhrases,
  getEffectiveZoneExpressions,
  getPhraseKeyByIndex,
  hideLanguageFromCatalog,
  loadApprovedVerifiedLanguageIds,
  loadHiddenLanguageIds,
  loadLanguageStatusOverrides,
  loadVoiceLexiconOverrides,
  saveAdminLanguageEdit,
  submitLanguageSuggestion,
  type AdminLanguageEditPayload,
  type LanguageVerificationStatus,
  type PhraseUsageKey,
  type StorageLike,
  type VoiceLexiconOverridesMap,
} from '../../utils/voiceCommunityHelpers';
import {
  buildVoiceCacheKey,
  getCachedVoiceTranslation,
  normalizeVoiceTranslationResponse,
  resolveAlignedPronunciationForSpeech,
  saveCachedVoiceTranslation,
  stripSpeechUiLabels,
  stripVoiceAsterisks,
  type VoiceTranslationPayload,
} from '../../utils/voiceTranslateHelpers';
import {
  USAGE_KEYS_ORDER,
  VOICE_FICHES_DATA,
  VOICE_INTERNATIONAL_LANGS,
  VOICE_USAGES_LABELS,
  resolveZoneSelectionForTargetLanguage,
  type UnifiedOfflineSamplePhrase,
} from '../../utils/voiceZonesData';
import {
  HYBRID_CATEGORY_LABELS,
  HYBRID_CATEGORY_ORDER,
  getHybridBaseCounts,
  getHybridEntriesForLang,
  lookupHybridBase,
  resolveHybridLangCode,
  type HybridCategoryId,
  type HybridLexiconEntry,
} from '../../utils/voiceHybridBase';

interface AfricaVoiceViewProps {
  ecoMode: boolean;
  isOffline: boolean;
  userCategory?: UserCategory;
  isAdminAuthenticated?: boolean;
}

type TranslationResult = VoiceTranslationPayload;

const PRIORITY_SOURCE_ORDER = [
  'Français',
  'Anglais',
  'Lingala',
  'Kituba (Munukutuba)',
  'Kikongo',
  'Swahili',
  'Wolof',
  'Bambara',
  'Yoruba',
  'Hausa',
];

const PRIORITY_TARGET_ORDER = [
  'Lingala',
  'Kituba (Munukutuba)',
  'Kikongo',
  'Français',
  'Anglais',
  'Portugais',
  'Espagnol',
  'Arabe',
  'Swahili',
  'Wolof',
  'Bambara',
  'Yoruba',
  'Hausa',
];

const ALL_CATALOG_LANG_NAMES = CENTRAL_LANGUAGE_CATALOG.map((entry) => entry.canonicalName);

const PRESET_SOURCE_LANGS = [
  'Détection automatique',
  ...PRIORITY_SOURCE_ORDER,
  ...ALL_CATALOG_LANG_NAMES.filter((name) => !PRIORITY_SOURCE_ORDER.includes(name)),
  'Autre langue',
];

const PRESET_TARGET_LANGS = [
  ...PRIORITY_TARGET_ORDER,
  ...ALL_CATALOG_LANG_NAMES.filter((name) => !PRIORITY_TARGET_ORDER.includes(name)),
  'Autre langue',
];

const PRACTICAL_CHIPS = [
  {
    label: 'Marché',
    text: 'Bonjour, combien coûte cet article ? Pouvez-vous faire un bon prix d’ami ?',
  },
  {
    label: 'Salutations',
    text: 'Bonjour, comment allez-vous et comment se porte toute la famille ?',
  },
  {
    label: 'Transport',
    text: 'S’il vous plaît, je cherche la direction du marché central et des transports.',
  },
  {
    label: 'Commerce',
    text: 'Je souhaite commander ces produits et régler directement par Mobile Money en FCFA.',
  },
];

function normalizeLanguageToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function findCatalogLanguageMatch(targetName: string): LanguageEntry | undefined {
  const normalizedTarget = normalizeLanguageToken(targetName);
  if (!normalizedTarget) return undefined;

  const exactMatch = CENTRAL_LANGUAGE_CATALOG.find((entry) => {
    if (normalizeLanguageToken(entry.id) === normalizedTarget) return true;
    if (normalizeLanguageToken(entry.canonicalName) === normalizedTarget) return true;
    if (normalizeLanguageToken(entry.nativeName) === normalizedTarget) return true;
    return entry.aliases.some((alias) => normalizeLanguageToken(alias) === normalizedTarget);
  });
  if (exactMatch) return exactMatch;

  if (normalizedTarget.length >= 4) {
    return CENTRAL_LANGUAGE_CATALOG.find((entry) => {
      const canon = normalizeLanguageToken(entry.canonicalName);
      return canon.startsWith(normalizedTarget) || normalizedTarget.startsWith(canon);
    });
  }

  return undefined;
}

function getAvailableSystemVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

function resolveSpeechText(langHint: string, mainText: string, phoneticText?: string): string {
  const mapped = mapLanguageToStandardCode(langHint);
  const voices = getAvailableSystemVoices();
  const nativeAvailable = hasNativeVoiceForLanguage(voices, langHint);
  const cleanMain = stripSpeechUiLabels(mainText);
  const allowNativeForAfricanLang =
    nativeAvailable && (mapped.code === 'sw-KE' || mapped.code === 'af-ZA');

  // 1. Pour toute langue locale africaine (hors Swahili/Afrikaans dotés d'une voix native sur l'appareil),
  // lire la ligne « Prononciation » uniquement si elle correspond fidèlement à la traduction écrite ;
  // en cas d'écart, lire directement la traduction écrite pour que la voix ne dise JAMAIS autre chose.
  if (mapped.isLocalAfrican && !allowNativeForAfricanLang) {
    return resolveAlignedPronunciationForSpeech(cleanMain, phoneticText);
  }

  const hasNonLatinScript = /[^\u0000-\u024F\s.,!?;:'"’«»()-]/.test(cleanMain);
  if (!nativeAvailable && (hasNonLatinScript || mapped.code === 'ar-SA') && phoneticText && phoneticText.trim()) {
    return resolveAlignedPronunciationForSpeech(cleanMain, phoneticText);
  }

  return cleanMain;
}

export function AfricaVoiceView({
  isOffline,
  userCategory,
  isAdminAuthenticated,
}: AfricaVoiceViewProps) {
  const [sourceLang, setSourceLang] = useState('Détection automatique');
  const [customSourceLang, setCustomSourceLang] = useState('');
  const [targetLang, setTargetLang] = useState('Lingala');
  const [customTargetLang, setCustomTargetLang] = useState('');
  const [register, setRegister] = useState<'courant' | 'poli'>('courant');

  const [textInput, setTextInput] = useState('');
  const [translation, setTranslation] = useState<TranslationResult | null>(null);
  const [translating, setTranslating] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);

  const storage = getSafeLocalStorage();
  const effectiveUserCategory: UserCategory = userCategory ?? 'Particulier';
  const isAdmin =
    isAdminAuthenticated !== undefined
      ? isAdminAuthenticated && effectiveUserCategory === 'Administrateur'
      : effectiveUserCategory === 'Administrateur';

  const [catalogQuery, setCatalogQuery] = useState('');
  const [showVerifiedToggle, setShowVerifiedToggle] = useState<boolean>(true);
  const [showAiDraftToggle, setShowAiDraftToggle] = useState<boolean>(true);
  const [hiddenLanguageIds, setHiddenLanguageIds] = useState<string[]>(() =>
    loadHiddenLanguageIds(storage)
  );
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, LanguageVerificationStatus>
  >(() => loadLanguageStatusOverrides(storage));
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  const [arrangingLangId, setArrangingLangId] = useState<string | null>(null);
  const [arrangingStatus, setArrangingStatus] = useState<LanguageVerificationStatus>('verified');
  const [arrangingPhrases, setArrangingPhrases] = useState<
    Array<{ key: PhraseUsageKey; context: string; local: string; phonetic: string }>
  >([]);

  const [selectedLanguage, setSelectedLanguage] = useState<LanguageEntry>(CENTRAL_LANGUAGE_CATALOG[1]);
  const [lexiconLangMode, setLexiconLangMode] = useState<string>('sync');
  const [approvedVerifiedIds] = useState<string[]>(() =>
    loadApprovedVerifiedLanguageIds(storage)
  );
  const [lexiconOverrides, setLexiconOverrides] = useState<VoiceLexiconOverridesMap>(() =>
    loadVoiceLexiconOverrides(storage)
  );

  const [openImproveIdx, setOpenImproveIdx] = useState<number | null>(null);
  const [improveExpression, setImproveExpression] = useState('');
  const [improvePhonetic, setImprovePhonetic] = useState('');
  const [improveCity, setImproveCity] = useState('');
  const [improveError, setImproveError] = useState<string | null>(null);
  const [improveConfirmedIdx, setImproveConfirmedIdx] = useState<number | null>(null);

  const [showLocalVariantForm, setShowLocalVariantForm] = useState(false);
  const [variantExpression, setVariantExpression] = useState('');
  const [variantPhonetic, setVariantPhonetic] = useState('');
  const [variantCity, setVariantCity] = useState('');
  const [variantError, setVariantError] = useState<string | null>(null);
  const [variantConfirmed, setVariantConfirmed] = useState(false);

  const [showHybridPanel, setShowHybridPanel] = useState(false);
  const [hybridCategory, setHybridCategory] = useState<HybridCategoryId | 'all'>('all');
  const [hybridLangFilter, setHybridLangFilter] = useState<'lin-bz' | 'mkw'>('lin-bz');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const speakTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const translatorSectionRef = useRef<HTMLElement | null>(null);
  const skipNextTranslationClearRef = useRef(false);

  const arrangingLanguage = arrangingLangId
    ? CENTRAL_LANGUAGE_CATALOG.find((l) => l.id === arrangingLangId) || null
    : null;

  useEffect(() => {
    if (!arrangingLangId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setArrangingLangId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [arrangingLangId]);

  useEffect(() => {
    if (!isAdmin && arrangingLangId) {
      setArrangingLangId(null);
    }
  }, [isAdmin, arrangingLangId]);

  const handleOpenArranger = (lang: LanguageEntry, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin) return;
    if (arrangingLangId === lang.id) {
      setArrangingLangId(null);
      return;
    }
    const currentPhrases = getEffectiveOfflineSamplePhrases(lang.id, storage, lexiconOverrides);
    const currentStatus = getEffectiveLanguageVerificationStatus(
      lang.id,
      storage,
      approvedVerifiedIds,
      statusOverrides
    );
    setArrangingStatus(currentStatus);
    setArrangingPhrases(
      currentPhrases.map((p, idx) => ({
        key: getPhraseKeyByIndex(idx),
        context: p.context || VOICE_USAGES_LABELS[getPhraseKeyByIndex(idx)] || `Phrase ${idx + 1}`,
        local: p.local,
        phonetic: p.phonetic,
      }))
    );
    setArrangingLangId(lang.id);
    setAdminNotice(null);
  };

  const handleSaveArranger = (lang: LanguageEntry) => {
    if (!isAdmin) return;
    const payload: AdminLanguageEditPayload = {
      langId: lang.id,
      langName: lang.canonicalName,
      status: arrangingStatus,
      phrases: arrangingPhrases,
    };
    const res = saveAdminLanguageEdit(storage, payload);
    setLexiconOverrides(res.overrides);
    setStatusOverrides(res.statusOverrides);
    setArrangingLangId(null);
    setAdminNotice(
      `Fiche « ${lang.canonicalName} » arrangée et enregistrée immédiatement (5 phrases et statut mis à jour).`
    );
  };

  const handleHideLanguage = (lang: LanguageEntry, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin) return;
    const nextHidden = hideLanguageFromCatalog(storage, lang.id, lang.canonicalName);
    setHiddenLanguageIds(nextHidden);
    if (arrangingLangId === lang.id) {
      setArrangingLangId(null);
    }
    if (selectedLanguage.id === lang.id) {
      const fallback = CENTRAL_LANGUAGE_CATALOG.find((l) => !nextHidden.includes(l.id));
      if (fallback) setSelectedLanguage(fallback);
    }
    setAdminNotice(
      `Fiche « ${lang.canonicalName} » masquée du catalogue public et envoyée vers 12. AFRI MANAGEMENT (Langues masquées / en révision).`
    );
  };

  const publicCatalogCount = CENTRAL_LANGUAGE_CATALOG.filter((lang) => {
    if (hiddenLanguageIds.includes(lang.id)) return false;
    if (!isAdmin) {
      const status = getEffectiveLanguageVerificationStatus(
        lang.id,
        storage,
        approvedVerifiedIds,
        statusOverrides
      );
      return status === 'verified';
    }
    return true;
  }).length;
  const searchedCatalog = searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, catalogQuery);
  const filteredCatalog = searchedCatalog.filter((lang) => {
    if (hiddenLanguageIds.includes(lang.id)) return false;
    const status = getEffectiveLanguageVerificationStatus(
      lang.id,
      storage,
      approvedVerifiedIds,
      statusOverrides
    );
    // Mode Utilisateur Standard : seules les fiches 'Vérifié par locuteur natif' sont visibles, 'À affiner' masquées
    if (!isAdmin) {
      if (status !== 'verified') return false;
    } else {
      if (status === 'verified' && !showVerifiedToggle) return false;
      if (status === 'ai_draft' && !showAiDraftToggle) return false;
    }
    return true;
  });

  const effectiveSource =
    sourceLang === 'Autre langue' ? customSourceLang.trim() || 'Langue personnalisée' : sourceLang;
  const effectiveTarget =
    targetLang === 'Autre langue' ? customTargetLang.trim() || 'Langue personnalisée' : targetLang;

  // Efface toute traduction précédente si l'utilisateur change la langue source, la langue cible ou le registre,
  // afin d'éviter d'écouter une ancienne traduction avec les paramètres d'une nouvelle langue.
  useEffect(() => {
    if (skipNextTranslationClearRef.current) {
      skipNextTranslationClearRef.current = false;
      return;
    }
    setTranslation(null);
    setShowLocalVariantForm(false);
    setVariantError(null);
    setVariantConfirmed(false);
  }, [effectiveSource, effectiveTarget, register]);

  const activeLexicon: LanguageEntry | undefined =
    lexiconLangMode === 'sync'
      ? findCatalogLanguageMatch(effectiveTarget)
      : CENTRAL_LANGUAGE_CATALOG.find((l) => l.id === lexiconLangMode) || selectedLanguage;

  const activeLexiconStatus = activeLexicon
    ? getEffectiveLanguageVerificationStatus(
        activeLexicon.id,
        storage,
        approvedVerifiedIds,
        statusOverrides
      )
    : null;

  const activeSamplePhrases: UnifiedOfflineSamplePhrase[] = activeLexicon
    ? getEffectiveOfflineSamplePhrases(activeLexicon.id, storage, lexiconOverrides)
    : [];

  useEffect(() => {
    setOpenImproveIdx(null);
    setImproveError(null);
    setImproveConfirmedIdx(null);
  }, [activeLexicon?.id]);

  const handleToggleImprove = (idx: number, phrase: UnifiedOfflineSamplePhrase) => {
    setImproveError(null);
    setImproveConfirmedIdx(null);
    if (openImproveIdx === idx) {
      setOpenImproveIdx(null);
      return;
    }
    setOpenImproveIdx(idx);
    setImproveExpression(phrase.local);
    setImprovePhonetic(phrase.phonetic);
    setImproveCity('');
  };

  const handleSubmitImprove = (
    e: React.FormEvent,
    idx: number,
    phrase: UnifiedOfflineSamplePhrase
  ) => {
    e.preventDefault();
    if (!activeLexicon) return;
    setImproveError(null);
    const res = submitLanguageSuggestion(storage, {
      langId: activeLexicon.id,
      langName: activeLexicon.canonicalName,
      phraseKey: getPhraseKeyByIndex(idx),
      phraseContext: phrase.context,
      currentExpression: phrase.local,
      currentPhonetic: phrase.phonetic,
      suggestedExpression: improveExpression,
      suggestedPhonetic: improvePhonetic,
      speakerCity: improveCity,
    });
    if (!res.ok) {
      setImproveError(res.error || 'Veuillez vérifier les champs saisis.');
      return;
    }
    setOpenImproveIdx(null);
    setImproveConfirmedIdx(idx);
    setImproveCity('');
  };

  const handleToggleLocalVariant = () => {
    setVariantError(null);
    setVariantConfirmed(false);
    setShowLocalVariantForm((prev) => {
      const next = !prev;
      if (next && translation) {
        setVariantExpression(stripVoiceAsterisks(translation.translation));
        setVariantPhonetic(
          stripVoiceAsterisks(translation.pronunciation || translation.translation)
        );
        setVariantCity('');
      }
      return next;
    });
  };

  const handleSubmitLocalVariant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!translation) return;
    setVariantError(null);
    const matchedLang = findCatalogLanguageMatch(effectiveTarget);
    const res = submitLanguageSuggestion(storage, {
      langId: matchedLang ? matchedLang.id : normalizeLanguageToken(effectiveTarget) || 'custom',
      langName: matchedLang ? matchedLang.canonicalName : effectiveTarget,
      phraseKey: 'salutation',
      phraseContext: `Traduction (${effectiveTarget})${translation.registre ? ` · ${translation.registre}` : ''}`,
      currentExpression: stripVoiceAsterisks(translation.translation),
      currentPhonetic: stripVoiceAsterisks(translation.pronunciation || translation.translation),
      suggestedExpression: variantExpression,
      suggestedPhonetic: variantPhonetic,
      speakerCity: variantCity,
    });
    if (!res.ok) {
      setVariantError(res.error || 'Veuillez vérifier les champs saisis.');
      return;
    }
    setShowLocalVariantForm(false);
    setVariantConfirmed(true);
    setVariantCity('');
  };

  const syncTargetLanguageFromLabel = (langLabel: string) => {
    const cleanLabel = langLabel.trim();
    if (!cleanLabel) return;

    const catalogMatch = findCatalogLanguageMatch(cleanLabel);
    if (catalogMatch) {
      setSelectedLanguage(catalogMatch);
    }

    const matchName = catalogMatch ? catalogMatch.canonicalName : cleanLabel;
    const normMatchName = normalizeLanguageToken(matchName);
    const matchedPreset = PRESET_TARGET_LANGS.find((preset) => {
      if (preset === 'Autre langue') return false;
      const normPreset = normalizeLanguageToken(preset);
      if (normPreset === normMatchName) return true;
      if (catalogMatch) {
        return catalogMatch.aliases.some((alias) => normalizeLanguageToken(alias) === normPreset);
      }
      return false;
    });

    if (matchedPreset) {
      setTargetLang(matchedPreset);
      setCustomTargetLang('');
    } else {
      setTargetLang('Autre langue');
      setCustomTargetLang(matchName);
    }
    setLexiconLangMode('sync');
  };

  const handleSelectCatalogLanguage = (lang: LanguageEntry) => {
    setSelectedLanguage(lang);
    syncTargetLanguageFromLabel(lang.canonicalName);

    if (typeof window !== 'undefined') {
      if (translatorSectionRef.current) {
        const rect = translatorSectionRef.current.getBoundingClientRect();
        const top = Math.max(0, rect.top + window.scrollY - 72);
        window.scrollTo({ top, behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleSwapLanguages = () => {
    if (sourceLang === 'Détection automatique') {
      setSourceLang(targetLang === 'Autre langue' ? 'Autre langue' : targetLang);
      setCustomSourceLang(customTargetLang);
      setTargetLang('Français');
    } else {
      const prevSource = sourceLang;
      const prevCustomSource = customSourceLang;
      setSourceLang(targetLang);
      setCustomSourceLang(customTargetLang);
      setTargetLang(prevSource);
      setCustomTargetLang(prevCustomSource);
    }
    setLexiconLangMode('sync');
  };

  // Traduction dynamique centralisée sur l'agent AFRI IA (cache local + 1 seul appel détection/traduction)
  const handleTranslate = async (overrideText?: string) => {
    const exactUserText = (typeof overrideText === 'string' ? overrideText : textInput).trim();
    if (!exactUserText || translating) return;
    setVoiceError(null);
    setTranslation(null);
    setShowLocalVariantForm(false);
    setVariantError(null);
    setVariantConfirmed(false);

    const currentSourceLang =
      sourceLang === 'Autre langue' ? customSourceLang.trim() || 'Autre langue' : sourceLang;
    const currentTargetLang =
      targetLang === 'Autre langue' ? customTargetLang.trim() || 'Autre langue' : targetLang;
    const currentRegister = register === 'courant' ? 'Courant' : 'Formel';

    // Niveau 1 (exact) : réponse instantanée et hors ligne depuis le socle pilote AFRINEXIA
    const hybridMatch = lookupHybridBase({
      text: exactUserText,
      targetLang: currentTargetLang,
      register: currentRegister,
      maxReferences: 5,
    });

    if (hybridMatch.level === 'exact' && hybridMatch.entry) {
      const entry = hybridMatch.entry;
      setTranslation({
        translation: entry.translation,
        pronunciation: entry.pronunciation,
        culturalNote: hybridMatch.registerMatched
          ? entry.culturalNote
          : `${entry.culturalNote} (Fiche pilote enregistrée en registre ${entry.register}.)`,
        langue_detectee: 'Français',
        registre: entry.register,
        sourceType: 'hybrid_exact',
        matchedSourceFr: entry.sourceFr,
        hybridEntryId: entry.id,
        referenceCount: 1,
      });
      return;
    }

    const cacheKey = buildVoiceCacheKey({
      text: exactUserText,
      sourceLang: currentSourceLang,
      targetLang: currentTargetLang,
      register: currentRegister,
    });
    const cached = getCachedVoiceTranslation(cacheKey, {
      sourceText: exactUserText,
      targetLang: currentTargetLang,
    });
    if (cached) {
      setTranslation(cached);
      return;
    }

    // Niveau 2 (proche) hors ligne : proposer la fiche pilote la plus proche plutôt qu'une erreur sèche
    if (isOffline) {
      if (hybridMatch.level === 'close' && hybridMatch.entry) {
        const entry = hybridMatch.entry;
        setTranslation({
          translation: entry.translation,
          pronunciation: entry.pronunciation,
          culturalNote: `${entry.culturalNote} (Hors ligne : expression proche de « ${entry.sourceFr} ».)`,
          langue_detectee: 'Français',
          registre: entry.register,
          sourceType: 'hybrid_close',
          matchedSourceFr: entry.sourceFr,
          hybridEntryId: entry.id,
          referenceCount: 1,
        });
        return;
      }
      setVoiceError(
        'Connexion absente : utilisez la base hybride pilote (Lingala · Kituba) ou le lexique hors-ligne ci-dessous.'
      );
      return;
    }

    setTranslating(true);
    try {
      const data = await callAfricaAiAgent<Record<string, unknown>>({
        task: 'voice_translate',
        text: exactUserText,
        sourceLang: currentSourceLang,
        targetLang: currentTargetLang,
        register: currentRegister,
      });

      const normalized = normalizeVoiceTranslationResponse(data, {
        sourceLang: currentSourceLang,
        targetLang: currentTargetLang,
        sourceText: exactUserText,
        register: currentRegister,
      });

      if (!normalized.translation) {
        throw new Error('Réponse incomplète reçue d’AFRI IA. Veuillez réessayer.');
      }

      saveCachedVoiceTranslation(cacheKey, normalized);
      setTranslation(normalized);
    } catch (err) {
      setVoiceError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Erreur lors de la traduction avec AFRI IA. Vérifiez votre connexion et réessayez.'
      );
    } finally {
      setTranslating(false);
    }
  };

  const handleTranslateRef = useRef(handleTranslate);
  handleTranslateRef.current = handleTranslate;

  // Fonction unique sécurisée pour tous les boutons "Écouter" (repli universel fr-FR sans erreur)
  const handleSpeak = async (
    textToSpeak: string,
    slow = false,
    langHint?: string
  ) => {
    if (!textToSpeak.trim()) return;
    if (speakTimeoutRef.current) {
      clearTimeout(speakTimeoutRef.current);
      speakTimeoutRef.current = null;
    }
    setVoiceError(null);
    setSpeaking(true);

    const actualLangHint = langHint || effectiveTarget;
    const mappedHint = mapLanguageToStandardCode(actualLangHint);
    const voices = getAvailableSystemVoices();
    const hasNativeVoice = hasNativeVoiceForLanguage(voices, actualLangHint);
    const allowNativeSpecial =
      hasNativeVoice &&
      (mappedHint.code === 'sw-KE' || mappedHint.code === 'af-ZA' || mappedHint.code === 'ar-SA');
    const shouldForceFrench =
      mappedHint.isFrench ||
      (!mappedHint.isStandardIntl && !allowNativeSpecial) ||
      (mappedHint.code === 'ar-SA' && !hasNativeVoice);
    const resolvedRate = slow
      ? 0.65
      : shouldForceFrench || mappedHint.isLocalAfrican
        ? 0.85
        : undefined;
    // Le formatage phonétique (formatForAfricanTTS / dictionnaire audio) est appliqué une seule fois
    // à l'intérieur de prepareTextForSpeech (voiceEngine.ts) afin d'éviter toute double déformation des mots.
    const utterance = await speakEnhancedTextAsync(textToSpeak, {
      langHint: actualLangHint,
      voiceStyle: 'africaine',
      forceFrenchVoice: shouldForceFrench,
      rate: resolvedRate,
      pitch: slow ? 0.95 : undefined,
      onEnd: () => {
        if (speakTimeoutRef.current) {
          clearTimeout(speakTimeoutRef.current);
          speakTimeoutRef.current = null;
        }
        setSpeaking(false);
      },
      onError: () => {
        if (speakTimeoutRef.current) {
          clearTimeout(speakTimeoutRef.current);
          speakTimeoutRef.current = null;
        }
        setSpeaking(false);
      },
    });

    if (!utterance) {
      setSpeaking(false);
    } else {
      speakTimeoutRef.current = setTimeout(() => {
        setSpeaking(false);
        speakTimeoutRef.current = null;
      }, 9000);
    }
  };

  const handleSpeakTranslation = (slow: boolean) => {
    if (!translation) return;
    const textForSpeech = resolveSpeechText(
      effectiveTarget,
      translation.translation,
      translation.pronunciation
    );
    if (!textForSpeech.trim()) return;
    handleSpeak(textForSpeech, slow, effectiveTarget);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2500);
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.onstop = null;
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
    }
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((t) => t.stop());
      activeStreamRef.current = null;
    }
    audioChunksRef.current = [];
    setRecording(false);
    setTranscribing(false);
  };

  const toggleRecording = async () => {
    setVoiceError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    const permission = await requestMicrophonePermission(true);
    if (!permission.ok || !permission.stream) {
      setVoiceError(permission.errorMessage || 'Permission microphone refusée ou matériel indisponible.');
      return;
    }

    try {
      const stream = permission.stream;
      activeStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        activeStreamRef.current = null;
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const result = String(reader.result || '');
          const base64 = result.split(',')[1] || '';
          if (!base64) return;
          setTranscribing(true);
          try {
            const data = await callAfricaAiAgent<{ transcript?: string }>({
              task: 'voice_transcribe',
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              languageHint:
                effectiveSource !== 'Détection automatique'
                  ? effectiveSource
                  : 'Français / Lingala / Kituba',
            });
            const transcriptText = typeof data.transcript === 'string' ? data.transcript.trim() : '';
            if (transcriptText) {
              setTextInput(transcriptText);
              setTranscribing(false);
              void handleTranslateRef.current(transcriptText);
            }
          } catch (err) {
            setVoiceError(err instanceof Error ? err.message : 'Erreur de transcription.');
          } finally {
            setTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setVoiceError('Permission microphone refusée ou matériel indisponible.');
    }
  };

  return (
    <div className="space-y-6 w-full min-w-0 overflow-x-hidden">
      {/* Traducteur & Voix */}
      <section
        ref={translatorSectionRef}
        id="voice-translator-section"
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 w-full min-w-0 scroll-mt-20 shadow-xs transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2 min-w-0">
            <Languages className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Traduction orale & écrite des langues africaines</span>
          </h3>
          <span className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
            <span>Agent unifié AFRI IA</span>
          </span>
        </div>

        {/* Sélecteurs de langues source et cible */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5 min-w-0 space-y-1.5">
            <label htmlFor="voice-source-lang" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
              Langue source
            </label>
            <select
              id="voice-source-lang"
              autoComplete="off"
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
              className="w-full max-w-full min-w-0 px-3 py-2.5 min-h-[44px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-[13px] sm:text-sm font-medium text-[#111827] dark:text-[#F3F4F6]"
            >
              {PRESET_SOURCE_LANGS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {sourceLang === 'Autre langue' && (
              <input
                type="text"
                value={customSourceLang}
                onChange={(e) => setCustomSourceLang(e.target.value)}
                placeholder="Ex. Sango, Baoulé, Fang, Kikongo..."
                aria-label="Nom de la langue source personnalisée"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
              />
            )}
          </div>

          <div className="sm:col-span-2 min-w-0 flex justify-center pb-0.5">
            <button
              type="button"
              onClick={handleSwapLanguages}
              title="Inverser les langues source et cible"
              aria-label="Inverser les langues source et cible"
              className="p-2.5 min-h-[44px] min-w-[44px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 rounded-xl text-[#111827] dark:text-[#F3F4F6] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <div className="sm:col-span-5 min-w-0 space-y-1.5">
            <label htmlFor="voice-target-lang" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
              Langue cible
            </label>
            <select
              id="voice-target-lang"
              autoComplete="off"
              value={targetLang}
              onChange={(e) => {
                setTargetLang(e.target.value);
                setLexiconLangMode('sync');
              }}
              className="w-full max-w-full min-w-0 px-3 py-2.5 min-h-[44px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-[13px] sm:text-sm font-medium text-[#111827] dark:text-[#F3F4F6]"
            >
              {PRESET_TARGET_LANGS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {targetLang === 'Autre langue' && (
              <input
                type="text"
                value={customTargetLang}
                onChange={(e) => {
                  setCustomTargetLang(e.target.value);
                  setLexiconLangMode('sync');
                }}
                placeholder="Ex. Sango, Wolof, Kikongo, Fang..."
                aria-label="Nom de la langue cible personnalisée"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
              />
            )}
          </div>
        </div>

        {/* Options de registre */}
        <div className="space-y-1.5 pt-1 border-t border-slate-200/80 dark:border-slate-800">
          <span className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">Registre</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRegister('courant')}
              className={`w-full min-w-0 min-h-[44px] py-2 px-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer text-center ${
                register === 'courant'
                  ? 'bg-[#1B4D3E] text-white border-[#1B4D3E] shadow-2xs'
                  : 'bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800'
              }`}
            >
              Courant
            </button>
            <button
              type="button"
              onClick={() => setRegister('poli')}
              className={`w-full min-w-0 min-h-[44px] py-2 px-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer text-center ${
                register === 'poli'
                  ? 'bg-[#1B4D3E] text-white border-[#1B4D3E] shadow-2xs'
                  : 'bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800'
              }`}
            >
              Formel
            </button>
          </div>
        </div>

        {/* Raccourcis pour usages pratiques : grille 2x2 sans troncature */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">Situations pratiques quotidiennes :</span>
          <div className="grid grid-cols-2 gap-2">
            {PRACTICAL_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setTextInput(chip.text)}
                className="w-full min-w-0 min-h-[44px] py-2 px-2 sm:px-3 bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] cursor-pointer transition-colors text-center"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Champ de texte à traduire */}
        <div>
          <label htmlFor="voice-text-input" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1">
            Texte ou phrase à traduire
          </label>
          <textarea
            id="voice-text-input"
            rows={2}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Écrivez ou dictez votre phrase..."
            className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
          />
        </div>

        {/* Boutons d'action */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {recording && (
              <button
                type="button"
                onClick={cancelRecording}
                className="px-3 py-2 min-h-[44px] bg-[#FEF2F2] dark:bg-[#2C1414] hover:bg-[#FEE2E2] dark:hover:bg-[#3B1818] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4 shrink-0" />
                <span>Annuler la dictée</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleRecording}
              disabled={transcribing}
              className={`w-full sm:w-auto px-4 py-2.5 min-h-[44px] border text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                recording
                  ? 'bg-[#B7791F] text-white border-[#B7791F] animate-pulse'
                  : 'bg-[#1B4D3E] text-white border-[#1B4D3E] hover:bg-[#14532d]'
              }`}
            >
              {recording ? (
                <>
                  <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Arrêter & transcrire</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{transcribing ? 'Transcription en cours...' : 'Dicter au micro'}</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleTranslate()}
            disabled={translating || !textInput.trim()}
            className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-50 text-white border border-[#1B4D3E] text-xs sm:text-sm font-semibold rounded-xl cursor-pointer transition-colors shadow-xs text-center"
          >
            {translating ? 'Traduction en cours...' : 'Traduire avec AFRI VOICE'}
          </button>
        </div>

        <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] leading-snug">
          Note vocale : pour les langues locales (Lingala, Kituba, Téké, Swahili, etc.), la lecture audio sert d’appui posé et la ligne « Prononciation » reste le repère principal.
        </p>

        {voiceError && (
          <div role="alert" className="bg-[#FFFBEB] dark:bg-[#2B210B] border border-slate-200/80 dark:border-slate-800 text-[#B45309] dark:text-[#F4C430] rounded-xl p-3 text-xs flex items-start gap-2">
            <Info className="w-4 h-4 text-[#B45309] dark:text-[#F4C430] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="min-w-0 break-words">{voiceError}</span>
          </div>
        )}

        {/* Affichage du résultat traduit : texte pleine largeur, actions compactes dessous */}
        {translation && (() => {
          const voices = getAvailableSystemVoices();
          const hasNative = hasNativeVoiceForLanguage(voices, effectiveTarget);
          const mappedTargetInfo = mapLanguageToStandardCode(effectiveTarget);
          const showUnavailableNotice = mappedTargetInfo.isLocalAfrican && !hasNative;

          return (
          <div
            translate="no"
            className="notranslate bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5 w-full min-w-0"
          >
            {/* Origine transparente : socle pilote hors ligne ou IA guidée */}
            {translation.sourceType && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800">
                <span
                  data-testid="translation-source-badge"
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    translation.sourceType === 'hybrid_exact'
                      ? 'text-[#1B4D3E] dark:text-[#F4C430]'
                      : translation.sourceType === 'hybrid_close'
                        ? 'text-[#B45309] dark:text-[#F4C430]'
                        : 'text-[#111827] dark:text-[#F3F4F6]'
                  }`}
                >
                  {translation.sourceType === 'hybrid_exact' && (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Socle pilote AFRINEXIA · Instantané (hors ligne)</span>
                    </>
                  )}
                  {translation.sourceType === 'hybrid_close' && (
                    <>
                      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Expression proche du socle ({translation.matchedSourceFr || 'hors ligne'})
                      </span>
                    </>
                  )}
                  {translation.sourceType === 'ai_guided' && (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
                      <span>
                        AFRI IA guidée par {translation.referenceCount || 1}{' '}
                        {(translation.referenceCount || 1) > 1 ? 'fiches' : 'fiche'} de la base AFRINEXIA
                      </span>
                    </>
                  )}
                  {translation.sourceType === 'ai_direct' && (
                    <>
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>AFRI IA directe (langue hors socle pilote)</span>
                    </>
                  )}
                </span>
                {(translation.sourceType === 'hybrid_exact' ||
                  translation.sourceType === 'hybrid_close') && (
                  <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    Appui vocal phonétique (0,85×) · audio humain à venir
                  </span>
                )}
              </div>
            )}

            {/* Bloc 1 : Traduction authentique */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 space-y-1.5 w-full min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B4D3E] dark:text-[#F4C430]">
                  Traduction authentique
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">{effectiveTarget}</span>
                {translation.langue_detectee && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Source : {stripVoiceAsterisks(translation.langue_detectee)}</span>
                  </>
                )}
                {translation.registre && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{translation.registre}</span>
                  </>
                )}
              </div>
              <p
                translate="no"
                className="notranslate font-display text-lg sm:text-2xl font-bold text-[#111827] dark:text-[#F3F4F6] leading-snug w-full break-words"
              >
                {stripVoiceAsterisks(translation.translation)}
              </p>
            </div>

            {/* Bloc 2 : Prononciation phonétique */}
            <div
              translate="no"
              className="notranslate p-3.5 rounded-xl bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 space-y-1.5 w-full min-w-0"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1B4D3E] dark:text-[#F4C430]">
                Prononciation phonétique
              </p>
              <p className="text-sm sm:text-base font-semibold text-[#111827] dark:text-[#F3F4F6] italic w-full break-words">
                {stripVoiceAsterisks(translation.pronunciation || translation.translation)}
              </p>
              <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                Découpée par syllabes pour une lecture facile par un francophone.
              </p>
            </div>

            {/* Boutons compacts sous l'expression et la prononciation */}
            <div translate="no" className="notranslate flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleSpeakTranslation(false)}
                disabled={speaking}
                aria-label="Écouter la traduction"
                className="px-3.5 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{speaking ? 'Lecture...' : 'Écouter'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSpeakTranslation(true)}
                disabled={speaking}
                aria-label="Écouter lentement"
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#182126] hover:bg-[#F1F5F9] dark:hover:bg-[#1F2A30] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Lentement</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy(stripVoiceAsterisks(translation.translation))}
                aria-label="Copier la traduction"
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#182126] hover:bg-[#F1F5F9] dark:hover:bg-[#1F2A30] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copyFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" />
                    <span>Copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier</span>
                  </>
                )}
              </button>
            </div>

            {/* Bloc 3 : Contexte / Variante locale + contribution */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 space-y-2.5 w-full min-w-0">
              <div className="flex items-start justify-between flex-wrap gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#F4C430]">
                    Contexte / Variante locale
                  </p>
                  <p className="text-xs text-[#374151] dark:text-[#D1D5DB] leading-relaxed break-words">
                    {translation.culturalNote
                      ? stripVoiceAsterisks(translation.culturalNote)
                      : `Usage ${translation.registre ? translation.registre.toLowerCase() : 'courant'} en ${effectiveTarget}. Les tournures peuvent varier selon la ville ou la région (ex. Brazzaville, Pointe-Noire, Kinshasa).`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="propose-local-variant-btn"
                  onClick={handleToggleLocalVariant}
                  className="px-3 py-1.5 min-h-[36px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-[#1B4D3E]/30 dark:border-[#1B4D3E] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>{showLocalVariantForm ? 'Fermer' : 'Proposer une variante plus locale'}</span>
                </button>
                {variantConfirmed && (
                  <span className="text-xs font-semibold text-[#1B4D3E] dark:text-[#6EE7B7] inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Variante envoyée pour vérification locale.</span>
                  </span>
                )}
              </div>

              {showLocalVariantForm && (
                <form
                  onSubmit={handleSubmitLocalVariant}
                  className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 space-y-2.5"
                >
                  <div className="space-y-1">
                    <label
                      htmlFor="local-variant-expr"
                      className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6]"
                    >
                      Expression locale proposée
                    </label>
                    <input
                      id="local-variant-expr"
                      type="text"
                      value={variantExpression}
                      onChange={(e) => setVariantExpression(e.target.value)}
                      placeholder="Ex. expression courante entendue au quartier..."
                      className="w-full px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="local-variant-phon"
                        className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6]"
                      >
                        Prononciation phonétique (syllabes)
                      </label>
                      <input
                        id="local-variant-phon"
                        type="text"
                        value={variantPhonetic}
                        onChange={(e) => setVariantPhonetic(e.target.value)}
                        placeholder="Ex. Mbo-té na yo"
                        className="w-full px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="local-variant-city"
                        className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6]"
                      >
                        Ville ou région
                      </label>
                      <input
                        id="local-variant-city"
                        type="text"
                        value={variantCity}
                        onChange={(e) => setVariantCity(e.target.value)}
                        placeholder="Ex. Brazzaville, Pointe-Noire..."
                        className="w-full px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20"
                      />
                    </div>
                  </div>
                  {variantError && (
                    <p role="alert" className="text-xs text-[#B45309] dark:text-[#F4C430] font-medium">
                      {variantError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowLocalVariantForm(false);
                        setVariantError(null);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4B5563] dark:text-[#D1D5DB] bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1B4D3E] hover:bg-[#14532d] border border-[#1B4D3E] cursor-pointer"
                    >
                      Envoyer la variante
                    </button>
                  </div>
                </form>
              )}
            </div>

            {showUnavailableNotice && (
              <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-[#2B210B] border border-amber-300/80 dark:border-amber-700/60 text-xs text-[#92400E] dark:text-[#F4C430] flex items-start gap-2">
                <Info className="w-4 h-4 text-[#D97706] dark:text-[#F4C430] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Voix système native indisponible pour cette langue : le bouton « Écouter » lit la prononciation phonétique à un rythme posé (0.85×).
                </span>
              </div>
            )}
          </div>
        );
      })()}
      </section>

      {/* Base hybride pilote AFRINEXIA (Lingala de Brazzaville & Kituba) */}
      {(() => {
        const counts = getHybridBaseCounts();
        const activeHybridCode: 'lin-bz' | 'mkw' =
          resolveHybridLangCode(effectiveTarget) || hybridLangFilter;
        const hybridEntries = getHybridEntriesForLang(
          activeHybridCode,
          hybridCategory
        );

        const handleApplyHybridEntry = (entry: HybridLexiconEntry) => {
          const nextReg = entry.register === 'Formel' ? 'poli' : 'courant';
          const regWillChange = nextReg !== register;
          const langWillChange =
            normalizeLanguageToken(effectiveTarget) !== normalizeLanguageToken(entry.langLabel) &&
            !(
              entry.langCode === 'lin-bz' &&
              normalizeLanguageToken(effectiveTarget) === 'lingala'
            );
          if (regWillChange || langWillChange) {
            skipNextTranslationClearRef.current = true;
          }
          setTextInput(entry.sourceFr);
          setRegister(nextReg);
          if (langWillChange) {
            syncTargetLanguageFromLabel(entry.langLabel);
          }
          setVoiceError(null);
          setShowLocalVariantForm(false);
          setVariantError(null);
          setVariantConfirmed(false);
          setTranslation({
            translation: entry.translation,
            pronunciation: entry.pronunciation,
            culturalNote: entry.culturalNote,
            langue_detectee: 'Français',
            registre: entry.register,
            sourceType: 'hybrid_exact',
            matchedSourceFr: entry.sourceFr,
            hybridEntryId: entry.id,
            referenceCount: 1,
          });
          if (typeof window !== 'undefined' && translatorSectionRef.current) {
            const rect = translatorSectionRef.current.getBoundingClientRect();
            const top = Math.max(0, rect.top + window.scrollY - 72);
            window.scrollTo({ top, behavior: 'smooth' });
          }
        };

        return (
          <section
            data-testid="hybrid-base-panel"
            className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 w-full min-w-0 shadow-xs transition-colors"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] flex items-center gap-2">
                  <Languages className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
                  <span>Base hybride pilote (Lingala · Kituba)</span>
                </h3>
                <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
                  {counts.lingala} fiches Lingala de Brazzaville · {counts.kituba} fiches Kituba (Munukutuba) — priorité hors ligne avant l’IA.
                </p>
              </div>
              <button
                type="button"
                data-testid="toggle-hybrid-panel-btn"
                onClick={() => setShowHybridPanel((prev) => !prev)}
                className="shrink-0 px-3 py-2 min-h-[38px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#ECFDF5] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-[#1B4D3E]/30 dark:border-[#1B4D3E] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{showHybridPanel ? 'Masquer les fiches' : 'Explorer les fiches'}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showHybridPanel ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {showHybridPanel && (
              <div className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">
                  Fonctionnement en 3 niveaux : correspondance exacte (instantanée, hors ligne), expression proche (hors ligne), ou référence transmise à AFRI IA pour les nouvelles phrases.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHybridLangFilter('lin-bz');
                      syncTargetLanguageFromLabel('Lingala de Brazzaville');
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                      activeHybridCode === 'lin-bz'
                        ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                        : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50'
                    }`}
                  >
                    Lingala de Brazzaville ({counts.lingala})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHybridLangFilter('mkw');
                      syncTargetLanguageFromLabel('Kituba (Munukutuba)');
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                      activeHybridCode === 'mkw'
                        ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                        : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50'
                    }`}
                  >
                    Kituba / Munukutuba ({counts.kituba})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHybridCategory('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      hybridCategory === 'all'
                        ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border-emerald-700/50 dark:border-emerald-500/50'
                        : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#9CA3AF] border-slate-200/80 dark:border-slate-800 hover:bg-[#F8FAFC] dark:hover:bg-[#1E2930]'
                    }`}
                  >
                    Toutes
                  </button>
                  {HYBRID_CATEGORY_ORDER.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setHybridCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        hybridCategory === cat
                          ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border-emerald-700/50 dark:border-emerald-500/50'
                          : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#9CA3AF] border-slate-200/80 dark:border-slate-800 hover:bg-[#F8FAFC] dark:hover:bg-[#1E2930]'
                      }`}
                    >
                      {HYBRID_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {hybridEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 space-y-1.5 flex flex-col justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                          <span className="font-semibold text-[#1B4D3E] dark:text-[#F4C430]">
                            {HYBRID_CATEGORY_LABELS[entry.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.register}</span>
                        </div>
                        <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">{entry.sourceFr}</p>
                        <p className="text-sm font-bold text-[#111827] dark:text-[#F3F4F6] break-words">
                          {entry.translation}
                        </p>
                        <p className="text-xs italic text-[#4B5563] dark:text-[#9CA3AF] break-words">
                          {entry.pronunciation}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1.5">
                        <button
                          type="button"
                          onClick={() => handleApplyHybridEntry(entry)}
                          className="px-2.5 py-1.5 min-h-[34px] bg-white dark:bg-[#182126] hover:bg-[#ECFDF5] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-[#1B4D3E]/30 dark:border-[#1B4D3E] rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                        >
                          Utiliser
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const txt = resolveSpeechText(
                              entry.langLabel,
                              entry.translation,
                              entry.pronunciation
                            );
                            handleSpeak(txt, false, entry.langLabel);
                          }}
                          className="px-2.5 py-1.5 min-h-[34px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Écouter</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* Fiche Pays & Zones · AFRI VOICE */}
      <FichePaysZonesSection
        targetLang={effectiveTarget}
        lexiconOverrides={lexiconOverrides}
        storage={storage}
        onSpeak={(txt, langHint) => handleSpeak(txt, false, langHint)}
        onSelectZoneLanguage={syncTargetLanguageFromLabel}
      />

      {/* Catalogue central des langues & Lexique hors-ligne */}
      <section className="space-y-3 w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
              Catalogue central des langues (fiches uniques vérifiées)
            </h3>
            <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
              Sans doublons · Alias vérifiés · Phrases essentielles disponibles hors-ligne
            </p>
          </div>
          <div className="relative w-full sm:w-64 shrink-0">
            <Search
              className="w-4 h-4 text-[#4B5563] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={catalogQuery}
              onChange={(e) => setCatalogQuery(e.target.value)}
              placeholder="Chercher langue, pays ou alias..."
              aria-label="Rechercher dans le catalogue des langues"
              className="pl-9 pr-4 py-2 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs placeholder:text-[11px] text-[#111827] dark:text-[#F3F4F6] w-full truncate"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Fiches du catalogue */}
          <div className="md:col-span-5 min-w-0 order-2 md:order-1 space-y-2">
            {/* Filtres interrupteurs (ON/OFF) et réinitialisation — Réservé au mode Admin */}
            {isAdmin && (
              <div
                role="group"
                aria-label="Filtres interrupteurs par statut de fiabilité"
                className="flex flex-wrap items-center gap-2 p-1.5 bg-[#F8FAFC] dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl"
              >
                {/* Interrupteur Vérifiées */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showVerifiedToggle}
                  aria-label={`Filtre Vérifiées : ${showVerifiedToggle ? 'activé' : 'désactivé'}`}
                  onClick={() => setShowVerifiedToggle((prev) => !prev)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                    showVerifiedToggle
                      ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#065F46] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#065F46] shadow-2xs'
                      : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#9CA3AF] border-slate-200/80 dark:border-slate-800 opacity-80 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${
                      showVerifiedToggle
                        ? 'bg-[#10B981] ring-2 ring-[#10B981]/25 shadow-xs'
                        : 'bg-[#9CA3AF]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Vérifiées : {showVerifiedToggle ? 'ON' : 'OFF'}</span>
                </button>

                {/* Interrupteur À affiner */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showAiDraftToggle}
                  aria-label={`Filtre À affiner : ${showAiDraftToggle ? 'activé' : 'désactivé'}`}
                  onClick={() => setShowAiDraftToggle((prev) => !prev)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                    showAiDraftToggle
                      ? 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#B45309] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60 shadow-2xs'
                      : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#9CA3AF] border-slate-200/80 dark:border-slate-800 opacity-80 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${
                      showAiDraftToggle
                        ? 'bg-[#D97706] ring-2 ring-[#D97706]/25 shadow-xs'
                        : 'bg-[#9CA3AF]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>À affiner : {showAiDraftToggle ? 'ON' : 'OFF'}</span>
                </button>

                {/* Réinitialiser (Tout afficher) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowVerifiedToggle(true);
                    setShowAiDraftToggle(true);
                  }}
                  aria-label="Réinitialiser les filtres pour tout afficher"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-xl text-[11px] font-semibold text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white bg-white dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 cursor-pointer transition-colors ml-auto sm:ml-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Réinitialiser (Toutes / Tout afficher)</span>
                </button>
              </div>
            )}

            {adminNotice && (
              <div
                role="status"
                className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#065F46] text-[#065F46] dark:text-[#34D399] rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span>{adminNotice}</span>
                <button
                  type="button"
                  onClick={() => setAdminNotice(null)}
                  className="underline cursor-pointer shrink-0"
                >
                  OK
                </button>
              </div>
            )}

            <span className="block text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
              Fiches affichées : {filteredCatalog.length} sur {publicCatalogCount}
            </span>

            {filteredCatalog.length === 0 ? (
              <div className="p-4 bg-[#F8FAFC] dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl text-center text-xs text-[#4B5563] dark:text-[#9CA3AF] space-y-2">
                <p>
                  {isAdmin
                    ? 'Aucune fiche linguistique ne correspond aux filtres actifs.'
                    : 'Aucune fiche linguistique vérifiée ne correspond à votre recherche.'}
                </p>
                {isAdmin && (!showVerifiedToggle || !showAiDraftToggle) && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowVerifiedToggle(true);
                      setShowAiDraftToggle(true);
                    }}
                    className="px-3 py-1.5 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg font-bold text-xs cursor-pointer"
                  >
                    Réinitialiser les interrupteurs
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-[560px] md:max-h-[760px] overflow-y-auto pr-1">
                {filteredCatalog.map((lang) => {
                  const active = activeLexicon?.id === lang.id;
                  const langStatus = getEffectiveLanguageVerificationStatus(
                    lang.id,
                    storage,
                    approvedVerifiedIds,
                    statusOverrides
                  );
                  const isVerifiedLang = langStatus === 'verified';

                  return (
                    <div
                      key={lang.id}
                      className={`w-full rounded-xl border transition-colors overflow-hidden ${
                        active
                          ? 'bg-[#EBF7F0] dark:bg-[#142920] border border-emerald-700/60 dark:border-emerald-500/60 text-[#111827] dark:text-[#F3F4F6]'
                          : 'bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCatalogLanguage(lang)}
                        className="w-full text-left p-3.5 space-y-1.5 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-display text-sm font-bold ${active ? 'text-[#1B4D3E] dark:text-[#F4C430]' : 'text-[#111827] dark:text-[#F3F4F6]'}`}>
                            {lang.canonicalName}
                          </span>
                          <span
                            className={`text-[11px] font-medium ${
                              active ? 'text-[#B45309] dark:text-[#F4C430]' : 'text-[#4B5563] dark:text-[#9CA3AF]'
                            }`}
                          >
                            {lang.nativeName}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              isVerifiedLang
                                ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#065F46] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#065F46]'
                                : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                            }`}
                          >
                            {isVerifiedLang ? '✓ Vérifié par locuteur natif' : '⚙ Base IA · À affiner'}
                          </span>
                        </div>
                        <p className={`text-xs break-words ${active ? 'text-[#374151] dark:text-[#D1D5DB]' : 'text-[#4B5563] dark:text-[#9CA3AF]'}`}>
                          {lang.region} · Alias : {lang.aliases.join(', ')}
                        </p>
                      </button>

                      {/* Contrôles de maintenance réservés au profil Administrateur */}
                      {isAdmin && (
                        <div className="px-3 py-2 border-t border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#4B5563] dark:text-[#9CA3AF]">
                            Gestion Admin
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => handleOpenArranger(lang, e)}
                              className="px-2.5 py-1 min-h-[30px] rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors bg-white dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 shadow-2xs"
                            >
                              <Sliders className="w-3 h-3" aria-hidden="true" />
                              <span>Arranger</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleHideLanguage(lang, e)}
                              className="px-2.5 py-1 min-h-[30px] rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3A161A] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]"
                            >
                              <EyeOff className="w-3 h-3" aria-hidden="true" />
                              <span>Retirer / Masquer</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Carte du Lexique hors-ligne */}
          <div className="md:col-span-7 min-w-0 order-1 md:order-2 md:self-start bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    {activeLexicon ? activeLexicon.canonicalName : effectiveTarget} — Lexique hors-ligne
                  </h4>
                  {activeLexiconStatus && (
                    <span
                      data-testid="lexicon-reliability-badge"
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                        activeLexiconStatus === 'verified'
                          ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#065F46] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#065F46]'
                          : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#B45309] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                      }`}
                    >
                      {activeLexiconStatus === 'verified'
                        ? '✓ Vérifié par locuteur natif'
                        : '⚙ Base IA · À affiner'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{activeLexicon ? 'Hors-ligne prêt' : 'Non disponible'}</span>
                  </span>
                </div>
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 break-words">
                  {activeLexicon && activeLexicon.aliases?.length > 0
                    ? `Alias vérifiés : ${activeLexicon.aliases.join(' · ')}`
                    : `Langue sélectionnée : ${effectiveTarget}`}
                </p>
              </div>

              {/* Sélecteur de langue du lexique relié à la langue sélectionnée */}
              <div className="flex flex-col items-stretch gap-1 w-full sm:w-auto min-w-0">
                <label
                  htmlFor="offline-lexicon-lang"
                  className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]"
                >
                  Langue :
                </label>
                <select
                  id="offline-lexicon-lang"
                  autoComplete="off"
                  value={lexiconLangMode}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'sync') {
                      setLexiconLangMode('sync');
                      return;
                    }
                    const found = CENTRAL_LANGUAGE_CATALOG.find((l) => l.id === val);
                    if (found) {
                      setSelectedLanguage(found);
                      syncTargetLanguageFromLabel(found.canonicalName);
                    } else {
                      setLexiconLangMode(val);
                    }
                  }}
                  className="w-full max-w-full sm:min-w-[230px] sm:max-w-[260px] min-w-0 px-2.5 py-2 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]"
                >
                  <option value="sync">Langue cible ({effectiveTarget})</option>
                  <optgroup label="Catalogue officiel (fiches vérifiées)">
                    {CENTRAL_LANGUAGE_CATALOG.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.canonicalName} ({lang.nativeName})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Précision claire sur le rôle du bloc et sur la ligne Prononciation */}
            <div className="p-2.5 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs text-[#374151] dark:text-[#D1D5DB] space-y-1 w-full min-w-0">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed min-w-0 break-words">
                  Phrases de secours pré-enregistrées disponibles sans connexion Internet.
                </span>
              </div>
              <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] pl-6 leading-snug">
                Pour les langues locales, la ligne « Prononciation » sert de repère principal.
              </p>
            </div>

            {/* Phrases disponibles sur toute la largeur ou message clair en français */}
            {activeLexicon && activeSamplePhrases.length > 0 ? (
              <div translate="no" className="notranslate divide-y divide-slate-200/80 dark:divide-slate-800">
                {activeSamplePhrases.map((phrase, idx) => (
                  <div key={idx} className="py-3.5 space-y-2.5 w-full min-w-0">
                    <div className="space-y-1 w-full min-w-0">
                      <span className="text-[11px] font-bold text-[#1B4D3E] dark:text-[#F4C430] uppercase tracking-wider block">
                        {phrase.context}
                      </span>
                      <p className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] w-full break-words">
                        Français : {phrase.fr}
                      </p>
                      <p className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F4F6] w-full break-words">
                        {phrase.local}
                      </p>
                      <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] italic w-full break-words">
                        Prononciation : {phrase.phonetic}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleImprove(idx, phrase)}
                        aria-expanded={openImproveIdx === idx}
                        aria-label={`Améliorer ${phrase.context} en ${activeLexicon.canonicalName}`}
                        className="px-2.5 py-1.5 min-h-[38px] text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#182126] rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>✎ Améliorer</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const textForSpeech = resolveSpeechText(
                            activeLexicon.canonicalName,
                            phrase.local,
                            phrase.phonetic
                          );
                          handleSpeak(textForSpeech, false, activeLexicon.canonicalName);
                        }}
                        aria-label={`Écouter ${phrase.local}`}
                        className="px-3 py-1.5 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Écouter</span>
                      </button>
                    </div>

                    {openImproveIdx === idx && (
                      <form
                        onSubmit={(e) => handleSubmitImprove(e, idx, phrase)}
                        className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5 w-full min-w-0"
                      >
                        <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                          Suggérer une meilleure tournure ({activeLexicon.canonicalName} · {phrase.context})
                        </p>
                        <div className="space-y-2">
                          <div>
                            <label
                              htmlFor={`improve-expr-${idx}`}
                              className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                            >
                              Expression locale authentique *
                            </label>
                            <input
                              id={`improve-expr-${idx}`}
                              type="text"
                              value={improveExpression}
                              onChange={(e) => setImproveExpression(e.target.value)}
                              required
                              className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`improve-phon-${idx}`}
                              className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                            >
                              Prononciation phonétique simple (aide à la lecture vocale)
                            </label>
                            <input
                              id={`improve-phon-${idx}`}
                              type="text"
                              value={improvePhonetic}
                              onChange={(e) => setImprovePhonetic(e.target.value)}
                              placeholder="Ex. Mbo-té, san-go ni-ni ?"
                              className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`improve-city-${idx}`}
                              className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                            >
                              Ville / Région du locuteur *
                            </label>
                            <input
                              id={`improve-city-${idx}`}
                              type="text"
                              value={improveCity}
                              onChange={(e) => setImproveCity(e.target.value)}
                              placeholder="Ex. Brazzaville, N'Djaména, Dakar..."
                              required
                              className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                            />
                          </div>
                        </div>

                        {improveError && (
                          <p role="alert" className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                            {improveError}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenImproveIdx(null);
                              setImproveError(null);
                            }}
                            className="px-3 py-1.5 min-h-[36px] bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#4B5563] dark:text-[#D1D5DB] rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            Annuler
                          </button>
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg text-xs font-bold cursor-pointer transition-colors"
                          >
                            Envoyer à AFRI IA
                          </button>
                        </div>
                      </form>
                    )}

                    {improveConfirmedIdx === idx && (
                      <div
                        role="status"
                        className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#065F46] text-[#065F46] dark:text-[#34D399] rounded-xl px-3 py-2 text-xs font-semibold"
                      >
                        {SUGGESTION_CONFIRMATION_MESSAGE}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 text-[#B45309] dark:text-[#F4C430] rounded-xl p-4 text-xs space-y-2 w-full min-w-0">
                <div className="flex items-center gap-2 font-bold text-[#B45309] dark:text-[#F4C430]">
                  <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Aucun lexique hors-ligne disponible pour cette langue</span>
                </div>
                <p className="leading-relaxed break-words text-[#374151] dark:text-[#D1D5DB]">
                  Il n’existe pas encore de phrases hors-ligne pré-enregistrées pour{' '}
                  <strong className="text-[#111827] dark:text-[#F3F4F6]">« {lexiconLangMode === 'sync' ? effectiveTarget : (activeLexicon?.canonicalName || 'cette langue')} »</strong>.
                </p>
                <p className="text-[#4B5563] dark:text-[#9CA3AF] text-[11px] leading-relaxed">
                  Sélectionnez l’une des {CENTRAL_LANGUAGE_CATALOG.length} langues du catalogue officiel ci-dessus (Lingala, Kituba, Sango, Tshiluba, Kinyarwanda, Amharique, Swahili, IsiZulu, Amazigh, etc.) ou utilisez « Traduire avec AFRI VOICE » lorsque vous êtes connecté.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Fenêtre modale centrée d'édition administrateur : Arranger la fiche */}
      {isAdmin && arrangingLanguage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={() => setArrangingLangId(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="arranger-modal-title"
          data-testid="language-arranger-modal"
        >
          <div
            data-testid="language-arranger-drawer"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] flex flex-col bg-white dark:bg-[#12181B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden text-[#111827] dark:text-[#F3F4F6]"
          >
            {/* En-tête fixe en haut */}
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border-b border-slate-200/80 dark:border-slate-800">
              <h4
                id="arranger-modal-title"
                className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] leading-snug"
              >
                Arranger la fiche — {arrangingLanguage.canonicalName}
              </h4>
              <button
                type="button"
                onClick={() => setArrangingLangId(null)}
                className="shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:bg-[#EBF7F0] dark:hover:bg-[#182126] cursor-pointer transition-colors"
                aria-label="Fermer l'éditeur"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Corps défilant */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {/* Statut de validation */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6] block">
                  Statut de validation :
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setArrangingStatus('verified')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                      arrangingStatus === 'verified'
                        ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                        : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    ✓ Vérifié par locuteur natif
                  </button>
                  <button
                    type="button"
                    onClick={() => setArrangingStatus('ai_draft')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                      arrangingStatus === 'ai_draft'
                        ? 'bg-[#D97706] text-white border-[#D97706]'
                        : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    ⚙ Base IA · À affiner
                  </button>
                </div>
              </div>

              {/* Les 5 phrases */}
              <div className="space-y-2.5">
                <span className="text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6] block">
                  5 phrases essentielles hors-ligne :
                </span>
                {arrangingPhrases.map((phrase, pIdx) => (
                  <div
                    key={phrase.key}
                    className="p-2.5 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-1.5 text-xs"
                  >
                    <span className="font-bold text-[#1B4D3E] dark:text-[#F4C430] text-[11px] block">
                      {pIdx + 1}. {phrase.context}
                    </span>
                    <div>
                      <label className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF] block">
                        Expression locale :
                      </label>
                      <input
                        type="text"
                        value={phrase.local}
                        onChange={(e) => {
                          const next = [...arrangingPhrases];
                          next[pIdx] = { ...next[pIdx], local: e.target.value };
                          setArrangingPhrases(next);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF] block">
                        Prononciation phonétique :
                      </label>
                      <input
                        type="text"
                        value={phrase.phonetic}
                        onChange={(e) => {
                          const next = [...arrangingPhrases];
                          next[pIdx] = { ...next[pIdx], phonetic: e.target.value };
                          setArrangingPhrases(next);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pied fixe en bas : toujours visible et accessible sans coupure sur mobile */}
            <div className="shrink-0 flex flex-row items-center justify-between gap-2 px-3 sm:px-4 py-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border-t border-slate-200/80 dark:border-slate-800 w-full min-w-0">
              <button
                type="button"
                onClick={() => setArrangingLangId(null)}
                className="shrink-0 px-3.5 py-2.5 min-h-[40px] bg-white dark:bg-[#182126] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2930] text-[#4B5563] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 rounded-xl font-bold text-xs text-center cursor-pointer transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => handleSaveArranger(arrangingLanguage)}
                className="flex-1 sm:flex-initial min-w-0 px-3 py-2.5 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-xl font-bold text-xs text-center cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Enregistrer immédiatement</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FichePaysZonesSection({
  targetLang,
  lexiconOverrides,
  storage,
  onSpeak,
  onSelectZoneLanguage,
}: {
  targetLang: string;
  lexiconOverrides: VoiceLexiconOverridesMap;
  storage: StorageLike | null;
  onSpeak: (text: string, langHint?: string) => void;
  onSelectZoneLanguage?: (zoneLangName: string) => void;
}) {
  const initialSelection = resolveZoneSelectionForTargetLanguage(targetLang) || {
    ficheId: 1,
    zoneId: 'CG-NORD',
  };

  const [selectedFicheId, setSelectedFicheId] = useState<number>(initialSelection.ficheId);
  const [selectedZoneId, setSelectedZoneId] = useState<string>(initialSelection.zoneId);
  const [selectedIntlCode, setSelectedIntlCode] = useState<string>('fr');
  const [showIntl, setShowIntl] = useState<boolean>(false);

  // État du tiroir collaboratif « ✎ Améliorer » (identique au Lexique hors-ligne)
  const [openImproveKey, setOpenImproveKey] = useState<PhraseUsageKey | null>(null);
  const [improveExpression, setImproveExpression] = useState('');
  const [improvePhonetic, setImprovePhonetic] = useState('');
  const [improveCity, setImproveCity] = useState('');
  const [improveError, setImproveError] = useState<string | null>(null);
  const [confirmedImproveKey, setConfirmedImproveKey] = useState<PhraseUsageKey | null>(null);

  // Synchronisation automatique avec la « Langue cible » sélectionnée
  useEffect(() => {
    const matched = resolveZoneSelectionForTargetLanguage(targetLang);
    if (matched) {
      setSelectedFicheId(matched.ficheId);
      setSelectedZoneId(matched.zoneId);
    }
  }, [targetLang]);

  useEffect(() => {
    setOpenImproveKey(null);
    setImproveError(null);
    setConfirmedImproveKey(null);
  }, [selectedFicheId, selectedZoneId]);

  const currentFiche =
    VOICE_FICHES_DATA.find((f) => f.fiche_id === Number(selectedFicheId)) || VOICE_FICHES_DATA[0];
  const currentZone =
    currentFiche.zones.find((z) => z.zone_id === selectedZoneId) || currentFiche.zones[0];
  const rawExprData =
    currentFiche.expressions[currentZone.langue_code] ||
    Object.values(currentFiche.expressions)[0];
  const currentExprData = getEffectiveZoneExpressions(
    currentZone.langue_code,
    rawExprData,
    storage,
    lexiconOverrides
  );
  const currentIntl =
    VOICE_INTERNATIONAL_LANGS[selectedIntlCode as keyof typeof VOICE_INTERNATIONAL_LANGS];
  const currentZoneLangMapped = mapLanguageToStandardCode(currentZone.langue_nom);
  const matchedCatalogLang = CENTRAL_LANGUAGE_CATALOG.find(
    (lang) => lang.id === currentZone.langue_code
  );
  const zoneCatalogLangId = matchedCatalogLang ? matchedCatalogLang.id : currentZone.langue_code;
  const zoneCatalogLangName = matchedCatalogLang
    ? matchedCatalogLang.canonicalName
    : currentZone.langue_nom;
  const expectedZoneForTarget = resolveZoneSelectionForTargetLanguage(targetLang);
  const isZoneSynchronized = Boolean(
    expectedZoneForTarget &&
      expectedZoneForTarget.ficheId === currentFiche.fiche_id &&
      expectedZoneForTarget.zoneId === currentZone.zone_id
  );

  const handleToggleZoneImprove = (
    usageKey: PhraseUsageKey,
    phrase: string,
    phonetic: string
  ) => {
    setImproveError(null);
    setConfirmedImproveKey(null);
    if (openImproveKey === usageKey) {
      setOpenImproveKey(null);
      return;
    }
    setOpenImproveKey(usageKey);
    setImproveExpression(phrase);
    setImprovePhonetic(phonetic);
    setImproveCity('');
  };

  const handleSubmitZoneImprove = (
    e: React.FormEvent,
    usageKey: PhraseUsageKey,
    phraseContext: string,
    phrase: string,
    phonetic: string
  ) => {
    e.preventDefault();
    setImproveError(null);
    const res = submitLanguageSuggestion(storage, {
      langId: zoneCatalogLangId,
      langName: zoneCatalogLangName,
      phraseKey: usageKey,
      phraseContext,
      currentExpression: phrase,
      currentPhonetic: phonetic,
      suggestedExpression: improveExpression,
      suggestedPhonetic: improvePhonetic,
      speakerCity: improveCity,
    });
    if (!res.ok) {
      setImproveError(res.error || 'Veuillez vérifier les champs saisis.');
      return;
    }
    setOpenImproveKey(null);
    setConfirmedImproveKey(usageKey);
    setImproveCity('');
  };

  return (
    <section
      data-testid="fiche-pays-zones"
      className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 w-full min-w-0 shadow-xs transition-colors"
    >
      <div className="flex justify-between items-center flex-wrap gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] flex items-center gap-2">
            <span>Fiche Pays & Zones · AFRI VOICE</span>
          </h3>
          <p className="text-xs text-[#374151] dark:text-[#D1D5DB] mt-0.5">
            {currentFiche.pays} ({currentFiche.indicatif}) · {currentFiche.sous_region}
          </p>
        </div>
        <span
          className={`text-xs font-semibold ${
            isZoneSynchronized ? 'text-[#1B4D3E] dark:text-[#34D399]' : 'text-[#B45309] dark:text-[#F4C430]'
          }`}
        >
          {isZoneSynchronized
            ? `Synchronisée : ${targetLang}`
            : `Zone sélectionnée : ${currentZone.langue_nom}`}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="min-w-0">
          <label htmlFor="zone-country-select" className="block text-xs font-bold text-[#111827] dark:text-[#F3F4F6] mb-1">
            1. Pays / Territoire :
          </label>
          <div className="relative w-full min-w-0">
            <select
              id="zone-country-select"
              autoComplete="off"
              value={selectedFicheId}
              onChange={(e) => {
                const fId = Number(e.target.value);
                setSelectedFicheId(fId);
                const f = VOICE_FICHES_DATA.find((x) => x.fiche_id === fId);
                if (f && f.zones.length > 0) {
                  setSelectedZoneId(f.zones[0].zone_id);
                  onSelectZoneLanguage?.(f.zones[0].langue_nom);
                }
              }}
              className="appearance-none w-full min-h-[42px] pl-3 pr-8 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-medium text-[#111827] dark:text-[#F3F4F6] cursor-pointer transition-colors"
            >
              {VOICE_FICHES_DATA.map((f) => (
                <option key={f.fiche_id} value={f.fiche_id}>
                  n°{String(f.fiche_id).padStart(2, '0')} — {f.pays} ({f.indicatif})
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#B45309] dark:text-[#F4C430] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="min-w-0">
          <label htmlFor="zone-area-select" className="block text-xs font-bold text-[#111827] dark:text-[#F3F4F6] mb-1">
            2. Zone géographique :
          </label>
          <div className="relative w-full min-w-0">
            <select
              id="zone-area-select"
              autoComplete="off"
              value={selectedZoneId}
              onChange={(e) => {
                const nextZoneId = e.target.value;
                setSelectedZoneId(nextZoneId);
                const nextZone = currentFiche.zones.find((z) => z.zone_id === nextZoneId);
                if (nextZone) {
                  onSelectZoneLanguage?.(nextZone.langue_nom);
                }
              }}
              className="appearance-none w-full min-h-[42px] pl-3 pr-8 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-medium text-[#111827] dark:text-[#F3F4F6] cursor-pointer transition-colors"
            >
              {currentFiche.zones.map((z) => (
                <option key={z.zone_id} value={z.zone_id}>
                  {z.nom_zone} → {z.langue_nom}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#B45309] dark:text-[#F4C430] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Langue dominante & expressions de la zone (pleine largeur + bouton Écouter dessous) */}
      <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 space-y-3 w-full min-w-0">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <span className="font-bold text-[#B45309] dark:text-[#F4C430] text-sm">
            Langue dominante : {currentZone.langue_nom}
          </span>
          {currentExprData.a_confirmer_terrain && (
            <span className="text-xs font-semibold text-[#B45309] dark:text-[#F4C430]">
              À confirmer sur le terrain
            </span>
          )}
        </div>
        {currentZoneLangMapped.isLocalAfrican && (
          <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] leading-snug">
            Pour les langues locales, la ligne « Prononciation » sert de repère principal.
          </p>
        )}

        <div translate="no" className="notranslate space-y-2.5">
          {USAGE_KEYS_ORDER.map((usageKey) => {
            const phrase = currentExprData.usages[usageKey];
            const phonetic = currentExprData.phonetics[usageKey];
            const phraseContext = VOICE_USAGES_LABELS[usageKey] || usageKey;
            const effectivePhonetic = phonetic || phrase;
            return (
              <div
                key={usageKey}
                className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-2 w-full min-w-0"
              >
                <div className="space-y-1 w-full min-w-0">
                  <span className="text-[11px] font-bold uppercase text-[#B45309] dark:text-[#F4C430] block">
                    {phraseContext}
                  </span>
                  <p className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F4F6] w-full break-words">
                    {phrase}
                  </p>
                  {phonetic && (
                    <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] italic w-full break-words">
                      Prononciation : {phonetic}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleZoneImprove(usageKey, phrase, effectivePhonetic)}
                    aria-expanded={openImproveKey === usageKey}
                    aria-label={`Améliorer ${phraseContext} en ${zoneCatalogLangName} (Fiche Pays)`}
                    className="px-2.5 py-1.5 min-h-[38px] text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#182126] rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>✎ Améliorer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const textForSpeech = resolveSpeechText(
                        currentZone.langue_nom,
                        phrase,
                        phonetic
                      );
                      onSpeak(textForSpeech, currentZone.langue_nom);
                    }}
                    aria-label={`Écouter ${phrase}`}
                    className="px-3 py-1.5 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Écouter</span>
                  </button>
                </div>

                {openImproveKey === usageKey && (
                  <form
                    onSubmit={(e) =>
                      handleSubmitZoneImprove(e, usageKey, phraseContext, phrase, effectivePhonetic)
                    }
                    className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5 w-full min-w-0"
                  >
                    <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                      Suggérer une meilleure tournure ({zoneCatalogLangName} · {phraseContext})
                    </p>
                    <div className="space-y-2">
                      <div>
                        <label
                          htmlFor={`zone-improve-expr-${usageKey}`}
                          className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                        >
                          Expression locale authentique *
                        </label>
                        <input
                          id={`zone-improve-expr-${usageKey}`}
                          type="text"
                          value={improveExpression}
                          onChange={(e) => setImproveExpression(e.target.value)}
                          required
                          className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`zone-improve-phon-${usageKey}`}
                          className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                        >
                          Prononciation phonétique simple (aide à la lecture vocale)
                        </label>
                        <input
                          id={`zone-improve-phon-${usageKey}`}
                          type="text"
                          value={improvePhonetic}
                          onChange={(e) => setImprovePhonetic(e.target.value)}
                          placeholder="Ex. Mbo-té, san-go ni-ni ?"
                          className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`zone-improve-city-${usageKey}`}
                          className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                        >
                          Ville / Région du locuteur *
                        </label>
                        <input
                          id={`zone-improve-city-${usageKey}`}
                          type="text"
                          value={improveCity}
                          onChange={(e) => setImproveCity(e.target.value)}
                          placeholder="Ex. Brazzaville, N'Djaména, Dakar..."
                          required
                          className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                        />
                      </div>
                    </div>

                    {improveError && (
                      <p role="alert" className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                        {improveError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenImproveKey(null);
                          setImproveError(null);
                        }}
                        className="px-3 py-1.5 min-h-[36px] bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#4B5563] dark:text-[#D1D5DB] rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg text-xs font-bold cursor-pointer transition-colors"
                      >
                        Envoyer à AFRI IA
                      </button>
                    </div>
                  </form>
                )}

                {confirmedImproveKey === usageKey && (
                  <div
                    role="status"
                    className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#065F46] text-[#065F46] dark:text-[#34D399] rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    {SUGGESTION_CONFIRMATION_MESSAGE}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Exception commerce & langues internationales */}
      <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 space-y-3 w-full min-w-0">
        <div>
          <span className="text-xs font-bold text-[#B45309] dark:text-[#F4C430]">Exception commerce & négociation :</span>
          <p className="text-xs text-[#374151] dark:text-[#D1D5DB] mt-1 leading-relaxed break-words">
            {currentZone.exception_commerce}
          </p>
        </div>

        <div className="border-t border-slate-200/80 dark:border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setShowIntl(!showIntl)}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] border border-[#1B4D3E] text-white text-xs font-bold rounded-xl cursor-pointer transition-colors"
          >
            {showIntl
              ? 'Masquer les 7 langues internationales'
              : 'Afficher les 7 langues internationales'}
          </button>

          {showIntl && (
            <div className="mt-3 space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
              <div className="min-w-0">
                <label htmlFor="intl-lang-select" className="block text-xs font-bold text-[#111827] dark:text-[#F3F4F6] mb-1">
                  Choisir une langue internationale :
                </label>
                <select
                  id="intl-lang-select"
                  value={selectedIntlCode}
                  onChange={(e) => setSelectedIntlCode(e.target.value)}
                  className="w-full max-w-full min-w-0 px-3 py-2 min-h-[42px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-medium text-[#111827] dark:text-[#F3F4F6]"
                >
                  {Object.entries(VOICE_INTERNATIONAL_LANGS).map(([code, l]) => (
                    <option key={code} value={code}>
                      {l.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
                {Object.entries(currentIntl.usages).map(([key, phrase]) => {
                  const refFr =
                    VOICE_INTERNATIONAL_LANGS.fr.usages[
                      key as keyof typeof VOICE_INTERNATIONAL_LANGS.fr.usages
                    ];
                  const intlCodeMap: Record<string, string> = {
                    fr: 'fr-FR',
                    en: 'en-US',
                    ar: 'ar-SA',
                    pt: 'pt-PT',
                    es: 'es-ES',
                    zh: 'zh-CN',
                    ru: 'ru-RU',
                  };
                  return (
                    <div
                      key={key}
                      className="py-3 border-b border-slate-200/80 dark:border-slate-800 last:border-b-0 space-y-2 w-full min-w-0"
                    >
                      <div className="space-y-1 w-full min-w-0">
                        <span className="text-[11px] font-bold text-[#B45309] dark:text-[#F4C430] uppercase tracking-wider block">
                          {VOICE_USAGES_LABELS[key] || key}
                        </span>
                        <p className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F4F6] w-full break-words">
                          {phrase}
                        </p>
                        {selectedIntlCode !== 'fr' && refFr && (
                          <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] italic w-full break-words">
                            Sens en français : « {refFr} »
                          </p>
                        )}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const intlPhonetic =
                              currentIntl.phonetics?.[
                                key as keyof typeof currentIntl.phonetics
                              ];
                            const langTarget =
                              intlCodeMap[selectedIntlCode] || currentIntl.nom;
                            const textForSpeech = resolveSpeechText(
                              langTarget,
                              phrase,
                              intlPhonetic
                            );
                            onSpeak(textForSpeech, langTarget);
                          }}
                          aria-label={`Écouter ${phrase}`}
                          className="px-3 py-1.5 min-h-[38px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs transition-colors"
                        >
                          <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                          <span>Écouter</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
