import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBusinessToModerationTrash,
  appendBusinessModerationLog,
  BRAZZAVILLE_ARRONDISSEMENTS,
  buildBusinessAssistantPrompt,
  buildProformaDraftFromAssistant,
  calculateProformaTotals,
  canAccessAdminModerationTools,
  createBlankProformaDraft,
  filterBusinessListings,
  formatBusinessAssistantOutput,
  formatBusinessModerationLine,
  formatProformaShareText,
  getBusinessOriginBadge,
  loadBusinessModerationLog,
  loadBusinessModerationTrash,
  loadCustomBusinessListings,
  loadSentQuotes,
  removeBusinessFromModerationTrash,
  removeSentQuoteById,
  sanitizeBusinessOutput,
  saveCustomBusinessListings,
  saveSentQuotes,
} from '../src/utils/businessHelpers.ts';
import { SEED_BUSINESSES } from '../src/data/seedData.ts';
import { OFFICIAL_MODULES, USER_CATEGORIES } from '../src/utils/ecosystem.ts';

test('1. Statut de 06. AFRI BUSINESS passé à Disponible sur l’accueil', () => {
  const mod = OFFICIAL_MODULES.find((m) => m.id === 'africa-business');
  assert.ok(mod);
  assert.equal(mod.defaultStatus, 'disponible');
});

test('2. Les 9 arrondissements de Brazzaville sont couverts dans l’annuaire et filtrables', () => {
  assert.deepEqual(BRAZZAVILLE_ARRONDISSEMENTS, [
    'Poto-Poto',
    'Bacongo',
    'Moungali',
    'Ouenzé',
    'Talangaï',
    'Mfilou',
    'Madibou',
    'Djiri',
    'Makélékélé',
  ]);

  for (const arr of BRAZZAVILLE_ARRONDISSEMENTS) {
    const res = filterBusinessListings(SEED_BUSINESSES, arr);
    assert.ok(res.length >= 1, `Au moins une fiche attendue pour ${arr}`);
    assert.ok(res.every((b) => b.district === arr));
  }

  const byProduct = filterBusinessListings(SEED_BUSINESSES, 'Tous', 'solaire');
  assert.ok(byProduct.some((b) => b.district === 'Moungali'));
});

test('3. Générateur de Devis Proforma (FCFA) calcule correctement sous-total, remise et total net', () => {
  const totals = calculateProformaTotals(
    [
      { id: '1', designation: 'Kit solaire 50W', quantity: 2, unitPriceFcfa: 45000 },
      { id: '2', designation: 'Installation', quantity: 1, unitPriceFcfa: 10000 },
    ],
    5000
  );

  assert.equal(totals.subtotalFcfa, 100000);
  assert.equal(totals.discountFcfa, 5000);
  assert.equal(totals.netTotalFcfa, 95000);

  const shareText = formatProformaShareText({
    reference: 'PF-2026-001',
    dateLabel: '15/12/2026',
    validityDays: 15,
    companyName: 'Kiosque Solaire Likouala',
    companyDistrict: 'Moungali',
    clientName: 'Client Test',
    items: [
      { id: '1', designation: 'Kit solaire 50W', quantity: 2, unitPriceFcfa: 45000 },
    ],
    discountFcfa: 0,
  });

  assert.match(shareText, /DEVIS PROFORMA - PF-2026-001/);
  assert.match(shareText, /Kiosque Solaire Likouala/);
  assert.match(shareText, /TOTAL NET A PAYER : 90\s000 FCFA/);
  assert.equal(shareText.includes('**'), false);
});

test('4. Assistant Commercial AFRI IA : structure obligatoire en 6 étapes, anti-clichés et zéro Markdown', () => {
  const adPrompt = buildBusinessAssistantPrompt('whatsapp_ad', {
    offerTitle: 'Kit solaire 50W',
    quantity: 3,
    priceText: '45 000 FCFA',
    district: 'Moungali',
  });
  assert.match(adPrompt, /AFRINEXIA - Module 04\. AFRI BUSINESS/);
  assert.match(adPrompt, /Votre partenaire de confiance pour vos besoins à Moungali, Brazzaville\./);
  assert.match(adPrompt, /Offre disponible : Kit solaire 50W/);
  assert.match(adPrompt, /Tarif officiel : 45 000 FCFA/);
  assert.match(adPrompt, /Zone de retrait \/ Livraison : Moungali, Brazzaville/);
  assert.match(adPrompt, /AFRINEXIA, l'innovation au cœur de votre activité\./);
  assert.match(adPrompt, /satisfaction garantie à chaque bouchée/);
  assert.match(adPrompt, /aucun astérisque/);

  const negPrompt = buildBusinessAssistantPrompt('negotiation', {
    offerTitle: 'Lot de 10 kits solaires',
    district: 'Poto-Poto',
  });
  assert.match(negPrompt, /négociation commerciale/);
  assert.match(negPrompt, /Offre disponible : Lot de 10 kits solaires/);
  assert.match(negPrompt, /AFRINEXIA, l'innovation au cœur de votre activité\./);

  const partPrompt = buildBusinessAssistantPrompt('partnership', {
    offerTitle: 'Distribution agro-alimentaire',
  });
  assert.match(partPrompt, /partenariat/);
  assert.match(partPrompt, /Offre disponible : Distribution agro-alimentaire/);
  assert.match(partPrompt, /AFRINEXIA, l'innovation au cœur de votre activité\./);

  const cleaned = sanitizeBusinessOutput(
    '**Annonce Spéciale**\n# Titre\n* Livraison rapide à *Brazzaville*\nSatisfaction garantie à chaque bouchée !'
  );
  assert.equal(cleaned.includes('*'), false);
  assert.equal(cleaned.includes('#'), false);
  assert.doesNotMatch(cleaned, /satisfaction garantie à chaque bouchée/i);
  assert.match(cleaned, /Annonce Spéciale/);
  assert.match(cleaned, /- Livraison rapide à Brazzaville/);
});

test('5. Persistance locale sécurisée et badges transparents (Exemple Démo vs Ajouté par utilisateur)', () => {
  for (const seed of SEED_BUSINESSES) {
    assert.equal(getBusinessOriginBadge(seed), 'Exemple Démo');
  }

  const map = new Map();
  const fakeStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };

  saveCustomBusinessListings(fakeStorage, [
    {
      id: 'biz-local-1',
      name: 'Boulangerie Djiri',
      category: 'Alimentation & Détail',
      district: 'Djiri',
      city: 'Brazzaville',
      description: 'Pain chaud chaque matin.',
      priceLabel: 'Baguette',
      priceFcfa: 150,
      verified: false,
      isUserAdded: true,
    },
  ]);

  const loaded = loadCustomBusinessListings(fakeStorage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].name, 'Boulangerie Djiri');
  assert.equal(loaded[0].isUserAdded, true);
  assert.equal(getBusinessOriginBadge(loaded[0]), 'Ajouté par utilisateur');
});

test('6. Formatage strict du modèle Kit solaire (6 étapes, 4-5 tirets, sans astérisques ni clichés)', () => {
  const formatted = formatBusinessAssistantOutput(
    [
      '## AFRINEXIA - Module 06. AFRI BUSINESS',
      '**Offre disponible : Kit solaire 50W**',
      '* Panneau 50W avec batterie lithium intégrée',
      '* Matériel neuf testé en atelier, régalez-vous à petit prix',
      '- Quantité : 2 unités prêtes',
      '- Tarif officiel : 45 000',
      '- Zone de retrait / Livraison : Bacongo',
      'Voyage culinaire !',
    ].join('\n'),
    {
      offerTitle: 'Kit solaire 50W',
      quantity: 2,
      priceText: '45 000 FCFA',
      district: 'Moungali',
    }
  );

  assert.equal(formatted.includes('*'), false);
  assert.equal(formatted.includes('#'), false);
  assert.equal(formatted.includes('Module 06'), false);
  assert.doesNotMatch(formatted, /régalez-vous à petit prix/i);
  assert.doesNotMatch(formatted, /voyage culinaire/i);

  const lines = formatted.split('\n').filter(Boolean);
  assert.equal(lines[0], 'AFRINEXIA - Module 04. AFRI BUSINESS');
  assert.equal(
    lines[1],
    'Votre partenaire de confiance pour vos besoins à Moungali, Brazzaville.'
  );
  assert.equal(lines[2], 'Offre disponible : Kit solaire 50W');

  const bulletLines = lines.filter((l) => l.startsWith('- '));
  assert.ok(bulletLines.length >= 4 && bulletLines.length <= 5);
  assert.ok(bulletLines.includes('- Tarif officiel : 45 000 FCFA'));
  assert.ok(bulletLines.includes('- Zone de retrait / Livraison : Moungali, Brazzaville'));

  assert.equal(
    lines[lines.length - 2],
    'Contactez-nous dès maintenant par message ou par appel pour passer votre commande, réserver ou demander un devis proforma officiel.'
  );
  assert.equal(lines[lines.length - 1], "AFRINEXIA, l'innovation au cœur de votre activité.");
});

test('7. Pré-remplissage du Devis Proforma depuis l’Assistant Commercial (article, quantité, prix, arrondissement)', () => {
  const draft = buildProformaDraftFromAssistant({
    offerTitle: 'Kit solaire 50W',
    quantity: 3,
    priceText: '45 000 FCFA',
    district: 'Moungali',
  });
  assert.deepEqual(draft, {
    designation: 'Kit solaire 50W',
    quantity: 3,
    unitPriceFcfa: 45000,
    district: 'Moungali',
  });

  const fallbackDistrict = buildProformaDraftFromAssistant({
    offerTitle: 'Pagne wax',
    quantity: 2,
    priceText: '18500',
    district: 'Tout Brazzaville',
  });
  assert.equal(fallbackDistrict.district, 'Poto-Poto');
  assert.equal(fallbackDistrict.unitPriceFcfa, 18500);
});

test('8. Réinitialisation Devis Proforma, suppression des demandes envoyées et journal de modération', () => {
  const prevRef = 'PF-2026-1234';
  const blank = createBlankProformaDraft(prevRef);
  assert.match(blank.reference, /^PF-\d{4}-\d{4}$/);
  assert.notEqual(blank.reference, prevRef);
  assert.equal(blank.companyName, '');
  assert.equal(blank.clientName, '');
  assert.equal(blank.clientContact, '');
  assert.equal(blank.companyPhone, '');
  assert.equal(blank.notes, '');
  assert.equal(blank.discountFcfa, 0);
  assert.equal(blank.items.length, 1);
  assert.equal(blank.items[0].designation, '');
  assert.equal(blank.items[0].unitPriceFcfa, 0);

  const map = new Map();
  const fakeStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };

  saveSentQuotes(fakeStorage, [
    { id: 'q-1', target: 'Atelier Mbongui', district: 'Poto-Poto', need: '2 tenues', time: '09:30' },
    { id: 'q-2', target: 'Kiosque Solaire', district: 'Moungali', need: '1 kit 50W', time: '10:15' },
  ]);
  const loadedQuotes = loadSentQuotes(fakeStorage);
  assert.equal(loadedQuotes.length, 2);
  const remainingQuotes = removeSentQuoteById(loadedQuotes, 'q-1');
  saveSentQuotes(fakeStorage, remainingQuotes);
  assert.equal(loadSentQuotes(fakeStorage).length, 1);
  assert.equal(loadSentQuotes(fakeStorage)[0].id, 'q-2');

  appendBusinessModerationLog(fakeStorage, {
    businessId: 'biz-99',
    businessName: 'Commerce Test',
    district: 'Bacongo',
    action: 'rejet_admin',
    actor: 'Visiteur Brazzaville (Administrateur)',
  });
  const modLog = loadBusinessModerationLog(fakeStorage);
  assert.equal(modLog.length, 1);
  assert.equal(modLog[0].businessName, 'Commerce Test');
  assert.equal(modLog[0].action, 'rejet_admin');
  assert.equal(modLog[0].actor, 'Administrateur');
  assert.equal(
    formatBusinessModerationLine({
      timestamp: '2026-12-17 16:31',
      businessName: modLog[0].businessName,
      district: modLog[0].district,
    }),
    '2026-12-17 16:31 · Commerce Test (Bacongo) retiré par Administrateur.'
  );
});

test('9. Corbeille de modération AFRI BUSINESS : ajout, restauration, suppression définitive et journal restauré', () => {
  const map = new Map();
  const fakeStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };

  const sampleBiz = SEED_BUSINESSES[0];
  const trashAfterAdd = addBusinessToModerationTrash(fakeStorage, sampleBiz, '2026-12-17 17:05');
  assert.equal(trashAfterAdd.length, 1);
  assert.equal(trashAfterAdd[0].listing.id, sampleBiz.id);
  assert.equal(trashAfterAdd[0].removedAt, '2026-12-17 17:05');
  assert.equal(trashAfterAdd[0].removedBy, 'Administrateur');

  const loadedTrash = loadBusinessModerationTrash(fakeStorage);
  assert.equal(loadedTrash.length, 1);
  assert.equal(loadedTrash[0].listing.name, sampleBiz.name);

  appendBusinessModerationLog(fakeStorage, {
    businessId: sampleBiz.id,
    businessName: sampleBiz.name,
    district: sampleBiz.district,
    action: 'restauration_admin',
  });
  const modLog = loadBusinessModerationLog(fakeStorage);
  assert.equal(modLog[0].action, 'restauration_admin');
  assert.equal(
    formatBusinessModerationLine({
      timestamp: '2026-12-17 17:10',
      businessName: sampleBiz.name,
      district: sampleBiz.district,
      action: 'restauration_admin',
    }),
    `2026-12-17 17:10 · ${sampleBiz.name} (${sampleBiz.district}) restauré par Administrateur.`
  );

  const trashAfterRemove = removeBusinessFromModerationTrash(fakeStorage, sampleBiz.id);
  assert.equal(trashAfterRemove.length, 0);
  assert.equal(loadBusinessModerationTrash(fakeStorage).length, 0);
});

test('10. Visibilité stricte des outils de modération : Administrateur uniquement, masquée pour les 9 profils publics', () => {
  const publicProfiles = USER_CATEGORIES.filter((cat) => cat !== 'Administrateur');
  assert.equal(publicProfiles.length, 9);
  for (const profile of publicProfiles) {
    assert.equal(
      canAccessAdminModerationTools(profile),
      false,
      `Le profil public "${profile}" ne doit pas accéder aux outils de modération`
    );
  }
  assert.equal(canAccessAdminModerationTools('Administrateur'), true);
});
