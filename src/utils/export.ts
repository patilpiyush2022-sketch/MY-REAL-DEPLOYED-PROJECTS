import type { ExtractedDocument } from '../types/extractor';

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = Array.isArray(value) ? value.join('; ') : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildHeaderLedgerCsv(docs: ExtractedDocument[]): string {
  const headers = [
    'Document ID',
    'File Name',
    'Document Type',
    'Status',
    'Vendor / Issuer',
    'Vendor Tax ID',
    'Customer / Bill To',
    'Document Number',
    'Issue Date',
    'Due Date',
    'Currency',
    'Subtotal',
    'Tax Amount',
    'Shipping',
    'Discount',
    'Tip',
    'Total Amount',
    'Line Items Sum',
    'Reconciliation Balanced',
    'Variance Amount',
    'Payment Method',
  ];

  const rows = docs.map((d) => [
    d.id,
    d.fileName,
    d.header.documentType,
    d.status,
    d.header.vendorName,
    d.header.vendorTaxId,
    d.header.customerName,
    d.header.documentNumber,
    d.header.issueDate,
    d.header.dueDate,
    d.header.currency,
    d.financials.subtotal ?? '',
    d.financials.taxAmount ?? '',
    d.financials.shippingAmount ?? '',
    d.financials.discountAmount ?? '',
    d.financials.tipAmount ?? '',
    d.financials.totalAmount ?? '',
    d.reconciliation.lineItemsSum,
    d.reconciliation.isBalanced ? 'Balanced' : 'Variance',
    d.reconciliation.varianceAmount,
    d.header.paymentMethod,
  ]);

  return [headers, ...rows]
    .map((row) => row.map(csvEscape).join(','))
    .join('\n');
}

export function buildLineItemsCsv(docs: ExtractedDocument[]): string {
  const headers = [
    'Document ID',
    'File Name',
    'Vendor / Issuer',
    'Document Number',
    'Issue Date',
    'Currency',
    'Line #',
    'SKU / Code',
    'Description',
    'Quantity',
    'Unit Price',
    'Tax Amount',
    'Line Total',
  ];

  const rows: unknown[][] = [];
  for (const doc of docs) {
    if (doc.lineItems.length === 0) {
      rows.push([
        doc.id,
        doc.fileName,
        doc.header.vendorName,
        doc.header.documentNumber,
        doc.header.issueDate,
        doc.header.currency,
        '',
        '',
        '(No line items)',
        '',
        '',
        '',
        doc.financials.totalAmount ?? '',
      ]);
      continue;
    }

    doc.lineItems.forEach((item, idx) => {
      rows.push([
        doc.id,
        doc.fileName,
        doc.header.vendorName,
        doc.header.documentNumber,
        doc.header.issueDate,
        doc.header.currency,
        idx + 1,
        item.sku,
        item.description,
        item.quantity,
        item.unitPrice,
        item.taxAmount,
        item.lineTotal,
      ]);
    });
  }

  return [headers, ...rows]
    .map((row) => row.map(csvEscape).join(','))
    .join('\n');
}

export function buildStructuredJsonPayload(doc: ExtractedDocument) {
  return {
    id: doc.id,
    fileName: doc.fileName,
    presetUsed: doc.presetUsed,
    customSchemaName: doc.customSchemaName || null,
    status: doc.status,
    extractedAt: doc.createdAt,
    processingMs: doc.processingMs,
    header: doc.header,
    financials: doc.financials,
    lineItems: doc.lineItems.map(({ sku, description, quantity, unitPrice, taxAmount, lineTotal }) => ({
      sku,
      description,
      quantity,
      unitPrice,
      taxAmount,
      lineTotal,
    })),
    customFields: doc.customFields,
    reconciliation: doc.reconciliation,
    anomalies: doc.anomalies,
    summary: doc.rawSummary,
  };
}

export function downloadBlobFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
