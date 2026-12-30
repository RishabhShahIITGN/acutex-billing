import React from 'react';
import type { CompanySettings, Customer } from '../domain/types';
import { generateId } from '../domain/defaults';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export interface CustomersPageProps {
  customers: Customer[];
  settings: CompanySettings;
  onSaveCustomer: (customer: Customer) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
  onUseCustomerInInvoice: (customer: Customer) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  customers,
  settings,
  onSaveCustomer,
  onDeleteCustomer,
  onUseCustomerInInvoice,
}) => {
  const [search, setSearch] = React.useState('');
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [partyName, setPartyName] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [gstin, setGstin] = React.useState('');
  const [stateName, setStateName] = React.useState(settings.defaultState);
  const [stateCode, setStateCode] = React.useState(settings.defaultStateCode);
  const [error, setError] = React.useState('');
  const [pendingDelete, setPendingDelete] = React.useState<Customer | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setPartyName('');
    setAddress('');
    setGstin('');
    setStateName(settings.defaultState);
    setStateCode(settings.defaultStateCode);
    setError('');
  };

  const startEdit = (customer: Customer) => {
    setEditingId(customer.id);
    setPartyName(customer.partyName);
    setAddress(customer.address);
    setGstin(customer.gstin);
    setStateName(customer.state);
    setStateCode(customer.stateCode);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName.trim()) {
      setError('Please enter the Party Name (M/s.).');
      return;
    }
    const now = new Date().toISOString();
    const existing = editingId ? customers.find((c) => c.id === editingId) : undefined;
    await onSaveCustomer({
      id: existing?.id ?? generateId('cust'),
      partyName: partyName.trim(),
      address: address.trim(),
      gstin: gstin.trim().toUpperCase(),
      state: stateName.trim() || settings.defaultState,
      stateCode: stateCode.trim() || settings.defaultStateCode,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    resetForm();
  };

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.partyName.toLowerCase().includes(q) ||
        c.gstin.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q),
    );
  }, [customers, search]);

  return (
    <div className="page-container no-print">
      <div className="page-header">
        <div>
          <h1 className="page-title">Saved Customers</h1>
          <p className="page-subtitle">
            Store frequent customers once and fill their details into any invoice in one click.
          </p>
        </div>
      </div>

      <form className="card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="card-header-row">
          <h2 className="section-title">{editingId ? 'Edit Customer' : 'Add New Customer'}</h2>
          {editingId ? (
            <button type="button" className="btn btn-neutral btn-sm" onClick={resetForm}>
              Cancel Edit
            </button>
          ) : null}
        </div>

        {error ? <div className="alert-box alert-error">{error}</div> : null}

        <div className="form-grid-2">
          <div className="field field-full">
            <label htmlFor="c_partyName">M/s. / Party Name *</label>
            <input
              id="c_partyName"
              type="text"
              value={partyName}
              onChange={(e) => setPartyName(e.target.value)}
              placeholder="e.g. Arvind Textile Mills"
            />
          </div>

          <div className="field field-full">
            <label htmlFor="c_address">Address (multiple lines supported)</label>
            <textarea
              id="c_address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={'Naroda Road,\nAhmedabad - 380 025'}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="c_gstin">Party G.S.T. No.</label>
            <input
              id="c_gstin"
              type="text"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              maxLength={15}
              placeholder="e.g. 24ABCDE1234F1Z5"
            />
          </div>

          <div className="field">
            <label htmlFor="c_state">State</label>
            <input
              id="c_state"
              type="text"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="c_stateCode">State Code</label>
            <input
              id="c_stateCode"
              type="text"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <button type="submit" className="btn btn-primary">
            {editingId ? 'Update Customer' : 'Save Customer'}
          </button>
        </div>
      </form>

      <div className="card">
        <div className="toolbar-row">
          <input
            type="search"
            className="search-input"
            placeholder="Search saved customers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span style={{ color: 'var(--ui-text-muted)', fontSize: 14 }}>
            {filtered.length} customer{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <h3>{customers.length === 0 ? 'No saved customers yet' : 'No matching customers'}</h3>
            <p>Add customers above, or click &ldquo;Save to Customers&rdquo; while creating an invoice.</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Party Name</th>
                  <th>Party G.S.T. No.</th>
                  <th>State / Code</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((cust) => (
                  <tr key={cust.id}>
                    <td>
                      <strong>{cust.partyName}</strong>
                      {cust.address ? (
                        <div style={{ fontSize: 13, color: 'var(--ui-text-muted)', whiteSpace: 'pre-line' }}>
                          {cust.address}
                        </div>
                      ) : null}
                    </td>
                    <td>{cust.gstin || '—'}</td>
                    <td>
                      {cust.state} ({cust.stateCode})
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onUseCustomerInInvoice(cust)}
                        >
                          New Invoice
                        </button>
                        <button
                          type="button"
                          className="btn btn-neutral btn-sm"
                          onClick={() => startEdit(cust)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setPendingDelete(cust)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete Saved Customer?"
        message={
          pendingDelete
            ? `Remove "${pendingDelete.partyName}" from Saved Customers? Existing invoices will not be affected.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void onDeleteCustomer(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
};
