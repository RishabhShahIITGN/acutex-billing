import React from 'react';
import type {
  CompanySettings,
  Customer,
  InvoiceLineItem,
  InvoiceRecord,
} from '../domain/types';
import { createBlankLineItem } from '../domain/defaults';
import { getFinancialYear } from '../domain/financialYear';
import {
  calculateInvoiceTotals,
  formatPercentDisplay,
  formatRupeesDisplay,
} from '../domain/money';
import { validateInvoice, type ValidationIssue } from '../domain/validation';
import { InvoiceDocument } from '../components/invoice/InvoiceDocument';
import { LineItemsEditor } from '../components/forms/LineItemsEditor';

export interface CreateInvoicePageProps {
  invoice: InvoiceRecord;
  settings: CompanySettings;
  customers: Customer[];
  existingInvoices: InvoiceRecord[];
  onChangeInvoice: (next: InvoiceRecord) => void;
  onSaveInvoice: (mode: 'draft' | 'saved') => Promise<void>;
  onStartNewInvoice: () => void;
  onPrintInvoice: (inv: InvoiceRecord, isPdfFlow: boolean) => void;
  onSaveCustomerFromInvoice: (invoice: InvoiceRecord) => Promise<void>;
}

// 210mm in CSS pixels at 96dpi ≈ 793.7px
const A4_WIDTH_PX = (210 * 96) / 25.4;
const A4_HEIGHT_PX = (297 * 96) / 25.4;

export const CreateInvoicePage: React.FC<CreateInvoicePageProps> = ({
  invoice,
  settings,
  customers,
  existingInvoices,
  onChangeInvoice,
  onSaveInvoice,
  onStartNewInvoice,
  onPrintInvoice,
  onSaveCustomerFromInvoice,
}) => {
  const [issues, setIssues] = React.useState<ValidationIssue[]>([]);
  const [isSaving, setIsSaving] = React.useState(false);
  const [previewZoomMode, setPreviewZoomMode] = React.useState<'fit' | 'actual'>('fit');
  const [previewPage, setPreviewPage] = React.useState(1);
  const [pageCount, setPageCount] = React.useState(1);
  const [fitScale, setFitScale] = React.useState(0.68);
  const viewportRef = React.useRef<HTMLDivElement | null>(null);

  const totals = React.useMemo(() => calculateInvoiceTotals(invoice), [invoice]);
  const liveWarnings = React.useMemo(
    () => validateInvoice(invoice, existingInvoices, 'draft'),
    [invoice, existingInvoices],
  );

  // Measure preview viewport so A4 fits cleanly with no horizontal clipping
  React.useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateScale = () => {
      const availableWidth = Math.max(280, el.clientWidth - 36);
      const scale = Math.min(1, availableWidth / A4_WIDTH_PX);
      setFitScale(Number(scale.toFixed(3)));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (previewPage > pageCount) {
      setPreviewPage(pageCount);
    }
  }, [pageCount, previewPage]);

  const activeScale = previewZoomMode === 'fit' ? fitScale : 1;

  const isExistingRecord = existingInvoices.some((inv) => inv.id === invoice.id);

  const updateMeta = (patch: Partial<InvoiceRecord>) => {
    const next: InvoiceRecord = { ...invoice, ...patch };
    if (patch.billDate !== undefined) {
      next.financialYear = getFinancialYear(patch.billDate);
    }
    onChangeInvoice(next);
    setIssues([]);
  };

  const updateCustomer = (patch: Partial<InvoiceRecord['customer']>) => {
    onChangeInvoice({
      ...invoice,
      customer: { ...invoice.customer, ...patch },
    });
    setIssues([]);
  };

  const handleSelectSavedCustomer = (customerId: string) => {
    if (!customerId) return;
    const found = customers.find((c) => c.id === customerId);
    if (!found) return;
    onChangeInvoice({
      ...invoice,
      customer: {
        partyName: found.partyName,
        address: found.address,
        gstin: found.gstin,
        state: found.state,
        stateCode: found.stateCode,
        savedCustomerId: found.id,
      },
    });
    setIssues([]);
  };

  const handleChangeItem = (index: number, patch: Partial<InvoiceLineItem>) => {
    const nextItems = invoice.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    onChangeInvoice({ ...invoice, items: nextItems });
    setIssues([]);
  };

  const handleAddItem = () => {
    onChangeInvoice({
      ...invoice,
      items: [...invoice.items, createBlankLineItem()],
    });
  };

  const handleRemoveItem = (index: number) => {
    if (invoice.items.length <= 1) return;
    onChangeInvoice({
      ...invoice,
      items: invoice.items.filter((_, idx) => idx !== index),
    });
  };

  const handleSave = async (mode: 'draft' | 'saved') => {
    const foundIssues = validateInvoice(invoice, existingInvoices, mode === 'saved' ? 'save' : 'draft');
    setIssues(foundIssues);
    if (foundIssues.some((x) => x.severity === 'error')) {
      return;
    }
    setIsSaving(true);
    try {
      await onSaveInvoice(mode);
    } finally {
      setIsSaving(false);
    }
  };

  const visibleErrors = issues.filter((x) => x.severity === 'error');
  const visibleWarnings =
    issues.length > 0
      ? issues.filter((x) => x.severity === 'warning')
      : liveWarnings.filter((x) => x.severity === 'warning');

  return (
    <div className="editor-split">
      {/* LEFT SIDE: Dad-friendly Invoice Entry Form */}
      <div className="editor-left no-print">
        <div className="editor-left-header">
          <div>
            <h1>{isExistingRecord ? 'Edit Invoice' : 'Create New Invoice'}</h1>
          </div>
          <button type="button" className="btn btn-neutral btn-sm" onClick={onStartNewInvoice}>
            + Start Blank Invoice
          </button>
        </div>

        {isExistingRecord ? (
          <div className="editing-banner">
            <span>
              Editing{' '}
              <strong>
                {invoice.status === 'saved' ? 'Saved Invoice' : 'Draft'}
                {invoice.billNo ? ` #${invoice.billNo}` : ''}
              </strong>{' '}
              (FY {invoice.financialYear})
            </span>
            <span className={`badge ${invoice.status === 'saved' ? 'badge-saved' : 'badge-draft'}`}>
              {invoice.status === 'saved' ? 'Saved' : 'Draft'}
            </span>
          </div>
        ) : null}

        {visibleErrors.length > 0 ? (
          <div className="alert-box alert-error" role="alert">
            <strong>Please fix these before saving:</strong>
            <ul>
              {visibleErrors.map((err, i) => (
                <li key={i}>{err.message}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {visibleWarnings.length > 0 ? (
          <div className="alert-box alert-warning" role="status">
            <strong>Please note:</strong>
            <ul>
              {visibleWarnings.map((warn, i) => (
                <li key={i}>{warn.message}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Section 1: Invoice Information */}
        <div className="card">
          <div className="card-header-row">
            <h2 className="section-title">1. Invoice Details</h2>
            <span className="badge badge-fy">FY {invoice.financialYear}</span>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="bookNo">Book No.</label>
              <input
                id="bookNo"
                type="text"
                value={invoice.bookNo}
                onChange={(e) => updateMeta({ bookNo: e.target.value })}
                placeholder="e.g. 1"
              />
            </div>

            <div className="field">
              <label htmlFor="billNo">Bill No. *</label>
              <input
                id="billNo"
                type="text"
                value={invoice.billNo}
                onChange={(e) => updateMeta({ billNo: e.target.value })}
                placeholder="e.g. 101"
              />
            </div>

            <div className="field field-full">
              <label htmlFor="billDate">Bill Date *</label>
              <input
                id="billDate"
                type="date"
                value={invoice.billDate}
                onChange={(e) => updateMeta({ billDate: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="dcNo">D.C. No.</label>
              <input
                id="dcNo"
                type="text"
                value={invoice.dcNo}
                onChange={(e) => updateMeta({ dcNo: e.target.value })}
                placeholder="Optional"
              />
            </div>

            <div className="field">
              <label htmlFor="dcDate">D.C. Date</label>
              <input
                id="dcDate"
                type="date"
                value={invoice.dcDate}
                onChange={(e) => updateMeta({ dcDate: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="orderNo">Order No.</label>
              <input
                id="orderNo"
                type="text"
                value={invoice.orderNo}
                onChange={(e) => updateMeta({ orderNo: e.target.value })}
                placeholder="Optional"
              />
            </div>

            <div className="field">
              <label htmlFor="orderDate">Order Date</label>
              <input
                id="orderDate"
                type="date"
                value={invoice.orderDate}
                onChange={(e) => updateMeta({ orderDate: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Customer Information */}
        <div className="card">
          <div className="card-header-row">
            <h2 className="section-title">2. Customer Details</h2>
            <button
              type="button"
              className="btn btn-neutral btn-sm"
              onClick={() => void onSaveCustomerFromInvoice(invoice)}
              disabled={!invoice.customer.partyName.trim()}
            >
              Save to Customers
            </button>
          </div>

          {customers.length > 0 ? (
            <div className="customer-picker-row">
              <div className="field">
                <label htmlFor="customerPicker">Fill from Saved Customers</label>
                <select
                  id="customerPicker"
                  value=""
                  onChange={(e) => handleSelectSavedCustomer(e.target.value)}
                >
                  <option value="">-- Choose a saved customer --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.partyName}
                      {c.gstin ? ` (${c.gstin})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          <div className="form-grid-2">
            <div className="field field-full">
              <label htmlFor="partyName">M/s. / Party Name *</label>
              <input
                id="partyName"
                type="text"
                value={invoice.customer.partyName}
                onChange={(e) => updateCustomer({ partyName: e.target.value })}
                placeholder="e.g. Shree Laxmi Textile Mills"
              />
            </div>

            <div className="field field-full">
              <label htmlFor="customerAddress">Customer Address (multiple lines supported)</label>
              <textarea
                id="customerAddress"
                rows={2}
                value={invoice.customer.address}
                onChange={(e) => updateCustomer({ address: e.target.value })}
                placeholder={'Plot No. 12, GIDC Estate,\nAhmedabad - 380 025'}
              />
            </div>

            <div className="field field-full">
              <label htmlFor="partyGstin">Party G.S.T. No.</label>
              <input
                id="partyGstin"
                type="text"
                value={invoice.customer.gstin}
                onChange={(e) => updateCustomer({ gstin: e.target.value.toUpperCase() })}
                placeholder="e.g. 24ABCDE1234F1Z5"
                maxLength={15}
              />
            </div>

            <div className="field">
              <label htmlFor="custState">State</label>
              <input
                id="custState"
                type="text"
                value={invoice.customer.state}
                onChange={(e) => updateCustomer({ state: e.target.value })}
                placeholder="Gujarat"
              />
            </div>

            <div className="field">
              <label htmlFor="custStateCode">State Code</label>
              <input
                id="custStateCode"
                type="text"
                value={invoice.customer.stateCode}
                onChange={(e) => updateCustomer({ stateCode: e.target.value })}
                placeholder="24"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Products / Items */}
        <LineItemsEditor
          items={invoice.items}
          itemAmountsPaise={totals.itemAmountsPaise}
          onChangeItem={handleChangeItem}
          onAddItem={handleAddItem}
          onRemoveItem={handleRemoveItem}
        />

        {/* Section 4: GST Calculations */}
        <div className="card">
          <h2 className="section-title" style={{ marginBottom: 12 }}>
            4. GST &amp; Totals
          </h2>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="cgstPercent">CGST %</label>
              <input
                id="cgstPercent"
                type="text"
                inputMode="decimal"
                value={invoice.cgstPercent}
                onChange={(e) => updateMeta({ cgstPercent: e.target.value })}
                placeholder="e.g. 9"
              />
            </div>

            <div className="field">
              <label htmlFor="sgstPercent">SGST %</label>
              <input
                id="sgstPercent"
                type="text"
                inputMode="decimal"
                value={invoice.sgstPercent}
                onChange={(e) => updateMeta({ sgstPercent: e.target.value })}
                placeholder="e.g. 9"
              />
            </div>
          </div>

          <div className="totals-readout">
            <div className="totals-row">
              <span>Amount (Subtotal)</span>
              <strong>{formatRupeesDisplay(totals.subtotalPaise)}</strong>
            </div>
            <div className="totals-row">
              <span>CGST ({formatPercentDisplay(invoice.cgstPercent) || '0'} %)</span>
              <span>{formatRupeesDisplay(totals.cgstPaise)}</span>
            </div>
            <div className="totals-row">
              <span>SGST ({formatPercentDisplay(invoice.sgstPercent) || '0'} %)</span>
              <span>{formatRupeesDisplay(totals.sgstPaise)}</span>
            </div>
            <div className="totals-row totals-row-grand">
              <span>Net Total</span>
              <span>{formatRupeesDisplay(totals.netTotalPaise)}</span>
            </div>
          </div>
        </div>

        {/* Sticky Primary Action Bar */}
        <div className="editor-action-bar">
          <button
            type="button"
            className="btn btn-neutral"
            onClick={() => void handleSave('draft')}
            disabled={isSaving}
          >
            Save as Draft
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleSave('saved')}
            disabled={isSaving}
          >
            Save Invoice
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onPrintInvoice(invoice, true)}
          >
            Download / Save as PDF
          </button>
          <button
            type="button"
            className="btn btn-neutral"
            onClick={() => onPrintInvoice(invoice, false)}
          >
            Print Invoice
          </button>
        </div>
      </div>

      {/* RIGHT SIDE: Live Scaled A4 Replica Preview */}
      <div className="editor-right no-print">
        <div className="preview-toolbar">
          <div className="preview-toolbar-title">
            <span>Live A4 Invoice Preview</span>
            {pageCount > 1 ? (
              <span className="badge badge-fy">{pageCount} Pages</span>
            ) : null}
          </div>

          <div className="preview-controls">
            {pageCount > 1 ? (
              <>
                <button
                  type="button"
                  className="btn btn-neutral btn-sm"
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                  Page {previewPage} / {pageCount}
                </span>
                <button
                  type="button"
                  className="btn btn-neutral btn-sm"
                  disabled={previewPage >= pageCount}
                  onClick={() => setPreviewPage((p) => Math.min(pageCount, p + 1))}
                >
                  Next
                </button>
              </>
            ) : null}

            <button
              type="button"
              className={`btn btn-sm ${previewZoomMode === 'fit' ? 'btn-primary' : 'btn-neutral'}`}
              onClick={() => setPreviewZoomMode('fit')}
            >
              Fit
            </button>
            <button
              type="button"
              className={`btn btn-sm ${previewZoomMode === 'actual' ? 'btn-primary' : 'btn-neutral'}`}
              onClick={() => setPreviewZoomMode('actual')}
            >
              100%
            </button>
          </div>
        </div>

        <div className="preview-viewport" ref={viewportRef}>
          <div
            className="preview-scale-shell"
            style={{
              width: A4_WIDTH_PX * activeScale,
              height: A4_HEIGHT_PX * activeScale,
            }}
          >
            <div
              className="preview-scale-inner"
              style={{
                width: A4_WIDTH_PX,
                height: A4_HEIGHT_PX,
                transform: `scale(${activeScale})`,
              }}
            >
              <InvoiceDocument
                invoice={invoice}
                settings={settings}
                onlyPage={previewPage}
                onPageCountChange={setPageCount}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
