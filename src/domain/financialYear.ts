import type { InvoiceRecord } from './types';

/**
 * Returns the Indian financial year string (April 1 to March 31), e.g. "2026-27".
 * Falls back to current system date if isoDate is empty/invalid.
 */
export function getFinancialYear(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  let year: number;
  let month: number;

  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
  }

  const startYear = month >= 4 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

export function normalizeBillNo(billNo: string): string {
  return billNo.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Checks whether another invoice in the same financial year already uses the same Bill No.
 */
export function findDuplicateBillInvoices(
  invoices: InvoiceRecord[],
  billNo: string,
  financialYear: string,
  excludeInvoiceId?: string,
): InvoiceRecord[] {
  const normalized = normalizeBillNo(billNo);
  if (!normalized) return [];

  return invoices.filter((inv) => {
    if (excludeInvoiceId && inv.id === excludeInvoiceId) return false;
    if (inv.financialYear !== financialYear) return false;
    return normalizeBillNo(inv.billNo) === normalized;
  });
}

/**
 * Future-ready helper for automatic bill numbering within a financial year.
 * Not enforced automatically in v1 — returns the next integer suggestion if numeric bills exist.
 */
export function suggestNextBillNo(invoices: InvoiceRecord[], financialYear: string): string {
  let maxNum = 0;
  for (const inv of invoices) {
    if (inv.financialYear !== financialYear) continue;
    const trimmed = inv.billNo.trim();
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (n > maxNum) maxNum = n;
    }
  }
  return maxNum > 0 ? String(maxNum + 1) : '1';
}
