import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFRICA_AI_ANTI_HALLUCINATION_RULE,
  AFRICA_AI_FIRST_OPEN_WELCOME,
  AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG,
  AFRICA_AI_OFFICIAL_IDENTITY,
  AFRICA_AI_OFFICIAL_MODULES_LIST,
  AFRICA_AI_OFFICIAL_WELCOME,
  buildAfricaAiChatConfig,
  buildAfricaAiChatConfigForMessage,
  buildAfricaAiGreetingFallback,
  buildAfricaAiIdentityFallback,
  buildAfricaAiSystemInstruction,
  cleanAiPlainTextResponse,
  determineAfricaAiResponseFormat,
  getReturningAfricaAiWelcome,
  isBiographyOrEntityQuery,
  isExplicitLiveNewsQuery,
  isGreetingOrSmallTalkQuery,
  isIdentityOrPlatformQuery,
  isPresentationRequestQuery,
  isPureDateQuery,
  isSearchQuotaOrUnavailableError,
  sanitizeAfricaAiInternalContext,
  formatAfricaAiInternalContextBlock,
  shouldEnableGoogleSearch,
} from '../src/utils/africaAiHelpers.ts';
import { detectAfricaAiDomain } from '../src/utils/africaAiDomains.ts';
import {
  collectAfricaAiInternalContext,
  collectAfricaAiModuleStatuses,
  createResetAfricaAiMessages,
  getAfricaAiChatStorageKey,
  NEWS_CACHE_STORAGE_KEY,
  buildDefaultServerInternalContext,
  mergeAfricaAiInternalContext,
  resolveInitialAfricaAiMessages,
  sanitizeChatHistoryForApi,
} from '../src/utils/africaAiContext.ts';
import { buildBusinessAssistantPrompt } from '../src/utils/businessHelpers.ts';
import { BUSINESS_LISTINGS_STORAGE_KEY } from '../src/utils/businessHelpers.ts';
import { OFFICIAL_MODULES } from '../src/utils/ecosystem.ts';

test('1. Économise le quota : désactive Google Search pour salutations, identité, modules, date, traductions et questions générales', () => {
  assert.equal(shouldEnableGoogleSearch('Bonjour, moi c’est Amine et vous ?'), false);
  assert.equal(shouldEnableGoogleSearch('Présente-toi à moi.'), false);
  assert.equal(shouldEnableGoogleSearch('Quels sont les 12 modules d’AFRINEXIA ?'), false);
  assert.equal(shouldEnableGoogleSearch('Quelle est la date d’aujourd’hui ?'), false);
  assert.equal(shouldEnableGoogleSearch('Quel jour sommes-nous aujourd’hui ?'), false);
  assert.equal(shouldEnableGoogleSearch('Comment dit-on bonjour en Lingala ?'), false);
  assert.equal(shouldEnableGoogleSearch('Traduis fidèlement ce texte en français : Hello world.'), false);
  assert.equal(shouldEnableGoogleSearch('Rédige un CV professionnel en français'), false);
  assert.equal(shouldEnableGoogleSearch('Comment calculer ma marge commerciale ?'), false);
  assert.equal(shouldEnableGoogleSearch('Quel numéro de module correspond aux actualités et au paiement ?'), false);

  assert.equal(isGreetingOrSmallTalkQuery('Bonjour, moi c’est Amine et vous ?'), true);
  assert.equal(isPureDateQuery('Quelle est la date d’aujourd’hui ?'), true);
});

test('2. Active Google Search pour le raccourci Recherche, les personnalités (Succès Masra), 2025-2026 ou les actualités', () => {
  assert.equal(shouldEnableGoogleSearch('Prix du manioc à Brazzaville', true), true);
  assert.equal(shouldEnableGoogleSearch('Tu connais Succès Masra ?'), true);
  assert.equal(shouldEnableGoogleSearch('Quelles sont les dernières actualités au Congo ?'), true);
  assert.equal(shouldEnableGoogleSearch('Actualité économique en Afrique centrale cette semaine'), true);
  assert.equal(shouldEnableGoogleSearch('Recherche des informations vérifiées uniquement en Français sur : CEMAC'), true);
  assert.equal(shouldEnableGoogleSearch('Quel est le taux de change du dollar aujourd’hui ?'), true);
  assert.equal(shouldEnableGoogleSearch('Biographie d’une personnalité africaine en 2025-2026'), true);
  assert.equal(shouldEnableGoogleSearch('Qui est le ministre actuel des finances ?'), true);
});

test('3. systemInstruction intègre exactement les 12 modules officiels avec statuts réels et protège les droits Admin', () => {
  const publicInstruction = buildAfricaAiSystemInstruction({
    userCategory: 'Particulier',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: false,
    moduleStatuses: {
      'africa-pay': 'en-preparation',
      'africa-connect': 'en-test',
    },
  });
  assert.ok(publicInstruction.includes(AFRICA_AI_OFFICIAL_WELCOME));
  assert.ok(publicInstruction.includes('12. AFRI MANAGEMENT — Administration, gestion et gouvernance.'));
  assert.ok(publicInstruction.includes('accès strictement réservé'));
  assert.ok(publicInstruction.includes("n'accorde ni n'exécute jamais de droits administrateur") || publicInstruction.includes('n’accorde ni n’exécute jamais de droits administrateur'));
  assert.equal(publicInstruction.includes('Afrinexia2026'), false);

  const instruction = buildAfricaAiSystemInstruction({
    userCategory: 'Administrateur',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: true,
  });

  const expectedModules = [
    '- 01. AFRI IA (Intelligence artificielle et assistance écrite)',
    '- 02. AFRI VOICE (Voix et langues)',
    '- 03. AFRI CALL (Appels & Relais)',
    '- 04. AFRI BUSINESS (Commerce, entreprises et opportunités)',
    '- 05. AFRI PAY (Paiements et services financiers numériques)',
    '- 06. AFRI CULTURE (Cultures, traditions et patrimoine)',
    '- 07. AFRI NEWS (Actualités et informations)',
    '- 08. AFRI MAP (Cartes, localisation et services géographiques)',
    '- 09. AFRI LEARN (Éducation, formation et apprentissage)',
    '- 10. AFRI COMMUNITY (Communauté, publications et échanges)',
    '- 11. AFRI CONNECT (Connexions, réseaux et opportunités)',
    '- 12. AFRI MANAGEMENT (Administration & Pilotage)',
  ];

  for (const modLine of expectedModules) {
    assert.ok(instruction.includes(modLine), `Manque dans systemInstruction : ${modLine}`);
  }
  assert.ok(instruction.includes(AFRICA_AI_OFFICIAL_MODULES_LIST));
  assert.ok(instruction.includes("01. AFRI IA gère l'intelligence artificielle et l'assistance écrite"));
  assert.ok(instruction.includes('02. AFRI VOICE gère la voix et les langues'));
  assert.ok(instruction.includes('100 % en français professionnel'));
  assert.ok(instruction.includes("N'utilise JAMAIS de symboles ** ou *"));
  assert.ok(instruction.includes('AFRINEXIA'));
  assert.equal(instruction.includes('AFRICA ASSISTANT'), false);
});

test('4. systemInstruction et détection d’erreur quota intègrent le message honnête vers 07. AFRI NEWS uniquement pour les dépêches', () => {
  const instructionWithSearch = buildAfricaAiSystemInstruction({
    userCategory: 'Entrepreneur',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: true,
  });
  assert.ok(instructionWithSearch.includes(AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG));
  assert.ok(instructionWithSearch.includes('07. AFRI NEWS'));

  assert.equal(isSearchQuotaOrUnavailableError(new Error('429 RESOURCE_EXHAUSTED')), true);
  assert.equal(isSearchQuotaOrUnavailableError(new Error('Google Search grounding quota exceeded')), true);
  assert.equal(isSearchQuotaOrUnavailableError(new Error('503 Service Unavailable')), true);
  assert.equal(isSearchQuotaOrUnavailableError(new Error('400 INVALID_ARGUMENT')), false);
});

test('5. cleanAiPlainTextResponse supprime les astérisques (** et *) et convertit les puces en tirets', () => {
  const input = [
    '**Modules principaux :**',
    '* **01. AFRI IA** : *intelligence artificielle* et assistance écrite.',
    '  * **02. AFRI VOICE** : voix et langues.',
    '- Calcul simple : 2 * 3 = 6',
  ].join('\n');

  const expected = [
    'Modules principaux :',
    '- 01. AFRI IA : intelligence artificielle et assistance écrite.',
    '  - 02. AFRI VOICE : voix et langues.',
    '- Calcul simple : 2 * 3 = 6',
  ].join('\n');

  assert.equal(cleanAiPlainTextResponse(input), expected);
  assert.equal(cleanAiPlainTextResponse('**Titre** sans *étoile*'), 'Titre sans étoile');
});

test('6. Règles centrales AFRI IA : classification officielle en 5 niveaux, zéro invention, vocabulaire interdit brouillon et fidélité des traductions', () => {
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /N’utilise jamais le mot « brouillon »/);
  assert.equal(AFRICA_AI_ANTI_HALLUCINATION_RULE.includes('Brouillon IA'), false);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /1\. Confirmé par une source officielle/);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /2\. Corroboré par plusieurs sources fiables/);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /3\. Rapporté par un média/);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /4\. Non confirmé/);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /5\. Information contradictoire/);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /04\. AFRI BUSINESS/);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /02\. AFRI VOICE/);
  assert.match(AFRICA_AI_ANTI_HALLUCINATION_RULE, /05\. AFRI PAY/);
  assert.equal(AFRICA_AI_ANTI_HALLUCINATION_RULE.includes('Afrinexia2026'), false);

  const visitorSys = buildAfricaAiSystemInstruction({
    userCategory: 'Particulier',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: false,
  });
  assert.ok(visitorSys.includes(AFRICA_AI_ANTI_HALLUCINATION_RULE));
  assert.equal(visitorSys.includes('Brouillon IA'), false);
  assert.match(visitorSys, /Fidélité absolue/);
  assert.match(visitorSys, /Traduction littérale vs naturelle/);

  const bizPrompt = buildBusinessAssistantPrompt('whatsapp_ad', {
    offerTitle: 'Jus de fruits',
    quantity: 10,
    priceText: '5 000 FCFA',
    district: 'Poto-Poto',
  });
  assert.ok(bizPrompt.includes(AFRICA_AI_ANTI_HALLUCINATION_RULE));
});

test('7. Règle universelle de mise à jour, sources/dates/liens et identité officielle AFRI IA', () => {
  const visitorSys = buildAfricaAiSystemInstruction({
    userCategory: 'Entrepreneur',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: true,
  });

  assert.match(visitorSys, /Règle universelle de mise à jour/);
  assert.match(visitorSys, /Dernière mise à jour \/ Référence/);
  assert.match(visitorSys, /Sources et dates/);
  assert.match(visitorSys, /Pas de figement/);
  assert.match(visitorSys, /Ndolom Amine \(Amine DaDa\)/);
  assert.match(visitorSys, /Android/);
  assert.match(visitorSys, /Traduction directe :/);
  assert.match(visitorSys, /Guide de prononciation \(Phonétique simple\) :/);
  assert.match(visitorSys, /Neutralité :/);
  assert.match(visitorSys, /Confidentialité :/);
});

test('8. buildAfricaAiChatConfig et buildAfricaAiChatConfigForMessage activent Google Search uniquement si pertinent', () => {
  const sys = buildAfricaAiSystemInstruction({
    userCategory: 'Particulier',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: true,
  });
  const config = buildAfricaAiChatConfig(sys);
  assert.deepEqual(config.tools, [{ googleSearch: {} }]);
  assert.equal(config.temperature, 0.2);

  const greetingCfg = buildAfricaAiChatConfigForMessage(sys, false);
  assert.equal(greetingCfg.tools, undefined);
  assert.equal(greetingCfg.temperature, 0.2);

  const newsCfg = buildAfricaAiChatConfigForMessage(sys, true);
  assert.deepEqual(newsCfg.tools, [{ googleSearch: {} }]);
});

test('9. Injection en arrière-plan des articles AFRI NEWS, entreprises AFRI BUSINESS et statuts réels des 12 modules', () => {
  const store = new Map();
  store.set(
    NEWS_CACHE_STORAGE_KEY,
    JSON.stringify([
      {
        id: 'news-live-1',
        title: 'Ouverture du forum numérique de Brazzaville',
        category: 'Congo',
        source: 'Vox Congo',
        publishedAt: '23 décembre 2026',
        summary: 'Des PME locales présentent leurs services numériques.',
        content: 'Contenu complet du forum.',
      },
      {
        id: 'news-deleted-1',
        title: 'Article supprimé par modération',
        category: 'Congo',
        source: 'Test',
        publishedAt: '23 décembre 2026',
        summary: 'Ne doit pas apparaître.',
        content: '',
      },
    ])
  );
  store.set('aa_news_deleted_ids_v1', JSON.stringify(['news-deleted-1']));
  store.set(
    BUSINESS_LISTINGS_STORAGE_KEY,
    JSON.stringify([
      {
        id: 'biz-local-99',
        name: 'Boulangerie Moungali Express',
        category: 'Alimentation & Gros',
        district: 'Moungali',
        city: 'Brazzaville',
        description: 'Pain frais et viennoiseries chaque matin.',
        priceLabel: 'Lot 10 pains',
        priceFcfa: 2500,
        verified: false,
        isUserAdded: true,
        phone: '+242 06 111 22 33',
        products: [{ name: 'Lot de 10 baguettes', priceFcfa: 2500 }],
      },
    ])
  );
  store.set(
    'aa_module_status_overrides_v1',
    JSON.stringify({ 'africa-connect': 'disponible' })
  );

  const mockStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, val) => store.set(key, val),
    removeItem: (key) => store.delete(key),
  };

  const collected = collectAfricaAiInternalContext(mockStorage);
  const statuses = collectAfricaAiModuleStatuses(mockStorage);
  assert.equal(statuses['africa-connect'], 'disponible');
  assert.equal(statuses['africa-pay'], 'en-preparation');

  assert.ok(collected.newsArticles.some((a) => a.title.includes('forum numérique de Brazzaville')));
  assert.equal(
    collected.newsArticles.some((a) => a.title.includes('Article supprimé')),
    false
  );
  const customBiz = collected.businesses.find((b) => b.name === 'Boulangerie Moungali Express');
  assert.ok(customBiz);
  assert.equal(customBiz.originBadge, 'Ajouté par utilisateur');
  assert.equal(customBiz.priceFcfa, 2500);

  const sys = buildAfricaAiSystemInstruction({
    userCategory: 'Particulier',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: false,
    internalContext: collected,
    moduleStatuses: statuses,
  });

  assert.ok(sys.includes('Ouverture du forum numérique de Brazzaville'));
  assert.ok(sys.includes('Boulangerie Moungali Express [Ajouté par utilisateur]'));
  assert.ok(sys.includes('11. AFRI CONNECT — Connexion et services. [Statut plateforme : Disponible]'));
  assert.ok(sys.includes('5. AFRI PAY — Paiements. [Statut plateforme : En préparation]'));

  assert.equal(OFFICIAL_MODULES.length, 12);
  assert.deepEqual(
    OFFICIAL_MODULES.map((m) => `${String(m.order).padStart(2, '0')} ${m.name}`),
    [
      '01 AFRI IA',
      '02 AFRI VOICE',
      '03 AFRI CALL',
      '04 AFRI BUSINESS',
      '05 AFRI PAY',
      '06 AFRI CULTURE',
      '07 AFRI NEWS',
      '08 AFRI MAP',
      '09 AFRI LEARN',
      '10 AFRI COMMUNITY',
      '11 AFRI CONNECT',
      '12 AFRI MANAGEMENT',
    ]
  );
});

test('10. Isolation des conversations par utilisateur et filtrage propre du contexte multi-tours', () => {
  const keyAmine = getAfricaAiChatStorageKey('Amine DaDa', 'Entrepreneur');
  const keyVisiteur = getAfricaAiChatStorageKey('Visiteur AFRINEXIA', 'Particulier');
  assert.notEqual(keyAmine, keyVisiteur);

  const cleanedHistory = sanitizeChatHistoryForApi(
    [
      { id: 'welcome-1', role: 'model', text: AFRICA_AI_OFFICIAL_WELCOME },
      { id: 'u-1', role: 'user', text: 'Parle-moi de Brazzaville.' },
      { id: 'm-1', role: 'model', text: 'Brazzaville compte 9 arrondissements.' },
      { id: 'm-offline', role: 'model', text: 'Vous êtes actuellement hors-ligne. ...' },
      { id: 'u-2', role: 'user', text: 'Quels sont les plus grands quartiers ?' },
    ],
    12
  );

  assert.equal(cleanedHistory.length, 3);
  assert.equal(cleanedHistory[0].text, 'Parle-moi de Brazzaville.');
  assert.equal(cleanedHistory[2].text, 'Quels sont les plus grands quartiers ?');

  const sanitized = sanitizeAfricaAiInternalContext({
    newsArticles: [
      {
        title: '**Titre**\navec retour ligne',
        category: 'Congo',
        source: 'Vox',
        publishedAt: '23 décembre 2026',
        summary: '*Résumé* propre',
      },
    ],
    businesses: [],
  });
  assert.equal(sanitized.newsArticles[0].title, 'Titre avec retour ligne');
  const fallback = buildDefaultServerInternalContext();
  const merged = mergeAfricaAiInternalContext({ newsArticles: [], businesses: [] }, fallback);
  assert.ok(formatAfricaAiInternalContextBlock(merged).includes('Articles récents chargés dans AFRI NEWS'));
});

test('11. Identité AFRI IA indépendante de 07. AFRI NEWS et liste exacte des 12 modules dans le repli structuré', () => {
  assert.equal(isIdentityOrPlatformQuery('Qui es-tu ?'), true);
  assert.equal(isIdentityOrPlatformQuery('Présente-toi à moi.'), true);
  assert.equal(isIdentityOrPlatformQuery('Quels sont les 12 modules d’AFRINEXIA ?'), true);
  assert.equal(isIdentityOrPlatformQuery('Quelles sont les dernières actualités au Congo ?'), false);

  assert.equal(isExplicitLiveNewsQuery('Quelles sont les dernières actualités au Congo ?'), true);
  assert.equal(isExplicitLiveNewsQuery('Donne-moi les dépêches en direct'), true);
  assert.equal(isExplicitLiveNewsQuery('Bonjour, moi c’est Amine et vous ?'), false);
  assert.equal(isExplicitLiveNewsQuery('Présente-toi à moi.'), false);
  assert.equal(isExplicitLiveNewsQuery('Comment dit-on bonjour en Lingala ?'), false);
  assert.equal(isExplicitLiveNewsQuery('Quelle est la date d’aujourd’hui ?'), false);

  const publicFallback = buildAfricaAiIdentityFallback('Particulier', {
    'africa-connect': 'disponible',
    'africa-pay': 'en-preparation',
  });
  assert.ok(publicFallback.includes(AFRICA_AI_OFFICIAL_WELCOME));
  assert.ok(publicFallback.includes('1. AFRI IA'));
  assert.ok(publicFallback.includes('11. AFRI CONNECT — Connexion et services. [Statut plateforme : Disponible]'));
  assert.ok(publicFallback.includes('12. AFRI MANAGEMENT — Administration, gestion et gouvernance.'));
  assert.ok(publicFallback.includes('accès strictement réservé'));
  assert.equal(publicFallback.includes("Je n'ai pas accès aux dépêches"), false);
  assert.equal(publicFallback.includes('brouillon'), false);
});

test('12. Première ouverture vs deuxième ouverture : présentation brève puis salutation naturelle concise sans répétition', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };

  // 1re ouverture : présentation brève avec identité officielle, sans prénom répété ni proposition d'aide systématique
  const open1 = resolveInitialAfricaAiMessages(mockStorage, 'Amine', 'Particulier', false);
  assert.equal(open1.isFirstOpening, true);
  assert.equal(open1.openCount, 1);
  assert.equal(open1.messages.length, 1);
  assert.equal(open1.messages[0].text, AFRICA_AI_FIRST_OPEN_WELCOME);
  assert.ok(open1.messages[0].text.includes(AFRICA_AI_OFFICIAL_IDENTITY));
  assert.equal(open1.messages[0].text.includes('Amine'), false);
  assert.equal(open1.messages[0].text.includes('Comment puis-je vous aider'), false);
  assert.equal(open1.messages[0].text.includes('Je vous accompagne dans vos recherches'), false);

  // Simuler l'enregistrement de la bulle initiale seule (aucun message utilisateur envoyé)
  store.set(getAfricaAiChatStorageKey('Amine', 'Particulier'), JSON.stringify(open1.messages));

  // 2e ouverture sans conversation active : salutation naturelle concise sans répéter la présentation
  const open2 = resolveInitialAfricaAiMessages(mockStorage, 'Amine', 'Particulier', false);
  assert.equal(open2.isFirstOpening, false);
  assert.equal(open2.openCount, 2);
  assert.equal(open2.messages[0].text, getReturningAfricaAiWelcome(2));
  assert.equal(open2.messages[0].text.includes('Je vous accompagne'), false);
  assert.equal(open2.messages[0].text.includes('Amine'), false);
  assert.equal(open2.messages[0].text.includes('Comment puis-je vous aider'), false);

  // 3e ouverture avec conversation réelle existante : l'historique utilisateur est préservé
  const activeHistory = [
    ...open2.messages,
    { id: 'u-1', role: 'user', text: 'Quel est le tarif du manioc ?', timestamp: '10:00' },
  ];
  store.set(getAfricaAiChatStorageKey('Amine', 'Particulier'), JSON.stringify(activeHistory));
  const open3 = resolveInitialAfricaAiMessages(mockStorage, 'Amine', 'Particulier', false);
  assert.equal(open3.messages.length, 2);
  assert.equal(open3.messages[1].text, 'Quel est le tarif du manioc ?');

  // Réinitialisation (Effacer) : salutation concise de retour sans répéter la présentation complète
  const resetMsgs = createResetAfricaAiMessages(mockStorage, 'Amine', 'Particulier');
  assert.equal(resetMsgs.length, 1);
  assert.equal(resetMsgs[0].text.includes('Je vous accompagne'), false);
  assert.equal(resetMsgs[0].text.includes('Amine'), false);
});

test('13. Salutations successives : détection propre, zéro recherche Google et variation sans répétition', () => {
  for (const greet of ['Bonjour', 'Salut', 'Coucou', 'Rebonjour', 'Bonsoir']) {
    assert.equal(isGreetingOrSmallTalkQuery(greet), true);
    assert.equal(isIdentityOrPlatformQuery(greet), false);
    assert.equal(shouldEnableGoogleSearch(greet), false);
  }

  const g1 = buildAfricaAiGreetingFallback([]);
  const g2 = buildAfricaAiGreetingFallback([
    { role: 'user', text: 'Bonjour' },
    { role: 'model', text: g1 },
  ]);
  const g3 = buildAfricaAiGreetingFallback([
    { role: 'user', text: 'Bonjour' },
    { role: 'model', text: g1 },
    { role: 'user', text: 'Salut' },
    { role: 'model', text: g2 },
  ]);
  assert.notEqual(g1, g2);
  assert.notEqual(g2, g3);
  assert.equal(g1.includes('Comment puis-je vous aider'), false);
  assert.equal(g2.includes('Comment puis-je vous aider'), false);
});

test('14. Demande explicite de présentation d’AFRI IA et liste officielle des 12 modules', () => {
  assert.equal(isPresentationRequestQuery('Présente-toi'), true);
  assert.equal(isPresentationRequestQuery('Qui es-tu ?'), true);
  assert.equal(isPresentationRequestQuery('Présente AFRI IA'), true);
  assert.equal(isPresentationRequestQuery('Bonjour'), false);

  assert.equal(isIdentityOrPlatformQuery('Donne la liste officielle des 12 modules'), true);
  assert.equal(shouldEnableGoogleSearch('Donne la liste officielle des 12 modules'), false);
  assert.equal(shouldEnableGoogleSearch('Présente-toi'), false);

  const sys = buildAfricaAiSystemInstruction({
    userCategory: 'Particulier',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: false,
  });
  assert.ok(sys.includes(AFRICA_AI_OFFICIAL_IDENTITY));
  assert.match(sys, /ne répète jamais systématiquement le prénom/i);
  assert.match(sys, /ne termine JAMAIS systématiquement tes réponses par une proposition d'aide/i);
  assert.match(sys, /Ne déclare JAMAIS automatiquement que tous les modules sont « En test »/);
});

test('15. Demande des statuts réels des modules : données réelles de la plateforme et accès réservé AFRI MANAGEMENT', () => {
  assert.equal(isIdentityOrPlatformQuery('Quels sont les statuts réels des modules ?'), true);
  assert.equal(shouldEnableGoogleSearch('Quels sont les statuts réels des modules ?'), false);

  const realStatuses = collectAfricaAiModuleStatuses(null);
  assert.equal(realStatuses['africa-ai'], 'disponible');
  assert.equal(realStatuses['africa-pay'], 'en-preparation');
  assert.equal(realStatuses['africa-connect'], 'en-test');
  assert.equal(realStatuses['africa-management'], 'disponible');

  const sys = buildAfricaAiSystemInstruction({
    userCategory: 'Particulier',
    todayDateContext: 'mercredi 23 décembre 2026',
    redactionLang: 'Français',
    ecoMode: false,
    useSearch: false,
    moduleStatuses: realStatuses,
  });
  assert.ok(sys.includes('8 Disponible(s), 1 En test, 3 En préparation'));
  assert.ok(sys.includes('11. AFRI CONNECT — Connexion et services. [Statut plateforme : En test]'));
  assert.ok(sys.includes('5. AFRI PAY — Paiements. [Statut plateforme : En préparation]'));
  assert.ok(sys.includes('12. AFRI MANAGEMENT — Administration, gestion et gouvernance. [Statut plateforme : Disponible · accès strictement réservé à l\'administration]'));
});

test('16. Adaptation automatique entre Format Naturel & Culturel (par défaut) et Format Analyse & Vérification', () => {
  const proverbQuery = 'Tu connais un proverbe en lingala sur la patience ?';
  assert.equal(shouldEnableGoogleSearch(proverbQuery), false);
  assert.equal(isBiographyOrEntityQuery(proverbQuery), false);

  const cultureDomain = detectAfricaAiDomain(proverbQuery);
  assert.equal(cultureDomain.domain.id, 'culture_langues');
  assert.equal(cultureDomain.domain.label, 'Culture, patrimoine et langues africaines');
  assert.equal(cultureDomain.domain.requiresEpistemicSplit, false);

  const naturalFormat = determineAfricaAiResponseFormat(proverbQuery, {
    useSearch: false,
    isChronologicalResearch: false,
    isBiography: false,
    isExplicitLiveNews: false,
    detectedDomain: cultureDomain,
  });
  assert.equal(naturalFormat, 'naturel_culturel');

  const naturalSys = buildAfricaAiSystemInstruction({
    userCategory: 'Particulier',
    todayDateContext: 'mercredi 30 décembre 2026',
    redactionLang: 'Français',
    ecoMode: true,
    useSearch: false,
    detectedDomain: cultureDomain,
    responseFormat: naturalFormat,
  });
  assert.match(naturalSys, /1\. FORMAT NATUREL & CULTUREL/);
  assert.match(naturalSys, /Origine culturelle ou linguistique/);
  assert.match(naturalSys, /MODE ECO-DATA \(FORMAT NATUREL & CULTUREL\)/);
  assert.equal(naturalSys.includes("6. Événements importants jusqu'en 2026"), false);

  const newsQuery = 'Quels sont les derniers chiffres officiels de l’inflation au Congo en 2026 ?';
  const newsDomain = detectAfricaAiDomain(newsQuery);
  const analysisFormat = determineAfricaAiResponseFormat(newsQuery, {
    useSearch: true,
    isChronologicalResearch: true,
    detectedDomain: newsDomain,
  });
  assert.equal(analysisFormat, 'analyse_verification');

  const analysisSys = buildAfricaAiSystemInstruction({
    userCategory: 'Entrepreneur',
    todayDateContext: 'mercredi 30 décembre 2026',
    redactionLang: 'Français',
    ecoMode: true,
    useSearch: true,
    isChronologicalResearch: true,
    detectedDomain: newsDomain,
    responseFormat: analysisFormat,
  });
  assert.match(analysisSys, /2\. FORMAT ANALYSE & VÉRIFICATION/);
  assert.match(analysisSys, /7\. Situation actuelle à la date de vérification/);
  assert.match(analysisSys, /8\. Sources précises et liens/);
  assert.match(analysisSys, /9\. Date de vérification/);
});
