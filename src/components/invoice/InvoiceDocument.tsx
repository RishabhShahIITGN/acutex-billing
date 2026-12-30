import React from 'react';
import type { CompanySettings, InvoiceRecord } from '../../domain/types';
import {
  calculateInvoiceTotals,
  formatDateDDMMYYYY,
  formatPercentDisplay,
  splitPaiseToRsPs,
  splitRateToRsPs,
} from '../../domain/money';
import { paginateInvoiceItems, type InvoicePageSlice } from '../../domain/pagination';
import { hasLineContent } from '../../domain/validation';
import './invoice.css';

export interface InvoiceDocumentProps {
  invoice: InvoiceRecord;
  settings: CompanySettings;
  /** Optional: render only a single 1-indexed page (useful in preview pager). */
  onlyPage?: number;
  /** Optional callback to report computed page count upward. */
  onPageCountChange?: (count: number) => void;
}

function splitWordmarkParts(companyName: string): string[] {
  return companyName.trim().split(/\s+/).filter(Boolean);
}

const InvoiceHeaderBox: React.FC<{ settings: CompanySettings }> = ({ settings }) => {
  const words = splitWordmarkParts(settings.companyName);

  return (
    <header className="inv-box inv-header-box">
      <div className="inv-header-top">
        <div className="inv-original-label">{settings.originalForRecipient}</div>

        <div className="inv-title-center">
          <div className="inv-tax-title">{settings.documentTitle}</div>
          <div className="inv-jurisdiction">{settings.jurisdiction}</div>
        </div>

        <div className="inv-contacts">
          <div>Phone : {settings.phone1}</div>
          <div>{settings.phone2}</div>
          <div>Mobile : {settings.mobile}</div>
        </div>
      </div>

      <div className="inv-company-name" aria-label={settings.companyName}>
        {words.map((word, idx) => (
          <span key={idx} className="inv-word">
            <span className="inv-word-first">{word.charAt(0).toUpperCase()}</span>
            <span className="inv-word-rest">{word.slice(1).toUpperCase()}</span>
          </span>
        ))}
      </div>

      <div className="inv-header-bottom">
        <div className="inv-business-desc">
          <div className="inv-business-heading">{settings.businessDescriptionHeading}</div>
          {settings.businessDescriptionLines.map((line, idx) => (
            <div key={idx}>{line}</div>
          ))}
        </div>

        <div className="inv-company-address">
          {settings.addressLines.map((line, idx) => (
            <div key={idx}>{line}</div>
          ))}
        </div>
      </div>
    </header>
  );
};

const InvoiceMetaBox: React.FC<{ invoice: InvoiceRecord }> = ({ invoice }) => {
  const addressLines = invoice.customer.address
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);

  return (
    <section className="inv-box inv-meta-box">
      <div className="inv-customer-col">
        <div className="inv-customer-lines">
          <div className="inv-ms-row">
            <span className="inv-ms-label">M/s.</span>
            <div className="inv-line-slot inv-ms-value">{invoice.customer.partyName}</div>
          </div>

          {addressLines.length === 0 ? (
            <div className="inv-address-row">
              <div className="inv-line-slot">&nbsp;</div>
            </div>
          ) : (
            addressLines.map((line, idx) => (
              <div key={idx} className="inv-address-row">
                <div className="inv-line-slot inv-address-value">{line}</div>
              </div>
            ))
          )}
        </div>

        <div className="inv-customer-bottom">
          <div className="inv-party-gst">
            <span className="inv-field-label">Party G.S.T. No.</span>
            {invoice.customer.gstin ? (
              <span className="inv-party-gst-value">{invoice.customer.gstin.toUpperCase()}</span>
            ) : null}
          </div>

          <div className="inv-state-block">
            <div>
              State : <span className="inv-state-val">{invoice.customer.state}</span>
            </div>
            <div>
              Code : <span className="inv-state-val">{invoice.customer.stateCode}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="inv-docmeta-col">
        <div className="inv-docmeta-row inv-docmeta-single">
          <span className="inv-field-label">Book No.</span>
          <span className="inv-docmeta-val">{invoice.bookNo}</span>
        </div>

        <div className="inv-docmeta-row inv-docmeta-pair">
          <div className="inv-pair-left">
            <span className="inv-field-label">Bill No.</span>
            <span className="inv-docmeta-val inv-bold-val">{invoice.billNo}</span>
          </div>
          <div className="inv-pair-right">
            <span className="inv-field-label">Dt.</span>
            <span className="inv-docmeta-val">{formatDateDDMMYYYY(invoice.billDate)}</span>
          </div>
        </div>

        <div className="inv-docmeta-row inv-docmeta-pair">
          <div className="inv-pair-left">
            <span className="inv-field-label">D.C. No.</span>
            <span className="inv-docmeta-val">{invoice.dcNo}</span>
          </div>
          <div className="inv-pair-right">
            <span className="inv-field-label">Dt.</span>
            <span className="inv-docmeta-val">{formatDateDDMMYYYY(invoice.dcDate)}</span>
          </div>
        </div>

        <div className="inv-docmeta-row inv-docmeta-pair">
          <div className="inv-pair-left">
            <span className="inv-field-label">Order No.</span>
            <span className="inv-docmeta-val">{invoice.orderNo}</span>
          </div>
          <div className="inv-pair-right">
            <span className="inv-field-label">Dt.</span>
            <span className="inv-docmeta-val">{formatDateDDMMYYYY(invoice.orderDate)}</span>
          </div>
        </div>
      </div>
    </section>
  );
};

const InvoiceContinuationStrip: React.FC<{
  invoice: InvoiceRecord;
  pageNumber: number;
  totalPages: number;
}> = ({ invoice, pageNumber, totalPages }) => (
  <section className="inv-box inv-continuation-strip">
    <div className="inv-cont-left">
      <span>
        <strong>Bill No. :</strong> {invoice.billNo || '—'}
      </span>
      <span className="inv-cont-sep">|</span>
      <span>
        <strong>Dt. :</strong> {formatDateDDMMYYYY(invoice.billDate) || '—'}
      </span>
      <span className="inv-cont-sep">|</span>
      <span className="inv-cont-party">
        <strong>M/s. :</strong> {invoice.customer.partyName || '—'}
      </span>
    </div>
    <div className="inv-cont-right">
      Page {pageNumber} of {totalPages}
    </div>
  </section>
);

const InvoiceFooterBox: React.FC<{ settings: CompanySettings }> = ({ settings }) => (
  <footer className="inv-box inv-footer-box">
    <p className="inv-terms-text">{settings.termsParagraph}</p>

    <div className="inv-footer-mid">
      <div className="inv-authority-row">
        <div />
        <div className="inv-authority-center">{settings.paymentAuthorityNote}</div>
        <div className="inv-eoee">{settings.eoeeLabel}</div>
      </div>
      <div className="inv-cheque-note">{settings.paymentChequeNote}</div>
    </div>

    <div className="inv-signature-row">
      <div className="inv-sig-field">
        <span>{settings.preparedByLabel}</span>
        <span className="inv-sig-line" />
      </div>

      <div className="inv-sig-field">
        <span>{settings.checkedByLabel}</span>
        <span className="inv-sig-line" />
      </div>

      <div className="inv-signatory">{settings.signatoryLine}</div>
    </div>
  </footer>
);

export const InvoiceDocument: React.FC<InvoiceDocumentProps> = ({
  invoice,
  settings,
  onlyPage,
  onPageCountChange,
}) => {
  const totals = calculateInvoiceTotals(invoice);
  const pages: InvoicePageSlice[] = paginateInvoiceItems(invoice.items);

  React.useEffect(() => {
    onPageCountChange?.(pages.length);
  }, [pages.length, onPageCountChange]);

  const subtotalFmt = splitPaiseToRsPs(totals.subtotalPaise);
  const cgstFmt = splitPaiseToRsPs(totals.cgstPaise);
  const sgstFmt = splitPaiseToRsPs(totals.sgstPaise);
  const netFmt = splitPaiseToRsPs(totals.netTotalPaise);

  const cgstPctText = formatPercentDisplay(invoice.cgstPercent);
  const sgstPctText = formatPercentDisplay(invoice.sgstPercent);

  const visiblePages = onlyPage
    ? pages.filter((p) => p.pageNumber === onlyPage)
    : pages;

  return (
    <div className="inv-document">
      {visiblePages.map((page) => (
        <article
          key={page.pageNumber}
          className={`inv-page ${page.pageNumber < page.totalPages ? 'inv-page-break' : ''}`}
          data-page={page.pageNumber}
        >
          <InvoiceHeaderBox settings={settings} />

          {page.isFirstPage ? (
            <InvoiceMetaBox invoice={invoice} />
          ) : (
            <InvoiceContinuationStrip
              invoice={invoice}
              pageNumber={page.pageNumber}
              totalPages={page.totalPages}
            />
          )}

          <section className="inv-box inv-table-box">
            {/* Table Column Header */}
            <div className="inv-tbl-header">
              <div className="inv-th inv-th-center">
                <span>Sr.</span>
                <span>No.</span>
              </div>
              <div className="inv-th inv-th-center">
                <span>HSN</span>
                <span>Code</span>
              </div>
              <div className="inv-th inv-th-center">Description</div>
              <div className="inv-th inv-th-center">Quantity</div>
              <div className="inv-th inv-th-split inv-th-rate">
                <div className="inv-th-split-top">Rate</div>
                <div className="inv-th-split-sub">
                  <span>Rs.</span>
                  <span>Ps.</span>
                </div>
              </div>
              <div className="inv-th inv-th-center">Per</div>
              <div className="inv-th inv-th-split inv-th-amount inv-th-last">
                <div className="inv-th-split-top">Amount</div>
                <div className="inv-th-split-sub">
                  <span>Rs.</span>
                  <span>Ps.</span>
                </div>
              </div>
            </div>

            {/* Table Body with full-height vertical grid overlay */}
            <div className="inv-tbl-body">
              <div className="inv-tbl-vlines" aria-hidden="true">
                <div className="inv-vline" />
                <div className="inv-vline" />
                <div className="inv-vline" />
                <div className="inv-vline" />
                <div className="inv-vline" />
                <div className="inv-vline" />
                <div className="inv-vline" />
                <div className="inv-vline" />
                <div className="inv-vline-last" />
              </div>

              <div className="inv-tbl-rows">
                {page.items.map(({ srNo, item }) => {
                  const hasData = hasLineContent(item);
                  const amountPaise = totals.itemAmountsPaise[srNo - 1] ?? 0;
                  const rateFmt = splitRateToRsPs(item.rate);
                  const showAmount =
                    hasData &&
                    (item.isAmountManual
                      ? item.manualAmount.trim().length > 0
                      : item.quantity.trim().length > 0 && item.rate.trim().length > 0);
                  const amtFmt = showAmount
                    ? splitPaiseToRsPs(amountPaise)
                    : { rs: '', ps: '' };

                  return (
                    <div key={item.id} className="inv-tbl-row">
                      <div className="inv-td inv-td-sr">{hasData ? srNo : ''}</div>
                      <div className="inv-td inv-td-hsn">{item.hsnCode}</div>
                      <div className="inv-td inv-td-desc">{item.description}</div>
                      <div className="inv-td inv-td-qty">{item.quantity}</div>
                      <div className="inv-td inv-td-num">{rateFmt.rs}</div>
                      <div className="inv-td inv-td-ps">{rateFmt.ps}</div>
                      <div className="inv-td inv-td-per">{item.per}</div>
                      <div className="inv-td inv-td-num">{amtFmt.rs}</div>
                      <div className="inv-td inv-td-ps">{amtFmt.ps}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom section: either "Continued on next page..." or GST Summary + GSTIN box */}
            {page.isLastPage ? (
              <div className="inv-summary-section">
                {/* Column 1: Sr. No. continuation */}
                <div className="inv-sum-col-sr" />
                {/* Column 2: HSN Code continuation */}
                <div className="inv-sum-col-hsn" />
                {/* Column 3: Description continuation + fixed GST IN box */}
                <div className="inv-sum-col-desc">
                  <div className="inv-gstin-box">
                    {settings.gstinLabel} {settings.gstin}
                  </div>
                </div>
                {/* Column 4: Quantity continuation */}
                <div className="inv-sum-col-qty" />
                {/* Columns 5-9: GST Summary 4x3 table */}
                <div className="inv-gst-grid">
                  {/* Row 1: Amount */}
                  <div className="inv-gst-label inv-gst-top-row">Amount</div>
                  <div className="inv-gst-rs inv-gst-top-row">{subtotalFmt.rs}</div>
                  <div className="inv-gst-ps inv-gst-top-row">{subtotalFmt.ps}</div>

                  {/* Row 2: CGST % */}
                  <div className="inv-gst-label inv-gst-pct-label">
                    <span>CGST</span>
                    <span className="inv-gst-pct-right">
                      {cgstPctText ? `${cgstPctText} ` : ''}%
                    </span>
                  </div>
                  <div className="inv-gst-rs">{cgstFmt.rs}</div>
                  <div className="inv-gst-ps">{cgstFmt.ps}</div>

                  {/* Row 3: SGST % */}
                  <div className="inv-gst-label inv-gst-pct-label">
                    <span>SGST</span>
                    <span className="inv-gst-pct-right">
                      {sgstPctText ? `${sgstPctText} ` : ''}%
                    </span>
                  </div>
                  <div className="inv-gst-rs">{sgstFmt.rs}</div>
                  <div className="inv-gst-ps">{sgstFmt.ps}</div>

                  {/* Row 4: Net Total */}
                  <div className="inv-gst-label inv-gst-net-label">Net Total</div>
                  <div className="inv-gst-rs inv-gst-net-val">{netFmt.rs}</div>
                  <div className="inv-gst-ps inv-gst-net-val">{netFmt.ps}</div>
                </div>
              </div>
            ) : (
              <div className="inv-continued-row">
                Continued on next page (Page {page.pageNumber} of {page.totalPages})...
              </div>
            )}
          </section>

          {page.isLastPage ? <InvoiceFooterBox settings={settings} /> : null}
        </article>
      ))}
    </div>
  );
};
