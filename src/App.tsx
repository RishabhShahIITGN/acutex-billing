import React from 'react';
import type {
  BackupPayload,
  CompanySettings,
  Customer,
  InvoiceRecord,
} from './domain/types';
import {
  DEFAULT_COMPANY_SETTINGS,
  createNewInvoice,
  generateId,
  getTodayIsoDate,
} from './domain/defaults';
import { getFinancialYear } from './domain/financialYear';
import {
  backupRepository,
  customerRepository,
  invoiceRepository,
  settingsRepository,
} from './repositories';
import { Sidebar, type NavTab } from './components/layout/Sidebar';
import { InvoiceDocument } from './components/invoice/InvoiceDocument';
import { CreateInvoicePage } from './pages/CreateInvoicePage';
import { InvoiceHistoryPage } from './pages/InvoiceHistoryPage';
import { CustomersPage } from './pages/CustomersPage';
import { SettingsPage } from './pages/SettingsPage';

interface ToastMessage {
  id: string;
  text: string;
  kind: 'success' | 'error' | 'info';
}

function sanitizeFileSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export const App: React.FC = () => {
  const [ready, setReady] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<NavTab>('create');
  const [settings, setSettings] = React.useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [invoices, setInvoices] = React.useState<InvoiceRecord[]>([]);
  const [customers, setCustomers] = React.useState<Customer[]>([]);
  const [currentInvoice, setCurrentInvoice] = React.useState<InvoiceRecord>(() =>
    createNewInvoice(DEFAULT_COMPANY_SETTINGS),
  );
  const [printTarget, setPrintTarget] = React.useState<InvoiceRecord | null>(null);
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);
  const [pdfTipShown, setPdfTipShown] = React.useState(false);

  const pushToast = React.useCallback(
    (text: string, kind: ToastMessage['kind'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, text, kind }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const loadAll = React.useCallback(async () => {
    const [loadedSettings, loadedInvoices, loadedCustomers] = await Promise.all([
      settingsRepository.get(),
      invoiceRepository.list(),
      customerRepository.list(),
    ]);
    setSettings(loadedSettings);
    setInvoices(loadedInvoices);
    setCustomers(loadedCustomers);
    return loadedSettings;
  }, []);

  React.useEffect(() => {
    void (async () => {
      try {
        const loadedSettings = await loadAll();
        setCurrentInvoice(createNewInvoice(loadedSettings));
      } catch (err) {
        console.error(err);
        pushToast('Could not open local storage (IndexedDB). Please check browser settings.', 'error');
      } finally {
        setReady(true);
      }
    })();
  }, [loadAll, pushToast]);

  const activePrintInvoice = printTarget ?? currentInvoice;

  const handlePrintInvoice = React.useCallback(
    (invoice: InvoiceRecord, isPdfFlow: boolean) => {
      const originalTitle = document.title;
      const billPart = sanitizeFileSegment(invoice.billNo || 'Draft');
      const partyPart = sanitizeFileSegment(invoice.customer.partyName || 'Invoice');
      document.title = `Acutex_Bill_${billPart}_${partyPart}`;

      setPrintTarget(invoice);

      if (isPdfFlow && !pdfTipShown) {
        setPdfTipShown(true);
        pushToast(
          'In the Print dialog: choose "Save as PDF", turn ON "Background graphics", and turn OFF "Headers and footers".',
          'info',
        );
      }

      const restoreTitle = () => {
        document.title = originalTitle;
        setPrintTarget(null);
        window.removeEventListener('afterprint', restoreTitle);
      };
      window.addEventListener('afterprint', restoreTitle);

      // Give React one animation frame to mount the chosen invoice in print-only-container.
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          window.print();
          // Fallback cleanup in case a browser does not fire afterprint consistently.
          window.setTimeout(() => {
            document.title = originalTitle;
          }, 1500);
        }, 60);
      });
    },
    [pdfTipShown, pushToast],
  );

  const handleSaveInvoice = async (mode: 'draft' | 'saved') => {
    try {
      const record: InvoiceRecord = {
        ...currentInvoice,
        status: mode,
        financialYear: getFinancialYear(currentInvoice.billDate),
      };
      const saved = await invoiceRepository.save(record);
      setCurrentInvoice(saved);
      const list = await invoiceRepository.list();
      setInvoices(list);
      pushToast(
        mode === 'saved'
          ? `Invoice ${saved.billNo ? `#${saved.billNo} ` : ''}saved successfully!`
          : 'Draft saved successfully.',
        'success',
      );
    } catch (err) {
      console.error(err);
      pushToast('Failed to save invoice locally. Please try again.', 'error');
    }
  };

  const handleStartNewInvoice = () => {
    setCurrentInvoice(createNewInvoice(settings));
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInvoice = (inv: InvoiceRecord) => {
    setCurrentInvoice({
      ...inv,
      customer: { ...inv.customer },
      items: inv.items.map((item) => ({ ...item })),
    });
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDuplicateInvoice = (inv: InvoiceRecord) => {
    const today = getTodayIsoDate();
    const now = new Date().toISOString();
    setCurrentInvoice({
      ...inv,
      id: generateId('inv'),
      status: 'draft',
      billNo: '',
      billDate: today,
      financialYear: getFinancialYear(today),
      customer: { ...inv.customer },
      items: inv.items.map((item) => ({ ...item, id: generateId('item') })),
      createdAt: now,
      updatedAt: now,
      savedAt: undefined,
    });
    setActiveTab('create');
    pushToast('Created a copy as a new draft. Please enter a new Bill No.', 'info');
  };

  const handleDeleteInvoice = async (id: string) => {
    try {
      await invoiceRepository.remove(id);
      setInvoices(await invoiceRepository.list());
      if (currentInvoice.id === id) {
        setCurrentInvoice(createNewInvoice(settings));
      }
      pushToast('Invoice deleted.', 'info');
    } catch (err) {
      console.error(err);
      pushToast('Could not delete invoice.', 'error');
    }
  };

  const handleSaveCustomer = async (customer: Customer) => {
    await customerRepository.save(customer);
    setCustomers(await customerRepository.list());
    pushToast(`Saved customer "${customer.partyName}".`, 'success');
  };

  const handleSaveCustomerFromInvoice = async (inv: InvoiceRecord) => {
    if (!inv.customer.partyName.trim()) return;
    const now = new Date().toISOString();
    const existing = customers.find(
      (c) =>
        c.id === inv.customer.savedCustomerId ||
        c.partyName.trim().toLowerCase() === inv.customer.partyName.trim().toLowerCase(),
    );
    const saved = await customerRepository.save({
      id: existing?.id ?? generateId('cust'),
      partyName: inv.customer.partyName.trim(),
      address: inv.customer.address.trim(),
      gstin: inv.customer.gstin.trim().toUpperCase(),
      state: inv.customer.state.trim() || settings.defaultState,
      stateCode: inv.customer.stateCode.trim() || settings.defaultStateCode,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    setCustomers(await customerRepository.list());
    setCurrentInvoice({
      ...inv,
      customer: { ...inv.customer, savedCustomerId: saved.id },
    });
    pushToast(`Saved "${saved.partyName}" to Saved Customers.`, 'success');
  };

  const handleDeleteCustomer = async (id: string) => {
    await customerRepository.remove(id);
    setCustomers(await customerRepository.list());
    pushToast('Customer removed.', 'info');
  };

  const handleUseCustomerInInvoice = (customer: Customer) => {
    const fresh = createNewInvoice(settings);
    setCurrentInvoice({
      ...fresh,
      customer: {
        partyName: customer.partyName,
        address: customer.address,
        gstin: customer.gstin,
        state: customer.state,
        stateCode: customer.stateCode,
        savedCustomerId: customer.id,
      },
    });
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSettings = async (next: CompanySettings) => {
    const saved = await settingsRepository.save(next);
    setSettings(saved);
    pushToast('Company Settings saved.', 'success');
  };

  const handleResetSettings = async () => {
    const defaults = await settingsRepository.resetToDefaults();
    setSettings(defaults);
    pushToast('Company Settings restored to original paper defaults.', 'info');
  };

  const handleExportBackup = async () => {
    const payload = await backupRepository.exportAll();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acutex-invoice-backup-${getTodayIsoDate()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast('JSON backup downloaded successfully.', 'success');
  };

  const handleRestoreBackup = async (payload: BackupPayload, mode: 'replace' | 'merge') => {
    await backupRepository.restore(payload, mode);
    await loadAll();
    pushToast(
      `Backup restored (${mode === 'replace' ? 'replaced all records' : 'merged records'}).`,
      'success',
    );
  };

  const draftCount = invoices.filter((i) => i.status === 'draft').length;
  const savedCount = invoices.filter((i) => i.status === 'saved').length;

  return (
    <>
      <div className="app-shell no-print">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          draftCount={draftCount}
          savedCount={savedCount}
          customerCount={customers.length}
        />

        <main className="app-main">
          {!ready ? (
            <div className="page-container">
              <div className="card">Loading ACUTEX ENGINEERS Invoice Generator...</div>
            </div>
          ) : activeTab === 'create' ? (
            <CreateInvoicePage
              invoice={currentInvoice}
              settings={settings}
              customers={customers}
              existingInvoices={invoices}
              onChangeInvoice={setCurrentInvoice}
              onSaveInvoice={handleSaveInvoice}
              onStartNewInvoice={handleStartNewInvoice}
              onPrintInvoice={handlePrintInvoice}
              onSaveCustomerFromInvoice={handleSaveCustomerFromInvoice}
            />
          ) : activeTab === 'history' ? (
            <InvoiceHistoryPage
              invoices={invoices}
              onOpenInvoice={handleOpenInvoice}
              onDuplicateInvoice={handleDuplicateInvoice}
              onDeleteInvoice={handleDeleteInvoice}
              onPrintInvoice={handlePrintInvoice}
              onCreateNew={handleStartNewInvoice}
              onExportBackup={handleExportBackup}
            />
          ) : activeTab === 'customers' ? (
            <CustomersPage
              customers={customers}
              settings={settings}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onUseCustomerInInvoice={handleUseCustomerInInvoice}
            />
          ) : (
            <SettingsPage
              settings={settings}
              invoiceCount={invoices.length}
              customerCount={customers.length}
              onSaveSettings={handleSaveSettings}
              onResetSettings={handleResetSettings}
              onExportBackup={handleExportBackup}
              onRestoreBackup={handleRestoreBackup}
            />
          )}
        </main>
      </div>

      {/* Dedicated print-only container: exact 1:1 physical A4 pages, zero UI chrome */}
      <div className="print-only-container" aria-hidden="true">
        <InvoiceDocument invoice={activePrintInvoice} settings={settings} />
      </div>

      {/* Toast messages */}
      {toasts.length > 0 ? (
        <div className="toast-bar no-print" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.kind}`}>
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
};
