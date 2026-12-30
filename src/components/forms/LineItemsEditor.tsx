import React from 'react';
import type { InvoiceLineItem } from '../../domain/types';
import {
  calculateItemAmountPaise,
  formatRupeesDisplay,
  paiseToPlainRupees,
} from '../../domain/money';

export interface LineItemsEditorProps {
  items: InvoiceLineItem[];
  itemAmountsPaise: number[];
  onChangeItem: (index: number, patch: Partial<InvoiceLineItem>) => void;
  onAddItem: () => void;
  onRemoveItem: (index: number) => void;
}

export const LineItemsEditor: React.FC<LineItemsEditorProps> = ({
  items,
  itemAmountsPaise,
  onChangeItem,
  onAddItem,
  onRemoveItem,
}) => {
  return (
    <div className="card">
      <div className="card-header-row">
        <h2 className="section-title">3. Products / Items</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onAddItem}>
          + Add Item
        </button>
      </div>

      <div className="line-items-list">
        {items.map((item, idx) => {
          const autoPaise = calculateItemAmountPaise(item.quantity, item.rate);
          const effectivePaise = item.isAmountManual ? (itemAmountsPaise[idx] ?? 0) : autoPaise;

          return (
            <div key={item.id} className="line-item-card">
              <div className="line-item-header">
                <span className="line-item-badge">Sr. No. {idx + 1}</span>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => onRemoveItem(idx)}
                  disabled={items.length <= 1}
                  title={items.length <= 1 ? 'At least one row is kept' : 'Remove this item'}
                >
                  Remove Item
                </button>
              </div>

              <div className="line-item-top-grid">
                <div className="field">
                  <label htmlFor={`hsn-${item.id}`}>HSN Code</label>
                  <input
                    id={`hsn-${item.id}`}
                    type="text"
                    value={item.hsnCode}
                    onChange={(e) => onChangeItem(idx, { hsnCode: e.target.value })}
                    placeholder="e.g. 8448"
                  />
                </div>

                <div className="field">
                  <label htmlFor={`desc-${item.id}`}>Description</label>
                  <textarea
                    id={`desc-${item.id}`}
                    rows={2}
                    value={item.description}
                    onChange={(e) => onChangeItem(idx, { description: e.target.value })}
                    placeholder="Enter product name, size, part number..."
                  />
                </div>
              </div>

              <div className="line-item-num-grid">
                <div className="field">
                  <label htmlFor={`qty-${item.id}`}>Quantity</label>
                  <input
                    id={`qty-${item.id}`}
                    type="text"
                    inputMode="decimal"
                    value={item.quantity}
                    onChange={(e) => onChangeItem(idx, { quantity: e.target.value })}
                    placeholder="e.g. 2"
                  />
                </div>

                <div className="field">
                  <label htmlFor={`rate-${item.id}`}>Rate (Rs. &amp; Ps.)</label>
                  <input
                    id={`rate-${item.id}`}
                    type="text"
                    inputMode="decimal"
                    value={item.rate}
                    onChange={(e) => onChangeItem(idx, { rate: e.target.value })}
                    placeholder="e.g. 450.50"
                  />
                </div>

                <div className="field">
                  <label htmlFor={`per-${item.id}`}>Per</label>
                  <input
                    id={`per-${item.id}`}
                    type="text"
                    value={item.per}
                    onChange={(e) => onChangeItem(idx, { per: e.target.value })}
                    placeholder="e.g. Nos., Set, Kg"
                  />
                </div>
              </div>

              <div className="line-item-amount-bar">
                <label className="manual-toggle-label">
                  <input
                    type="checkbox"
                    checked={item.isAmountManual}
                    onChange={(e) => {
                      const manual = e.target.checked;
                      onChangeItem(idx, {
                        isAmountManual: manual,
                        manualAmount: manual
                          ? item.manualAmount || (autoPaise > 0 ? paiseToPlainRupees(autoPaise) : '')
                          : '',
                      });
                    }}
                  />
                  <span>Manually edit amount</span>
                </label>

                {item.isAmountManual ? (
                  <div className="line-manual-input">
                    <span style={{ fontWeight: 700 }}>₹</span>
                    <input
                      aria-label={`Manual Amount for row ${idx + 1}`}
                      type="text"
                      inputMode="decimal"
                      value={item.manualAmount}
                      onChange={(e) => onChangeItem(idx, { manualAmount: e.target.value })}
                      placeholder="0.00"
                    />
                    <button
                      type="button"
                      className="btn btn-neutral btn-sm"
                      onClick={() => onChangeItem(idx, { isAmountManual: false, manualAmount: '' })}
                    >
                      Auto
                    </button>
                  </div>
                ) : (
                  <div className="line-amount-display">
                    Amount: {formatRupeesDisplay(effectivePaise)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 12 }}>
        <button type="button" className="btn btn-secondary" style={{ width: '100%' }} onClick={onAddItem}>
          + Add Another Item
        </button>
      </div>
    </div>
  );
};
