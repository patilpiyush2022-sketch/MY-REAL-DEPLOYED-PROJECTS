import type {
  ExtractedDocument,
  ExtractedFinancials,
  LineItem,
  ReconciliationCheck,
  ReconciliationResult,
} from '../types/extractor';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function safeNum(val: number | null | undefined): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

export function computeReconciliation(
  financials: ExtractedFinancials,
  lineItems: LineItem[]
): ReconciliationResult {
  const checks: ReconciliationCheck[] = [];
  const lineItemsSum = round2(
    lineItems.reduce((acc, item) => acc + safeNum(item.lineTotal), 0)
  );

  // Check 1: Line items sum vs Subtotal (when both exist)
  if (lineItems.length > 0 && financials.subtotal !== null) {
    const variance = round2(lineItemsSum - financials.subtotal);
    checks.push({
      label: 'Line Items Sum vs. Subtotal',
      expected: round2(financials.subtotal),
      actual: lineItemsSum,
      variance,
      passed: Math.abs(variance) <= 0.02,
    });
  }

  // Check 2: Subtotal (or Line Items Sum) + Tax + Shipping + Tip - Discount vs Total Amount
  const baseAmount =
    financials.subtotal !== null
      ? financials.subtotal
      : lineItems.length > 0
        ? lineItemsSum
        : null;

  let expectedGrandTotal: number | null = null;
  let varianceAmount = 0;

  if (baseAmount !== null && financials.totalAmount !== null) {
    expectedGrandTotal = round2(
      baseAmount +
        safeNum(financials.taxAmount) +
        safeNum(financials.shippingAmount) +
        safeNum(financials.tipAmount) -
        safeNum(financials.discountAmount)
    );
    varianceAmount = round2(financials.totalAmount - expectedGrandTotal);
    checks.push({
      label: 'Components Sum vs. Grand Total',
      expected: expectedGrandTotal,
      actual: round2(financials.totalAmount),
      variance: varianceAmount,
      passed: Math.abs(varianceAmount) <= 0.02,
    });
  }

  // Check 3: Per-line quantity * unitPrice sanity check (warn if aggregate line mismatch)
  if (lineItems.length > 0) {
    const computedLinesSum = round2(
      lineItems.reduce(
        (acc, item) => acc + safeNum(item.quantity) * safeNum(item.unitPrice) + safeNum(item.taxAmount),
        0
      )
    );
    const lineFormulaVariance = round2(lineItemsSum - computedLinesSum);
    if (Math.abs(lineFormulaVariance) > 0.05) {
      checks.push({
        label: 'Qty × Unit Price vs. Line Totals',
        expected: computedLinesSum,
        actual: lineItemsSum,
        variance: lineFormulaVariance,
        passed: false,
      });
    }
  }

  const isBalanced = checks.every((c) => c.passed);
  const primaryVariance =
    checks.find((c) => !c.passed)?.variance ?? varianceAmount;

  return {
    isBalanced,
    lineItemsSum,
    expectedGrandTotal,
    varianceAmount: primaryVariance,
    checks,
  };
}

export function deriveDocumentStatus(
  reconciliation: ReconciliationResult,
  anomalies: string[],
  hasError?: boolean
): ExtractedDocument['status'] {
  if (hasError) return 'error';
  if (!reconciliation.isBalanced || anomalies.length > 0) {
    return 'needs_review';
  }
  return 'verified';
}

export function formatCurrency(
  amount: number | null | undefined,
  currencyCode = 'USD'
): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }
  const cleanCode = /^[A-Z]{3}$/.test(currencyCode.trim().toUpperCase())
    ? currencyCode.trim().toUpperCase()
    : 'USD';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: cleanCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${cleanCode} ${amount.toFixed(2)}`;
  }
}
