export type InvoiceStatus = 'draft' | 'saved';

export interface CompanySettings {
  originalForRecipient: string;
  documentTitle: string;
  jurisdiction: string;
  companyName: string;
  businessDescriptionHeading: string;
  businessDescriptionLines: string[];
  phone1: string;
  phone2: string;
  mobile: string;
  addressLines: string[];
  gstinLabel: string;
  gstin: string;
  defaultState: string;
  defaultStateCode: string;
  defaultCgstPercent: string;
  defaultSgstPercent: string;
  defaultBookNo: string;
  termsParagraph: string;
  paymentAuthorityNote: string;
  eoeeLabel: string;
  paymentChequeNote: string;
  preparedByLabel: string;
  checkedByLabel: string;
  signatoryLine: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  partyName: string;
  address: string;
  gstin: string;
  state: string;
  stateCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceCustomer {
  partyName: string;
  address: string;
  gstin: string;
  state: string;
  stateCode: string;
  savedCustomerId?: string;
}

export interface InvoiceLineItem {
  id: string;
  hsnCode: string;
  description: string;
  quantity: string;
  rate: string;
  per: string;
  isAmountManual: boolean;
  manualAmount: string;
}

export interface InvoiceRecord {
  id: string;
  status: InvoiceStatus;
  bookNo: string;
  billNo: string;
  billDate: string; // YYYY-MM-DD
  dcNo: string;
  dcDate: string; // YYYY-MM-DD
  orderNo: string;
  orderDate: string; // YYYY-MM-DD
  financialYear: string; // e.g. '2026-27'
  customer: InvoiceCustomer;
  items: InvoiceLineItem[];
  cgstPercent: string;
  sgstPercent: string;
  createdAt: string;
  updatedAt: string;
  savedAt?: string;
}

export interface ComputedInvoiceTotals {
  itemAmountsPaise: number[];
  subtotalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  netTotalPaise: number;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'acutex-invoice-generator';
  exportedAt: string;
  settings: CompanySettings;
  customers: Customer[];
  invoices: InvoiceRecord[];
}
