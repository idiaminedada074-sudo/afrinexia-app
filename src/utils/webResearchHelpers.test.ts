import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessSingleSourceReliability,
  buildChronologicalSearchQueries,
  classifySourceTier,
  computeChronologicalYearCounts,
  deduplicateAndRankResearchItems,
  detectSourceDivergences,
  extractResearchSubject,
  isBiographyRequest,
  needsComplementaryResearch,
  parseGoogleNewsRssXml,
  performChronologicalWebResearch,
  type FetchLike,
} from './webResearchHelpers';
import {
  buildAfricaAiSystemInstruction,
  buildControlledContinuationPrompt,
  deduplicateContinuationOverlap,
  detectIncompleteStructuredResponse,
  isBiographyOrEntityQuery,
  isChronologicalResearchQuery,
} from './africaAiHelpers';

test('1. extractResearchSubject et isBiographyRequest isolent fidèlement le sujet biographique', () => {
  assert.equal(extractResearchSubject('Tu connais Succès Masra ?'), 'Succès Masra');
  assert.equal(
    extractResearchSubject("Présente-moi une biographie complète de Succès Masra jusqu'en octobre 2026"),
    'Succès Masra'
  );
  assert.equal(
    extractResearchSubject(
      'Fais une biographie complète de Succès Masra jusqu’en octobre 2026, avec toutes les dates, sources, divergences éventuelles et sa situation actuelle.'
    ),
    'Succès Masra'
  );
  assert.equal(isBiographyRequest('Tu connais Succès Masra ?'), true);
  assert.equal(isBiographyOrEntityQuery('Fais une fiche biographique sur Succès Masra.'), true);
  assert.equal(isBiographyOrEntityQuery("Bonjour, moi c'est Amine"), false);
  assert.equal(isChronologicalResearchQuery('Tu connais Succès Masra ?'), true);
  assert.equal(isChronologicalResearchQuery('Quelle est la date d’aujourd’hui ?'), false);
});

test('2. buildChronologicalSearchQueries couvre historique, 2025, 2026 et requêtes complémentaires fin 2026', () => {
  const queries = buildChronologicalSearchQueries('Succès Masra', 'Tu connais Succès Masra ?', 2026);
  assert.ok(queries.primary.length >= 3);
  assert.ok(queries.primary.some((q) => q.endsWith('2025')));
  assert.ok(queries.primary.some((q) => q.endsWith('2026')));
  assert.ok(queries.primary.some((q) => q.includes('2025 2026')));
  assert.ok(queries.complementary.some((q) => q.includes('octobre') && q.includes('2026')));
  assert.ok(queries.complementary.some((q) => q.includes('grâce') || q.includes('libération')));
});

test('3. parseGoogleNewsRssXml et deduplicateAndRankResearchItems distinguent date de publication et dédoublonnent', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>
    <item>
      <title>Tchad: l'ex-Premier ministre Succès Masra gracié par le président Déby et libéré - RFI</title>
      <link>https://news.google.com/rss/articles/rfi-grace-2026</link>
      <pubDate>Fri, 14 Aug 2026 07:00:00 GMT</pubDate>
      <source url="https://www.rfi.fr">RFI</source>
    </item>
    <item>
      <title>Tchad: l'ex-Premier ministre Succès Masra gracié par le président Déby et libéré - RFI</title>
      <link>https://news.google.com/rss/articles/rfi-grace-2026-dup</link>
      <pubDate>Fri, 14 Aug 2026 06:00:00 GMT</pubDate>
      <source url="https://www.rfi.fr">RFI</source>
    </item>
    <item>
      <title>Tchad: l'ancien Premier ministre Succès Masra a quitté le pays pour recevoir des soins - RFI</title>
      <link>https://news.google.com/rss/articles/rfi-oct-2026</link>
      <pubDate>Thu, 22 Oct 2026 07:00:00 GMT</pubDate>
      <source url="https://www.rfi.fr">RFI</source>
    </item>
  </channel></rss>`;

  const parsed = parseGoogleNewsRssXml(xml, '"Succès Masra" 2026');
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].publishedIso, '2026-08-14');
  assert.equal(parsed[0].source, 'RFI');

  const deduped = deduplicateAndRankResearchItems(parsed, 'Succès Masra');
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].publishedIso, '2026-10-22');

  const counts = computeChronologicalYearCounts(deduped);
  assert.equal(counts.y2026, 2);
  assert.equal(counts.late2026, 2);
});

test('4. detectSourceDivergences repère les écarts Wikipédia 2025 vs Cour suprême 2026 et métadonnées isolées', () => {
  const items = [
    {
      title: 'Tchad: Succès Masra devant la Cour suprême le 21 mai - Koaci',
      source: 'Koaci',
      url: 'https://example.com/1',
      publishedAt: '21 mai 2026',
      publishedIso: '2026-05-21',
      publishedTimestamp: Date.parse('2026-05-21T07:00:00Z'),
      queryOrigin: 'q',
      yearTag: '2026',
    },
    {
      title: 'Tchad: Succès Masra gracié par Mahamat Déby - RFI',
      source: 'RFI',
      url: 'https://example.com/2',
      publishedAt: '14 août 2026',
      publishedIso: '2026-08-14',
      publishedTimestamp: Date.parse('2026-08-14T07:00:00Z'),
      queryOrigin: 'q',
      yearTag: '2026',
    },
    {
      title: 'Tchad: Succès Masra gracié - France 24',
      source: 'France 24',
      url: 'https://example.com/3',
      publishedAt: '14 août 2026',
      publishedIso: '2026-08-14',
      publishedTimestamp: Date.parse('2026-08-14T07:00:00Z'),
      queryOrigin: 'q',
      yearTag: '2026',
    },
    {
      title: 'Tchad: Succès Masra gracié - TV5Monde',
      source: 'tv5monde',
      url: 'https://example.com/4',
      publishedAt: '14 août 2026',
      publishedIso: '2026-08-14',
      publishedTimestamp: Date.parse('2026-08-14T07:00:00Z'),
      queryOrigin: 'q',
      yearTag: '2026',
    },
    {
      title: 'Au Tchad, Mahamat Déby gracie Succès Masra - BBC',
      source: 'BBC',
      url: 'https://example.com/5',
      publishedAt: '22 mai 2025',
      publishedIso: '2025-05-22',
      publishedTimestamp: Date.parse('2025-05-22T07:00:00Z'),
      queryOrigin: 'q',
      yearTag: '2025',
    },
  ];

  const divs = detectSourceDivergences(
    items,
    'Sa condamnation est confirmée par la Cour suprême en mai 2025.'
  );
  assert.equal(divs.length, 2);
  assert.match(divs[0], /Cour suprême/);
  assert.match(divs[1], /14 août 2026/);
});

test('5. performChronologicalWebResearch déclenche des recherches complémentaires et construit le dossier complet Succès Masra', async () => {
  const urlsRequested: string[] = [];
  const mockFetch: FetchLike = async (url) => {
    urlsRequested.push(url);
    if (url.includes('wikipedia.org') && url.includes('opensearch')) {
      return {
        ok: true,
        status: 200,
        text: async () => '',
        json: async () => ['Succès Masra', ['Succès Masra'], [''], ['https://fr.wikipedia.org/wiki/Succ%C3%A8s_Masra']],
      };
    }
    if (url.includes('wikipedia.org') && url.includes('prop=extracts')) {
      return {
        ok: true,
        status: 200,
        text: async () => '',
        json: async () => ({
          query: {
            pages: {
              '1': {
                title: 'Succès Masra',
                fullurl: 'https://fr.wikipedia.org/wiki/Succ%C3%A8s_Masra',
                extract:
                  'Succès Masra est un économiste et homme d’État tchadien né le 30 août 1983, Premier ministre de janvier à mai 2024. Arrêté en mai 2025, condamné en août 2025.',
              },
            },
          },
        }),
      };
    }
    if (url.includes('octobre')) {
      return {
        ok: true,
        status: 200,
        text: async () => `<rss><channel>
          <item><title>Tchad: Succès Masra a quitté le pays pour recevoir des soins - RFI</title><link>https://rfi.fr/oct2026</link><pubDate>Thu, 22 Oct 2026 07:00:00 GMT</pubDate><source>RFI</source></item>
        </channel></rss>`,
        json: async () => ({}),
      };
    }
    return {
      ok: true,
      status: 200,
      text: async () => `<rss><channel>
        <item><title>Tchad : Succès Masra condamné à 20 ans de prison ferme - Le Monde</title><link>https://lemonde.fr/aug2025</link><pubDate>Sat, 09 Aug 2025 07:00:00 GMT</pubDate><source>Le Monde</source></item>
        <item><title>Tchad : Succès Masra gracié par Mahamat Idriss Déby et libéré - RFI</title><link>https://rfi.fr/aug2026</link><pubDate>Fri, 14 Aug 2026 07:00:00 GMT</pubDate><source>RFI</source></item>
      </channel></rss>`,
      json: async () => ({}),
    };
  };

  assert.equal(needsComplementaryResearch([], true), true);

  const result = await performChronologicalWebResearch({
    message: 'Fais une biographie complète de Succès Masra.',
    verifiedAtLabel: '23/12/2026 15:00:00',
    referenceYear: 2026,
    fetchFn: mockFetch,
  });

  assert.equal(result.subject, 'Succès Masra');
  assert.equal(result.isBiographyOrEntity, true);
  assert.equal(result.complementarySearchTriggered, true);
  assert.equal(result.wikipediaUsed, true);
  assert.ok(result.queriesExecuted.length >= 6);
  assert.ok(result.items.some((i) => i.publishedIso === '2026-10-22'));
  assert.ok(result.items.some((i) => i.publishedIso === '2026-08-14'));
  assert.ok(result.items.some((i) => i.publishedIso === '2025-08-09'));
  assert.ok(result.promptDossier.includes('23/12/2026 15:00:00'));
  assert.ok(urlsRequested.some((u) => u.includes('wikipedia.org')));
});

test('6. Détection de réponse incomplète, continuation contrôlée et déduplication sans répétition de paragraphes', () => {
  const truncatedBio =
    '1. Identité.\nSuccès Masra.\n2. Origines et formation.\nDoctorat à la Sorbonne.\n3. Parcours professionnel.\nBAD.\n4. Parcours politique.\nLes Transformateurs.\n5. Fonctions exercées.\nPremier ministre en 2024.\n6. Événements importants jusqu\'en 2026.\nArrêté en mai 2025 et condamné en';

  const checkTrunc = detectIncompleteStructuredResponse(truncatedBio, {
    isBiography: true,
    finishReason: 'MAX_TOKENS',
  });
  assert.equal(checkTrunc.incomplete, true);
  assert.equal(checkTrunc.reason, 'max_tokens');

  const checkMissingSections = detectIncompleteStructuredResponse(
    '1. Identité.\nSuccès Masra.\n2. Origines.\nTchad.\n3. Parcours.\nBAD.\n4. Politique.\nOpposition.\n5. Fonctions.\nPremier ministre en 2024.',
    { isBiography: true, finishReason: 'STOP' }
  );
  assert.equal(checkMissingSections.incomplete, true);
  assert.equal(checkMissingSections.reason, 'missing_biography_sections_or_conclusion');

  const completeBio =
    '1. Identité.\nSuccès Masra.\n2. Origines et formation.\nTchad.\n3. Parcours professionnel.\nBAD.\n4. Parcours politique.\nOpposition.\n5. Fonctions exercées.\nPremier ministre.\n6. Événements importants jusqu\'en 2026.\nMai 2025, août 2025, mai 2026, 14 août 2026, octobre 2026.\n7. Situation actuelle à la date de vérification.\nLibéré après grâce présidentielle.\n8. Sources précises et liens.\nRFI, France 24.\n9. Date et heure de dernière vérification.\n23/12/2026.\nConclusion : Parcours complet sourcé.';
  const checkComplete = detectIncompleteStructuredResponse(completeBio, {
    isBiography: true,
    finishReason: 'STOP',
  });
  assert.equal(checkComplete.incomplete, false);

  const overlapChunk =
    'Arrêté en mai 2025 et condamné en août 2025 à 20 ans de prison.\n7. Situation actuelle à la date de vérification.\nGracié le 14 août 2026.';
  const deduped = deduplicateContinuationOverlap(truncatedBio, overlapChunk);
  assert.equal(deduped.startsWith('août 2025'), true);
  assert.equal(deduped.includes('Arrêté en mai 2025 et condamné en '), false);

  const contPrompt = buildControlledContinuationPrompt(truncatedBio, {
    isBiography: true,
    verifiedAtLabel: 'mercredi 23 décembre 2026 (23/12/2026)',
  });
  assert.match(contPrompt, /sans répéter aucun paragraphe/);
  assert.match(contPrompt, /9\. Date de vérification/);
});

test('7. buildAfricaAiSystemInstruction impose la structure biographique complète en 9 points et Conclusion', () => {
  const sys = buildAfricaAiSystemInstruction({
    userCategory: 'Entrepreneur',
    todayDateContext: 'mercredi 23 décembre 2026 (23/12/2026)',
    redactionLang: 'Français',
    ecoMode: true,
    useSearch: true,
    isChronologicalResearch: true,
  });
  for (const section of [
    '1. Identité.',
    '2. Origines et formation.',
    '3. Parcours professionnel.',
    '4. Parcours politique ou public.',
    '5. Fonctions exercées',
    '6. Événements importants jusqu\'en 2026',
    '7. Situation actuelle à la date de vérification',
    '8. Sources précises et liens',
    '9. Date de vérification',
    'Conclusion :',
  ]) {
    assert.ok(sys.includes(section), `Rubrique manquante : ${section}`);
  }
  assert.equal(sys.includes('Réponses ultra-courtes (<90 mots).'), false);
});

test('8. Hiérarchie des sources, 4 statuts de fiabilité, Wikipédia non-preuve et distinctions juridiques', () => {
  assert.equal(classifySourceTier('Cour suprême du Tchad', ''), 1);
  assert.equal(classifySourceTier('Human Rights Watch', ''), 2);
  assert.equal(classifySourceTier('AFP', ''), 3);
  assert.equal(classifySourceTier('RFI', 'https://rfi.fr'), 4);
  assert.equal(classifySourceTier('Wikipédia', 'https://fr.wikipedia.org'), 5);
  assert.equal(classifySourceTier('Cameroun24', ''), 5);

  assert.equal(assessSingleSourceReliability(5, 0), 'INFORMATION NON CONFIRMÉE');
  assert.equal(assessSingleSourceReliability(5, 1), 'INFORMATION RAPPORTÉE');
  assert.equal(assessSingleSourceReliability(4, 1), 'INFORMATION RAPPORTÉE');
  assert.equal(assessSingleSourceReliability(4, 2), 'INFORMATION VÉRIFIÉE');
  assert.equal(assessSingleSourceReliability(1, 1), 'INFORMATION VÉRIFIÉE');

  const sys = buildAfricaAiSystemInstruction({
    userCategory: 'Entrepreneur',
    todayDateContext: 'mercredi 23 décembre 2026 (23/12/2026)',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: true,
    isChronologicalResearch: true,
  });

  for (const token of [
    'INFORMATION VÉRIFIÉE',
    'INFORMATION RAPPORTÉE',
    'INFORMATION NON CONFIRMÉE',
    'INFORMATION INDISPONIBLE',
    'Wikipédia',
    'piste de recherche',
    'grâce présidentielle',
    'amnistie',
    'droits politiques',
    'ne jamais inventer d\'heure',
  ]) {
    assert.ok(sys.includes(token), `Règle attendue absente : ${token}`);
  }
});
