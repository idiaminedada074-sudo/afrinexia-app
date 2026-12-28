import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFRI_PAY_MOTIVES,
  buildDemoReceipt,
  buildSpecimenQrMatrix,
  formatDemoReceiptText,
  loadDemoReceipts,
  loadRealDemoReceipts,
  saveDemoReceipts,
  updateDemoReceiptApprovalStatus,
} from '../src/utils/payHelpers.ts';
import { OFFICIAL_MODULES } from '../src/utils/ecosystem.ts';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
}

test('1. Statut de 11. AFRI PAY reste strictement En préparation sur l’accueil', () => {
  const mod = OFFICIAL_MODULES.find((m) => m.id === 'africa-pay');
  assert.ok(mod);
  assert.equal(mod.defaultStatus, 'en-preparation');
});

test('2. Simulateur Mobile Money génère un reçu vérifiable SPECIMEN / DÉMO avec référence fictive et matrice QR', () => {
  assert.ok(AFRI_PAY_MOTIVES.includes('Abonnement AFRINEXIA Pro'));
  assert.ok(AFRI_PAY_MOTIVES.includes('Achat AFRI BUSINESS'));

  const receipt = buildDemoReceipt({
    operator: 'MTN MoMo',
    motive: 'Abonnement AFRINEXIA Pro',
    amountFcfa: 2500,
    testPhone: '+242 06 000 00 00',
    now: new Date('2026-12-16T14:00:00Z'),
  });

  assert.equal(receipt.specimenLabel, 'SPECIMEN / DÉMO');
  assert.match(receipt.reference, /^AFX-DEMO-2026-/);
  assert.equal(receipt.operator, 'MTN MoMo');
  assert.equal(receipt.amountFcfa, 2500);
  assert.match(receipt.verificationCode, /SPECIMEN \/ DÉMO/);

  const matrix = buildSpecimenQrMatrix(receipt.reference);
  assert.equal(matrix.length, 15);
  assert.equal(matrix[0].length, 15);
  assert.equal(matrix[0][0], true); // Coin de repérage QR

  const text = formatDemoReceiptText(receipt);
  assert.match(text, /SPECIMEN \/ DÉMO/);
  assert.match(text, /2\s500 FCFA/);
  assert.equal(text.includes('*'), false);
});

test('3. Journal des reçus de test persisté localement dans localStorage', () => {
  const storage = createMemoryStorage();
  const initial = loadDemoReceipts(storage);
  assert.ok(initial.length >= 2);
  assert.ok(initial.every((r) => r.specimenLabel === 'SPECIMEN / DÉMO'));

  const generated = buildDemoReceipt({
    operator: 'Airtel Money',
    motive: 'Achat AFRI BUSINESS',
    amountFcfa: 18500,
  });

  saveDemoReceipts(storage, [generated, ...initial]);
  const reloaded = loadDemoReceipts(storage);
  assert.equal(reloaded[0].id, generated.id);
  assert.equal(reloaded[0].operator, 'Airtel Money');
  assert.equal(reloaded[0].motive, 'Achat AFRI BUSINESS');
  assert.equal(reloaded[0].specimenLabel, 'SPECIMEN / DÉMO');
});

test('4. Compteur réel des reçus initialisé à 0 hors démos seed et approbation/refus admin', () => {
  const storage = createMemoryStorage();
  assert.equal(loadRealDemoReceipts(storage).length, 0);

  const realReceipt = buildDemoReceipt({
    operator: 'MTN MoMo',
    motive: 'Achat AFRI BUSINESS',
    amountFcfa: 12000,
  });
  saveDemoReceipts(storage, [realReceipt, ...loadDemoReceipts(storage)]);

  const realList = loadRealDemoReceipts(storage);
  assert.equal(realList.length, 1);
  assert.equal(realList[0].approvalStatus, 'en_attente');

  updateDemoReceiptApprovalStatus(storage, realReceipt.id, 'approuve');
  assert.equal(loadRealDemoReceipts(storage)[0].approvalStatus, 'approuve');

  updateDemoReceiptApprovalStatus(storage, realReceipt.id, 'refuse');
  assert.equal(loadRealDemoReceipts(storage)[0].approvalStatus, 'refuse');
});

