import type { InvoiceLineItem } from './types';

export interface IndexedLineItem {
  srNo: number;
  item: InvoiceLineItem;
  estimatedHeightMm: number;
}

export interface InvoicePageSlice {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  items: IndexedLineItem[];
}

// Conservative height budgets derived from A4 portrait (210mm x 297mm, 8mm padding => 281mm height).
// Keeps plenty of room so descriptions never clip or collide with GST summary, GSTIN box, or footer.
export const PAGE_BUDGETS_MM = {
  singlePageBody: 112, // Box 3 (165) - tbl header (10) - GST summary (38.5) - buffer (4.5)
  multiFirstPageBody: 178, // Full A4 (281) - Header (43) - Meta (35) - tbl hdr (10) - continued (8) - buffer (7)
  multiMiddlePageBody: 204, // Full A4 (281) - Header (43) - Cont. strip (10) - tbl hdr (10) - continued (8) - buffer (6)
  multiLastPageBody: 132, // Full A4 (281) - Header (43) - Cont. strip (10) - tbl hdr (10) - GST (38.5) - Footer (38.5) - buffer (9)
};

// Description column is 80mm wide (~74mm inner). At 8.5pt sans-serif, ~40-44 chars fit per line safely.
const CHARS_PER_DESC_LINE = 40;
const LINE_HEIGHT_MM = 3.9;
const ROW_PADDING_MM = 2.8;
const MIN_ROW_HEIGHT_MM = 7.0;

function countWrappedLines(text: string, charsPerLine: number): number {
  const trimmed = text.replace(/\r\n/g, '\n');
  if (!trimmed.trim()) return 1;
  const paragraphs = trimmed.split('\n');
  let lines = 0;
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines += 1;
      continue;
    }
    const words = para.split(/\s+/);
    let currentLen = 0;
    let paraLines = 1;
    for (const word of words) {
      if (word.length > charsPerLine) {
        if (currentLen > 0) {
          paraLines += 1;
          currentLen = 0;
        }
        const chunks = Math.ceil(word.length / charsPerLine);
        paraLines += chunks - 1;
        currentLen = word.length % charsPerLine || charsPerLine;
      } else if (currentLen === 0) {
        currentLen = word.length;
      } else if (currentLen + 1 + word.length <= charsPerLine) {
        currentLen += 1 + word.length;
      } else {
        paraLines += 1;
        currentLen = word.length;
      }
    }
    lines += paraLines;
  }
  return Math.max(1, lines);
}

export function estimateItemHeightMm(item: InvoiceLineItem): number {
  const descLines = countWrappedLines(item.description, CHARS_PER_DESC_LINE);
  const hsnLines = countWrappedLines(item.hsnCode, 7);
  const perLines = countWrappedLines(item.per, 8);
  const maxLines = Math.max(descLines, hsnLines, perLines, 1);
  return Math.max(MIN_ROW_HEIGHT_MM, maxLines * LINE_HEIGHT_MM + ROW_PADDING_MM);
}

/**
 * Splits invoice line items into deterministic printable A4 pages.
 * Single-page invoices match the original printed form verbatim.
 * Multi-page invoices repeat the header on each page and place GST Summary, GSTIN box,
 * and Terms & Signature Footer cleanly on the final page only.
 */
export function paginateInvoiceItems(items: InvoiceLineItem[]): InvoicePageSlice[] {
  const indexed: IndexedLineItem[] = items.map((item, idx) => ({
    srNo: idx + 1,
    item,
    estimatedHeightMm: estimateItemHeightMm(item),
  }));

  const totalHeight = indexed.reduce((sum, entry) => sum + entry.estimatedHeightMm, 0);

  if (indexed.length === 0 || totalHeight <= PAGE_BUDGETS_MM.singlePageBody) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        isFirstPage: true,
        isLastPage: true,
        items: indexed,
      },
    ];
  }

  // Pack items greedily into pages; ensure the final page can hold GST summary + Footer.
  const chunks: IndexedLineItem[][] = [];
  let cursor = 0;

  while (cursor < indexed.length) {
    const isFirst = chunks.length === 0;
    const remainingHeight = indexed
      .slice(cursor)
      .reduce((sum, entry) => sum + entry.estimatedHeightMm, 0);

    // If remaining items fit on the final page (with GST summary + footer), finish here.
    if (!isFirst && remainingHeight <= PAGE_BUDGETS_MM.multiLastPageBody) {
      chunks.push(indexed.slice(cursor));
      break;
    }

    const budget = isFirst
      ? PAGE_BUDGETS_MM.multiFirstPageBody
      : PAGE_BUDGETS_MM.multiMiddlePageBody;

    const pageItems: IndexedLineItem[] = [];
    let used = 0;

    while (cursor < indexed.length) {
      const entry = indexed[cursor];
      if (pageItems.length > 0 && used + entry.estimatedHeightMm > budget) {
        break;
      }
      pageItems.push(entry);
      used += entry.estimatedHeightMm;
      cursor += 1;
    }

    chunks.push(pageItems);

    // If we consumed all items on an intermediate page (too tall for first page with footer,
    // or last chunk exceeded multiLastPageBody), add a final page for totals + footer
    // and move the last 2 items over when possible so the final page never looks empty.
    if (cursor >= indexed.length) {
      if (pageItems.length > 2) {
        const moved = pageItems.splice(pageItems.length - 2, 2);
        chunks.push(moved);
      } else if (pageItems.length === 2) {
        const moved = pageItems.splice(pageItems.length - 1, 1);
        chunks.push(moved);
      } else {
        chunks.push([]);
      }
      break;
    }
  }

  const totalPages = chunks.length;
  return chunks.map((pageItems, idx) => ({
    pageNumber: idx + 1,
    totalPages,
    isFirstPage: idx === 0,
    isLastPage: idx === totalPages - 1,
    items: pageItems,
  }));
}
