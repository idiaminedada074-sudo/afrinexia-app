/**
 * Moteur de calcul déterministe en TypeScript pour AFRI IA (Module 01) — Phase 2 :
 * - Marges commerciales (taux de marge, taux de marque)
 * - Prix de revient et prix de vente en FCFA
 * - Remises et calculs de devis / proforma
 * - Budgets et soldes en FCFA
 * - Seuils de rentabilité (point mort)
 * - Formatage et conversions numériques
 */

export interface MarginCalculationResult {
  costPriceFcfa: number;
  sellingPriceFcfa: number;
  marginFcfa: number;
  marginRatePercent: number; // Taux de marge (%)
  markupRatePercent: number; // Taux de marque (%)
  isProfitable: boolean;
}

export interface DiscountCalculationResult {
  unitPriceFcfa: number;
  quantity: number;
  grossTotalFcfa: number;
  discountAmountFcfa: number;
  netTotalFcfa: number;
}

export interface BudgetCalculationResult {
  totalIncomeFcfa: number;
  totalExpensesFcfa: number;
  netBalanceFcfa: number;
  savingsRatePercent: number;
  isBalanced: boolean;
}

export interface BreakEvenCalculationResult {
  fixedCostsFcfa: number;
  unitSellingPriceFcfa: number;
  unitVariableCostFcfa: number;
  unitContributionMarginFcfa: number;
  breakEvenQuantity: number;
  breakEvenTurnoverFcfa: number;
}

export interface ProformaLineItemInput {
  designation: string;
  quantity: number;
  unitPriceFcfa: number;
}

export interface ProformaCalculationResult {
  items: Array<{
    designation: string;
    quantity: number;
    unitPriceFcfa: number;
    totalFcfa: number;
  }>;
  subtotalFcfa: number;
  discountFcfa: number;
  totalTtcFcfa: number;
}

export function calculateCommercialMargin(
  costPrice: number,
  sellingPrice: number
): MarginCalculationResult {
  const cost = Math.max(0, Math.round(Number(costPrice) || 0));
  const selling = Math.max(0, Math.round(Number(sellingPrice) || 0));
  const margin = selling - cost;
  const marginRatePercent = cost > 0 ? Number(((margin / cost) * 100).toFixed(2)) : 0;
  const markupRatePercent = selling > 0 ? Number(((margin / selling) * 100).toFixed(2)) : 0;

  return {
    costPriceFcfa: cost,
    sellingPriceFcfa: selling,
    marginFcfa: margin,
    marginRatePercent,
    markupRatePercent,
    isProfitable: margin > 0,
  };
}

export function calculateSellingPriceFromCost(
  costPrice: number,
  targetMarginRatePercent: number
): MarginCalculationResult {
  const cost = Math.max(0, Math.round(Number(costPrice) || 0));
  const rate = Math.max(0, Number(targetMarginRatePercent) || 0);
  const selling = Math.round(cost * (1 + rate / 100));
  return calculateCommercialMargin(cost, selling);
}

export function calculateCostFromSelling(
  sellingPrice: number,
  targetMarkupRatePercent: number
): MarginCalculationResult {
  const selling = Math.max(0, Math.round(Number(sellingPrice) || 0));
  const rate = Math.min(99.99, Math.max(0, Number(targetMarkupRatePercent) || 0));
  const cost = Math.round(selling * (1 - rate / 100));
  return calculateCommercialMargin(cost, selling);
}

export function calculateDiscount(
  unitPriceFcfa: number,
  quantity: number,
  discountPercent = 0,
  discountFlatAmountFcfa = 0
): DiscountCalculationResult {
  const price = Math.max(0, Math.round(Number(unitPriceFcfa) || 0));
  const qty = Math.max(1, Math.round(Number(quantity) || 1));
  const grossTotal = price * qty;
  const percentDiscount = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const flatDiscount = Math.max(0, Math.round(Number(discountFlatAmountFcfa) || 0));

  const percentAmount = Math.round(grossTotal * (percentDiscount / 100));
  const totalDiscount = Math.min(grossTotal, percentAmount + flatDiscount);
  const netTotal = Math.max(0, grossTotal - totalDiscount);

  return {
    unitPriceFcfa: price,
    quantity: qty,
    grossTotalFcfa: grossTotal,
    discountAmountFcfa: totalDiscount,
    netTotalFcfa: netTotal,
  };
}

export function calculateBudgetSummary(
  totalIncome: number,
  totalExpenses: number
): BudgetCalculationResult {
  const income = Math.max(0, Math.round(Number(totalIncome) || 0));
  const expenses = Math.max(0, Math.round(Number(totalExpenses) || 0));
  const netBalance = income - expenses;
  const savingsRate = income > 0 ? Number((Math.max(0, netBalance / income) * 100).toFixed(2)) : 0;

  return {
    totalIncomeFcfa: income,
    totalExpensesFcfa: expenses,
    netBalanceFcfa: netBalance,
    savingsRatePercent: savingsRate,
    isBalanced: netBalance >= 0,
  };
}

export function calculateBreakEvenPoint(
  fixedCostsFcfa: number,
  unitSellingPriceFcfa: number,
  unitVariableCostFcfa: number
): BreakEvenCalculationResult {
  const fixedCosts = Math.max(0, Math.round(Number(fixedCostsFcfa) || 0));
  const unitPrice = Math.max(0, Math.round(Number(unitSellingPriceFcfa) || 0));
  const unitVarCost = Math.max(0, Math.round(Number(unitVariableCostFcfa) || 0));
  const unitMargin = unitPrice - unitVarCost;

  const breakEvenQty = unitMargin > 0 ? Math.ceil(fixedCosts / unitMargin) : 0;
  const breakEvenTurnover = breakEvenQty * unitPrice;

  return {
    fixedCostsFcfa: fixedCosts,
    unitSellingPriceFcfa: unitPrice,
    unitVariableCostFcfa: unitVarCost,
    unitContributionMarginFcfa: unitMargin,
    breakEvenQuantity: breakEvenQty,
    breakEvenTurnoverFcfa: breakEvenTurnover,
  };
}

export function calculateProformaQuote(
  items: ProformaLineItemInput[],
  globalDiscountPercent = 0
): ProformaCalculationResult {
  const safeItems = Array.isArray(items) ? items : [];
  let subtotal = 0;
  const processed = safeItems.map((item) => {
    const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
    const unitPrice = Math.max(0, Math.round(Number(item.unitPriceFcfa) || 0));
    const total = qty * unitPrice;
    subtotal += total;
    return {
      designation: typeof item.designation === 'string' && item.designation.trim() ? item.designation.trim() : 'Article',
      quantity: qty,
      unitPriceFcfa: unitPrice,
      totalFcfa: total,
    };
  });

  const discRate = Math.min(100, Math.max(0, Number(globalDiscountPercent) || 0));
  const discountFcfa = Math.round(subtotal * (discRate / 100));
  const totalTtcFcfa = Math.max(0, subtotal - discountFcfa);

  return {
    items: processed,
    subtotalFcfa: subtotal,
    discountFcfa,
    totalTtcFcfa,
  };
}

export function formatFcfaAmount(amount: number): string {
  const formatted = new Intl.NumberFormat('fr-FR').format(Math.round(Number(amount) || 0));
  return `${formatted.replace(/[\s\u202f\u00a0]/g, ' ')} FCFA`;
}
