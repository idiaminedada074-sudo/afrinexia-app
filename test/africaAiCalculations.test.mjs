import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCommercialMargin,
  calculateSellingPriceFromCost,
  calculateCostFromSelling,
  calculateDiscount,
  calculateBudgetSummary,
  calculateBreakEvenPoint,
  calculateProformaQuote,
  formatFcfaAmount,
} from '../src/utils/africaAiCalculations.ts';

test('1. Moteur de calcul — Marges commerciales et prix', () => {
  const margin = calculateCommercialMargin(10000, 15000);
  assert.equal(margin.costPriceFcfa, 10000);
  assert.equal(margin.sellingPriceFcfa, 15000);
  assert.equal(margin.marginFcfa, 5000);
  assert.equal(margin.marginRatePercent, 50.0);
  assert.equal(margin.markupRatePercent, 33.33);
  assert.equal(margin.isProfitable, true);

  const sp = calculateSellingPriceFromCost(8000, 25);
  assert.equal(sp.sellingPriceFcfa, 10000);
  assert.equal(sp.marginFcfa, 2000);

  const cp = calculateCostFromSelling(20000, 40);
  assert.equal(cp.costPriceFcfa, 12000);
  assert.equal(cp.marginFcfa, 8000);
});

test('2. Moteur de calcul — Remises et volumes (FCFA)', () => {
  const disc = calculateDiscount(5000, 4, 10, 500);
  // Gross: 5000 * 4 = 20000. 10% = 2000. Flat = 500. Total discount = 2500. Net = 17500.
  assert.equal(disc.grossTotalFcfa, 20000);
  assert.equal(disc.discountAmountFcfa, 2500);
  assert.equal(disc.netTotalFcfa, 17500);
});

test('3. Moteur de calcul — Budgets et soldes en FCFA', () => {
  const budget = calculateBudgetSummary(250000, 180000);
  assert.equal(budget.totalIncomeFcfa, 250000);
  assert.equal(budget.totalExpensesFcfa, 180000);
  assert.equal(budget.netBalanceFcfa, 70000);
  assert.equal(budget.savingsRatePercent, 28.0);
  assert.equal(budget.isBalanced, true);

  const deficit = calculateBudgetSummary(100000, 120000);
  assert.equal(deficit.netBalanceFcfa, -20000);
  assert.equal(deficit.savingsRatePercent, 0);
  assert.equal(deficit.isBalanced, false);
});

test('4. Moteur de calcul — Seuil de rentabilité (Point mort)', () => {
  const bep = calculateBreakEvenPoint(600000, 10000, 4000);
  // Unit margin: 10000 - 4000 = 6000. Qty: 600000 / 6000 = 100 units. Turnover: 100 * 10000 = 1000000.
  assert.equal(bep.unitContributionMarginFcfa, 6000);
  assert.equal(bep.breakEvenQuantity, 100);
  assert.equal(bep.breakEvenTurnoverFcfa, 1000000);
});

test('5. Moteur de calcul — Devis proforma et formatage FCFA', () => {
  const quote = calculateProformaQuote(
    [
      { designation: 'Sac de manioc', quantity: 2, unitPriceFcfa: 15000 },
      { designation: 'Huile de palme (bidon)', quantity: 1, unitPriceFcfa: 12000 },
    ],
    5
  );
  // Subtotal: (2*15000) + 12000 = 42000. Discount 5%: 2100. Total TTC: 39900.
  assert.equal(quote.subtotalFcfa, 42000);
  assert.equal(quote.discountFcfa, 2100);
  assert.equal(quote.totalTtcFcfa, 39900);
  assert.equal(formatFcfaAmount(39900), '39 900 FCFA');
});
