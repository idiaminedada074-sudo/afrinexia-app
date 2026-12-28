import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_SECRET_CODE_KEY,
  FOUNDER_KEY_V2,
  LEGACY_ADMIN_SECRET_CODE_KEY,
  AFRINEXIA_OFFICIAL_V23,
  ARTICLE_5_OFFICIAL_MODULES,
  DEFAULT_ADMIN_SECRET_CODE,
  DEFAULT_AUDIT_LOG,
  FOUNDER_ACCOUNT_ID,
  FOUNDER_AUTHORITY_BADGE,
  FOUNDER_GOVERNANCE_MOTTO,
  LOCKED_FOUNDER_RIGHTS,
  PILOT_FINANCE_OVERVIEW,
  activateOfficialTariff,
  addFounderDecisionProposal,
  addRealFounderDecisionProposal,
  addRealValidatedFounderDecision,
  addValidatedFounderDecision,
  approveBusinessListing,
  approveCommunityPost,
  approveConnectProfile,
  approveCultureItem,
  approveNewsArticle,
  applyVerifiedModuleStatusChange,
  attachVerifiedProofToOperation,
  attemptDeleteAdminAccount,
  blockSensitiveOperation,
  canQuickActivateModule,
  cancelConfirmedSensitiveOperation,
  changeFounderPin,
  computeContinuityStage,
  confirmSensitiveOperation,
  countConfiguredActiveModules,
  createGovernanceBackupSnapshot,
  decideFounderProposal,
  decideRealFounderProposal,
  deleteBusinessListing,
  deleteCommunityPost,
  deleteConnectProfile,
  deleteCultureItem,
  deleteNewsArticle,
  ensureDefaultAdminSecretCode,
  hasFounderPinConfigured,
  hashFounderPin,
  isTariffActiveOrValidated,
  loadAuditLog,
  loadBackupMeta,
  loadBusinessModerationState,
  loadCommunityModerationState,
  loadConnectModerationState,
  loadCultureModerationState,
  loadDelegationState,
  loadFinanceState,
  loadFounderDecisions,
  loadModerationReports,
  loadModuleStatusOverrides,
  loadNewsModerationState,
  loadPilotBudgetState,
  loadRealFinanceOperations,
  loadRealFounderDecisions,
  normalizeTariffPeriod,
  requiresModuleActivationConfirmation,
  restoreBusinessListing,
  saveCustomCommunityPosts,
  saveCustomConnectProfiles,
  saveCustomCultureItems,
  saveModerationReports,
  saveModuleStatusOverrides,
  setDeputyDelegationActive,
  setupFounderPin,
  suspendOfficialTariff,
  toggleModuleActiveStatus,
  toggleOfficialTariffStatus,
  unblockSensitiveOperation,
  updateAdminSecretCode,
  updateOfficialTariffDetails,
  updatePilotBudgetCard,
  verifyBusinessInfoListing,
  verifyCommunityInfoPost,
  verifyConnectInfoProfile,
  verifyCultureInfoItem,
  verifyFounderPin,
  verifyNewsInfoArticle,
  verifyProofAndConfirmSensitiveOperation,
} from '../src/utils/managementHelpers.ts';
import { OFFICIAL_MODULES, filterModules } from '../src/utils/ecosystem.ts';
import {
  getBusinessOriginBadge,
  loadCustomBusinessListings,
  saveCustomBusinessListings,
} from '../src/utils/businessHelpers.ts';
import {
  SEED_BUSINESSES,
  SEED_CONNECT_PROFILES,
  SEED_CULTURE,
  SEED_NEWS,
  SEED_POSTS,
} from '../src/data/seedData.ts';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };
}

test('1. Cycle de vie du code d’accès Fondateur (création libre lettres/chiffres, modification) et journalisation AUTH', () => {
  const storage = createMemoryStorage();
  assert.equal(hasFounderPinConfigured(storage), false);
  // Sans configuration, verifyFounderPin renvoie false (pas de code par défaut imposé)
  assert.equal(verifyFounderPin(storage, 'MonSecret2026'), false);

  const emptyRes = setupFounderPin(storage, '   ');
  assert.equal(emptyRes.ok, false);
  assert.equal(hasFounderPinConfigured(storage), false);

  const okRes = setupFounderPin(storage, 'BrazzaPass2026!');
  assert.equal(okRes.ok, true);
  assert.equal(hasFounderPinConfigured(storage), true);
  assert.equal(verifyFounderPin(storage, 'BrazzaPass2026!'), true);
  assert.equal(verifyFounderPin(storage, 'MauvaisCode'), false);

  assert.notEqual(hashFounderPin('BrazzaPass2026!'), 'BrazzaPass2026!');
  assert.equal(hashFounderPin('BrazzaPass2026!'), hashFounderPin('BrazzaPass2026!'));

  const wrongChange = changeFounderPin(storage, 'MauvaisAncien', 'NouveauPass');
  assert.equal(wrongChange.ok, false);
  assert.equal(verifyFounderPin(storage, 'BrazzaPass2026!'), true);

  const goodChange = changeFounderPin(storage, 'BrazzaPass2026!', 'NouveauPassAff');
  assert.equal(goodChange.ok, true);
  assert.equal(verifyFounderPin(storage, 'BrazzaPass2026!'), false);
  assert.equal(verifyFounderPin(storage, 'NouveauPassAff'), true);

  const log = loadAuditLog(storage);
  assert.equal(log.some((e) => e.category === 'AUTH'), true);
});

test('1b. Réinitialisation sécurité Administrateur (clé afrinexia_founder_key_v2, suppression afrinexia_admin_secret_code, défaut Afrinexia2026 et comparaison souple)', () => {
  const storage = createMemoryStorage();
  // Simule l'ancienne clé en cache
  storage.setItem(LEGACY_ADMIN_SECRET_CODE_KEY, 'AncienCodeBloqueEnCache');
  assert.equal(DEFAULT_ADMIN_SECRET_CODE, 'Afrinexia2026');
  assert.equal(FOUNDER_KEY_V2, 'afrinexia_founder_key_v2');

  // ensureDefaultAdminSecretCode supprime l'ancienne clé et initialise la nouvelle clé propre
  assert.equal(ensureDefaultAdminSecretCode(storage), true);
  assert.equal(storage.getItem(LEGACY_ADMIN_SECRET_CODE_KEY), null);
  assert.equal(storage.getItem(FOUNDER_KEY_V2), 'Afrinexia2026');

  // Vérification souple : compare saisie.trim() === codeActif.trim()
  assert.equal(verifyFounderPin(storage, DEFAULT_ADMIN_SECRET_CODE), true);
  assert.equal(verifyFounderPin(storage, '   Afrinexia2026   '), true);
  assert.equal(verifyFounderPin(storage, 'Afrinexia2026 '), true);
  assert.equal(verifyFounderPin(storage, ' Afrinexia2026'), true);
  assert.equal(verifyFounderPin(storage, 'MauvaisCode'), false);
  assert.equal(ensureDefaultAdminSecretCode(storage), false);

  // Modification du code d'accès
  const shortErr = updateAdminSecretCode(storage, 'ab', 'ab');
  assert.equal(shortErr.ok, false);

  const mismatchErr = updateAdminSecretCode(storage, 'MonSecret2026!', 'Autre2026!');
  assert.equal(mismatchErr.ok, false);

  const updated = updateAdminSecretCode(storage, '  Brazza#2027  ', 'Brazza#2027');
  assert.equal(updated.ok, true);
  assert.equal(storage.getItem(FOUNDER_KEY_V2), 'Brazza#2027');
  assert.equal(verifyFounderPin(storage, DEFAULT_ADMIN_SECRET_CODE), false);
  assert.equal(verifyFounderPin(storage, 'Brazza#2027'), true);
  assert.equal(verifyFounderPin(storage, '  Brazza#2027  '), true);
});

test('2. Persistance des statuts des 12 modules et de la file de modération', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadModuleStatusOverrides(storage), {});

  saveModuleStatusOverrides(storage, {
    'afri-pay': 'en-test',
    'afri-map': 'disponible',
  });
  const loadedOverrides = loadModuleStatusOverrides(storage);
  assert.equal(loadedOverrides['afri-pay'], 'en-test');
  assert.equal(loadedOverrides['afri-map'], 'disponible');

  const initialReports = [
    {
      id: 'rep-1',
      module: 'AFRI COMMUNITY',
      targetTitle: 'Publication test',
      reason: 'Contenu à vérifier',
      createdAt: "Aujourd'hui",
      status: 'En attente',
    },
  ];
  saveModerationReports(storage, [{ ...initialReports[0], status: 'Examiné' }]);
  const loadedReports = loadModerationReports(storage, initialReports);
  assert.equal(loadedReports[0].status, 'Examiné');
});

test('3. Validation (Ajouté par utilisateur -> Vérifié) et suppression dans 06 AFRI BUSINESS', () => {
  const storage = createMemoryStorage();
  const customBiz = {
    id: 'biz-custom-1',
    name: 'Marché Total Pro',
    category: 'Alimentation & Marché',
    district: 'Bacongo',
    city: 'Brazzaville',
    description: 'Produits frais locaux',
    priceLabel: 'Panier',
    priceFcfa: 5000,
    verified: false,
    isUserAdded: true,
  };
  saveCustomBusinessListings(storage, [customBiz]);

  const before = loadCustomBusinessListings(storage)[0];
  assert.equal(getBusinessOriginBadge(before, []), 'Ajouté par utilisateur');
  assert.equal(getBusinessOriginBadge(SEED_BUSINESSES[0], []), 'Exemple Démo');

  // Étape 1 : Vérifier (Infos claires) -> badge Informations vérifiées sans publication définitive
  verifyBusinessInfoListing(storage, customBiz.id);
  const modStateAfterInfoVerify = loadBusinessModerationState(storage);
  const afterInfoVerify = loadCustomBusinessListings(storage)[0];
  assert.equal(modStateAfterInfoVerify.infoVerifiedIds.includes(customBiz.id), true);
  assert.equal(modStateAfterInfoVerify.approvedIds.includes(customBiz.id), false);
  assert.equal(afterInfoVerify.verified, false);
  assert.equal(
    getBusinessOriginBadge(afterInfoVerify, modStateAfterInfoVerify.approvedIds),
    'Ajouté par utilisateur'
  );

  // Étape 2 : Approuver & Publier -> passage définitif au statut Vérifié
  approveBusinessListing(storage, customBiz.id);
  const modStateAfterApprove = loadBusinessModerationState(storage);
  const afterApprove = loadCustomBusinessListings(storage)[0];
  assert.equal(afterApprove.verified, true);
  assert.equal(
    getBusinessOriginBadge(afterApprove, modStateAfterApprove.approvedIds),
    'Vérifié'
  );

  // Étape 3 : Masquer / Supprimer
  deleteBusinessListing(storage, customBiz.id);
  deleteBusinessListing(storage, SEED_BUSINESSES[0].id);
  assert.equal(loadCustomBusinessListings(storage).length, 0);
  const modStateAfterDelete = loadBusinessModerationState(storage);
  assert.equal(modStateAfterDelete.deletedIds.includes(customBiz.id), true);
  assert.equal(modStateAfterDelete.deletedIds.includes(SEED_BUSINESSES[0].id), true);
});

test('4. Validation en 3 étapes (Infos claires -> Approuver & Publier -> Masquer / Supprimer) dans 11 AFRI CONNECT', () => {
  const storage = createMemoryStorage();
  const customConnect = {
    id: 'conn-custom-1',
    name: 'Kévin Mabiala',
    type: 'Artisan',
    organization: 'Menuiserie Moungali',
    location: 'Moungali, Brazzaville',
    languages: ['Français', 'Lingala'],
    sector: 'Menuiserie',
    verified: false,
    isUserAdded: true,
  };
  saveCustomConnectProfiles(storage, [customConnect]);

  // Étape 1 : Vérifier (Infos claires) sans publier définitivement
  verifyConnectInfoProfile(storage, customConnect.id);
  const stateAfterInfo = loadConnectModerationState(storage);
  assert.equal(stateAfterInfo.infoVerifiedIds.includes(customConnect.id), true);
  assert.equal(stateAfterInfo.approvedIds.includes(customConnect.id), false);
  assert.equal(stateAfterInfo.customProfiles[0].verified, false);

  // Étape 2 : Approuver & Publier
  approveConnectProfile(storage, customConnect.id);
  const state = loadConnectModerationState(storage);
  assert.equal(state.approvedIds.includes(customConnect.id), true);
  assert.equal(state.customProfiles[0].verified, true);

  // Étape 3 : Masquer / Supprimer
  deleteConnectProfile(storage, SEED_CONNECT_PROFILES[0].id);
  deleteConnectProfile(storage, customConnect.id);
  const stateAfterDelete = loadConnectModerationState(storage);
  assert.equal(stateAfterDelete.customProfiles.length, 0);
  assert.equal(stateAfterDelete.deletedIds.includes(SEED_CONNECT_PROFILES[0].id), true);
});

test('4b. Modération en 3 étapes pour 06 AFRI CULTURE, 07 AFRI NEWS et 10 AFRI COMMUNITY', () => {
  const storage = createMemoryStorage();

  // 06 AFRI CULTURE
  const customCulture = {
    id: 'cul-custom-1',
    title: 'Proverbe Poto-Poto',
    category: 'Proverbe',
    origin: 'Brazzaville',
    content: 'L’union fait la force.',
    rightsNote: 'Patrimoine libre',
  };
  saveCustomCultureItems(storage, [customCulture]);
  verifyCultureInfoItem(storage, customCulture.id);
  let culState = loadCultureModerationState(storage);
  assert.equal(culState.infoVerifiedIds.includes(customCulture.id), true);
  assert.equal(culState.approvedIds.includes(customCulture.id), false);
  approveCultureItem(storage, customCulture.id);
  culState = loadCultureModerationState(storage);
  assert.equal(culState.approvedIds.includes(customCulture.id), true);
  deleteCultureItem(storage, customCulture.id);
  deleteCultureItem(storage, SEED_CULTURE[0].id);
  culState = loadCultureModerationState(storage);
  assert.equal(culState.customItems.length, 0);
  assert.equal(culState.deletedIds.includes(SEED_CULTURE[0].id), true);

  // 07 AFRI NEWS
  verifyNewsInfoArticle(storage, SEED_NEWS[0].id);
  let newsState = loadNewsModerationState(storage);
  assert.equal(newsState.infoVerifiedIds.includes(SEED_NEWS[0].id), true);
  assert.equal(newsState.approvedIds.includes(SEED_NEWS[0].id), false);
  approveNewsArticle(storage, SEED_NEWS[0].id);
  newsState = loadNewsModerationState(storage);
  assert.equal(newsState.approvedIds.includes(SEED_NEWS[0].id), true);
  deleteNewsArticle(storage, SEED_NEWS[0].id);
  newsState = loadNewsModerationState(storage);
  assert.equal(newsState.deletedIds.includes(SEED_NEWS[0].id), true);

  // 10 AFRI COMMUNITY
  const customPost = {
    id: 'post-custom-1',
    author: 'Serge K.',
    authorCategory: 'Entrepreneur',
    group: 'Tech & Entrepreneurs Congo',
    createdAt: 'À l’instant',
    content: 'Rencontre tech à Brazzaville samedi.',
    likes: 0,
    comments: [],
  };
  saveCustomCommunityPosts(storage, [customPost]);
  verifyCommunityInfoPost(storage, customPost.id);
  let commState = loadCommunityModerationState(storage);
  assert.equal(commState.infoVerifiedIds.includes(customPost.id), true);
  assert.equal(commState.approvedIds.includes(customPost.id), false);
  approveCommunityPost(storage, customPost.id);
  commState = loadCommunityModerationState(storage);
  assert.equal(commState.approvedIds.includes(customPost.id), true);
  deleteCommunityPost(storage, customPost.id);
  deleteCommunityPost(storage, SEED_POSTS[0].id);
  commState = loadCommunityModerationState(storage);
  assert.equal(commState.customPosts.length, 0);
  assert.equal(commState.deletedIds.includes(SEED_POSTS[0].id), true);
});

test('5. Devise officielle, Fiche V2.3 et file de décisions stratégiques/tarifaires du Fondateur', () => {
  const storage = createMemoryStorage();
  assert.equal(
    FOUNDER_GOVERNANCE_MOTTO,
    "L'intelligence propose, l'administration organise, le fondateur décide."
  );
  assert.equal(FOUNDER_AUTHORITY_BADGE, 'FONDATEUR — AUTORITÉ PRINCIPALE');
  assert.equal(AFRINEXIA_OFFICIAL_V23.founder, 'Ndolom Amine');
  assert.match(AFRINEXIA_OFFICIAL_V23.pilotLocation, /Brazzaville/);

  const initial = loadFounderDecisions(storage);
  assert.equal(initial.length >= 3, true);

  const afterAdd = addFounderDecisionProposal(storage, {
    title: 'Validation tarif corridor Brazzaville',
    category: 'Tarification',
    proposedBy: 'AFRI IA',
    summary: 'Proposition tarifaire pilote',
    impactFcfa: '5 000 FCFA / mois',
  });
  assert.equal(afterAdd.length, initial.length + 1);

  const targetId = afterAdd[0].id;
  const afterDecide = decideFounderProposal(storage, targetId, 'approuvee');
  assert.equal(afterDecide[0].status, 'approuvee');
  assert.match(afterDecide[0].decidedBy, /Ndolom Amine/);
});

test('6. Administration, délégation révocable Épouse, protection anti-suppression et continuité 60j/90j', () => {
  const storage = createMemoryStorage();
  const initialState = loadDelegationState(storage);
  assert.equal(initialState.deputyDelegationActive, true);
  assert.equal(LOCKED_FOUNDER_RIGHTS.length >= 4, true);

  // Révocation puis réactivation de la délégation de l'Administratrice Adjointe (Épouse)
  const revoked = setDeputyDelegationActive(storage, false);
  assert.equal(revoked.deputyDelegationActive, false);
  const reactivated = setDeputyDelegationActive(storage, true);
  assert.equal(reactivated.deputyDelegationActive, true);

  // Protection anti-suppression absolue du compte Fondateur
  const deleteFounderRes = attemptDeleteAdminAccount(storage, FOUNDER_ACCOUNT_ID);
  assert.equal(deleteFounderRes.ok, false);
  assert.equal(deleteFounderRes.blocked, true);
  assert.match(deleteFounderRes.error, /ANTI-SUPPRESSION/);
  assert.equal(
    deleteFounderRes.state.accounts.some((a) => a.id === FOUNDER_ACCOUNT_ID),
    true
  );

  // Continuité familiale : 0j actif, 60j alerte Épouse, 90j examen collégial Épouse/Fils/Fille
  assert.deepEqual(
    initialState.beneficiaries.map((b) => b.relation),
    ['Épouse', 'Fils', 'Fille']
  );
  const nowIso = new Date().toISOString();
  assert.equal(computeContinuityStage(nowIso, 0).stage, 'actif');
  assert.equal(computeContinuityStage(nowIso, 60).stage, 'alerte_60j');
  assert.equal(computeContinuityStage(nowIso, 90).stage, 'examen_90j');
});

test('7. Autorité Financière (FCFA) : interdit formellement de confirmer une transaction non vérifiée', () => {
  const storage = createMemoryStorage();
  const fin0 = loadFinanceState(storage);
  const unverifiedOp = fin0.operations.find((o) => o.verificationState === 'non_verifiee');
  assert.ok(unverifiedOp, 'Une opération non vérifiée de test doit exister');

  // Tentative de confirmation sur transaction non vérifiée -> DOIT ÉCHOUER
  const blockedConfirm = confirmSensitiveOperation(storage, unverifiedOp.id);
  assert.equal(blockedConfirm.ok, false);
  assert.match(blockedConfirm.error, /non vérifiée/);
  assert.equal(blockedConfirm.state.verifiedRevenueFcfa, 0);
  const stillUnconfirmed = blockedConfirm.state.operations.find(
    (o) => o.id === unverifiedOp.id
  );
  assert.notEqual(stillUnconfirmed.founderDecision, 'confirmee');

  // Blocage d'une transaction non vérifiée
  const blockedState = blockSensitiveOperation(storage, unverifiedOp.id);
  assert.equal(
    blockedState.operations.find((o) => o.id === unverifiedOp.id).founderDecision,
    'bloquee'
  );

  // Seule une transaction avec preuve vérifiée peut être confirmée par le Fondateur
  const verifiedOp = fin0.operations.find((o) => o.verificationState === 'preuve_verifiee');
  assert.ok(verifiedOp);
  const okConfirm = confirmSensitiveOperation(storage, verifiedOp.id);
  assert.equal(okConfirm.ok, true);
  assert.equal(okConfirm.state.verifiedRevenueFcfa, verifiedOp.amountFcfa);

  // Vérification de preuve + confirmation sur une nouvelle opération
  const badProof = attachVerifiedProofToOperation(storage, 'fin-op-2', '12');
  assert.equal(badProof.ok, false);
  const goodProof = attachVerifiedProofToOperation(storage, 'fin-op-2', 'MTN-BZV-998877');
  assert.equal(goodProof.ok, true);
  const confirmSecond = confirmSensitiveOperation(storage, 'fin-op-2');
  assert.equal(confirmSecond.ok, true);

  // Validation d'une grille tarifaire par le Fondateur
  const finWithTariff = activateOfficialTariff(storage, 'tarif-pro');
  const proTariff = finWithTariff.tariffs.find((t) => t.id === 'tarif-pro');
  assert.equal(proTariff.status, 'Validé par Fondateur');

  // Vérification du calcul automatique des commissions (5 %)
  const totalVerified = okConfirm.state.verifiedRevenueFcfa + confirmSecond.state.operations.find(o => o.id === 'fin-op-2').amountFcfa;
  assert.equal(confirmSecond.state.verifiedRevenueFcfa, totalVerified);
  assert.equal(confirmSecond.state.trackedCommissionsFcfa, Math.round(totalVerified * 0.05));

  // Vérification de l'inscription au journal d'audit
  const auditEntries = loadAuditLog(storage);
  assert.equal(auditEntries.some(e => e.action.includes('Tarif officiel validé par le Fondateur')), true);
  assert.equal(auditEntries.some(e => e.action.includes('Opération financière confirmée par le Fondateur')), true);
});

test('8. Journal d’Audit horodaté protégé et sauvegarde JSON de gouvernance', () => {
  const storage = createMemoryStorage();
  setupFounderPin(storage, '2026');
  const snap = createGovernanceBackupSnapshot(storage, { 'africa-map': 'disponible' }, []);
  assert.match(snap.json, /Ndolom Amine/);
  assert.match(snap.json, /L'intelligence propose, l'administration organise, le fondateur décide/);
  assert.equal(snap.meta.totalEntriesSaved >= 1, true);

  const log = loadAuditLog(storage);
  assert.equal(log.every((e) => e.protectedEntry === true && e.timestamp.length > 0), true);
  assert.equal(log.some((e) => e.category === 'SAUVEGARDE'), true);
  assert.equal(
    log.some((e) => /Ndolom Amine/i.test(e.actor)),
    false,
    'Le nom personnel du fondateur ne doit jamais apparaître dans le journal d’audit/modération'
  );
});

test('9. Ordre et statuts officiels des 12 modules selon Article 5 (Module 12 uniquement)', () => {
  assert.equal(ARTICLE_5_OFFICIAL_MODULES.length, 12);
  const expected = [
    [1, 'AFRI IA', 'disponible'],
    [2, 'AFRI VOICE', 'disponible'],
    [3, 'AFRI CALL', 'disponible'],
    [4, 'AFRI BUSINESS', 'disponible'],
    [5, 'AFRI PAY', 'en-preparation'],
    [6, 'AFRI CULTURE', 'disponible'],
    [7, 'AFRI NEWS', 'disponible'],
    [8, 'AFRI MAP', 'en-preparation'],
    [9, 'AFRI LEARN', 'en-preparation'],
    [10, 'AFRI COMMUNITY', 'disponible'],
    [11, 'AFRI CONNECT', 'en-test'],
    [12, 'AFRI MANAGEMENT', 'disponible'],
  ];
  assert.deepEqual(
    ARTICLE_5_OFFICIAL_MODULES.map((m) => [m.order, m.name, m.defaultStatus]),
    expected
  );
});

test('10. Journal par défaut (3 actions horodatées), Suivi Brazzaville et Registre rapide Fondateur', () => {
  assert.equal(DEFAULT_AUDIT_LOG.length, 3);
  assert.deepEqual(
    DEFAULT_AUDIT_LOG.map((e) => e.action),
    ['Validation module AFRI NEWS', 'Connexion Fondateur', 'Mise à jour Charte']
  );
  assert.equal(PILOT_FINANCE_OVERVIEW.grantsFcfa > 0, true);
  assert.equal(PILOT_FINANCE_OVERVIEW.deploymentBudgetFcfa > 0, true);

  const storage = createMemoryStorage();
  const updated = addValidatedFounderDecision(storage, 'Ouverture partenaire pilote Moungali');
  assert.equal(updated[0].title, 'Ouverture partenaire pilote Moungali');
  assert.equal(updated[0].status, 'approuvee');
  assert.match(updated[0].decidedBy, /Ndolom Amine/);
});

test('11. Restauration d’un établissement retiré (Seed et Ajouté par utilisateur) dans AFRI BUSINESS', () => {
  const storage = createMemoryStorage();
  const seedBiz = SEED_BUSINESSES[0];
  deleteBusinessListing(storage, seedBiz.id);
  assert.equal(loadBusinessModerationState(storage).deletedIds.includes(seedBiz.id), true);

  restoreBusinessListing(storage, seedBiz);
  assert.equal(loadBusinessModerationState(storage).deletedIds.includes(seedBiz.id), false);

  const customBiz = {
    id: 'biz-local-restore-1',
    name: 'Atelier Restauration Ouenzé',
    category: 'Artisanat & Mode',
    district: 'Ouenzé',
    city: 'Brazzaville',
    description: 'Créations locales.',
    priceLabel: 'Tenue',
    priceFcfa: 20000,
    verified: false,
    isUserAdded: true,
  };
  saveCustomBusinessListings(storage, [customBiz]);
  deleteBusinessListing(storage, customBiz.id);
  assert.equal(loadCustomBusinessListings(storage).length, 0);
  assert.equal(loadBusinessModerationState(storage).deletedIds.includes(customBiz.id), true);

  restoreBusinessListing(storage, customBiz);
  assert.equal(loadBusinessModerationState(storage).deletedIds.includes(customBiz.id), false);
  const restoredCustom = loadCustomBusinessListings(storage);
  assert.equal(restoredCustom.length, 1);
  assert.equal(restoredCustom[0].id, customBiz.id);
});

test('12. Grille tarifaire officielle (FCFA) : modification montant/périodicité, bascule Activer/Suspendre et persistance localStorage', () => {
  const storage = createMemoryStorage();

  assert.equal(normalizeTariffPeriod('Gratuit'), 'Gratuit');
  assert.equal(normalizeTariffPeriod('Mensuel (prévisionnel pilote)'), 'Mensuel');
  assert.equal(normalizeTariffPeriod('Annuel (prévisionnel pilote)'), 'Annuel');
  assert.equal(isTariffActiveOrValidated('Actif'), true);
  assert.equal(isTariffActiveOrValidated('Validé par Fondateur'), true);
  assert.equal(isTariffActiveOrValidated('En attente Fondateur'), false);

  // Validation des saisies invalides (vide ou négatif)
  const emptyErr = updateOfficialTariffDetails(storage, 'tarif-pro', '   ', 'Mensuel');
  assert.equal(emptyErr.ok, false);
  const negErr = updateOfficialTariffDetails(storage, 'tarif-pro', '-500', 'Mensuel');
  assert.equal(negErr.ok, false);

  // Mise à jour valide du montant et de la périodicité sur Niveau 2
  const updatedPro = updateOfficialTariffDetails(storage, 'tarif-pro', '5000', 'Annuel');
  assert.equal(updatedPro.ok, true);
  const reloaded1 = loadFinanceState(storage);
  const pro1 = reloaded1.tariffs.find((t) => t.id === 'tarif-pro');
  assert.equal(pro1.amountFcfa, 5000);
  assert.equal(pro1.period, 'Annuel');
  assert.equal(pro1.status, 'En attente Fondateur');

  // Bascule d'état : En attente -> Validé par Fondateur -> Suspendu (En attente)
  toggleOfficialTariffStatus(storage, 'tarif-pro');
  assert.equal(
    loadFinanceState(storage).tariffs.find((t) => t.id === 'tarif-pro').status,
    'Validé par Fondateur'
  );
  toggleOfficialTariffStatus(storage, 'tarif-pro');
  assert.equal(
    loadFinanceState(storage).tariffs.find((t) => t.id === 'tarif-pro').status,
    'En attente Fondateur'
  );

  // Suspension possible même sur Niveau 1 (Actif -> En attente Fondateur), puis réactivation
  suspendOfficialTariff(storage, 'tarif-citoyen');
  assert.equal(
    loadFinanceState(storage).tariffs.find((t) => t.id === 'tarif-citoyen').status,
    'En attente Fondateur'
  );
  toggleOfficialTariffStatus(storage, 'tarif-citoyen');
  assert.equal(
    loadFinanceState(storage).tariffs.find((t) => t.id === 'tarif-citoyen').status,
    'Validé par Fondateur'
  );

  const logs = loadAuditLog(storage);
  assert.equal(logs.some((e) => e.action.includes('Tarif officiel mis à jour par le Fondateur')), true);
  assert.equal(
    logs.some((e) => e.action.includes('Tarif officiel suspendu / mis en attente par le Fondateur')),
    true
  );
});

test('13. Validation des opérations sensibles (FCFA) : vérifier preuve & confirmer, débloquer/réexaminer et annuler la confirmation', () => {
  const storage = createMemoryStorage();

  // 1) Refus sans référence valide
  const emptyConfirm = verifyProofAndConfirmSensitiveOperation(storage, 'fin-op-1', '  ');
  assert.equal(emptyConfirm.ok, false);
  assert.equal(emptyConfirm.state.verifiedRevenueFcfa, 0);

  // 2) Vérifier preuve & confirmer -> ajoute montant aux recettes vérifiées et calcule 5 % de commission
  const okConfirm = verifyProofAndConfirmSensitiveOperation(storage, 'fin-op-1', 'MTN-CONF-2026');
  assert.equal(okConfirm.ok, true);
  assert.equal(okConfirm.state.verifiedRevenueFcfa, 25000);
  assert.equal(okConfirm.state.trackedCommissionsFcfa, 1250);
  const op1AfterConfirm = okConfirm.state.operations.find((o) => o.id === 'fin-op-1');
  assert.equal(op1AfterConfirm.founderDecision, 'confirmee');
  assert.equal(op1AfterConfirm.verificationState, 'preuve_verifiee');
  assert.equal(op1AfterConfirm.reference, 'MTN-CONF-2026');

  // 3) Annuler la confirmation -> soustrait montant et recalcule commission, remet en attente
  const cancelled = cancelConfirmedSensitiveOperation(storage, 'fin-op-1');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.state.verifiedRevenueFcfa, 0);
  assert.equal(cancelled.state.trackedCommissionsFcfa, 0);
  const op1AfterCancel = cancelled.state.operations.find((o) => o.id === 'fin-op-1');
  assert.equal(op1AfterCancel.founderDecision, 'en_attente');
  assert.equal(op1AfterCancel.verificationState, 'non_verifiee');

  // 4) Bloquer puis Débloquer / Réexaminer -> remet en attente de preuve
  const blocked = blockSensitiveOperation(storage, 'fin-op-2');
  const op2Blocked = blocked.operations.find((o) => o.id === 'fin-op-2');
  assert.equal(op2Blocked.founderDecision, 'bloquee');
  assert.equal(op2Blocked.verificationState, 'rejetee');

  const unblocked = unblockSensitiveOperation(storage, 'fin-op-2');
  const op2Unblocked = unblocked.operations.find((o) => o.id === 'fin-op-2');
  assert.equal(op2Unblocked.founderDecision, 'en_attente');
  assert.equal(op2Unblocked.verificationState, 'non_verifiee');

  const logs = loadAuditLog(storage);
  assert.equal(
    logs.some((e) => e.action.includes('Preuve vérifiée et opération financière confirmée')),
    true
  );
  assert.equal(
    logs.some((e) => e.action.includes('Confirmation financière annulée par le Fondateur')),
    true
  );
  assert.equal(
    logs.some((e) => e.action.includes('Opération financière débloquée pour réexamen')),
    true
  );
});

test('14. Pilote Brazzaville — Suivi Financier : ajustement prévisions budgétaires (montant + texte) et persistance localStorage', () => {
  const storage = createMemoryStorage();
  const initial = loadPilotBudgetState(storage);
  assert.equal(initial.grantsFcfa, PILOT_FINANCE_OVERVIEW.grantsFcfa);
  assert.equal(initial.deploymentBudgetFcfa, PILOT_FINANCE_OVERVIEW.deploymentBudgetFcfa);

  // Validation des erreurs
  const badAmount = updatePilotBudgetCard(storage, 'grants', '-100', 'Note valide');
  assert.equal(badAmount.ok, false);
  const emptyNote = updatePilotBudgetCard(storage, 'deployment', '2000000', '   ');
  assert.equal(emptyNote.ok, false);

  // Ajustement Subventions & Apports Fondateur
  const resGrants = updatePilotBudgetCard(
    storage,
    'grants',
    '3200000',
    'Dotation Fondateur Ndolom Amine élargie pour phase pilote.'
  );
  assert.equal(resGrants.ok, true);

  // Ajustement Budget de déploiement
  const resDep = updatePilotBudgetCard(
    storage,
    'deployment',
    '2100000',
    'Tests terrain Brazzaville + Google Play + infrastructure.'
  );
  assert.equal(resDep.ok, true);

  // Persistance après rechargement
  const reloaded = loadPilotBudgetState(storage);
  assert.equal(reloaded.grantsFcfa, 3200000);
  assert.equal(reloaded.grantsNote, 'Dotation Fondateur Ndolom Amine élargie pour phase pilote.');
  assert.equal(reloaded.deploymentBudgetFcfa, 2100000);
  assert.equal(reloaded.deploymentNote, 'Tests terrain Brazzaville + Google Play + infrastructure.');

  const logs = loadAuditLog(storage);
  assert.equal(
    logs.some((e) => e.action.includes('Budget prévisionnel (Subventions & Apports) ajusté')),
    true
  );
  assert.equal(
    logs.some((e) => e.action.includes('Budget prévisionnel de déploiement ajusté')),
    true
  );
});

test('15. Feuille de route officielle (4 étapes fixes) et données réelles Fondateur initialisées à 0', () => {
  assert.equal(AFRINEXIA_OFFICIAL_V23.roadmap.length, 4);
  assert.deepEqual(
    AFRINEXIA_OFFICIAL_V23.roadmap.map((r) => [r.stageNumber, r.statusBadge]),
    [
      [1, 'Actif'],
      [2, 'En cours'],
      [3, 'Prochainement'],
      [4, 'Vision'],
    ]
  );
  assert.match(AFRINEXIA_OFFICIAL_V23.roadmap[0].step, /Étape 1 — Lancement Pilote & Écosystème Local/);
  assert.match(AFRINEXIA_OFFICIAL_V23.roadmap[1].step, /Étape 2 — Activation Complète des 12 Modules/);
  assert.match(AFRINEXIA_OFFICIAL_V23.roadmap[2].step, /Étape 3 — Paiements Mobile Money & Couverture Nationale/);
  assert.match(AFRINEXIA_OFFICIAL_V23.roadmap[3].step, /Étape 4 — Expansion Régionale & Internationale/);

  const storage = createMemoryStorage();
  // Compteurs initiaux strictement à 0 sans données réelles enregistrées
  assert.equal(loadRealFounderDecisions(storage).length, 0);
  assert.equal(loadRealFinanceOperations(storage).length, 0);

  // Ajout réel d'une proposition puis approbation/refus par le Fondateur
  const withProposal = addRealFounderDecisionProposal(storage, {
    title: 'Validation corridor Pointe-Noire',
    category: 'Partenariat',
    proposedBy: 'AFRI CONNECT',
    summary: 'Partenariat logistique réel.',
    impactFcfa: '0 FCFA (pilote)',
  });
  assert.equal(withProposal.length, 1);
  assert.equal(withProposal[0].status, 'en_attente');

  const approved = decideRealFounderProposal(storage, withProposal[0].id, 'approuvee');
  assert.equal(approved[0].status, 'approuvee');

  const quick = addRealValidatedFounderDecision(storage, 'Ouverture annuaire Poto-Poto');
  assert.equal(quick.length, 2);
  assert.equal(quick[0].status, 'approuvee');
  assert.equal(loadRealFounderDecisions(storage).length, 2);
});

test('16. Compteur automatique des modules configurés (Actif / Disponible) et bascule des règles d’accès public', () => {
  // Par défaut (sans override) : 8 modules ont defaultStatus = 'disponible'
  assert.equal(countConfiguredActiveModules({}), 8);

  // Activer un module 'en-test' (AFRI CONNECT) ou 'en-preparation' (AFRI PAY) incrémente en temps réel
  const withConnect = { 'africa-connect': 'disponible' };
  assert.equal(countConfiguredActiveModules(withConnect), 9);

  const withAllNonAvailable = {
    'africa-connect': 'disponible',
    'africa-map': 'disponible',
    'africa-learn': 'disponible',
    'africa-pay': 'disponible',
  };
  assert.equal(countConfiguredActiveModules(withAllNonAvailable), 12);

  // Passer un module actif en 'en-test' décrémente automatiquement le compteur
  assert.equal(countConfiguredActiveModules({ 'africa-news': 'en-test' }), 7);

  // Bascule interrupteur Actif <-> En cours
  assert.equal(toggleModuleActiveStatus({ defaultStatus: 'en-preparation' }, 'en-preparation'), 'disponible');
  assert.equal(toggleModuleActiveStatus({ defaultStatus: 'en-preparation' }, 'disponible'), 'en-preparation');
  assert.equal(toggleModuleActiveStatus({ defaultStatus: 'en-test' }, 'en-test'), 'disponible');
  assert.equal(toggleModuleActiveStatus({ defaultStatus: 'disponible' }, 'disponible'), 'en-test');
});

test('17. Commande d’activation des modules (12 AFRI MANAGEMENT) : sécurité isAdminVerified, confirmation Disponible, audit date+auteur et sync filtres', () => {
  const storage = createMemoryStorage();
  const initialAuditCount = loadAuditLog(storage).length;

  // 1) Action rapide "Activer Disponible" uniquement pour les modules "En test" et admin vérifié
  assert.equal(canQuickActivateModule('en-test', true), true);
  assert.equal(canQuickActivateModule('disponible', true), false);
  assert.equal(canQuickActivateModule('en-preparation', true), false);
  assert.equal(canQuickActivateModule('en-test', false), false);

  // 2) Un utilisateur non vérifié (ex: Visiteur AFRINEXIA) ne peut pas activer de module
  const denied = applyVerifiedModuleStatusChange(storage, {
    isAdminVerified: false,
    moduleId: 'africa-connect',
    moduleName: 'AFRI CONNECT',
    currentStatus: 'en-test',
    nextStatus: 'disponible',
    confirmed: true,
    author: 'Visiteur AFRINEXIA',
    overrides: {},
  });
  assert.equal(denied.ok, false);
  assert.deepEqual(loadModuleStatusOverrides(storage), {});
  assert.equal(loadAuditLog(storage).length, initialAuditCount);

  // 3) Passer en "Disponible" exige une confirmation explicite avant mutation
  assert.equal(requiresModuleActivationConfirmation('en-test', 'disponible'), true);
  assert.equal(requiresModuleActivationConfirmation('en-preparation', 'disponible'), true);
  assert.equal(requiresModuleActivationConfirmation('disponible', 'en-test'), false);

  const needsConfirm = applyVerifiedModuleStatusChange(storage, {
    isAdminVerified: true,
    moduleId: 'africa-connect',
    moduleName: 'AFRI CONNECT',
    currentStatus: 'en-test',
    nextStatus: 'disponible',
    confirmed: false,
    author: 'Administrateur AFRINEXIA',
    overrides: {},
  });
  assert.equal(needsConfirm.ok, false);
  assert.equal(needsConfirm.needsConfirmation, true);
  assert.deepEqual(loadModuleStatusOverrides(storage), {});
  assert.equal(loadAuditLog(storage).length, initialAuditCount);

  // 4) Après confirmation : statut enregistré, audit horodaté + auteur, filtres accueil synchronisés
  const confirmedRes = applyVerifiedModuleStatusChange(storage, {
    isAdminVerified: true,
    moduleId: 'africa-connect',
    moduleName: 'AFRI CONNECT',
    currentStatus: 'en-test',
    nextStatus: 'disponible',
    confirmed: true,
    author: 'Administrateur AFRINEXIA',
    overrides: {},
  });
  assert.equal(confirmedRes.ok, true);
  assert.equal(confirmedRes.nextOverrides['africa-connect'], 'disponible');
  assert.equal(loadModuleStatusOverrides(storage)['africa-connect'], 'disponible');

  const logs = loadAuditLog(storage);
  assert.equal(logs.length, initialAuditCount + 1);
  assert.equal(logs[0].category, 'MODULES');
  assert.equal(logs[0].actor, 'Administrateur AFRINEXIA');
  assert.match(logs[0].timestamp, /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/);
  assert.match(logs[0].action, /AFRI CONNECT.*Disponible/);
  assert.match(logs[0].details, /Administrateur AFRINEXIA/);

  const dispoList = filterModules(OFFICIAL_MODULES, confirmedRes.nextOverrides, '', 'disponible');
  const testList = filterModules(OFFICIAL_MODULES, confirmedRes.nextOverrides, '', 'en-test');
  assert.equal(dispoList.some((m) => m.id === 'africa-connect'), true);
  assert.equal(testList.some((m) => m.id === 'africa-connect'), false);
});






