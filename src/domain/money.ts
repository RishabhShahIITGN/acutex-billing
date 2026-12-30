import type { ComputedInvoiceTotals, InvoiceLineItem, InvoiceRecord } from './types';

interface ScaledDecimal {
  value: bigint;
  scale: bigint;
  negative: boolean;
}

const DECIMAL_RE = /^\d*(?:\.\d*)?$/;

/**
 * Parses a decimal string strictly into an exact BigInt numerator and power-of-10 denominator.
 * Avoids IEEE-754 floating-point errors entirely.
 */
export function parseScaledDecimal(raw: string): ScaledDecimal | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;

  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  if (!unsigned || unsigned === '.' || !DECIMAL_RE.test(unsigned)) {
    return null;
  }

  const dotIdx = unsigned.indexOf('.');
  if (dotIdx === -1) {
    return { value: BigInt(unsigned), scale: 1n, negative };
  }

  const intPart = unsigned.slice(0, dotIdx) || '0';
  const fracPart = unsigned.slice(dotIdx + 1) || '';
  const digits = intPart + fracPart;
  const scale = 10n ** BigInt(fracPart.length);
  return { value: BigInt(digits), scale, negative };
}

/**
 * Exact half-up rounding of numerator / denominator (denominator > 0n).
 * Formula (2 * num + den) / (2 * den) is exact for all integer denominators.
 */
function roundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (numerator === 0n) return 0n;
  if (numerator < 0n) {
    return -roundHalfUp(-numerator, denominator);
  }
  return (2n * numerator + denominator) / (2n * denominator);
}

function signedBigInt(dec: ScaledDecimal): bigint {
  return dec.negative ? -dec.value : dec.value;
}

/**
 * Converts a rupee decimal string (e.g. "1250.5", "19.99") to exact integer paise.
 */
export function rupeesToPaise(raw: string): number {
  const dec = parseScaledDecimal(raw);
  if (!dec || dec.negative) return 0;
  const paise = roundHalfUp(signedBigInt(dec) * 100n, dec.scale);
  return Number(paise);
}

/**
 * Multiplies quantity * rate (in rupees) and returns exact integer paise rounded half-up.
 * Returns 0 if either input is blank/invalid/negative.
 */
export function calculateItemAmountPaise(quantityRaw: string, rateRaw: string): number {
  const qty = parseScaledDecimal(quantityRaw);
  const rate = parseScaledDecimal(rateRaw);
  if (!qty || !rate || qty.negative || rate.negative) return 0;

  const num = qty.value * rate.value * 100n;
  const den = qty.scale * rate.scale;
  return Number(roundHalfUp(num, den));
}

/**
 * Effective line item amount in integer paise (auto or manual override).
 */
export function getEffectiveLineAmountPaise(item: InvoiceLineItem): number {
  if (item.isAmountManual) {
    return rupeesToPaise(item.manualAmount);
  }
  return calculateItemAmountPaise(item.quantity, item.rate);
}

/**
 * Computes tax amount in integer paise using exact rational BigInt math.
 * Example: 10050 paise at "9" % => 904.5 => 905 paise (Rs. 9.05).
 */
export function calculateTaxPaise(taxablePaise: number, percentRaw: string): number {
  const pct = parseScaledDecimal(percentRaw);
  if (!pct || pct.negative || taxablePaise <= 0) return 0;

  const num = BigInt(taxablePaise) * pct.value;
  const den = pct.scale * 100n;
  return Number(roundHalfUp(num, den));
}

export function calculateInvoiceTotals(
  invoice: Pick<InvoiceRecord, 'items' | 'cgstPercent' | 'sgstPercent'>,
): ComputedInvoiceTotals {
  const itemAmountsPaise = invoice.items.map(getEffectiveLineAmountPaise);
  const subtotalPaise = itemAmountsPaise.reduce((sum, amt) => sum + amt, 0);
  const cgstPaise = calculateTaxPaise(subtotalPaise, invoice.cgstPercent);
  const sgstPaise = calculateTaxPaise(subtotalPaise, invoice.sgstPercent);
  const netTotalPaise = subtotalPaise + cgstPaise + sgstPaise;

  return {
    itemAmountsPaise,
    subtotalPaise,
    cgstPaise,
    sgstPaise,
    netTotalPaise,
  };
}

const indianIntFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

/**
 * Splits integer paise into separate formatted Rs. (Indian grouping) and 2-digit Ps. strings.
 */
export function splitPaiseToRsPs(
  paise: number,
  options?: { blankIfZero?: boolean },
): { rs: string; ps: string } {
  const safe = Math.trunc(paise);
  if (options?.blankIfZero && safe === 0) {
    return { rs: '', ps: '' };
  }
  const abs = Math.abs(safe);
  const rsNum = Math.floor(abs / 100);
  const psNum = abs % 100;
  const sign = safe < 0 ? '-' : '';
  return {
    rs: `${sign}${indianIntFormatter.format(rsNum)}`,
    ps: String(psNum).padStart(2, '0'),
  };
}

/**
 * Formats integer paise as a single decimal string suitable for manual amount input (e.g. "1250.50").
 */
export function paiseToPlainRupees(paise: number): string {
  const safe = Math.trunc(paise);
  const abs = Math.abs(safe);
  const rs = Math.floor(abs / 100);
  const ps = String(abs % 100).padStart(2, '0');
  return `${safe < 0 ? '-' : ''}${rs}.${ps}`;
}

/**
 * Formats a typed rupee rate string into separate Rs. and Ps. columns for the printed table.
 * Preserves blank when empty.
 */
export function splitRateToRsPs(rateRaw: string): { rs: string; ps: string } {
  const cleaned = rateRaw.trim().replace(/,/g, '');
  if (!cleaned) return { rs: '', ps: '' };
  const dec = parseScaledDecimal(cleaned);
  if (!dec || dec.negative) return { rs: '', ps: '' };
  const paise = Number(roundHalfUp(dec.value * 100n, dec.scale));
  return splitPaiseToRsPs(paise);
}

/**
 * Formats integer paise into a human-friendly currency string for the dashboard UI.
 */
export function formatRupeesDisplay(paise: number): string {
  const { rs, ps } = splitPaiseToRsPs(paise);
  return `₹ ${rs}.${ps}`;
}

/**
 * Formats YYYY-MM-DD as DD/MM/YYYY for the printed invoice.
 */
export function formatDateDDMMYYYY(isoDate: string): string {
  const trimmed = isoDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Cleans percentage display string (e.g. "9.0" -> "9", "2.50" -> "2.5", "" -> "").
 */
export function formatPercentDisplay(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  const dec = parseScaledDecimal(cleaned);
  if (!dec || dec.negative) return cleaned;
  const n = Number(dec.value) / Number(dec.scale);
  if (Number.isNaN(n)) return cleaned;
  return String(n);
}

export function isValidNonNegativeDecimal(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned) return true;
  const dec = parseScaledDecimal(cleaned);
  return dec !== null && !dec.negative;
}
