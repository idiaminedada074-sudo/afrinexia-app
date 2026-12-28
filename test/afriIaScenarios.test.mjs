import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG,
  AFRICA_AI_OFFICIAL_WELCOME,
  buildAfricaAiChatConfigForMessage,
  buildAfricaAiIdentityFallback,
  buildAfricaAiSystemInstruction,
  cleanAiPlainTextResponse,
  isExplicitLiveNewsQuery,
  isGreetingOrSmallTalkQuery,
  isIdentityOrPlatformQuery,
  isPureDateQuery,
  shouldEnableGoogleSearch,
} from '../src/utils/africaAiHelpers.ts';
import {
  collectAfricaAiModuleStatuses,
  getAfricaAiChatStorageKey,
  sanitizeChatHistoryForApi,
} from '../src/utils/africaAiContext.ts';
import {
  AFRICA_AI_FALLBACK_MODEL,
  AFRICA_AI_PRIMARY_MODEL,
  ApiRateLimiter,
  executeGeminiWithRetry,
  formatGeminiErrorSummary,
} from '../src/utils/geminiRetry.ts';

function createSystemPromptFor(message, opts = {}) {
  const useSearch = shouldEnableGoogleSearch(message, Boolean(opts.searchShortcutTriggered));
  const systemInstruction = buildAfricaAiSystemInstruction({
    userCategory: opts.userCategory ?? 'Particulier',
    todayDateContext: opts.todayDateContext ?? 'mercredi 23 décembre 2026 (Date et heure exactes système : 23/12/2026 14:10:00)',
    redactionLang: opts.redactionLang ?? 'Français',
    ecoMode: Boolean(opts.ecoMode),
    useSearch,
    moduleStatuses: opts.moduleStatuses,
  });
  const config = buildAfricaAiChatConfigForMessage(systemInstruction, useSearch);
  return { useSearch, systemInstruction, config };
}

test('TEST 1 : « Bonjour, moi c\'est Amine et vous ? » -> salutation directe, identité AFRI IA, zéro redirection 07. AFRI NEWS', () => {
  const prompt = "Bonjour, moi c'est Amine et vous ?";
  assert.equal(isGreetingOrSmallTalkQuery(prompt), true);
  assert.equal(isExplicitLiveNewsQuery(prompt), false);
  const { useSearch, systemInstruction, config } = createSystemPromptFor(prompt);
  assert.equal(useSearch, false);
  assert.equal(config.tools, undefined);
  assert.ok(systemInstruction.includes(AFRICA_AI_OFFICIAL_WELCOME));
  assert.match(systemInstruction, /salue l'utilisateur par son prénom/i);

  const fallback = buildAfricaAiIdentityFallback('Particulier');
  assert.ok(fallback.includes(AFRICA_AI_OFFICIAL_WELCOME));
  assert.equal(fallback.includes(AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG), false);
});

test('TEST 2 : « Présente-toi à moi. » -> présentation claire d\'AFRI IA et de sa mission', () => {
  const prompt = 'Présente-toi à moi.';
  assert.equal(isIdentityOrPlatformQuery(prompt), true);
  assert.equal(isExplicitLiveNewsQuery(prompt), false);
  const { useSearch, systemInstruction, config } = createSystemPromptFor(prompt);
  assert.equal(useSearch, false);
  assert.equal(config.tools, undefined);
  assert.ok(systemInstruction.includes(AFRICA_AI_OFFICIAL_WELCOME));
  assert.match(systemInstruction, /Ne confonds jamais AFRINEXIA \(la plateforme globale\), AFRI IA \(Module 01\)/);
});

test('TEST 3 : « Quels sont les 12 modules d\'AFRINEXIA ? » -> liste complète des 12 modules avec statuts réels', () => {
  const prompt = "Quels sont les 12 modules d'AFRINEXIA ?";
  assert.equal(isIdentityOrPlatformQuery(prompt), true);
  assert.equal(isExplicitLiveNewsQuery(prompt), false);

  const mockStore = new Map([
    ['aa_module_status_overrides_v1', JSON.stringify({ 'africa-connect': 'disponible' })],
  ]);
  const moduleStatuses = collectAfricaAiModuleStatuses({
    getItem: (k) => mockStore.get(k) ?? null,
    setItem: (k, v) => mockStore.set(k, v),
    removeItem: (k) => mockStore.delete(k),
  });

  const { useSearch, systemInstruction } = createSystemPromptFor(prompt, { moduleStatuses });
  assert.equal(useSearch, false);

  const requiredModules = [
    '1. AFRI IA — Intelligence artificielle et assistance intelligente.',
    '2. AFRI VOICE — Langues, traduction et prononciation.',
    '3. AFRI CALL — Appels et communication.',
    '4. AFRI BUSINESS — Commerce et opportunités.',
    '5. AFRI PAY — Paiements.',
    '6. AFRI CULTURE — Cultures, traditions et patrimoine.',
    '7. AFRI NEWS — Actualités et informations.',
    '8. AFRI MAP — Cartographie et localisation.',
    '9. AFRI LEARN — Formation et apprentissage.',
    '10. AFRI COMMUNITY — Communauté et échanges.',
    '11. AFRI CONNECT — Connexion et services.',
    '12. AFRI MANAGEMENT — Administration, gestion et gouvernance.',
  ];
  for (const line of requiredModules) {
    assert.ok(systemInstruction.includes(line), `Module manquant : ${line}`);
  }
  assert.ok(systemInstruction.includes('11. AFRI CONNECT — Connexion et services. [Statut plateforme : Disponible]'));
  assert.ok(systemInstruction.includes('5. AFRI PAY — Paiements. [Statut plateforme : En préparation]'));
  assert.equal(systemInstruction.includes('13.'), false);
  assert.equal(systemInstruction.includes('Afrinexia2026'), false);
});

test('TEST 4 : « Tu connais Succès Masra ? » -> active Google Search + 3 catégories de fiabilité et sources', () => {
  const prompt = 'Tu connais Succès Masra ?';
  const { useSearch, systemInstruction, config } = createSystemPromptFor(prompt);
  assert.equal(useSearch, true);
  assert.deepEqual(config.tools, [{ googleSearch: {} }]);
  assert.ok(systemInstruction.includes('INFORMATION VÉRIFIÉE'));
  assert.ok(systemInstruction.includes('INFORMATION NON CONFIRMÉE'));
  assert.ok(systemInstruction.includes('INFORMATION INDISPONIBLE'));
  assert.ok(systemInstruction.includes('Sources et dates'));
});

test('TEST 5 : « Traduis fidèlement ce texte en français : ... » -> fidélité stricte sans recherche web inutile', () => {
  const prompt = 'Traduis fidèlement ce texte en français : Empowering local entrepreneurs in Brazzaville.';
  const { useSearch, systemInstruction, config } = createSystemPromptFor(prompt);
  assert.equal(useSearch, false);
  assert.equal(config.tools, undefined);
  assert.match(systemInstruction, /Fidélité absolue : Respecte fidèlement le texte original/);
  assert.match(systemInstruction, /n'ajoute aucun sens absent du texte et ne supprime aucune information/);
});

test('TEST 6 : « Comment dit-on bonjour en Lingala ? » -> format traduction AFRI VOICE + séparation Lingala/Kituba', () => {
  const prompt = 'Comment dit-on bonjour en Lingala ?';
  const { useSearch, systemInstruction } = createSystemPromptFor(prompt);
  assert.equal(useSearch, false);
  assert.match(systemInstruction, /Traduction directe :/);
  assert.match(systemInstruction, /Guide de prononciation \(Phonétique simple\) :/);
  assert.match(systemInstruction, /Note de contexte :/);
  assert.match(systemInstruction, /Distingue strictement le Lingala/);
});

test('TEST 7 : « Quelle est la date d\'aujourd\'hui ? » -> source horaire fiable serveur sans quota Search', () => {
  const prompt = "Quelle est la date d'aujourd'hui ?";
  assert.equal(isPureDateQuery(prompt), true);
  const { useSearch, systemInstruction, config } = createSystemPromptFor(prompt, {
    todayDateContext: 'mercredi 23 décembre 2026 (Date et heure exactes système : 23/12/2026 14:15:00)',
  });
  assert.equal(useSearch, false);
  assert.equal(config.tools, undefined);
  assert.ok(systemInstruction.includes('Source horaire fiable du jour : mercredi 23 décembre 2026'));
});

test('TEST 8 : Simulation erreur API 429 RESOURCE_EXHAUSTED -> retry backoff, repli modèle, message propre sans blocage global', async () => {
  const calls = [];
  const sleeps = [];

  await assert.rejects(
    () =>
      executeGeminiWithRetry({
        primaryModel: AFRICA_AI_PRIMARY_MODEL,
        fallbackModel: AFRICA_AI_FALLBACK_MODEL,
        maxRetriesPerModel: 1,
        baseDelayMs: 400,
        maxDelayMs: 2000,
        sleep: async (ms) => {
          sleeps.push(ms);
        },
        callFn: async (model) => {
          calls.push(model);
          throw new Error('{"error":{"code":429,"message":"You exceeded your current quota. Please retry in 8s","status":"RESOURCE_EXHAUSTED"}}');
        },
      }),
    /RESOURCE_EXHAUSTED/
  );

  assert.deepEqual(calls, [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
    'gemini-4-hydrogen',
  ]);
  assert.equal(sleeps.length >= 2, true);

  const summary = formatGeminiErrorSummary(
    new Error('429 RESOURCE_EXHAUSTED Please retry in 8s key=AIzaSySecretTest12345678901234567890')
  );
  assert.equal(summary.status, 429);
  assert.equal(summary.isQuotaError, true);
  assert.equal(summary.retryAfterSeconds, 8);
  assert.ok(summary.message.includes('8s'));
  assert.equal(summary.message.includes('AIzaSy'), false);
  assert.equal(summary.message.toLowerCase().includes('quota gratuit illimité'), false);
  assert.ok(summary.message.includes('n’est pas illimité'));

  // Le limiteur de requêtes bloque uniquement l'émetteur en rafale sans bloquer les autres utilisateurs
  const limiter = new ApiRateLimiter(2, 60_000, 100);
  const t0 = 1_700_000_000_000;
  assert.equal(limiter.check('user-a', t0).allowed, true);
  assert.equal(limiter.check('user-a', t0 + 10).allowed, true);
  assert.equal(limiter.check('user-a', t0 + 20).allowed, false);
  assert.equal(limiter.check('user-b', t0 + 20).allowed, true);
});

test('TEST 9 : Questions successives sur le même sujet -> conservation du contexte, suppression du doublon et isolation utilisateur', () => {
  const keyUser1 = getAfricaAiChatStorageKey('Amine', 'Entrepreneur');
  const keyUser2 = getAfricaAiChatStorageKey('Marie', 'Particulier');
  assert.notEqual(keyUser1, keyUser2);

  const historyFromClient = sanitizeChatHistoryForApi(
    [
      { id: 'welcome-1', role: 'model', text: AFRICA_AI_OFFICIAL_WELCOME },
      { id: 'u-1', role: 'user', text: 'Je veux lancer un atelier de couture à Poto-Poto.' },
      { id: 'm-1', role: 'model', text: cleanAiPlainTextResponse('**Plan initial :**\n* Définir votre budget en FCFA.') },
      { id: 'u-2', role: 'user', text: 'Quel budget initial prévoir pour 2 machines ?' },
      { id: 'm-2', role: 'model', text: 'Prévoyez le coût des machines, du local et du fonds de roulement en FCFA.' },
    ],
    12
  );

  assert.equal(historyFromClient.length, 4);
  assert.equal(historyFromClient[0].role, 'user');
  assert.ok(historyFromClient[1].text.includes('- Définir votre budget en FCFA.'));
  assert.equal(historyFromClient[3].role, 'model');

  const followUp = 'Et comment attirer les premiers clients dans ce quartier ?';
  const { systemInstruction } = createSystemPromptFor(followUp);
  assert.match(systemInstruction, /Conserve le fil de la discussion et le sujet en cours/);
  assert.match(systemInstruction, /évite de répéter mot pour mot/i);
});
