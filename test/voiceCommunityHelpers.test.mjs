import test from 'node:test';
import assert from 'node:assert/strict';
import { CENTRAL_LANGUAGE_CATALOG } from '../src/utils/ecosystem.ts';
import { VOICE_FICHES_DATA } from '../src/utils/voiceZonesData.ts';
import {
  DEFAULT_VERIFIED_LANGUAGE_IDS,
  LANG_SUGGESTIONS_STORAGE_KEY,
  approveLanguageSuggestion,
  approveLanguageSuggestionGroup,
  getEffectiveLanguageVerificationStatus,
  getEffectiveOfflineSamplePhrases,
  getEffectiveZoneExpressions,
  hideLanguageFromCatalog,
  ignoreLanguageSuggestion,
  ignoreLanguageSuggestionGroup,
  loadHiddenLanguageIds,
  loadLanguageSuggestions,
  loadPendingLanguageSuggestions,
  markLanguageSuggestionInReviewGroup,
  rejectLanguageSuggestionGroup,
  restoreLanguageToCatalog,
  saveAdminLanguageEdit,
  setLanguageVerificationStatus,
  submitLanguageSuggestion,
} from '../src/utils/voiceCommunityHelpers.ts';
import {
  buildLocalFallbackSuggestionReview,
  checkSuggestionBlockStatus,
  classifySuggestionDiagnostic,
  formatTwoSimpleFrenchSentences,
  groupAndFilterPendingSuggestions,
} from '../src/utils/voiceSuggestionReview.ts';

function createMemoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
  };
}

test('1. Statuts par défaut : exactement les 9 langues contrôlées en Vert (Vérifié) et les autres en Ambre (Base IA)', () => {
  assert.deepEqual(
    [...DEFAULT_VERIFIED_LANGUAGE_IDS],
    ['fra', 'eng', 'por', 'esp', 'arb', 'lin-bz', 'mkw', 'swh', 'shu']
  );

  const storage = createMemoryStorage();
  const verifiedCanonicals = CENTRAL_LANGUAGE_CATALOG.filter(
    (l) => getEffectiveLanguageVerificationStatus(l.id, storage) === 'verified'
  ).map((l) => l.canonicalName);

  assert.deepEqual(verifiedCanonicals.sort(), [
    'Anglais',
    'Arabe',
    'Arabe tchadien',
    'Espagnol',
    'Français',
    'Kituba (Munukutuba)',
    'Lingala de Brazzaville',
    'Portugais',
    'Swahili',
  ]);

  assert.equal(getEffectiveLanguageVerificationStatus('lin', storage), 'ai_draft');
  assert.equal(getEffectiveLanguageVerificationStatus('sba', storage), 'ai_draft');
  assert.equal(getEffectiveLanguageVerificationStatus('bam', storage), 'ai_draft');

  const added25Ids = [
    'ful', 'mos', 'dyu', 'bib', 'snk', 'taq', 'ses', 'mey', 'ewe', 'kbp',
    'aka', 'ibo', 'pov', 'kea', 'cri', 'crs', 'mfe', 'tig', 'sid', 'wal',
    'toi', 'kck', 'nmq', 'ndc', 'seh',
  ];
  for (const id of added25Ids) {
    assert.equal(
      getEffectiveLanguageVerificationStatus(id, storage),
      'ai_draft',
      `${id} doit avoir le badge Ambre (Base IA · À affiner) par défaut`
    );
  }

  const aiDraftCount = CENTRAL_LANGUAGE_CATALOG.filter(
    (l) => getEffectiveLanguageVerificationStatus(l.id, storage) === 'ai_draft'
  ).length;
  assert.equal(aiDraftCount, 56);
});

test('2. Soumission dans afrinexia_lang_suggestions puis approbation dans Module 12 met à jour le lexique et passe le badge en Vérifié', () => {
  const storage = createMemoryStorage();

  const submitRes = submitLanguageSuggestion(storage, {
    langId: 'sba',
    langName: 'Sara (Ngambay)',
    phraseKey: 'salutation',
    phraseContext: 'Salutation',
    currentExpression: 'Lale / I bi kɔɔ ?',
    currentPhonetic: 'La-lé, i bi kô ?',
    suggestedExpression: 'Lale, i bi kɔɔ ngambay ?',
    suggestedPhonetic: 'La-lé, i bi kô ngam-baï ?',
    speakerCity: 'Moundou',
  });

  assert.equal(submitRes.ok, true);
  assert.ok(submitRes.item);

  const rawSaved = storage.getItem(LANG_SUGGESTIONS_STORAGE_KEY);
  assert.ok(rawSaved);
  assert.equal(loadPendingLanguageSuggestions(storage).length, 1);

  const approved = approveLanguageSuggestion(storage, submitRes.item.id);
  assert.equal(approved.ok, true);
  assert.equal(loadPendingLanguageSuggestions(storage).length, 0);

  // Le badge de Sara (Ngambay) est passé au vert
  assert.equal(getEffectiveLanguageVerificationStatus('sba', storage), 'verified');

  // La phrase et sa phonétique ont été mises à jour dans le lexique AFRI VOICE
  const phrases = getEffectiveOfflineSamplePhrases('sba', storage);
  assert.equal(phrases[0].local, 'Lale, i bi kɔɔ ngambay ?');
  assert.equal(phrases[0].phonetic, 'La-lé, i bi kô ngam-baï ?');
});

test('3. Ignorer une suggestion la retire de la file en attente sans modifier le lexique ni passer le badge en Vérifié', () => {
  const storage = createMemoryStorage();

  const submitRes = submitLanguageSuggestion(storage, {
    langId: 'wol',
    langName: 'Wolof',
    phraseKey: 'prix',
    phraseContext: 'Prix',
    currentExpression: 'Lii ñaata lay jar ?',
    currentPhonetic: 'Lî gnâ-ta la ?',
    suggestedExpression: 'Expression test',
    suggestedPhonetic: 'Ex-pré-sion',
    speakerCity: 'Dakar',
  });
  assert.equal(submitRes.ok, true);
  assert.ok(submitRes.item);

  ignoreLanguageSuggestion(storage, submitRes.item.id);
  assert.equal(loadPendingLanguageSuggestions(storage).length, 0);
  assert.equal(loadLanguageSuggestions(storage)[0].status, 'ignored');
  assert.equal(getEffectiveLanguageVerificationStatus('wol', storage), 'ai_draft');
  assert.equal(getEffectiveOfflineSamplePhrases('wol', storage)[3].local, 'Lii ñaata lay jar ?');
});

test('4. Synchronisation bidirectionnelle : une suggestion soumise depuis Fiche Pays & Zones puis approuvée met à jour Fiche Pays & Zones ET Lexique hors-ligne', () => {
  const storage = createMemoryStorage();
  const tchadFiche = VOICE_FICHES_DATA.find((f) => f.fiche_id === 11);
  assert.ok(tchadFiche);
  const baseSaraExpr = tchadFiche.expressions.sba;
  assert.ok(baseSaraExpr);

  const submitRes = submitLanguageSuggestion(storage, {
    langId: 'sba',
    langName: 'Sara (Ngambay)',
    phraseKey: 'accueil',
    phraseContext: 'Accueil',
    currentExpression: baseSaraExpr.usages.accueil,
    currentPhonetic: baseSaraExpr.phonetics.accueil || '',
    suggestedExpression: 'Lale, m-a dɔɔ i ɓa to ?',
    suggestedPhonetic: 'La-lé, m-a dô i ba to ?',
    speakerCity: 'Sarh',
  });
  assert.equal(submitRes.ok, true);
  assert.ok(submitRes.item);

  const approved = approveLanguageSuggestion(storage, submitRes.item.id);
  assert.equal(approved.ok, true);

  // 1) Fiche Pays & Zones reflète la phrase approuvée
  const updatedZoneExpr = getEffectiveZoneExpressions('sba', baseSaraExpr, storage);
  assert.equal(updatedZoneExpr.usages.accueil, 'Lale, m-a dɔɔ i ɓa to ?');
  assert.equal(updatedZoneExpr.phonetics.accueil, 'La-lé, m-a dô i ba to ?');

  // 2) Lexique hors-ligne reflète exactement la même phrase approuvée
  const updatedOffline = getEffectiveOfflineSamplePhrases('sba', storage);
  assert.equal(updatedOffline[2].context, 'Accueil');
  assert.equal(updatedOffline[2].local, 'Lale, m-a dɔɔ i ɓa to ?');
  assert.equal(updatedOffline[2].phonetic, 'La-lé, m-a dô i ba to ?');
});

test('5. Pré-filtrage intelligent AFRI IA : blocage textes vides, caractères aléatoires, URL, propos offensants et préservation des écritures non-latines', () => {
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: '   ', speakerCity: 'Brazzaville' }),
    { blocked: true, reason: 'empty' }
  );
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: 'Visitez https://promo-spam.com', speakerCity: 'Brazzaville' }),
    { blocked: true, reason: 'url' }
  );
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: 'asdfghjkl xkjqzwpt', speakerCity: 'Brazzaville' }),
    { blocked: true, reason: 'gibberish' }
  );
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: 'aaaaaa bbbbbb', speakerCity: 'Dakar' }),
    { blocked: true, reason: 'gibberish' }
  );
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: 'Tu es un connard', speakerCity: 'Brazzaville' }),
    { blocked: true, reason: 'offensive' }
  );

  // Ne bloque PAS les écritures valides (arabe, amharique, lingala, wolof)
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: 'السلام عليكم كيف حالك', speakerCity: 'N’Djaména' }),
    { blocked: false }
  );
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: 'ሰላም እንዴት ነህ', speakerCity: 'Addis-Abeba' }),
    { blocked: false }
  );
  assert.deepEqual(
    checkSuggestionBlockStatus({ suggestedExpression: 'Salaam aleekum, nanga def ?', speakerCity: 'Dakar' }),
    { blocked: false }
  );
});

test('6. Regroupement par consensus (★ Confirmé par 3 utilisateurs), badges diagnostic et approbation/rejet de groupe', () => {
  const storage = createMemoryStorage();
  const baseItems = [
    {
      id: 'spam-1',
      langId: 'lin-bz',
      langName: 'Lingala de Brazzaville',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Mbote, sango nini ?',
      currentPhonetic: 'Mbo-té, san-go ni-ni ?',
      suggestedExpression: 'https://bit.ly/spam-promo',
      suggestedPhonetic: '',
      speakerCity: 'Brazzaville',
      status: 'pending',
      createdAt: '2026-12-18 10:00',
    },
    {
      id: 'gib-1',
      langId: 'lin-bz',
      langName: 'Lingala de Brazzaville',
      phraseKey: 'prix',
      phraseContext: 'Prix',
      currentExpression: 'Talo boni ?',
      currentPhonetic: 'Ta-lo bo-ni ?',
      suggestedExpression: 'qwertyuiop xkjqz',
      suggestedPhonetic: '',
      speakerCity: 'Brazzaville',
      status: 'pending',
      createdAt: '2026-12-18 10:02',
    },
    {
      id: 'cons-1',
      langId: 'lin-bz',
      langName: 'Lingala de Brazzaville',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Mbote, sango nini ?',
      currentPhonetic: 'Mbo-té, san-go ni-ni ?',
      suggestedExpression: 'Mbote ndeko, sango nini ?',
      suggestedPhonetic: 'Mbo-té ndé-ko, san-go ni-ni ?',
      speakerCity: 'Brazzaville',
      status: 'pending',
      createdAt: '2026-12-18 10:05',
    },
    {
      id: 'cons-2',
      langId: 'lin-bz',
      langName: 'Lingala de Brazzaville',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Mbote, sango nini ?',
      currentPhonetic: 'Mbo-té, san-go ni-ni ?',
      suggestedExpression: '  mbote ndeko, sango nini! ',
      suggestedPhonetic: 'Mbo-té ndé-ko, san-go ni-ni',
      speakerCity: 'Poto-Poto',
      status: 'pending',
      createdAt: '2026-12-18 10:06',
    },
    {
      id: 'cons-3',
      langId: 'lin-bz',
      langName: 'Lingala de Brazzaville',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Mbote, sango nini ?',
      currentPhonetic: 'Mbo-té, san-go ni-ni ?',
      suggestedExpression: 'Mbote ndeko, sango nini ?',
      suggestedPhonetic: 'Mbo-té ndé-ko, san-go ni-ni ?',
      speakerCity: 'Bacongo',
      status: 'pending',
      createdAt: '2026-12-18 10:08',
    },
    {
      id: 'mix-1',
      langId: 'mkw',
      langName: 'Kituba (Munukutuba)',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Mbote, inki mutindu ?',
      currentPhonetic: 'Mbo-té, in-ki mou-tin-dou ?',
      suggestedExpression: 'Mbote, sango nini ?',
      suggestedPhonetic: 'Mbo-té, san-go ni-ni ?',
      speakerCity: 'Pointe-Noire',
      status: 'pending',
      createdAt: '2026-12-18 10:10',
    },
    {
      id: 'var-1',
      langId: 'sba',
      langName: 'Sara (Ngambay)',
      phraseKey: 'negociation',
      phraseContext: 'Négociation',
      currentExpression: 'Ba gɔ kɔɔ dɔɔ...',
      currentPhonetic: 'Ba gô kô dô...',
      suggestedExpression: 'Dɔɔ gɔɔ kɔn...',
      suggestedPhonetic: 'Dô gô kôn',
      speakerCity: 'Sarh',
      status: 'pending',
      createdAt: '2026-12-18 10:12',
    },
  ];

  storage.setItem(LANG_SUGGESTIONS_STORAGE_KEY, JSON.stringify(baseItems));
  const filtered = groupAndFilterPendingSuggestions(loadPendingLanguageSuggestions(storage));

  assert.equal(filtered.blockedCount, 2);
  assert.equal(filtered.groups.length, 3);

  const consensusGroup = filtered.groups.find((g) => g.consensusCount === 3);
  assert.ok(consensusGroup);
  assert.deepEqual(consensusGroup.suggestionIds, ['cons-1', 'cons-2', 'cons-3']);
  assert.deepEqual(consensusGroup.cities, ['Brazzaville', 'Poto-Poto', 'Bacongo']);
  assert.equal(consensusGroup.diagnostic.level, 'coherent');
  assert.equal(consensusGroup.diagnostic.badgeLabel, '🟢 Cohérent (Recommandé)');

  const mixGroup = filtered.groups.find((g) => g.representative.langId === 'mkw');
  assert.ok(mixGroup);
  assert.equal(mixGroup.diagnostic.level, 'incoherent_mix');
  assert.equal(mixGroup.diagnostic.badgeLabel, '🔴 Alerte mélange / Incohérent');

  const varGroup = filtered.groups.find((g) => g.representative.langId === 'sba');
  assert.ok(varGroup);
  assert.equal(varGroup.diagnostic.level, 'regional_variant');
  assert.equal(varGroup.diagnostic.badgeLabel, '🟡 Variante régionale');

  // Avis détaillé local (fallback) : 2 phrases simples sans astérisque
  const localReview = buildLocalFallbackSuggestionReview(consensusGroup);
  assert.doesNotMatch(localReview, /\*/);
  assert.ok(localReview.length > 20);
  const formattedTwo = formatTwoSimpleFrenchSentences(
    '**Phrase une.** Deuxième phrase claire. Troisième phrase en trop.'
  );
  assert.equal(formattedTwo, 'Phrase une. Deuxième phrase claire.');

  // Approuver le groupe de consensus marque les 3 soumissions comme approved
  const approveRes = approveLanguageSuggestionGroup(storage, consensusGroup.suggestionIds);
  assert.equal(approveRes.ok, true);
  const remainingPending = loadPendingLanguageSuggestions(storage);
  assert.equal(remainingPending.some((s) => s.id.startsWith('cons-')), false);

  // Ignorer le groupe alerte mélange le retire proprement de la file pré-filtrée
  ignoreLanguageSuggestionGroup(storage, mixGroup.suggestionIds);
  const remainingFiltered = groupAndFilterPendingSuggestions(loadPendingLanguageSuggestions(storage));
  assert.equal(remainingFiltered.groups.length, 1);
  assert.equal(remainingFiltered.groups[0].representative.id, 'var-1');
});

test('7. Diagnostic anti-mélange : détecte Kituba dans Lingala, français dans une langue africaine et arabe égyptien dans Arabe tchadien', () => {
  const kitubaInLingala = classifySuggestionDiagnostic({
    id: 'd1',
    langId: 'lin',
    langName: 'Lingala',
    phraseKey: 'prix',
    phraseContext: 'Prix',
    currentExpression: 'Talo boni ?',
    currentPhonetic: '',
    suggestedExpression: 'Ntalu ikwa ?',
    suggestedPhonetic: '',
    speakerCity: 'Brazzaville',
    status: 'pending',
    createdAt: '2026-12-18',
  });
  assert.equal(kitubaInLingala.level, 'incoherent_mix');

  const frenchInWolof = classifySuggestionDiagnostic({
    id: 'd2',
    langId: 'wol',
    langName: 'Wolof',
    phraseKey: 'salutation',
    phraseContext: 'Salutation',
    currentExpression: 'Nanga def ?',
    currentPhonetic: '',
    suggestedExpression: 'Bonjour comment allez-vous',
    suggestedPhonetic: '',
    speakerCity: 'Dakar',
    status: 'pending',
    createdAt: '2026-12-18',
  });
  assert.equal(frenchInWolof.level, 'incoherent_mix');

  const egyptianInTchad = classifySuggestionDiagnostic({
    id: 'd3',
    langId: 'shu',
    langName: 'Arabe tchadien',
    phraseKey: 'salutation',
    phraseContext: 'Salutation',
    currentExpression: 'Salaam alekoum / Lalêkou / Inta afé ?',
    currentPhonetic: '',
    suggestedExpression: 'Izzayak kwayyis ?',
    suggestedPhonetic: '',
    speakerCity: 'N’Djaména',
    status: 'pending',
    createdAt: '2026-12-18',
  });
  assert.equal(egyptianInTchad.level, 'incoherent_mix');
});

test('8. Masquage et rétablissement d’une langue (loadHiddenLanguageIds, hideLanguageFromCatalog, restoreLanguageToCatalog)', () => {
  const storage = createMemoryStorage();

  assert.deepEqual(loadHiddenLanguageIds(storage), []);

  // Masquer la fiche Wolof (wol)
  const hiddenAfterHide = hideLanguageFromCatalog(storage, 'wol', 'Wolof');
  assert.deepEqual(hiddenAfterHide, ['wol']);
  assert.deepEqual(loadHiddenLanguageIds(storage), ['wol']);

  // Masquer une autre langue (sba)
  hideLanguageFromCatalog(storage, 'sba', 'Sara (Ngambay)');
  assert.deepEqual(loadHiddenLanguageIds(storage), ['wol', 'sba']);

  // Rétablir la fiche Wolof
  const hiddenAfterRestore = restoreLanguageToCatalog(storage, 'wol', 'Wolof');
  assert.deepEqual(hiddenAfterRestore, ['sba']);
  assert.deepEqual(loadHiddenLanguageIds(storage), ['sba']);

  // Rétablir la fiche Sara
  restoreLanguageToCatalog(storage, 'sba', 'Sara (Ngambay)');
  assert.deepEqual(loadHiddenLanguageIds(storage), []);
});

test('9. Modification administrative Arranger : mise à jour des 5 phrases et bascule statut (Vérifié / Base IA)', () => {
  const storage = createMemoryStorage();

  // Sara (Ngambay) est initialement 'ai_draft'
  assert.equal(getEffectiveLanguageVerificationStatus('sba', storage), 'ai_draft');

  // L'administrateur arrange les 5 phrases et passe le statut en Vérifié
  const editResult = saveAdminLanguageEdit(storage, {
    langId: 'sba',
    langName: 'Sara (Ngambay)',
    status: 'verified',
    phrases: [
      { key: 'salutation', context: 'Salutation', local: 'Lale, i bi kɔɔ ?', phonetic: 'La-lé, i bi kô ?' },
      { key: 'reponse_polie', context: 'Réponse polie', local: 'M-bi kɔɔ, m-a go to.', phonetic: 'M-bi kô, m-a go to.' },
      { key: 'accueil', context: 'Accueil', local: 'Lale, m-a dɔɔ i ɓa to ?', phonetic: 'La-lé, m-a dô i ba to ?' },
      { key: 'prix', context: 'Prix', local: 'Né gé ?', phonetic: 'Né gué ?' },
      { key: 'negociation', context: 'Négociation', local: 'Ba gɔ kɔɔ dɔɔ...', phonetic: 'Ba gô kô dô...' },
    ],
  });

  assert.equal(editResult.statusOverrides.sba, 'verified');
  assert.equal(getEffectiveLanguageVerificationStatus('sba', storage), 'verified');

  const updatedPhrases = getEffectiveOfflineSamplePhrases('sba', storage);
  assert.equal(updatedPhrases[0].local, 'Lale, i bi kɔɔ ?');
  assert.equal(updatedPhrases[1].local, 'M-bi kɔɔ, m-a go to.');
  assert.equal(updatedPhrases[3].local, 'Né gé ?');

  // L'administrateur peut aussi repasser un statut en 'ai_draft'
  setLanguageVerificationStatus(storage, 'sba', 'ai_draft');
  assert.equal(getEffectiveLanguageVerificationStatus('sba', storage), 'ai_draft');
});

test('10. Panneau Gouvernance Linguistique : Rejeter supprime la suggestion et Approuver & Publier force le badge vert même après base IA explicite', () => {
  const storage = createMemoryStorage();

  // Met explicitement Wolof en 'ai_draft'
  setLanguageVerificationStatus(storage, 'wol', 'ai_draft');
  assert.equal(getEffectiveLanguageVerificationStatus('wol', storage), 'ai_draft');

  // Soumet 2 suggestions
  const s1 = submitLanguageSuggestion(storage, {
    langId: 'wol',
    langName: 'Wolof',
    phraseKey: 'salutation',
    phraseContext: 'Salutation',
    currentExpression: 'Nanga def ?',
    currentPhonetic: 'Nan-ga déf ?',
    suggestedExpression: 'Salaam aleekum, nanga def ?',
    suggestedPhonetic: 'Sa-lam a-lé-koum, nan-ga déf ?',
    speakerCity: 'Dakar',
  });
  const s2 = submitLanguageSuggestion(storage, {
    langId: 'mkw',
    langName: 'Kituba (Munukutuba)',
    phraseKey: 'prix',
    phraseContext: 'Prix',
    currentExpression: 'Ntalu ikwa ?',
    currentPhonetic: 'Nta-lou i-kwa ?',
    suggestedExpression: 'Hors sujet',
    suggestedPhonetic: '',
    speakerCity: 'Pointe-Noire',
  });

  assert.equal(loadLanguageSuggestions(storage).length, 2);

  // Rejeter supprime définitivement s2 du stockage
  rejectLanguageSuggestionGroup(storage, [s2.item.id]);
  const remainingAfterReject = loadLanguageSuggestions(storage);
  assert.equal(remainingAfterReject.length, 1);
  assert.equal(remainingAfterReject[0].id, s1.item.id);

  // Approuver & Publier s1 met à jour la phrase et force le badge vert 'verified'
  const approved = approveLanguageSuggestionGroup(storage, [s1.item.id]);
  assert.equal(approved.ok, true);
  assert.equal(getEffectiveLanguageVerificationStatus('wol', storage), 'verified');
  assert.equal(getEffectiveOfflineSamplePhrases('wol', storage)[0].local, 'Salaam aleekum, nanga def ?');
});

test('11. Réviser plus tard conserve la suggestion en file (in_review) et Refuser l’archive (ignored)', () => {
  const storage = createMemoryStorage();
  const s = submitLanguageSuggestion(storage, {
    langId: 'wol',
    langName: 'Wolof',
    phraseKey: 'salutation',
    phraseContext: 'Salutation',
    currentExpression: 'Nanga def ?',
    currentPhonetic: 'Nan-ga déf ?',
    suggestedExpression: 'Nanga def bu baax ?',
    suggestedPhonetic: 'Nan-ga déf bou bakh ?',
    speakerCity: 'Dakar',
  });

  // Mise en révision : statut 'in_review' et toujours présente dans la file active + regroupement
  const afterReviewList = markLanguageSuggestionInReviewGroup(storage, [s.item.id]);
  assert.equal(afterReviewList.length, 1);
  assert.equal(afterReviewList[0].status, 'in_review');

  const pendingAfterReview = loadPendingLanguageSuggestions(storage);
  assert.equal(pendingAfterReview.length, 1);
  assert.equal(pendingAfterReview[0].status, 'in_review');

  const grouped = groupAndFilterPendingSuggestions(pendingAfterReview);
  assert.equal(grouped.groups.length, 1);
  assert.deepEqual(grouped.groups[0].suggestionIds, [s.item.id]);

  // Refus : archivage avec statut 'ignored', retiré de la file active mais conservé dans le stockage
  ignoreLanguageSuggestionGroup(storage, [s.item.id]);
  assert.equal(loadPendingLanguageSuggestions(storage).length, 0);

  const allSuggestions = loadLanguageSuggestions(storage);
  assert.equal(allSuggestions.length, 1);
  assert.equal(allSuggestions[0].status, 'ignored');
});
