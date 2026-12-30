import type { CompanySettings, InvoiceLineItem, InvoiceRecord } from './types';
import { getFinancialYear } from './financialYear';

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  originalForRecipient: 'ORIGINAL FOR RECIPIENT',
  documentTitle: 'TAX INVOICE',
  jurisdiction: 'Subject to Ahmedabad Jurisdiction.',
  companyName: 'ACUTEX ENGINEERS',
  businessDescriptionHeading: 'Mfgrs & Suppliers :',
  businessDescriptionLines: [
    'TEXTILE MACHINERY SPARES',
    'SPINNING MACHINE SPARES',
    'WEAVING MACHINE SPARES',
  ],
  phone1: '079-25625660',
  phone2: '079-26403169',
  mobile: '98985 88551',
  addressLines: [
    '7/A, J. K. Estate,',
    'Nr. Kalpana Bhumi Estate,',
    'Opp. Rustam Jahangir Mill,',
    'Dudheshwar, Ahmedabad-380 004.',
  ],
  gstinLabel: 'GST IN :',
  gstin: '24ALCPS2673Q1ZI',
  defaultState: 'Gujarat',
  defaultStateCode: '24',
  defaultCgstPercent: '9',
  defaultSgstPercent: '9',
  defaultBookNo: '',
  // Verbatim wording preserved intentionally from the original printed invoice,
  // including original spelling, punctuation, and capitalization.
  termsParagraph:
    'The amount of the bill must be paid in Ahmedabad within fifteen day after the goods have left our godown failling. Which 18% interest will be charged from the date of the bill No. allowance for short, weight measure etc. will be given unless notice is given to us in writing on receipt of the goods. Our risk and responsibility ceases on delivery of the goods.',
  paymentAuthorityNote: 'Please checked the authority at the time of payment.',
  eoeeLabel: 'E. & O. E.',
  paymentChequeNote: "Payment by Payee's A/c. Cheque.",
  preparedByLabel: 'Prepared by',
  checkedByLabel: 'Checked by',
  signatoryLine: 'For, Acutex Engineers',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export function cloneDefaultSettings(): CompanySettings {
  return {
    ...DEFAULT_COMPANY_SETTINGS,
    businessDescriptionLines: [...DEFAULT_COMPANY_SETTINGS.businessDescriptionLines],
    addressLines: [...DEFAULT_COMPANY_SETTINGS.addressLines],
    updatedAt: new Date().toISOString(),
  };
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createBlankLineItem(): InvoiceLineItem {
  return {
    id: generateId('item'),
    hsnCode: '',
    description: '',
    quantity: '',
    rate: '',
    per: '',
    isAmountManual: false,
    manualAmount: '',
  };
}

export function createNewInvoice(settings: CompanySettings): InvoiceRecord {
  const today = getTodayIsoDate();
  const nowIso = new Date().toISOString();
  return {
    id: generateId('inv'),
    status: 'draft',
    bookNo: settings.defaultBookNo || '',
    billNo: '',
    billDate: today,
    dcNo: '',
    dcDate: '',
    orderNo: '',
    orderDate: '',
    financialYear: getFinancialYear(today),
    customer: {
      partyName: '',
      address: '',
      gstin: '',
      state: settings.defaultState,
      stateCode: settings.defaultStateCode,
    },
    items: [createBlankLineItem()],
    cgstPercent: settings.defaultCgstPercent,
    sgstPercent: settings.defaultSgstPercent,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}
