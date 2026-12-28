/**
 * Logique pure et persistance locale pour le module 11. AFRI PAY (Mode Démonstration uniquement) :
 * - Motifs prédéfinis (Abonnement AFRINEXIA Pro, Achat AFRI BUSINESS, etc.)
 * - Génération de références fictives SPECIMEN / DÉMO et matrice QR déterministe
 * - Sauvegarde locale (localStorage) du journal des reçus de test
 */

import { SEED_TRANSACTIONS, type PayTransaction } from '../data/seedData';
import { formatFcfa } from './ecosystem';

export const PAY_DEMO_RECEIPTS_STORAGE_KEY = 'aa_pay_demo_receipts_v1';

export type MobileMoneyOperator = 'MTN MoMo' | 'Airtel Money';

export const AFRI_PAY_MOTIVES = [
  'Abonnement AFRINEXIA Pro',
  'Achat AFRI BUSINESS',
  'Formation certifiante AFRI LEARN',
  'Autre motif personnalisé',
] as const;

export type AfriPayMotive = (typeof AFRI_PAY_MOTIVES)[number];

export interface DemoPayReceipt {
  id: string;
  reference: string;
  specimenLabel: 'SPECIMEN / DÉMO';
  operator: MobileMoneyOperator;
  motive: string;
  amountFcfa: number;
  testPhone?: string;
  dateLabel: string;
  verificationCode: string;
  isSeedDemo?: boolean;
  approvalStatus?: 'en_attente' | 'approuve' | 'refuse';
}

export interface PayStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DEFAULT_DEMO_RECEIPTS: DemoPayReceipt[] = SEED_TRANSACTIONS.map((tx: PayTransaction) => ({
  id: tx.id,
  reference: `${tx.reference}-DEMO`,
  specimenLabel: 'SPECIMEN / DÉMO',
  operator: tx.channel === 'Airtel Money' ? 'Airtel Money' : 'MTN MoMo',
  motive: tx.label,
  amountFcfa: tx.amountFcfa,
  dateLabel: tx.date,
  verificationCode: `SPECIMEN-DEMO-${tx.id.toUpperCase()}`,
  isSeedDemo: true,
  approvalStatus: 'en_attente',
}));

export function buildDemoReceipt(input: {
  operator: MobileMoneyOperator;
  motive: string;
  customMotive?: string;
  amountFcfa: number;
  testPhone?: string;
  now?: Date;
}): DemoPayReceipt {
  const now = input.now ?? new Date();
  const safeAmount = Math.max(100, Math.round(Number(input.amountFcfa) || 1000));
  const resolvedMotive =
    input.motive === 'Autre motif personnalisé'
      ? input.customMotive?.trim() || 'Paiement démonstration'
      : input.motive.trim() || 'Abonnement AFRINEXIA Pro';

  const suffix = String(now.getTime()).slice(-5);
  const reference = `AFX-DEMO-${now.getFullYear()}-${suffix}`;
  const verificationCode = `SPECIMEN / DÉMO · ${reference} · ${input.operator.toUpperCase()} · ${safeAmount} XAF`;

  const dateStr = now.toLocaleDateString('fr-FR');
  const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  return {
    id: `pay-demo-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    reference,
    specimenLabel: 'SPECIMEN / DÉMO',
    operator: input.operator,
    motive: resolvedMotive,
    amountFcfa: safeAmount,
    testPhone: input.testPhone?.trim() || undefined,
    dateLabel: `${dateStr} · ${timeStr}`,
    verificationCode,
    isSeedDemo: false,
    approvalStatus: 'en_attente',
  };
}

/**
 * Génère une matrice QR visuelle déterministe 15x15 pour l'aperçu du reçu SPECIMEN / DÉMO.
 */
export function buildSpecimenQrMatrix(seedText: string, size = 15): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  // Motifs de repérage dans 3 coins (haut-gauche, haut-droite, bas-gauche)
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const isBorder = r === 0 || r === 4 || c === 0 || c === 4;
        const isCenter = r === 2 && c === 2;
        if (r0 + r < size && c0 + c < size) {
          matrix[r0 + r][c0 + c] = isBorder || isCenter;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= size - 6;
      const inBottomLeft = r >= size - 6 && c < 6;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (hash >>> 0) % 2 === 0;
    }
  }

  return matrix;
}

export function formatDemoReceiptText(receipt: DemoPayReceipt): string {
  const lines = [
    `RECU DE SIMULATION AFRI PAY (${receipt.specimenLabel})`,
    `Reference : ${receipt.reference}`,
    `Operateur : ${receipt.operator} (Brazzaville)`,
    `Motif : ${receipt.motive}`,
    `Montant : ${formatFcfa(receipt.amountFcfa)}`,
    receipt.testPhone ? `Numero test : ${receipt.testPhone}` : '',
    `Date : ${receipt.dateLabel}`,
    `Code verification : ${receipt.verificationCode}`,
    `Statut : SPECIMEN / DEMO - Aucun debit reel effectue`,
  ].filter(Boolean);

  return lines.join('\n');
}

export function loadDemoReceipts(storage: PayStorageLike | null): DemoPayReceipt[] {
  if (!storage) return [...DEFAULT_DEMO_RECEIPTS];
  try {
    const raw = storage.getItem(PAY_DEMO_RECEIPTS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_DEMO_RECEIPTS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_DEMO_RECEIPTS];
    return parsed
      .filter(
        (item): item is DemoPayReceipt =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.reference === 'string' &&
          typeof item.motive === 'string' &&
          typeof item.amountFcfa === 'number'
      )
      .map((item) => ({
        ...item,
        specimenLabel: 'SPECIMEN / DÉMO',
      }));
  } catch {
    return [...DEFAULT_DEMO_RECEIPTS];
  }
}

export function saveDemoReceipts(
  storage: PayStorageLike | null,
  receipts: DemoPayReceipt[]
): void {
  if (!storage) return;
  try {
    storage.setItem(PAY_DEMO_RECEIPTS_STORAGE_KEY, JSON.stringify(receipts.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Retourne uniquement les reçus réellement enregistrés par l'utilisateur (hors exemples démo).
 * Retourne [] (compteur = 0) tant qu'aucun reçu réel n'a été créé.
 */
export function loadRealDemoReceipts(storage: PayStorageLike | null): DemoPayReceipt[] {
  return loadDemoReceipts(storage).filter((r) => !r.isSeedDemo);
}

export function updateDemoReceiptApprovalStatus(
  storage: PayStorageLike | null,
  receiptId: string,
  approvalStatus: 'approuve' | 'refuse'
): DemoPayReceipt[] {
  const current = loadDemoReceipts(storage);
  const next = current.map((r) =>
    r.id === receiptId ? { ...r, approvalStatus } : r
  );
  saveDemoReceipts(storage, next);
  return next;
}
