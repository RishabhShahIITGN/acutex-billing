import React from 'react';
import type { InvoiceRecord } from '../domain/types';
import {
  calculateInvoiceTotals,
  formatDateDDMMYYYY,
  formatRupeesDisplay,
} from '../domain/money';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export interface InvoiceHistoryPageProps {
  invoices: InvoiceRecord[];
  onOpenInvoice: (invoice: InvoiceRecord) => void;
  onDuplicateInvoice: (invoice: InvoiceRecord) => void;
  onDeleteInvoice: (id: string) => Promise<void>;
  onPrintInvoice: (invoice: InvoiceRecord, isPdfFlow: boolean) => void;
  onCreateNew: () => void;
  onExportBackup: () => Promise<void>;
}

export const InvoiceHistoryPage: React.FC<InvoiceHistoryPageProps> = ({
  invoices,
  onOpenInvoice,
  onDuplicateInvoice,
  onDeleteInvoice,
  onPrintInvoice,
  onCreateNew,
  onExportBackup,
}) => {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'saved' | 'draft'>('all');
  const [pendingDelete, setPendingDelete] = React.useState<InvoiceRecord | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const inItems = inv.items.some(
        (it) =>
          it.description.toLowerCase().includes(q) ||
          it.hsnCode.toLowerCase().includes(q),
      );
      return (
        inv.billNo.toLowerCase().includes(q) ||
        inv.customer.partyName.toLowerCase().includes(q) ||
        inv.customer.gstin.toLowerCase().includes(q) ||
        inv.financialYear.toLowerCase().includes(q) ||
        inItems
      );
    });
  }, [invoices, search, statusFilter]);

  return (
    <div className="page-container no-print">
      <div className="page-header">
        <div>
          <h1 className="page-title">Invoice History</h1>
          <p className="page-subtitle">
            View, edit drafts, reopen, or download previous invoices as PDF.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-neutral" onClick={() => void onExportBackup()}>
            Export JSON Backup
          </button>
          <button type="button" className="btn btn-primary" onClick={onCreateNew}>
            + Create New Invoice
          </button>
        </div>
      </div>

      <div className="card">
        <div className="toolbar-row">
          <input
            type="search"
            className="search-input"
            placeholder="Search by Bill No., Party Name, GSTIN, or item..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="filter-pills">
            {(['all', 'saved', 'draft'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className={`pill-btn ${statusFilter === key ? 'active' : ''}`}
                onClick={() => setStatusFilter(key)}
              >
                {key === 'all' ? 'All' : key === 'saved' ? 'Saved' : 'Drafts'}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <h3>{invoices.length === 0 ? 'No invoices saved yet' : 'No matching invoices found'}</h3>
            <p>
              {invoices.length === 0
                ? 'Click "Create New Invoice" to make your first ACUTEX ENGINEERS bill.'
                : 'Try clearing the search box or switching the filter.'}
            </p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill No.</th>
                  <th>Date</th>
                  <th>FY</th>
                  <th>Party Name (M/s.)</th>
                  <th>Net Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const totals = calculateInvoiceTotals(inv);
                  return (
                    <tr key={inv.id}>
                      <td>
                        <strong>{inv.billNo || '—'}</strong>
                      </td>
                      <td>{formatDateDDMMYYYY(inv.billDate) || '—'}</td>
                      <td>
                        <span className="badge badge-fy">{inv.financialYear}</span>
                      </td>
                      <td>{inv.customer.partyName || '(No party name)'}</td>
                      <td style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {formatRupeesDisplay(totals.netTotalPaise)}
                      </td>
                      <td>
                        <span className={`badge ${inv.status === 'saved' ? 'badge-saved' : 'badge-draft'}`}>
                          {inv.status === 'saved' ? 'Saved' : 'Draft'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onOpenInvoice(inv)}
                          >
                            {inv.status === 'draft' ? 'Edit Draft' : 'Open / Edit'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-neutral btn-sm"
                            onClick={() => onPrintInvoice(inv, true)}
                          >
                            PDF / Print
                          </button>
                          <button
                            type="button"
                            className="btn btn-neutral btn-sm"
                            onClick={() => onDuplicateInvoice(inv)}
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setPendingDelete(inv)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete Invoice?"
        message={
          pendingDelete
            ? `Are you sure you want to permanently delete ${
                pendingDelete.billNo ? `Bill No. ${pendingDelete.billNo}` : 'this draft'
              } for ${pendingDelete.customer.partyName || 'this party'}?`
            : ''
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void onDeleteInvoice(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
};
