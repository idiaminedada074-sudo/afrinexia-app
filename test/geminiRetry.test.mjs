import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFRICA_AI_FALLBACK_MODEL,
  AFRICA_AI_PRIMARY_MODEL,
  ApiRateLimiter,
  QuotaCooldownTracker,
  ServerResponseCache,
  executeGeminiWithRetry,
  extractRetryDelayMs,
  formatGeminiErrorSummary,
  isRateLimitOrQuotaError,
  isTransientGeminiError,
  resolveGeminiModelConfig,
} from '../src/utils/geminiRetry.ts';

test('1. Détecte correctement les erreurs 429 RESOURCE_EXHAUSTED et transitoires', () => {
  const err429 = new Error(
    'ApiError: {"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED"}}'
  );
  assert.equal(isRateLimitOrQuotaError(err429), true);
  assert.equal(isTransientGeminiError(err429), true);

  assert.equal(isRateLimitOrQuotaError(new Error('503 Service Unavailable')), false);
  assert.equal(isTransientGeminiError(new Error('503 Service Unavailable')), true);
  assert.equal(isTransientGeminiError(new Error('400 INVALID_ARGUMENT')), false);
});

test('2. Calcule un délai de backoff exponentiel borné ou extrait retryDelay', () => {
  assert.equal(extractRetryDelayMs(new Error('429 RESOURCE_EXHAUSTED'), 0, 500, 3000), 500);
  assert.equal(extractRetryDelayMs(new Error('429 RESOURCE_EXHAUSTED'), 1, 500, 3000), 1000);
  assert.equal(extractRetryDelayMs(new Error('Please retry in 2.2s'), 0, 500, 3000), 2200);
  assert.equal(extractRetryDelayMs(new Error('Please retry in 60s'), 0, 500, 3000), 3000);
});

test('3. Réessaie avec backoff puis réussit sur le modèle principal gemini-3.5-flash-lite', async () => {
  const calls = [];
  const sleeps = [];

  const res = await executeGeminiWithRetry({
    primaryModel: AFRICA_AI_PRIMARY_MODEL,
    fallbackModel: AFRICA_AI_FALLBACK_MODEL,
    maxRetriesPerModel: 1,
    baseDelayMs: 250,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    callFn: async (model) => {
      calls.push(model);
      if (calls.length === 1) {
        throw new Error('429 RESOURCE_EXHAUSTED');
      }
      return { text: 'Mbote!' };
    },
  });

  assert.deepEqual(calls, ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite']);
  assert.deepEqual(sleeps, [250]);
  assert.equal(res.modelUsed, 'gemini-3.5-flash-lite');
  assert.equal(res.result.text, 'Mbote!');
});

test('4. Bascule sur le modèle gratuit de repli gemini-4-hydrogen si gemini-3.5-flash-lite épuise son quota 429', async () => {
  const calls = [];

  const res = await executeGeminiWithRetry({
    primaryModel: AFRICA_AI_PRIMARY_MODEL,
    fallbackModel: AFRICA_AI_FALLBACK_MODEL,
    maxRetriesPerModel: 1,
    sleep: async () => {},
    callFn: async (model) => {
      calls.push(model);
      if (model === 'gemini-3.5-flash-lite') {
        throw new Error('429 RESOURCE_EXHAUSTED');
      }
      return { text: 'Réponse via repli' };
    },
  });

  assert.deepEqual(calls, [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ]);
  assert.equal(res.modelUsed, 'gemini-4-hydrogen');
  assert.equal(res.result.text, 'Réponse via repli');
});

test('5. Formate proprement l’erreur finale 429 avec recommandation Settings > Secrets sans masquer la panne', async () => {
  await assert.rejects(
    () =>
      executeGeminiWithRetry({
        primaryModel: AFRICA_AI_PRIMARY_MODEL,
        fallbackModel: AFRICA_AI_FALLBACK_MODEL,
        maxRetriesPerModel: 1,
        sleep: async () => {},
        callFn: async () => {
          throw new Error('429 RESOURCE_EXHAUSTED');
        },
      }),
    /429 RESOURCE_EXHAUSTED/
  );

  const formatted = formatGeminiErrorSummary(new Error('429 RESOURCE_EXHAUSTED'));
  assert.equal(formatted.status, 429);
  assert.equal(formatted.isQuotaError, true);
  assert.ok(formatted.message.includes('Settings > Secrets'));
});

test('6. ServerResponseCache déduplique les appels concurrents et ne met jamais en cache les erreurs', async () => {
  const cache = new ServerResponseCache(10);
  let computeCount = 0;

  const [a, b] = await Promise.all([
    cache.getOrCompute('key-1', 60_000, async () => {
      computeCount += 1;
      await new Promise((r) => setTimeout(r, 10));
      return { ok: true };
    }),
    cache.getOrCompute('key-1', 60_000, async () => {
      computeCount += 1;
      return { ok: true };
    }),
  ]);

  assert.equal(computeCount, 1);
  assert.deepEqual(a, { ok: true });
  assert.deepEqual(b, { ok: true });

  const c = await cache.getOrCompute('key-1', 60_000, async () => {
    computeCount += 1;
    return { ok: false };
  });
  assert.equal(computeCount, 1);
  assert.deepEqual(c, { ok: true });

  await assert.rejects(
    () =>
      cache.getOrCompute('key-err', 60_000, async () => {
        throw new Error('429 RESOURCE_EXHAUSTED');
      }),
    /429/
  );
  assert.equal(cache.get('key-err'), undefined);
});

test('7. QuotaCooldownTracker active le refroidissement sur 429 RESOURCE_EXHAUSTED et expire après le délai TTL', () => {
  const tracker = new QuotaCooldownTracker();
  const scope = 'news_today_supplement';
  const t0 = 1_700_000_000_000;

  assert.equal(tracker.isCoolingDown(scope, t0), false);
  assert.equal(tracker.getRemainingMs(scope, t0), 0);

  // Erreur non-quota -> pas de cooldown
  assert.equal(tracker.recordError(scope, new Error('503 Service Unavailable'), 60_000, t0), false);
  assert.equal(tracker.isCoolingDown(scope, t0), false);

  // Erreur 429 -> active le cooldown
  const quotaErr = new Error(
    '{"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED"}}'
  );
  assert.equal(tracker.recordError(scope, quotaErr, 60_000, t0), true);
  assert.equal(tracker.isCoolingDown(scope, t0 + 10_000), true);
  assert.equal(tracker.getRemainingMs(scope, t0 + 10_000), 50_000);

  // Expiration après TTL
  assert.equal(tracker.isCoolingDown(scope, t0 + 60_001), false);
  assert.equal(tracker.getRemainingMs(scope, t0 + 60_001), 0);
});

test('8. ApiRateLimiter protège contre les rafales et retourne un délai de réessai propre', () => {
  const limiter = new ApiRateLimiter(2, 10_000, 10);
  const t0 = 1_700_000_000_000;

  assert.equal(limiter.check('ip-1', t0).allowed, true);
  assert.equal(limiter.check('ip-1', t0 + 1000).allowed, true);

  const blocked = limiter.check('ip-1', t0 + 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 8);

  // Autre client indépendant non bloqué
  assert.equal(limiter.check('ip-2', t0 + 2000).allowed, true);

  // Après expiration de la fenêtre, le client redevient autorisé
  assert.equal(limiter.check('ip-1', t0 + 10_001).allowed, true);
});

test('9. resolveGeminiModelConfig permet de changer de modèle par configuration et masque les secrets dans les erreurs', () => {
  const defaultCfg = resolveGeminiModelConfig({});
  assert.equal(defaultCfg.primaryModel, AFRICA_AI_PRIMARY_MODEL);
  assert.equal(defaultCfg.fallbackModel, AFRICA_AI_FALLBACK_MODEL);

  const customCfg = resolveGeminiModelConfig({
    GEMINI_PRIMARY_MODEL: 'gemini-helium',
    GEMINI_FALLBACK_MODEL: 'gemini-4-hydrogen',
  });
  assert.equal(customCfg.primaryModel, 'gemini-helium');
  assert.equal(customCfg.fallbackModel, 'gemini-4-hydrogen');

  const secretErr = new Error('403 API_KEY_INVALID for AIzaSyDummySecretKey123456789012345');
  const summary = formatGeminiErrorSummary(secretErr);
  assert.equal(summary.status, 403);
  assert.equal(summary.message.includes('AIzaSy'), false);

  const quotaSummary = formatGeminiErrorSummary(new Error('429 RESOURCE_EXHAUSTED retry in 12s'));
  assert.equal(quotaSummary.status, 429);
  assert.equal(quotaSummary.retryAfterSeconds, 12);
  assert.ok(quotaSummary.message.includes('12s'));
});

import { openVerifiedStream } from '../src/utils/geminiRetry.ts';

test('10. openVerifiedStream intercepte une erreur 503 émise sur le premier chunk pour permettre le retry/fallback', async () => {
  const attempts = [];
  const res = await executeGeminiWithRetry({
    primaryModel: AFRICA_AI_PRIMARY_MODEL,
    fallbackModel: AFRICA_AI_FALLBACK_MODEL,
    maxRetriesPerModel: 1,
    sleep: async () => {},
    callFn: async (model) => {
      attempts.push(model);
      const fakeStream = {
        async *[Symbol.asyncIterator]() {
          if (model === 'gemini-3.5-flash-lite') {
            throw new Error('503 UNAVAILABLE');
          }
          yield { text: 'Réponse ' };
          yield { text: 'complète.' };
        },
      };
      return openVerifiedStream(Promise.resolve(fakeStream));
    },
  });

  assert.deepEqual(attempts, ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
  assert.equal(res.modelUsed, 'gemini-4-hydrogen');
  let collected = '';
  for await (const c of res.result) {
    collected += c.text;
  }
  assert.equal(collected, 'Réponse complète.');
});


