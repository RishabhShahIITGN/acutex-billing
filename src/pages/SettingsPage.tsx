import React from 'react';
import type { BackupPayload, CompanySettings } from '../domain/types';
import { validateBackupPayload } from '../domain/validation';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export interface SettingsPageProps {
  settings: CompanySettings;
  invoiceCount: number;
  customerCount: number;
  onSaveSettings: (next: CompanySettings) => Promise<void>;
  onResetSettings: () => Promise<void>;
  onExportBackup: () => Promise<void>;
  onRestoreBackup: (payload: BackupPayload, mode: 'replace' | 'merge') => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  invoiceCount,
  customerCount,
  onSaveSettings,
  onResetSettings,
  onExportBackup,
  onRestoreBackup,
}) => {
  const [draft, setDraft] = React.useState<CompanySettings>(settings);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [backupError, setBackupError] = React.useState('');
  const [pendingBackup, setPendingBackup] = React.useState<BackupPayload | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings({
      ...draft,
      businessDescriptionLines: draft.businessDescriptionLines
        .map((l) => l.trimEnd())
        .filter((l) => l.length > 0),
      addressLines: draft.addressLines.map((l) => l.trimEnd()).filter((l) => l.length > 0),
    });
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const checked = validateBackupPayload(parsed);
      if (!checked.ok) {
        setBackupError(checked.error);
        return;
      }
      setPendingBackup(checked.data);
    } catch {
      setBackupError('Could not read this file. Please choose a valid JSON backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="page-container no-print">
      <div className="page-header">
        <div>
          <h1 className="page-title">Company Settings</h1>
          <p className="page-subtitle">
            Fixed printed invoice details, default GST rates, and data backup/restore.
          </p>
        </div>

        <button type="button" className="btn btn-danger-outline" onClick={() => setResetOpen(true)}>
          Reset to Original Paper Defaults
        </button>
      </div>

      {/* Backup & Restore Card */}
      <div className="card">
        <h2 className="section-title" style={{ marginBottom: 8 }}>
          Backup &amp; Restore Data (JSON)
        </h2>
        <p style={{ margin: '0 0 14px', color: 'var(--ui-text-muted)', fontSize: 14.5 }}>
          Currently stored locally: <strong>{invoiceCount}</strong> invoice
          {invoiceCount === 1 ? '' : 's'} and <strong>{customerCount}</strong> saved customer
          {customerCount === 1 ? '' : 's'}. Save a backup file regularly to keep your records safe.
        </p>

        {backupError ? <div className="alert-box alert-error">{backupError}</div> : null}

        <div className="backup-actions">
          <button type="button" className="btn btn-primary" onClick={() => void onExportBackup()}>
            Export JSON Backup
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => void handleSelectBackupFile(e)}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            Restore from JSON Backup
          </button>
        </div>
      </div>

      {/* Fixed Company Settings Form */}
      <form className="card" onSubmit={(e) => void handleSave(e)}>
        <div className="alert-box alert-info" style={{ marginBottom: 16 }}>
          These defaults match the original printed ACUTEX ENGINEERS invoice word-for-word
          (including original wording in the footer terms). Only change them if your business
          details change.
        </div>

        <h2 className="section-title" style={{ marginBottom: 12 }}>
          Invoice Defaults
        </h2>
        <div className="form-grid-3" style={{ marginBottom: 20 }}>
          <div className="field">
            <label htmlFor="s_cgst">Default CGST %</label>
            <input
              id="s_cgst"
              type="text"
              inputMode="decimal"
              value={draft.defaultCgstPercent}
              onChange={(e) => setDraft({ ...draft, defaultCgstPercent: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_sgst">Default SGST %</label>
            <input
              id="s_sgst"
              type="text"
              inputMode="decimal"
              value={draft.defaultSgstPercent}
              onChange={(e) => setDraft({ ...draft, defaultSgstPercent: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_book">Default Book No.</label>
            <input
              id="s_book"
              type="text"
              value={draft.defaultBookNo}
              onChange={(e) => setDraft({ ...draft, defaultBookNo: e.target.value })}
              placeholder="Optional"
            />
          </div>
          <div className="field">
            <label htmlFor="s_state">Default Customer State</label>
            <input
              id="s_state"
              type="text"
              value={draft.defaultState}
              onChange={(e) => setDraft({ ...draft, defaultState: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_code">Default State Code</label>
            <input
              id="s_code"
              type="text"
              value={draft.defaultStateCode}
              onChange={(e) => setDraft({ ...draft, defaultStateCode: e.target.value })}
            />
          </div>
        </div>

        <h2 className="section-title" style={{ marginBottom: 12 }}>
          Printed Header &amp; Company Information
        </h2>
        <div className="form-grid-2" style={{ marginBottom: 20 }}>
          <div className="field">
            <label htmlFor="s_companyName">Company Name</label>
            <input
              id="s_companyName"
              type="text"
              value={draft.companyName}
              onChange={(e) => setDraft({ ...draft, companyName: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_orig">Top-Left Heading</label>
            <input
              id="s_orig"
              type="text"
              value={draft.originalForRecipient}
              onChange={(e) => setDraft({ ...draft, originalForRecipient: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_title">Document Title</label>
            <input
              id="s_title"
              type="text"
              value={draft.documentTitle}
              onChange={(e) => setDraft({ ...draft, documentTitle: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_juris">Jurisdiction Line</label>
            <input
              id="s_juris"
              type="text"
              value={draft.jurisdiction}
              onChange={(e) => setDraft({ ...draft, jurisdiction: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_gstinLabel">GSTIN Label</label>
            <input
              id="s_gstinLabel"
              type="text"
              value={draft.gstinLabel}
              onChange={(e) => setDraft({ ...draft, gstinLabel: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_gstin">Company GSTIN</label>
            <input
              id="s_gstin"
              type="text"
              value={draft.gstin}
              onChange={(e) => setDraft({ ...draft, gstin: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_phone1">Phone 1</label>
            <input
              id="s_phone1"
              type="text"
              value={draft.phone1}
              onChange={(e) => setDraft({ ...draft, phone1: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_phone2">Phone 2</label>
            <input
              id="s_phone2"
              type="text"
              value={draft.phone2}
              onChange={(e) => setDraft({ ...draft, phone2: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_mobile">Mobile</label>
            <input
              id="s_mobile"
              type="text"
              value={draft.mobile}
              onChange={(e) => setDraft({ ...draft, mobile: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_bhead">Business Description Heading</label>
            <input
              id="s_bhead"
              type="text"
              value={draft.businessDescriptionHeading}
              onChange={(e) => setDraft({ ...draft, businessDescriptionHeading: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_blines">Business Description Lines (one per line)</label>
            <textarea
              id="s_blines"
              rows={4}
              value={draft.businessDescriptionLines.join('\n')}
              onChange={(e) =>
                setDraft({ ...draft, businessDescriptionLines: e.target.value.split('\n') })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="s_addr">Company Address (one per line)</label>
            <textarea
              id="s_addr"
              rows={4}
              value={draft.addressLines.join('\n')}
              onChange={(e) => setDraft({ ...draft, addressLines: e.target.value.split('\n') })}
            />
          </div>
        </div>

        <h2 className="section-title" style={{ marginBottom: 12 }}>
          Printed Footer Terms &amp; Signatory
        </h2>
        <div className="form-grid-2">
          <div className="field field-full">
            <label htmlFor="s_terms">Terms &amp; Conditions Paragraph (verbatim)</label>
            <textarea
              id="s_terms"
              rows={4}
              value={draft.termsParagraph}
              onChange={(e) => setDraft({ ...draft, termsParagraph: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_auth">Payment Authority Line</label>
            <input
              id="s_auth"
              type="text"
              value={draft.paymentAuthorityNote}
              onChange={(e) => setDraft({ ...draft, paymentAuthorityNote: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_cheque">Payment Cheque Line</label>
            <input
              id="s_cheque"
              type="text"
              value={draft.paymentChequeNote}
              onChange={(e) => setDraft({ ...draft, paymentChequeNote: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_eoee">E. &amp; O. E. Label</label>
            <input
              id="s_eoee"
              type="text"
              value={draft.eoeeLabel}
              onChange={(e) => setDraft({ ...draft, eoeeLabel: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="s_sig">Signatory Line</label>
            <input
              id="s_sig"
              type="text"
              value={draft.signatoryLine}
              onChange={(e) => setDraft({ ...draft, signatoryLine: e.target.value })}
            />
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <button type="submit" className="btn btn-primary">
            Save Company Settings
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={resetOpen}
        title="Reset Company Settings?"
        message="This will restore all printed headings, phone numbers, address, GSTIN, and verbatim terms back to the original ACUTEX ENGINEERS paper invoice defaults."
        confirmLabel="Reset Defaults"
        danger
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          void onResetSettings();
          setResetOpen(false);
        }}
      />

      <ConfirmDialog
        open={pendingBackup !== null}
        title="Restore JSON Backup?"
        message={
          pendingBackup
            ? `Found ${pendingBackup.invoices.length} invoice(s) and ${pendingBackup.customers.length} customer(s) in this backup. Would you like to Merge them with your existing records, or Replace All current records?`
            : ''
        }
        confirmLabel="Replace All"
        secondaryLabel="Merge Safely"
        danger
        onCancel={() => setPendingBackup(null)}
        onSecondary={() => {
          if (pendingBackup) {
            void onRestoreBackup(pendingBackup, 'merge');
          }
          setPendingBackup(null);
        }}
        onConfirm={() => {
          if (pendingBackup) {
            void onRestoreBackup(pendingBackup, 'replace');
          }
          setPendingBackup(null);
        }}
      />
    </div>
  );
};
