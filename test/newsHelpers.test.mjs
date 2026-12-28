import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RSS_EMPTY_SUMMARY_FALLBACK,
  cleanRssDescription,
  formatRssSummaryForDisplay,
} from '../src/utils/newsHelpers.ts';

test('1. Supprime la mention WordPress "The post ... first appeared on ..." après un vrai résumé', () => {
  const raw =
    '<p>Le gouvernement annonce un nouveau plan numérique à Brazzaville.</p><p>The post Plan numérique à Brazzaville first appeared on Vox Congo.</p>';
  assert.equal(
    cleanRssDescription(raw),
    'Le gouvernement annonce un nouveau plan numérique à Brazzaville.'
  );
  assert.equal(
    formatRssSummaryForDisplay(raw),
    'Le gouvernement annonce un nouveau plan numérique à Brazzaville.'
  );
});

test('2. Supprime aussi "The post ... appeared first on ..." (avec ou sans point final)', () => {
  const raw =
    'Nouvelle liaison économique entre Brazzaville et Pointe-Noire. The post Liaison économique appeared first on Vox Congo';
  assert.equal(
    formatRssSummaryForDisplay(raw),
    'Nouvelle liaison économique entre Brazzaville et Pointe-Noire.'
  );
});

test('3. Si la description est vide après suppression de "The post ... first appeared on ...", affiche le message de repli officiel', () => {
  const onlyWordPressFooter =
    '<p>The post Déclaration officielle du ministère first appeared on Vox Congo.</p>';
  assert.equal(cleanRssDescription(onlyWordPressFooter), '');
  assert.equal(
    formatRssSummaryForDisplay(onlyWordPressFooter),
    RSS_EMPTY_SUMMARY_FALLBACK
  );
  assert.equal(
    RSS_EMPTY_SUMMARY_FALLBACK,
    "Cliquez sur Lire l'article original ou Résumer simplement."
  );
});

test('4. Préserve le texte lorsque "first appeared on" n\'est pas précédé de "The post"', () => {
  const raw =
    '<p>Les exportations progressent au Congo.</p><p>appeared first on Vox Congo.</p>';
  assert.equal(
    formatRssSummaryForDisplay(raw),
    'Les exportations progressent au Congo.'
  );
});

test('5. Trie toujours du plus récent au plus ancien et place les articles du jour tout en haut quelle que soit la catégorie', async () => {
  const {
    sortNewsArticlesNewestFirst,
    getMissingTodayCategories,
    isNewsArticleToday,
  } = await import('../src/utils/newsHelpers.ts');

  const refNow = new Date('2026-12-15T15:00:00Z'); // 16:00 Africa/Brazzaville
  const input = [
    { id: 'old-congo', category: 'Congo', publishedAt: '2 décembre 2026' },
    { id: 'yest-afrique', category: 'Afrique', publishedAt: '14 décembre 2026' },
    {
      id: 'today-eco',
      category: 'Économie',
      publishedAt: '15 décembre 2026',
      publishedIso: '2026-12-15T09:00:00Z',
    },
    {
      id: 'today-monde-latest',
      category: 'Monde',
      publishedAt: '15 décembre 2026',
      publishedIso: '2026-12-15T13:30:00Z',
    },
    { id: 'mid-congo', category: 'Congo', publishedAt: '10 décembre 2026' },
  ];

  assert.equal(isNewsArticleToday(input[2], refNow), true);
  assert.equal(isNewsArticleToday(input[1], refNow), false);

  const sorted = sortNewsArticlesNewestFirst(input, refNow);
  assert.deepEqual(
    sorted.map((a) => a.id),
    ['today-monde-latest', 'today-eco', 'yest-afrique', 'mid-congo', 'old-congo']
  );

  // Congo n'a aucun article d'aujourd'hui (15 décembre 2026) -> détecté comme manquant
  const missing = getMissingTodayCategories(
    input,
    ['Congo', 'Afrique', 'Monde', 'Économie'],
    refNow
  );
  assert.deepEqual(missing, ['Congo', 'Afrique']);
});

test('6. parseGoogleSearchTodayArticles extrait et normalise proprement les actualités vérifiées du jour', async () => {
  const { parseGoogleSearchTodayArticles, isNewsArticleToday } = await import(
    '../src/utils/newsHelpers.ts'
  );
  const refNow = new Date('2026-12-15T15:00:00Z');
  const rawJson = `\`\`\`json
  [
    {
      "category": "Congo",
      "title": "Brazzaville : lancement d’un programme de modernisation urbaine",
      "source": "Les Dépêches de Brazzaville",
      "summary": "Des travaux d’aménagement et de connectivité ont été présentés ce mardi à Brazzaville.",
      "content": "Les autorités locales ont détaillé les étapes du programme pour les arrondissements de Brazzaville.",
      "url": "https://www.adiac-congo.com/exemple"
    },
    {
      "category": "Economie",
      "title": "CEMAC : suivi des paiements numériques régionaux",
      "source": "BAD",
      "summary": "Point économique publié ce 15 décembre sur la digitalisation des PME.",
      "url": ""
    },
    {
      "category": "Inconnue",
      "title": "Ignoré",
      "summary": "Ignoré"
    }
  ]
  \`\`\``;

  const parsed = parseGoogleSearchTodayArticles(
    rawJson,
    [{ uri: 'https://www.afdb.org/fr/news/cemac', title: 'AfDB' }],
    ['Congo', 'Économie'],
    refNow
  );

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].category, 'Congo');
  assert.equal(parsed[0].publishedAt, '15 décembre 2026');
  assert.equal(parsed[0].verification, "Vérifié aujourd'hui · Google Search");
  assert.equal(parsed[0].isTodaySupplement, true);
  assert.equal(parsed[0].link, 'https://www.adiac-congo.com/exemple');
  assert.equal(isNewsArticleToday(parsed[0], refNow), true);

  assert.equal(parsed[1].category, 'Économie');
  assert.equal(parsed[1].link, 'https://www.afdb.org/fr/news/cemac');
});

test('7. resolveTodayNewsSupplement bascule proprement en unavailable sur quota 429 et évite les appels répétés pendant le cooldown', async () => {
  const { resolveTodayNewsSupplement } = await import('../src/utils/newsHelpers.ts');
  const { QuotaCooldownTracker, ServerResponseCache } = await import('../src/utils/geminiRetry.ts');

  const cache = new ServerResponseCache(20);
  const tracker = new QuotaCooldownTracker();
  const t0 = 1_700_000_000_000;
  let calls = 0;

  // 1) Aucune catégorie manquante -> not_needed sans appel API
  const notNeeded = await resolveTodayNewsSupplement({
    missingTodayCategories: [],
    hasGeminiClient: true,
    cacheKey: 'supp:none',
    cache,
    quotaCooldown: tracker,
    now: t0,
    fetchSupplement: async () => {
      calls += 1;
      return [];
    },
  });
  assert.equal(notNeeded.status, 'not_needed');
  assert.equal(notNeeded.articles.length, 0);
  assert.equal(calls, 0);

  // 2) Quota 429 -> retourne unavailable sans lever d'exception et active le cooldown
  const degraded = await resolveTodayNewsSupplement({
    missingTodayCategories: ['Congo'],
    hasGeminiClient: true,
    cacheKey: 'supp:day1:Congo',
    cache,
    quotaCooldown: tracker,
    cooldownTtlMs: 300_000,
    now: t0,
    fetchSupplement: async () => {
      calls += 1;
      throw new Error(
        '{"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED"}}'
      );
    },
  });
  assert.equal(degraded.status, 'unavailable');
  assert.equal(degraded.articles.length, 0);
  assert.equal(calls, 1);
  assert.equal(tracker.isCoolingDown('news_today_supplement', t0 + 1000), true);

  // 3) Appel suivant pendant le cooldown (même avec une clé différente) -> 0 appel Gemini
  const skipped = await resolveTodayNewsSupplement({
    missingTodayCategories: ['Congo', 'Afrique'],
    hasGeminiClient: true,
    cacheKey: 'supp:day1:Congo,Afrique',
    cache,
    quotaCooldown: tracker,
    cooldownTtlMs: 300_000,
    now: t0 + 60_000,
    fetchSupplement: async () => {
      calls += 1;
      return [{ id: 'should-not-run' }];
    },
  });
  assert.equal(skipped.status, 'unavailable');
  assert.equal(calls, 1);

  // 4) Après expiration du cooldown -> reprend normalement
  const recovered = await resolveTodayNewsSupplement({
    missingTodayCategories: ['Congo'],
    hasGeminiClient: true,
    cacheKey: 'supp:day1:Congo:recovered',
    cache,
    quotaCooldown: tracker,
    cooldownTtlMs: 300_000,
    now: t0 + 301_000,
    fetchSupplement: async () => {
      calls += 1;
      return [{ id: 'today-1', title: 'Actu du jour' }];
    },
  });
  assert.equal(recovered.status, 'ok');
  assert.equal(recovered.articles.length, 1);
  assert.equal(calls, 2);
});

