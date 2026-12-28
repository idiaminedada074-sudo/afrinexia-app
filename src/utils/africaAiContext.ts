/**
 * Collecte pure des données internes de l'application (AFRI NEWS, AFRI BUSINESS et statuts réels des 12 modules)
 * + isolation de l'historique par utilisateur et préparation propre du contexte conversationnel pour 01. AFRI IA.
 */

import {
  SEED_BUSINESSES,
  SEED_NEWS,
  type BusinessListing,
  type NewsArticle,
} from '../data/seedData';
import {
  AFRICA_AI_FIRST_OPEN_WELCOME,
  getReturningAfricaAiWelcome,
  type AfricaAiBusinessContextItem,
  type AfricaAiInternalContext,
  type AfricaAiModuleStatusCode,
  type AfricaAiNewsContextItem,
} from './africaAiHelpers';
import { OFFICIAL_MODULES } from './ecosystem';
import {
  getBusinessOriginBadge,
  loadCustomBusinessListings,
} from './businessHelpers';
import {
  loadBusinessModerationState,
  loadModuleStatusOverrides,
  loadNewsModerationState,
  type ManagementStorageLike,
} from './managementHelpers';
import {
  AFRICA_NEWS_TIMEZONE,
  cleanRssDescription,
  formatRssSummaryForDisplay,
  sortNewsArticlesNewestFirst,
} from './newsHelpers';

export const NEWS_CACHE_STORAGE_KEY = 'africa_news_cache_v2';
export const NEWS_TIME_STORAGE_KEY = 'africa_news_time_v2';
export const AI_CHAT_STORAGE_PREFIX = 'aa_ai_chat_history_v3';
export const AI_OPEN_COUNT_PREFIX = 'aa_ai_open_count_v1';

export interface AfricaAiChatMessageRecord {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  sources?: Array<{ uri: string; title?: string }>;
  domainLabel?: string;
  singleBlock?: boolean;
}

function normalizeUserStorageSegment(value: string, fallback: string, maxLen: number): string {
  return (
    (value || fallback)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, maxLen) || fallback
  );
}

export function getAfricaAiChatStorageKey(userName: string, userCategory: string): string {
  const safeName = normalizeUserStorageSegment(userName, 'visiteur', 40);
  const safeCat = normalizeUserStorageSegment(userCategory, 'particulier', 24);
  return `${AI_CHAT_STORAGE_PREFIX}:${safeCat}:${safeName}`;
}

export function getAfricaAiOpenCountKey(userName: string, userCategory: string): string {
  const safeName = normalizeUserStorageSegment(userName, 'visiteur', 40);
  const safeCat = normalizeUserStorageSegment(userCategory, 'particulier', 24);
  return `${AI_OPEN_COUNT_PREFIX}:${safeCat}:${safeName}`;
}

export function readAfricaAiOpenCount(
  storage: ManagementStorageLike | null,
  userName: string,
  userCategory: string
): number {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(getAfricaAiOpenCountKey(userName, userCategory));
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function incrementAfricaAiOpenCount(
  storage: ManagementStorageLike | null,
  userName: string,
  userCategory: string
): number {
  const next = readAfricaAiOpenCount(storage, userName, userCategory) + 1;
  if (storage) {
    try {
      storage.setItem(getAfricaAiOpenCountKey(userName, userCategory), String(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function resolveInitialAfricaAiMessages(
  storage: ManagementStorageLike | null,
  userName: string,
  userCategory: string,
  isAdminVerified = false
): {
  messages: AfricaAiChatMessageRecord[];
  openCount: number;
  isFirstOpening: boolean;
} {
  const chatStorageKey = getAfricaAiChatStorageKey(userName, userCategory);
  const openCount = incrementAfricaAiOpenCount(storage, userName, userCategory);
  const isFirstOpening = openCount <= 1;

  if (storage) {
    try {
      const saved = storage.getItem(chatStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasUserTurn = parsed.some(
            (msg) =>
              msg &&
              msg.role === 'user' &&
              typeof msg.text === 'string' &&
              msg.text.trim().length > 0
          );
          if (hasUserTurn) {
            return {
              messages: parsed as AfricaAiChatMessageRecord[],
              openCount,
              isFirstOpening,
            };
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const welcomeText = isFirstOpening
    ? isAdminVerified
      ? `${AFRICA_AI_FIRST_OPEN_WELCOME} (Session Administrateur)`
      : AFRICA_AI_FIRST_OPEN_WELCOME
    : getReturningAfricaAiWelcome(openCount);

  return {
    messages: [
      {
        id: `welcome-${openCount}`,
        role: 'model',
        text: welcomeText,
        timestamp: isFirstOpening ? 'Initial' : 'Maintenant',
      },
    ],
    openCount,
    isFirstOpening,
  };
}

export function createResetAfricaAiMessages(
  storage: ManagementStorageLike | null,
  userName: string,
  userCategory: string
): AfricaAiChatMessageRecord[] {
  const chatStorageKey = getAfricaAiChatStorageKey(userName, userCategory);
  if (storage) {
    try {
      storage.removeItem?.(chatStorageKey);
    } catch {
      // ignore storage errors
    }
  }
  const openCount = incrementAfricaAiOpenCount(storage, userName, userCategory);
  return [
    {
      id: `welcome-${Date.now()}`,
      role: 'model',
      text: getReturningAfricaAiWelcome(Math.max(2, openCount)),
      timestamp: 'Maintenant',
    },
  ];
}

export interface ChatHistoryTurn {
  id?: string;
  role: 'user' | 'model';
  text: string;
}

export function sanitizeChatHistoryForApi(
  messages: readonly ChatHistoryTurn[],
  maxTurns = 12
): Array<{ role: 'user' | 'model'; text: string }> {
  const filtered: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const msg of messages) {
    if (!msg || (msg.role !== 'user' && msg.role !== 'model')) continue;
    if (typeof msg.id === 'string' && msg.id.startsWith('welcome-')) continue;
    const text = typeof msg.text === 'string' ? msg.text.trim() : '';
    if (!text) continue;
    if (
      msg.role === 'model' &&
      text.startsWith('Vous êtes actuellement hors-ligne.')
    ) {
      continue;
    }
    filtered.push({
      role: msg.role,
      text: text.slice(0, 2500),
    });
  }
  return filtered.slice(-maxTurns);
}

export function collectAfricaAiModuleStatuses(
  storage: ManagementStorageLike | null
): Record<string, AfricaAiModuleStatusCode> {
  const overrides = loadModuleStatusOverrides(storage);
  const statuses: Record<string, AfricaAiModuleStatusCode> = {};
  for (const mod of OFFICIAL_MODULES) {
    statuses[mod.id] = overrides[mod.id] ?? mod.defaultStatus;
  }
  return statuses;
}

export function loadLoadedNewsArticles(
  storage: ManagementStorageLike | null,
  referenceDate: Date = new Date()
): NewsArticle[] {
  let rawArticles: NewsArticle[] = SEED_NEWS;

  if (storage) {
    try {
      const cached = storage.getItem(NEWS_CACHE_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          rawArticles = parsed.filter(
            (item): item is NewsArticle =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as NewsArticle).title === 'string' &&
              typeof (item as NewsArticle).category === 'string'
          );
        }
      }
    } catch {
      rawArticles = SEED_NEWS;
    }
  }

  if (rawArticles.length === 0) {
    rawArticles = SEED_NEWS;
  }

  const newsMod = loadNewsModerationState(storage);
  const active = rawArticles.filter((a) => !newsMod.deletedIds.includes(a.id));
  return sortNewsArticlesNewestFirst(active, referenceDate, AFRICA_NEWS_TIMEZONE);
}

export function loadRegisteredBusinesses(
  storage: ManagementStorageLike | null
): Array<{ listing: BusinessListing; originBadge: AfricaAiBusinessContextItem['originBadge'] }> {
  const customListings = loadCustomBusinessListings(storage);
  const modState = loadBusinessModerationState(storage);
  const combined = [...customListings, ...SEED_BUSINESSES].filter(
    (biz) => !modState.deletedIds.includes(biz.id)
  );

  return combined.map((listing) => ({
    listing,
    originBadge: getBusinessOriginBadge(listing, modState.approvedIds),
  }));
}

export function collectAfricaAiInternalContext(
  storage: ManagementStorageLike | null,
  referenceDate: Date = new Date()
): AfricaAiInternalContext {
  const loadedNews = loadLoadedNewsArticles(storage, referenceDate).slice(0, 12);
  const newsArticles: AfricaAiNewsContextItem[] = loadedNews.map((a) => {
    const cleanTitle = cleanRssDescription(a.title) || a.title;
    const cleanSummary = formatRssSummaryForDisplay(a.summary || a.content || '', 200);
    return {
      title: cleanTitle,
      category: a.category || 'Actualités',
      source: a.source || 'AFRI NEWS',
      publishedAt: a.publishedAt || 'Récent',
      summary: cleanSummary,
      verification: a.verification,
    };
  });

  const registeredBusinesses = loadRegisteredBusinesses(storage).slice(0, 20);
  const businesses: AfricaAiBusinessContextItem[] = registeredBusinesses.map(
    ({ listing, originBadge }) => ({
      name: listing.name,
      category: listing.category,
      district: listing.district,
      city: listing.city,
      description: listing.description,
      priceLabel: listing.priceLabel,
      priceFcfa: listing.priceFcfa,
      originBadge,
      phone: listing.phone,
      products: listing.products,
    })
  );

  return {
    newsArticles,
    businesses,
  };
}

export function buildDefaultServerInternalContext(
  referenceDate: Date = new Date()
): AfricaAiInternalContext {
  return collectAfricaAiInternalContext(null, referenceDate);
}

export function mergeAfricaAiInternalContext(
  clientContext: AfricaAiInternalContext,
  fallbackContext: AfricaAiInternalContext
): AfricaAiInternalContext {
  const newsArticles =
    clientContext.newsArticles && clientContext.newsArticles.length > 0
      ? clientContext.newsArticles
      : fallbackContext.newsArticles ?? [];
  const businesses =
    clientContext.businesses && clientContext.businesses.length > 0
      ? clientContext.businesses
      : fallbackContext.businesses ?? [];

  return {
    newsArticles,
    businesses,
  };
}
