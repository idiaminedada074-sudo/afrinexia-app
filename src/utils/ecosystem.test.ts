import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFICIAL_MODULES,
  CENTRAL_LANGUAGE_CATALOG,
  filterModules,
  searchLanguageCatalog,
  deduplicateLanguages,
  formatFcfa,
  calculateQuizScore,
  getCategoryCapabilities,
  formatModuleStatusLabel,
} from './ecosystem';

test('OFFICIAL_MODULES contains exact 12 official modules in official 01-12 order with exact categories', () => {
  assert.equal(OFFICIAL_MODULES.length, 12);
  const ids = new Set(OFFICIAL_MODULES.map((m) => m.id));
  assert.equal(ids.size, 12);

  const expectedOrder = [
    { order: 1, name: 'AFRI IA', category: 'Intelligence & Voix' },
    { order: 2, name: 'AFRI VOICE', category: 'Traduction & Synthèse vocale' },
    { order: 3, name: 'AFRI CALL', category: 'Appels & Relais' },
    { order: 4, name: 'AFRI BUSINESS', category: 'Entreprise & Emploi' },
    { order: 5, name: 'AFRI PAY', category: 'Paiements & Mobile Money' },
    { order: 6, name: 'AFRI CULTURE', category: 'Savoir & Patrimoine' },
    { order: 7, name: 'AFRI NEWS', category: 'Actualités & Médias' },
    { order: 8, name: 'AFRI MAP', category: 'Cartographie & Guides' },
    { order: 9, name: 'AFRI LEARN', category: 'Formation & Éducation' },
    { order: 10, name: 'AFRI COMMUNITY', category: 'Communauté & Échanges' },
    { order: 11, name: 'AFRI CONNECT', category: 'Réseau & Partenariats' },
    { order: 12, name: 'AFRI MANAGEMENT', category: 'Administration & Pilotage' },
  ];

  expectedOrder.forEach((exp, idx) => {
    assert.equal(OFFICIAL_MODULES[idx].order, exp.order);
    assert.equal(OFFICIAL_MODULES[idx].name, exp.name);
    assert.equal(OFFICIAL_MODULES[idx].category, exp.category);
  });
});

test('filterModules filters by status override and query', () => {
  const bySearch = filterModules(OFFICIAL_MODULES, {}, 'Brazzaville', 'tous');
  assert.ok(bySearch.length >= 2);
  const withOverride = filterModules(
    OFFICIAL_MODULES,
    { 'africa-pay': 'en-test' },
    '',
    'en-test'
  );
  assert.ok(withOverride.some((m) => m.id === 'africa-pay'));
});

test('CENTRAL_LANGUAGE_CATALOG has zero duplicate canonical names and finds aliases, native names and countries across 65 languages', () => {
  assert.equal(CENTRAL_LANGUAGE_CATALOG.length, 65);
  const deduped = deduplicateLanguages(CENTRAL_LANGUAGE_CATALOG);
  assert.equal(deduped.length, CENTRAL_LANGUAGE_CATALOG.length);
  const foundMunukutuba = searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Munukutuba');
  assert.equal(foundMunukutuba.length, 1);
  assert.equal(foundMunukutuba[0].id, 'mkw');

  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Ethiopie').some((l) => l.id === 'amh'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Zoulou').some((l) => l.id === 'zul'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Tamazight').some((l) => l.id === 'zgh'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Cilubà').some((l) => l.id === 'lua'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Arabe choa').some((l) => l.id === 'shu'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Ngambay').some((l) => l.id === 'sba'));
  assert.equal(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Tchad').length, 2);
  assert.equal(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Dioula').some((l) => l.id === 'dyu'), true);
  assert.equal(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Bambara').some((l) => l.id === 'dyu'), false);
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Burkina Faso').some((l) => l.id === 'mos'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Peulh').some((l) => l.id === 'ful'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Hassaniya').some((l) => l.id === 'mey'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Seychellois').some((l) => l.id === 'crs'));
  assert.ok(searchLanguageCatalog(CENTRAL_LANGUAGE_CATALOG, 'Chitonga').some((l) => l.id === 'toi'));
});

test('formatFcfa formats Congolese XAF values cleanly', () => {
  const formatted = formatFcfa(15500);
  assert.match(formatted, /15\s500 FCFA/);
});

test('calculateQuizScore computes accurate totals and percentages', () => {
  const result = calculateQuizScore(
    { q1: 1, q2: 0, q3: 2 },
    { q1: 1, q2: 2, q3: 2 }
  );
  assert.deepEqual(result, { correct: 2, total: 3, percentage: 67 });
});

test('getCategoryCapabilities grants admin moderation rights only to Administrateur', () => {
  assert.equal(getCategoryCapabilities('Administrateur').canModerateEcosystem, true);
  assert.equal(getCategoryCapabilities('Particulier').canModerateEcosystem, false);
  assert.equal(getCategoryCapabilities('Commerçant').canPublishCatalog, true);
  assert.ok(getCategoryCapabilities('Étudiant').highlightedModules.includes('africa-learn'));
});

test('formatModuleStatusLabel returns French status labels', () => {
  assert.equal(formatModuleStatusLabel('disponible'), 'Disponible');
  assert.equal(formatModuleStatusLabel('en-test'), 'En test');
  assert.equal(formatModuleStatusLabel('en-preparation'), 'En préparation');
});
