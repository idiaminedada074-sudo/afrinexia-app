/**
 * Nettoyage des descriptions et résumés RSS pour le module 09. AFRI NEWS.
 * Supprime notamment les mentions techniques WordPress en anglais
 * ("The post ... first appeared on ..." / "appeared first on ...").
 */

import { QuotaCooldownTracker, ServerResponseCache } from './geminiRetry';

export const RSS_EMPTY_SUMMARY_FALLBACK =
  "Cliquez sur Lire l'article original ou Résumer simplement.";

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;|&#38;/gi, '&')
    .replace(/&rsquo;|&#8217;|&#039;|&apos;/gi, '’')
    .replace(/&lsquo;|&#8216;/gi, '‘')
    .replace(/&ldquo;|&#8220;/gi, '«')
    .replace(/&rdquo;|&#8221;/gi, '»')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&hellip;|&#8230;/gi, '...')
    .replace(/&lt;|&#60;/gi, '<')
    .replace(/&gt;|&#62;/gi, '>');
}

export function cleanRssDescription(rawHtmlOrText: string): string {
  if (!rawHtmlOrText) return '';

  let clean = rawHtmlOrText.replace(/<[^>]*>?/gm, ' ');
  clean = decodeHtmlEntities(clean);

  clean = clean.replace(/Cliquez ici pour voir toutes nos vidéos[\s\S]*?(?=The post|$)/gi, '');

  // Supprime toute mention technique commençant par "The post " et finissant par
  // "first appeared on ..." ou "appeared first on ..." (avec ou sans point final)
  clean = clean.replace(
    /\bThe post\b[\s\S]*?(?:first\s+appeared\s+on|appeared\s+first\s+on)\b[^\n.!?]*(?:[.!?]+|$)/gi,
    ''
  );
  clean = clean.replace(
    /\b(?:first\s+appeared\s+on|appeared\s+first\s+on)\b[^\n.!?]*(?:[.!?]+|$)/gi,
    ''
  );

  clean = clean.replace(/Share this:[\s\S]*/gi, '');
  clean = clean.replace(/Like this:[\s\S]*/gi, '');
  clean = clean.replace(/\[\.\.\.\]/g, ' ');
  clean = clean.replace(/\s+/g, ' ').trim();

  if (!clean || /^[.,;:!?…\-–—\s]+$/.test(clean)) {
    return '';
  }

  return clean;
}

export function formatRssSummaryForDisplay(
  rawHtmlOrText: string,
  maxLength = 220
): string {
  const cleaned = cleanRssDescription(rawHtmlOrText);
  if (!cleaned) {
    return RSS_EMPTY_SUMMARY_FALLBACK;
  }
  if (cleaned.length > maxLength) {
    return `${cleaned.substring(0, maxLength).trimEnd()}...`;
  }
  return cleaned;
}

export const AFRICA_NEWS_TIMEZONE = 'Africa/Brazzaville';

const FRENCH_MONTHS: Record<string, number> = {
  janvier: 0,
  fevrier: 1,
  mars: 2,
  avril: 3,
  mai: 4,
  juin: 5,
  juillet: 6,
  aout: 7,
  septembre: 8,
  octobre: 9,
  novembre: 10,
  decembre: 11,
};

export interface NewsDateLike {
  publishedTimestamp?: number;
  publishedIso?: string;
  publishedAt?: string;
  isTodaySupplement?: boolean;
}

export function formatFrenchNewsDate(
  date: Date = new Date(),
  timeZone = AFRICA_NEWS_TIMEZONE
): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone,
    }).format(date);
  } catch {
    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}

export function parseNewsDateString(rawDate?: string): number {
  if (!rawDate || typeof rawDate !== 'string') return 0;
  const trimmed = rawDate.trim();
  if (!trimmed) return 0;

  // Format MySQL / rss2json : "YYYY-MM-DD HH:mm:ss"
  const sqlMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})$/);
  if (sqlMatch) {
    const parsedSql = Date.parse(`${sqlMatch[1]}T${sqlMatch[2]}Z`);
    if (Number.isFinite(parsedSql)) return parsedSql;
  }

  // Format français : "15 décembre 2026", "1er février 2026", "lundi 15 décembre 2026"
  const normalized = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const frMatch = normalized.match(
    /(?:[a-z]+\s+)?(\d{1,2})(?:er)?\s+([a-z]+)\s+(\d{4})(?:\s+(\d{1,2})[:h](\d{2}))?/
  );
  if (frMatch) {
    const day = Number(frMatch[1]);
    const monthIdx = FRENCH_MONTHS[frMatch[2]];
    const year = Number(frMatch[3]);
    const hour = frMatch[4] ? Number(frMatch[4]) : 12;
    const minute = frMatch[5] ? Number(frMatch[5]) : 0;
    if (
      Number.isInteger(day) &&
      day >= 1 &&
      day <= 31 &&
      monthIdx !== undefined &&
      Number.isInteger(year)
    ) {
      return Date.UTC(year, monthIdx, day, hour, minute, 0);
    }
  }

  // Format ISO / RFC2822 standard
  const parsedNative = Date.parse(trimmed);
  if (Number.isFinite(parsedNative)) {
    return parsedNative;
  }

  return 0;
}

export function parseNewsArticleTimestamp(article: NewsDateLike): number {
  if (
    typeof article.publishedTimestamp === 'number' &&
    Number.isFinite(article.publishedTimestamp) &&
    article.publishedTimestamp > 0
  ) {
    return article.publishedTimestamp;
  }
  if (article.publishedIso) {
    const isoTs = parseNewsDateString(article.publishedIso);
    if (isoTs > 0) return isoTs;
  }
  if (article.publishedAt) {
    const atTs = parseNewsDateString(article.publishedAt);
    if (atTs > 0) return atTs;
  }
  return 0;
}

export function getCalendarDayKey(
  input: Date | number | string,
  timeZone = AFRICA_NEWS_TIMEZONE
): string | null {
  let ts = 0;
  if (input instanceof Date) {
    ts = input.getTime();
  } else if (typeof input === 'number') {
    ts = input;
  } else if (typeof input === 'string') {
    ts = parseNewsDateString(input);
  }
  if (!Number.isFinite(ts) || ts <= 0) return null;

  try {
    return new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    }).format(new Date(ts));
  } catch {
    const d = new Date(ts);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}

export function isNewsArticleToday(
  article: NewsDateLike,
  referenceDate: Date = new Date(),
  timeZone = AFRICA_NEWS_TIMEZONE
): boolean {
  const todayKey = getCalendarDayKey(referenceDate, timeZone);
  const ts = parseNewsArticleTimestamp(article);
  if (!todayKey || ts <= 0) return false;
  const articleKey = getCalendarDayKey(ts, timeZone);
  return articleKey === todayKey;
}

export function sortNewsArticlesNewestFirst<T extends NewsDateLike>(
  articles: T[],
  referenceDate: Date = new Date(),
  timeZone = AFRICA_NEWS_TIMEZONE
): T[] {
  return articles
    .map((article, index) => ({
      article,
      index,
      isToday: isNewsArticleToday(article, referenceDate, timeZone),
      ts: parseNewsArticleTimestamp(article),
    }))
    .sort((a, b) => {
      if (a.isToday !== b.isToday) {
        return a.isToday ? -1 : 1;
      }
      if (b.ts !== a.ts) {
        return b.ts - a.ts;
      }
      return a.index - b.index;
    })
    .map((item) => item.article);
}

export function getMissingTodayCategories<T extends NewsDateLike & { category: string }>(
  articles: T[],
  expectedCategories: string[],
  referenceDate: Date = new Date(),
  timeZone = AFRICA_NEWS_TIMEZONE
): string[] {
  const categoriesWithToday = new Set<string>();
  for (const article of articles) {
    if (isNewsArticleToday(article, referenceDate, timeZone)) {
      categoriesWithToday.add(article.category);
    }
  }
  return expectedCategories.filter((cat) => !categoriesWithToday.has(cat));
}

export interface GroundingChunkSource {
  uri: string;
  title?: string;
}

export interface ParsedTodayNewsArticle {
  id: string;
  title: string;
  category: string;
  source: string;
  publishedAt: string;
  publishedIso: string;
  publishedTimestamp: number;
  verification: string;
  summary: string;
  content: string;
  link?: string;
  isTodaySupplement: boolean;
}

function normalizeCategoryKey(cat: string): string {
  return cat
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  return /^https?:\/\/\S+/i.test(url.trim());
}

export function parseGoogleSearchTodayArticles(
  rawText: string | undefined,
  groundingSources: GroundingChunkSource[],
  missingCategories: string[],
  referenceDate: Date = new Date(),
  timeZone = AFRICA_NEWS_TIMEZONE
): ParsedTodayNewsArticle[] {
  if (!rawText || typeof rawText !== 'string' || missingCategories.length === 0) {
    return [];
  }

  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const startIdx = stripped.indexOf('[');
  const endIdx = stripped.lastIndexOf(']');
  if (startIdx === -1 || endIdx <= startIdx) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripped.slice(startIdx, endIdx + 1));
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  const allowedCatMap = new Map<string, string>();
  for (const cat of missingCategories) {
    allowedCatMap.set(normalizeCategoryKey(cat), cat);
  }

  const todayFr = formatFrenchNewsDate(referenceDate, timeZone);
  const dayKey = getCalendarDayKey(referenceDate, timeZone) ?? 'today';
  const countPerCategory = new Map<string, number>();
  const results: ParsedTodayNewsArticle[] = [];

  for (let i = 0; i < parsed.length; i += 1) {
    const rawItem = parsed[i];
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;

    const rawCat = typeof item.category === 'string' ? item.category : '';
    const matchedCategory = allowedCatMap.get(normalizeCategoryKey(rawCat));
    if (!matchedCategory) continue;

    const currentCatCount = countPerCategory.get(matchedCategory) ?? 0;
    if (currentCatCount >= 2) continue;

    const title = cleanRssDescription(typeof item.title === 'string' ? item.title : '');
    const summary = cleanRssDescription(typeof item.summary === 'string' ? item.summary : '');
    const content = cleanRssDescription(typeof item.content === 'string' ? item.content : '') || summary;
    if (!title || !summary) continue;

    const sourceRaw = typeof item.source === 'string' ? item.source.trim() : '';
    const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
    const fallbackGrounding = groundingSources[results.length] ?? groundingSources[0];
    const link = isSafeHttpUrl(rawUrl)
      ? rawUrl
      : isSafeHttpUrl(fallbackGrounding?.uri)
        ? fallbackGrounding.uri
        : undefined;

    const source = sourceRaw || fallbackGrounding?.title || 'Actualité vérifiée (Google Search)';
    const ts = referenceDate.getTime() - results.length * 1000;

    countPerCategory.set(matchedCategory, currentCatCount + 1);
    results.push({
      id: `gsearch-${normalizeCategoryKey(matchedCategory)}-${dayKey}-${results.length + 1}`,
      title,
      category: matchedCategory,
      source,
      publishedAt: todayFr,
      publishedIso: new Date(ts).toISOString(),
      publishedTimestamp: ts,
      verification: "Vérifié aujourd'hui · Google Search",
      summary: summary.length > 220 ? `${summary.substring(0, 220).trimEnd()}...` : summary,
      content,
      link,
      isTodaySupplement: true,
    });
  }

  return results;
}

export type TodaySupplementStatus = 'not_needed' | 'ok' | 'unavailable';

export interface TodaySupplementResult<T> {
  articles: T[];
  status: TodaySupplementStatus;
}

export async function resolveTodayNewsSupplement<T>(params: {
  missingTodayCategories: string[];
  hasGeminiClient: boolean;
  cacheKey: string;
  cache: ServerResponseCache<Record<string, unknown>>;
  quotaCooldown: QuotaCooldownTracker;
  cooldownScope?: string;
  cacheTtlMs?: number;
  cooldownTtlMs?: number;
  now?: number;
  fetchSupplement: () => Promise<T[]>;
}): Promise<TodaySupplementResult<T>> {
  const {
    missingTodayCategories,
    hasGeminiClient,
    cacheKey,
    cache,
    quotaCooldown,
    cooldownScope = 'news_today_supplement',
    cacheTtlMs = 15 * 60 * 1000,
    cooldownTtlMs = 15 * 60 * 1000,
    now = Date.now(),
    fetchSupplement,
  } = params;

  if (missingTodayCategories.length === 0) {
    return { articles: [], status: 'not_needed' };
  }

  if (!hasGeminiClient || quotaCooldown.isCoolingDown(cooldownScope, now)) {
    return { articles: [], status: 'unavailable' };
  }

  const cachedValue = cache.get(cacheKey, now);
  if (cachedValue) {
    if (cachedValue.unavailable === true) {
      return { articles: [], status: 'unavailable' };
    }
    if (Array.isArray(cachedValue.articles) && cachedValue.articles.length > 0) {
      return { articles: cachedValue.articles as T[], status: 'ok' };
    }
  }

  try {
    const result = await cache.getOrCompute(cacheKey, cacheTtlMs, async () => {
      const articles = await fetchSupplement();
      return { articles };
    });

    if (result.unavailable === true) {
      return { articles: [], status: 'unavailable' };
    }

    if (Array.isArray(result.articles) && result.articles.length > 0) {
      return { articles: result.articles as T[], status: 'ok' };
    }

    return { articles: [], status: 'unavailable' };
  } catch (err) {
    const isQuota = quotaCooldown.recordError(cooldownScope, err, cooldownTtlMs, now);
    if (isQuota) {
      cache.set(cacheKey, { articles: [], unavailable: true }, cooldownTtlMs, now);
    }
    return { articles: [], status: 'unavailable' };
  }
}

