import type { BackupPayload, CompanySettings, Customer, InvoiceRecord } from '../domain/types';
import { cloneDefaultSettings, DEFAULT_COMPANY_SETTINGS } from '../domain/defaults';
import {
  idbClearAndPutMany,
  idbDelete,
  idbGet,
  idbGetAll,
  idbPut,
  idbPutMany,
  STORES,
} from './indexedDb';

const SETTINGS_KEY = 'company_settings';

interface SettingsEntry {
  key: string;
  value: CompanySettings;
}

/**
 * Repository interfaces keep storage cleanly decoupled so a future Supabase
 * backend can replace IndexedDB without changing UI components.
 */
export const invoiceRepository = {
  async list(): Promise<InvoiceRecord[]> {
    const rows = await idbGetAll<InvoiceRecord>(STORES.invoices);
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async getById(id: string): Promise<InvoiceRecord | undefined> {
    return idbGet<InvoiceRecord>(STORES.invoices, id);
  },

  async save(invoice: InvoiceRecord): Promise<InvoiceRecord> {
    const now = new Date().toISOString();
    const record: InvoiceRecord = {
      ...invoice,
      updatedAt: now,
      savedAt: invoice.status === 'saved' ? invoice.savedAt ?? now : invoice.savedAt,
    };
    await idbPut(STORES.invoices, record);
    return record;
  },

  async remove(id: string): Promise<void> {
    return idbDelete(STORES.invoices, id);
  },
};

export const customerRepository = {
  async list(): Promise<Customer[]> {
    const rows = await idbGetAll<Customer>(STORES.customers);
    return rows.sort((a, b) => a.partyName.localeCompare(b.partyName));
  },

  async save(customer: Customer): Promise<Customer> {
    const record: Customer = {
      ...customer,
      updatedAt: new Date().toISOString(),
    };
    await idbPut(STORES.customers, record);
    return record;
  },

  async remove(id: string): Promise<void> {
    return idbDelete(STORES.customers, id);
  },
};

export const settingsRepository = {
  async get(): Promise<CompanySettings> {
    const entry = await idbGet<SettingsEntry>(STORES.settings, SETTINGS_KEY);
    if (!entry?.value) {
      return cloneDefaultSettings();
    }
    // Merge with defaults in case future fields are added.
    return {
      ...DEFAULT_COMPANY_SETTINGS,
      ...entry.value,
      businessDescriptionLines: Array.isArray(entry.value.businessDescriptionLines)
        ? entry.value.businessDescriptionLines
        : [...DEFAULT_COMPANY_SETTINGS.businessDescriptionLines],
      addressLines: Array.isArray(entry.value.addressLines)
        ? entry.value.addressLines
        : [...DEFAULT_COMPANY_SETTINGS.addressLines],
    };
  },

  async save(settings: CompanySettings): Promise<CompanySettings> {
    const updated: CompanySettings = {
      ...settings,
      updatedAt: new Date().toISOString(),
    };
    await idbPut<SettingsEntry>(STORES.settings, { key: SETTINGS_KEY, value: updated });
    return updated;
  },

  async resetToDefaults(): Promise<CompanySettings> {
    const defaults = cloneDefaultSettings();
    await idbPut<SettingsEntry>(STORES.settings, { key: SETTINGS_KEY, value: defaults });
    return defaults;
  },
};

export const backupRepository = {
  async exportAll(): Promise<BackupPayload> {
    const [settings, customers, invoices] = await Promise.all([
      settingsRepository.get(),
      customerRepository.list(),
      invoiceRepository.list(),
    ]);
    return {
      schemaVersion: 1,
      app: 'acutex-invoice-generator',
      exportedAt: new Date().toISOString(),
      settings,
      customers,
      invoices,
    };
  },

  async restore(payload: BackupPayload, mode: 'replace' | 'merge'): Promise<void> {
    if (mode === 'replace') {
      await Promise.all([
        settingsRepository.save(payload.settings),
        idbClearAndPutMany(STORES.customers, payload.customers),
        idbClearAndPutMany(STORES.invoices, payload.invoices),
      ]);
      return;
    }

    await Promise.all([
      settingsRepository.save(payload.settings),
      idbPutMany(STORES.customers, payload.customers),
      idbPutMany(STORES.invoices, payload.invoices),
    ]);
  },
};
