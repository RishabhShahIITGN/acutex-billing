import type { BackupPayload, InvoiceRecord } from './types';
import { findDuplicateBillInvoices, getFinancialYear } from './financialYear';
import { isValidNonNegativeDecimal } from './money';

export interface ValidationIssue {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function hasLineContent(item: InvoiceRecord['items'][number]): boolean {
  return Boolean(
    item.hsnCode.trim() ||
      item.description.trim() ||
      item.quantity.trim() ||
      item.rate.trim() ||
      item.per.trim() ||
      (item.isAmountManual && item.manualAmount.trim()),
  );
}

export function validateInvoice(
  invoice: InvoiceRecord,
  existingInvoices: InvoiceRecord[],
  mode: 'draft' | 'save',
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const fy = getFinancialYear(invoice.billDate);

  // Duplicate Bill No. check within same financial year
  if (invoice.billNo.trim()) {
    const dupes = findDuplicateBillInvoices(existingInvoices, invoice.billNo, fy, invoice.id);
    if (dupes.length > 0) {
      issues.push({
        field: 'billNo',
        message: `Bill No. "${invoice.billNo.trim()}" already exists in financial year ${fy}.`,
        severity: mode === 'save' ? 'error' : 'warning',
      });
    }
  }

  if (mode === 'save') {
    if (!invoice.billNo.trim()) {
      issues.push({
        field: 'billNo',
        message: 'Please enter a Bill No. before saving.',
        severity: 'error',
      });
    }
    if (!invoice.billDate.trim()) {
      issues.push({
        field: 'billDate',
        message: 'Please select a Bill Date.',
        severity: 'error',
      });
    }
    if (!invoice.customer.partyName.trim()) {
      issues.push({
        field: 'partyName',
        message: 'Please enter the Customer / Party Name (M/s.).',
        severity: 'error',
      });
    }
    const activeItems = invoice.items.filter(hasLineContent);
    if (activeItems.length === 0) {
      issues.push({
        field: 'items',
        message: 'Please add at least one product or service item.',
        severity: 'error',
      });
    }
  }

  // Numeric format validation (always)
  invoice.items.forEach((item, index) => {
    if (item.quantity.trim() && !isValidNonNegativeDecimal(item.quantity)) {
      issues.push({
        field: `item_${index}_quantity`,
        message: `Row ${index + 1}: Quantity must be a valid non-negative number.`,
        severity: 'error',
      });
    }
    if (item.rate.trim() && !isValidNonNegativeDecimal(item.rate)) {
      issues.push({
        field: `item_${index}_rate`,
        message: `Row ${index + 1}: Rate must be a valid non-negative number.`,
        severity: 'error',
      });
    }
    if (item.isAmountManual && item.manualAmount.trim() && !isValidNonNegativeDecimal(item.manualAmount)) {
      issues.push({
        field: `item_${index}_manualAmount`,
        message: `Row ${index + 1}: Manual Amount must be a valid non-negative number.`,
        severity: 'error',
      });
    }
  });

  if (invoice.cgstPercent.trim() && !isValidNonNegativeDecimal(invoice.cgstPercent)) {
    issues.push({
      field: 'cgstPercent',
      message: 'CGST % must be a valid non-negative number.',
      severity: 'error',
    });
  }
  if (invoice.sgstPercent.trim() && !isValidNonNegativeDecimal(invoice.sgstPercent)) {
    issues.push({
      field: 'sgstPercent',
      message: 'SGST % must be a valid non-negative number.',
      severity: 'error',
    });
  }

  // Non-blocking helpful warnings
  const gst = invoice.customer.gstin.trim().toUpperCase();
  if (gst && !GSTIN_REGEX.test(gst)) {
    issues.push({
      field: 'customerGstin',
      message: 'Party G.S.T. No. does not look like a standard 15-character GSTIN. Please double-check.',
      severity: 'warning',
    });
  }

  return issues;
}

export function validateBackupPayload(raw: unknown): { ok: true; data: BackupPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'The selected file is not a valid JSON backup object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'acutex-invoice-generator' || obj.schemaVersion !== 1) {
    return { ok: false, error: 'This backup file is not recognized as an ACUTEX Invoice backup (version 1).' };
  }
  if (!Array.isArray(obj.invoices) || !Array.isArray(obj.customers)) {
    return { ok: false, error: 'Backup file is missing invoices or customers data.' };
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { ok: false, error: 'Backup file is missing company settings.' };
  }
  for (const inv of obj.invoices) {
    if (!inv || typeof inv !== 'object' || typeof (inv as InvoiceRecord).id !== 'string' || !Array.isArray((inv as InvoiceRecord).items)) {
      return { ok: false, error: 'Backup file contains a malformed invoice record.' };
    }
  }
  for (const cust of obj.customers) {
    if (!cust || typeof cust !== 'object' || typeof (cust as { id?: unknown }).id !== 'string') {
      return { ok: false, error: 'Backup file contains a malformed customer record.' };
    }
  }

  return { ok: true, data: obj as unknown as BackupPayload };
}
