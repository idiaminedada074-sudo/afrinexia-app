/**
 * Utilitaires purs et testables de résilience Gemini pour AFRINEXIA :
 * - Modèles configurables par variables d'environnement (avec défauts gemini-3.5-flash-lite / gemini-4-hydrogen)
 * - Gestion des quotas 429 RESOURCE_EXHAUSTED, erreurs 503 et interruptions réseau
 * - Backoff exponentiel borné, déduplication des requêtes simultanées, cache TTL et limitation anti-abus
 */

export const AFRICA_AI_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const AFRICA_AI_FALLBACK_MODEL = 'gemini-4-hydrogen';
export const AFRICA_AI_TTS_PRIMARY_MODEL = 'gemini-3.8-flash-lite-tts';
export const AFRICA_AI_TTS_FALLBACK_MODEL = 'gemini-3.8-flash-tts';

export interface GeminiModelConfig {
  primaryModel: string;
  fallbackModel: string;
  ttsPrimaryModel: string;
  ttsFallbackModel: string;
}

export function resolveGeminiModelConfig(
  env: Record<string, string | undefined> = typeof process !== 'undefined' && process.env ? process.env : {}
): GeminiModelConfig {
  const primary = typeof env.GEMINI_PRIMARY_MODEL === 'string' && env.GEMINI_PRIMARY_MODEL.trim()
    ? env.GEMINI_PRIMARY_MODEL.trim()
    : AFRICA_AI_PRIMARY_MODEL;
  const fallback = typeof env.GEMINI_FALLBACK_MODEL === 'string' && env.GEMINI_FALLBACK_MODEL.trim()
    ? env.GEMINI_FALLBACK_MODEL.trim()
    : AFRICA_AI_FALLBACK_MODEL;
  const ttsPrimary = typeof env.GEMINI_TTS_PRIMARY_MODEL === 'string' && env.GEMINI_TTS_PRIMARY_MODEL.trim()
    ? env.GEMINI_TTS_PRIMARY_MODEL.trim()
    : AFRICA_AI_TTS_PRIMARY_MODEL;
  const ttsFallback = typeof env.GEMINI_TTS_FALLBACK_MODEL === 'string' && env.GEMINI_TTS_FALLBACK_MODEL.trim()
    ? env.GEMINI_TTS_FALLBACK_MODEL.trim()
    : AFRICA_AI_TTS_FALLBACK_MODEL;

  return {
    primaryModel: primary,
    fallbackModel: fallback,
    ttsPrimaryModel: ttsPrimary,
    ttsFallbackModel: ttsFallback,
  };
}

export const GEMINI_QUOTA_FRENCH_MESSAGE =
  'Quota API Gemini temporairement atteint (429 RESOURCE_EXHAUSTED). Le quota gratuit n’est pas illimité : patientez quelques secondes avant de réessayer, ou configurez une clé API avec facturation activée dans Settings > Secrets.';

export function sanitizeSecretFromError(text: string): string {
  if (!text) return '';
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[SECRET_MASQUÉ]')
    .replace(/(api[_-]?key|token|secret|authorization)["']?\s*[:=]\s*["']?[^\s"',}]+/gi, '$1=[SECRET_MASQUÉ]');
}

export function getErrorMessageString(err: unknown): string {
  let raw = '';
  if (err instanceof Error) {
    raw = err.message;
  } else if (typeof err === 'string') {
    raw = err;
  } else {
    try {
      raw = JSON.stringify(err);
    } catch {
      raw = String(err ?? '');
    }
  }
  return sanitizeSecretFromError(raw);
}

export function isRateLimitOrQuotaError(err: unknown): boolean {
  const lower = getErrorMessageString(err).toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('too many requests') ||
    lower.includes('rate limit') ||
    lower.includes('rate-limit') ||
    lower.includes('exceeded your current quota')
  );
}

export function isNetworkOrTimeoutError(err: unknown): boolean {
  const lower = getErrorMessageString(err).toLowerCase();
  return (
    lower.includes('econnreset') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('enotfound') ||
    lower.includes('socket hang up') ||
    lower.includes('fetch failed') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('aborted') ||
    lower.includes('timeout')
  );
}

export function isTransientGeminiError(err: unknown): boolean {
  if (isRateLimitOrQuotaError(err)) return true;
  if (isNetworkOrTimeoutError(err)) return true;
  const lower = getErrorMessageString(err).toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('service unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily unavailable') ||
    lower.includes('502') ||
    lower.includes('504')
  );
}

export function extractRetryDelayMs(
  err: unknown,
  attempt: number,
  baseDelayMs = 600,
  maxDelayMs = 3500
): number {
  const raw = getErrorMessageString(err);
  const secMatch = raw.match(/retry(?:\s+in|\s*delay["']?\s*[:=]\s*["']?)\s*(\d+(?:\.\d+)?)\s*s/i);
  if (secMatch) {
    const parsedMs = Math.ceil(Number(secMatch[1]) * 1000);
    if (Number.isFinite(parsedMs) && parsedMs > 0) {
      return Math.min(Math.max(parsedMs, baseDelayMs), maxDelayMs);
    }
  }
  const exp = baseDelayMs * Math.pow(2, Math.max(0, attempt));
  return Math.min(exp, maxDelayMs);
}

export function extractRetryAfterSeconds(err: unknown, defaultSeconds = 15): number {
  const raw = getErrorMessageString(err);
  const secMatch = raw.match(/retry(?:\s+in|\s*delay["']?\s*[:=]\s*["']?)\s*(\d+(?:\.\d+)?)\s*s/i);
  if (secMatch) {
    const parsed = Math.ceil(Number(secMatch[1]));
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(Math.max(parsed, 5), 120);
    }
  }
  return defaultSeconds;
}

export function formatGeminiErrorSummary(err: unknown): {
  status: number;
  message: string;
  isQuotaError: boolean;
  retryAfterSeconds?: number;
} {
  const raw = getErrorMessageString(err);

  if (isRateLimitOrQuotaError(err)) {
    const retryAfterSeconds = extractRetryAfterSeconds(err, 15);
    return {
      status: 429,
      message: `${GEMINI_QUOTA_FRENCH_MESSAGE} (Délai conseillé : ~${retryAfterSeconds}s.)`,
      isQuotaError: true,
      retryAfterSeconds,
    };
  }

  let status = 500;
  const lower = raw.toLowerCase();
  if (
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    status = 403;
    return {
      status,
      message:
        'Accès refusé par l’API Gemini (403). Vérifiez la clé API configurée côté serveur dans Settings > Secrets.',
      isQuotaError: false,
    };
  }

  if (isNetworkOrTimeoutError(err)) {
    return {
      status: 503,
      message:
        'Interruption réseau temporaire lors de la communication avec AFRI IA. Vérifiez la connexion et réessayez dans quelques instants.',
      isQuotaError: false,
      retryAfterSeconds: 5,
    };
  }

  if (lower.includes('404') || lower.includes('not_found')) {
    status = 404;
    return {
      status,
      message:
        'Modèle ou service IA introuvable (404). Vérifiez la configuration du modèle côté serveur.',
      isQuotaError: false,
    };
  }

  if (lower.includes('400') || lower.includes('invalid_argument')) {
    status = 400;
    return {
      status,
      message: 'Requête refusée par le service IA (400). Reformulez votre demande.',
      isQuotaError: false,
    };
  }

  if (lower.includes('503') || lower.includes('service unavailable') || lower.includes('overloaded')) {
    status = 503;
    return {
      status,
      message:
        'Le service AFRI IA est momentanément surchargé (503). Veuillez réessayer dans quelques secondes.',
      isQuotaError: false,
      retryAfterSeconds: 10,
    };
  }

  return {
    status,
    message: `Service AFRI IA momentanément indisponible [Code ${status}]. Réessayez dans un instant.`,
    isQuotaError: false,
  };
}

export interface RetryAttemptInfo {
  model: string;
  attempt: number;
  delayMs: number;
  reason: string;
}

export interface ExecuteGeminiRetryOptions<T> {
  primaryModel?: string;
  fallbackModel?: string;
  maxRetriesPerModel?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (info: RetryAttemptInfo) => void;
  callFn: (model: string) => Promise<T>;
}

export interface ExecuteGeminiRetryResult<T> {
  result: T;
  modelUsed: string;
  attempts: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function executeGeminiWithRetry<T>(
  options: ExecuteGeminiRetryOptions<T>
): Promise<ExecuteGeminiRetryResult<T>> {
  const defaults = resolveGeminiModelConfig();
  const primaryModel = options.primaryModel || defaults.primaryModel;
  const fallbackModel = options.fallbackModel;
  const maxRetriesPerModel = options.maxRetriesPerModel ?? 1;
  const baseDelayMs = options.baseDelayMs ?? 550;
  const maxDelayMs = options.maxDelayMs ?? 3000;
  const sleep = options.sleep ?? defaultSleep;

  const modelsToTry =
    fallbackModel && fallbackModel !== primaryModel
      ? [primaryModel, fallbackModel]
      : [primaryModel];

  let lastError: unknown;
  let totalAttempts = 0;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
    const model = modelsToTry[mIdx];
    const hasNextModel = mIdx < modelsToTry.length - 1;

    for (let retryIdx = 0; retryIdx <= maxRetriesPerModel; retryIdx++) {
      totalAttempts += 1;
      try {
        const result = await options.callFn(model);
        return { result, modelUsed: model, attempts: totalAttempts };
      } catch (err) {
        lastError = err;
        const transient = isTransientGeminiError(err);
        if (!transient) {
          throw err;
        }

        const canRetrySameModel = retryIdx < maxRetriesPerModel;
        if (canRetrySameModel) {
          const delayMs = extractRetryDelayMs(err, retryIdx, baseDelayMs, maxDelayMs);
          options.onRetry?.({
            model,
            attempt: totalAttempts,
            delayMs,
            reason: isRateLimitOrQuotaError(err)
              ? '429_rate_limit'
              : isNetworkOrTimeoutError(err)
                ? 'network_transient'
                : 'transient_error',
          });
          await sleep(delayMs);
          continue;
        }

        if (hasNextModel && isTransientGeminiError(err)) {
          options.onRetry?.({
            model: modelsToTry[mIdx + 1],
            attempt: totalAttempts,
            delayMs: 150,
            reason: `fallback_after_${model}_${isRateLimitOrQuotaError(err) ? 'quota' : 'error'}`,
          });
          await sleep(150);
          break;
        }

        throw err;
      }
    }
  }

  throw lastError;
}

export async function openVerifiedStream<T>(
  streamPromise: Promise<AsyncIterable<T>>
): Promise<AsyncIterable<T>> {
  const stream = await streamPromise;
  const iterator = stream[Symbol.asyncIterator]();
  const first = await iterator.next();
  return {
    async *[Symbol.asyncIterator]() {
      if (!first.done) {
        yield first.value;
      }
      while (true) {
        const next = await iterator.next();
        if (next.done) break;
        yield next.value;
      }
    },
  };
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class ServerResponseCache<T = unknown> {
  private readonly cache = new Map<string, CacheEntry<T>>();
  private readonly inFlight = new Map<string, Promise<T>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 120) {
    this.maxEntries = maxEntries;
  }

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number, now = Date.now()): void {
    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, { value, expiresAt: now + ttlMs });
  }

  async getOrCompute(key: string, ttlMs: number, computeFn: () => Promise<T>): Promise<T> {
    const cached = this.get(key);
    if (cached !== undefined) {
      return cached;
    }

    const existingPromise = this.inFlight.get(key);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = (async () => {
      try {
        const result = await computeFn();
        this.set(key, result, ttlMs);
        return result;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  clear(): void {
    this.cache.clear();
    this.inFlight.clear();
  }
}

export class QuotaCooldownTracker {
  private readonly cooldowns = new Map<string, number>();

  isCoolingDown(scope: string, now = Date.now()): boolean {
    const until = this.cooldowns.get(scope);
    if (!until) return false;
    if (until <= now) {
      this.cooldowns.delete(scope);
      return false;
    }
    return true;
  }

  getRemainingMs(scope: string, now = Date.now()): number {
    const until = this.cooldowns.get(scope);
    if (!until || until <= now) {
      if (until) this.cooldowns.delete(scope);
      return 0;
    }
    return until - now;
  }

  activate(scope: string, cooldownMs: number, now = Date.now()): void {
    if (cooldownMs > 0) {
      this.cooldowns.set(scope, now + cooldownMs);
    }
  }

  recordError(
    scope: string,
    err: unknown,
    cooldownMs = 15 * 60 * 1000,
    now = Date.now()
  ): boolean {
    if (!isRateLimitOrQuotaError(err)) {
      return false;
    }
    this.activate(scope, cooldownMs, now);
    return true;
  }

  clear(scope?: string): void {
    if (scope) {
      this.cooldowns.delete(scope);
    } else {
      this.cooldowns.clear();
    }
  }
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class ApiRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(maxRequests = 25, windowMs = 60_000, maxKeys = 500) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
  }

  check(key: string, now = Date.now()): RateLimitCheckResult {
    const safeKey = key.trim() || 'anonymous';
    const cutoff = now - this.windowMs;
    const prev = this.buckets.get(safeKey) ?? [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? now;
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - now);
      this.buckets.set(safeKey, active);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    if (!this.buckets.has(safeKey) && this.buckets.size >= this.maxKeys) {
      const firstKey = this.buckets.keys().next().value;
      if (firstKey !== undefined) {
        this.buckets.delete(firstKey);
      }
    }

    active.push(now);
    this.buckets.set(safeKey, active);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }

  clear(): void {
    this.buckets.clear();
  }
}
