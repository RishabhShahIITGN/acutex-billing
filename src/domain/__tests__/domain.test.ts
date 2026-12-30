import { describe, expect, it } from 'vitest';
import {
  calculateInvoiceTotals,
  calculateItemAmountPaise,
  calculateTaxPaise,
  formatDateDDMMYYYY,
  formatRupeesDisplay,
  paiseToPlainRupees,
  rupeesToPaise,
  splitPaiseToRsPs,
  splitRateToRsPs,
} from '../money';
import { findDuplicateBillInvoices, getFinancialYear, suggestNextBillNo } from '../financialYear';
import { paginateInvoiceItems } from '../pagination';
import { DEFAULT_COMPANY_SETTINGS, createBlankLineItem, createNewInvoice } from '../defaults';
import { validateBackupPayload, validateInvoice } from '../validation';

describe('money — exact integer-paise arithmetic', () => {
  it('avoids IEEE-754 float errors on 1.005 * 100 and 19.99 * 3', () => {
    expect(rupeesToPaise('1.005')).toBe(101); // Half-up rounding (JS float fails this!)
    expect(calculateItemAmountPaise('3', '19.99')).toBe(5997);
    expect(calculateItemAmountPaise('0.1', '0.2')).toBe(2);
    expect(calculateItemAmountPaise('2.5', '125.50')).toBe(31375);
  });

  it('rounds half-up accurately for GST calculations', () => {
    // 100.50 * 9% = 9.045 -> 9.05 (905 paise)
    expect(calculateTaxPaise(10050, '9')).toBe(905);
    // 1000.00 * 2.5% = 25.00
    expect(calculateTaxPaise(100000, '2.5')).toBe(2500);
    // 1234.56 * 9% = 111.1104 -> 111.11
    expect(calculateTaxPaise(123456, '9')).toBe(11111);
    // 0% GST
    expect(calculateTaxPaise(500000, '0')).toBe(0);
    // 14% GST
    expect(calculateTaxPaise(10000, '14')).toBe(1400);
  });

  it('computes invoice totals respecting manual amount override', () => {
    const item1 = { ...createBlankLineItem(), quantity: '2', rate: '450.50' }; // 901.00
    const item2 = {
      ...createBlankLineItem(),
      quantity: '3',
      rate: '100',
      isAmountManual: true,
      manualAmount: '295.00', // Manual discount override
    };
    const item3 = { ...createBlankLineItem(), quantity: '1.5', rate: '199.99' }; // 299.985 -> 299.99

    const totals = calculateInvoiceTotals({
      items: [item1, item2, item3],
      cgstPercent: '9',
      sgstPercent: '9',
    });

    expect(totals.itemAmountsPaise).toEqual([90100, 29500, 29999]);
    expect(totals.subtotalPaise).toBe(149599); // Rs. 1,495.99
    expect(totals.cgstPaise).toBe(13464); // 1495.99 * 9% = 134.6391 -> 134.64
    expect(totals.sgstPaise).toBe(13464);
    expect(totals.netTotalPaise).toBe(176527); // Rs. 1,765.27
  });

  it('formats Indian Rs./Ps. cleanly', () => {
    expect(splitPaiseToRsPs(123456705)).toEqual({ rs: '12,34,567', ps: '05' });
    expect(splitPaiseToRsPs(0, { blankIfZero: true })).toEqual({ rs: '', ps: '' });
    expect(splitPaiseToRsPs(50)).toEqual({ rs: '0', ps: '50' });
    expect(splitRateToRsPs('1250.5')).toEqual({ rs: '1,250', ps: '50' });
    expect(splitRateToRsPs('')).toEqual({ rs: '', ps: '' });
    expect(paiseToPlainRupees(125005)).toBe('1250.05');
    expect(formatRupeesDisplay(123456705)).toBe('₹ 12,34,567.05');
    expect(formatDateDDMMYYYY('2026-12-31')).toBe('31/12/2026');
  });
});

describe('financialYear & duplicate Bill No. detection', () => {
  it('computes Indian financial year (Apr 1 - Mar 31)', () => {
    expect(getFinancialYear('2026-03-31')).toBe('2025-26');
    expect(getFinancialYear('2026-04-01')).toBe('2026-27');
    expect(getFinancialYear('2026-12-31')).toBe('2026-27');
    expect(getFinancialYear('2027-01-15')).toBe('2026-27');
  });

  it('detects duplicate bill numbers within the same FY only', () => {
    const base = createNewInvoice(DEFAULT_COMPANY_SETTINGS);
    const inv1 = { ...base, id: 'inv_1', billNo: '101', financialYear: '2026-27' };
    const inv2 = { ...base, id: 'inv_2', billNo: '101', financialYear: '2025-26' };

    expect(findDuplicateBillInvoices([inv1, inv2], ' 101 ', '2026-27', 'inv_3')).toHaveLength(1);
    expect(findDuplicateBillInvoices([inv1, inv2], '101', '2026-27', 'inv_1')).toHaveLength(0);
    expect(findDuplicateBillInvoices([inv1, inv2], '102', '2026-27')).toHaveLength(0);
    expect(suggestNextBillNo([inv1, inv2], '2026-27')).toBe('102');
  });
});

describe('pagination — overflow prevention', () => {
  it('keeps 10 normal items on a single page', () => {
    const items = Array.from({ length: 10 }, (_, i) => ({
      ...createBlankLineItem(),
      description: `Textile spare part #${i + 1}`,
    }));
    const pages = paginateInvoiceItems(items);
    expect(pages).toHaveLength(1);
    expect(pages[0].isFirstPage).toBe(true);
    expect(pages[0].isLastPage).toBe(true);
    expect(pages[0].items).toHaveLength(10);
  });

  it('splits 25 items across multiple pages and keeps final page non-empty', () => {
    const items = Array.from({ length: 25 }, (_, i) => ({
      ...createBlankLineItem(),
      description: `Spinning machine bush bearing type ${i + 1}`,
    }));
    const pages = paginateInvoiceItems(items);
    expect(pages.length).toBeGreaterThanOrEqual(2);
    expect(pages[0].isFirstPage).toBe(true);
    expect(pages[0].isLastPage).toBe(false);
    expect(pages[pages.length - 1].isLastPage).toBe(true);
    expect(pages[pages.length - 1].items.length).toBeGreaterThan(0);

    const totalItems = pages.reduce((sum, p) => sum + p.items.length, 0);
    expect(totalItems).toBe(25);
    expect(pages[pages.length - 1].items[pages[pages.length - 1].items.length - 1].srNo).toBe(25);
  });
});

describe('validation & verbatim defaults', () => {
  it('preserves exact verbatim terms and GST IN spacing from the reference paper', () => {
    expect(DEFAULT_COMPANY_SETTINGS.gstinLabel).toBe('GST IN :');
    expect(DEFAULT_COMPANY_SETTINGS.gstin).toBe('24ALCPS2673Q1ZI');
    expect(DEFAULT_COMPANY_SETTINGS.termsParagraph).toContain('fifteen day');
    expect(DEFAULT_COMPANY_SETTINGS.termsParagraph).toContain('failling. Which');
    expect(DEFAULT_COMPANY_SETTINGS.termsParagraph).toContain('bill No. allowance');
    expect(DEFAULT_COMPANY_SETTINGS.termsParagraph).toContain('short, weight measure etc.');
    expect(DEFAULT_COMPANY_SETTINGS.paymentAuthorityNote).toBe(
      'Please checked the authority at the time of payment.',
    );
    expect(DEFAULT_COMPANY_SETTINGS.eoeeLabel).toBe('E. & O. E.');
    expect(DEFAULT_COMPANY_SETTINGS.paymentChequeNote).toBe("Payment by Payee's A/c. Cheque.");
    expect(DEFAULT_COMPANY_SETTINGS.signatoryLine).toBe('For, Acutex Engineers');
  });

  it('blocks saving without Bill No., Party Name, or items', () => {
    const inv = createNewInvoice(DEFAULT_COMPANY_SETTINGS);
    const errors = validateInvoice(inv, [], 'save').filter((x) => x.severity === 'error');
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });

  it('validates JSON backup payload safely', () => {
    expect(validateBackupPayload({ foo: 'bar' }).ok).toBe(false);
    const valid = validateBackupPayload({
      schemaVersion: 1,
      app: 'acutex-invoice-generator',
      exportedAt: new Date().toISOString(),
      settings: DEFAULT_COMPANY_SETTINGS,
      customers: [],
      invoices: [],
    });
    expect(valid.ok).toBe(true);
  });
});
