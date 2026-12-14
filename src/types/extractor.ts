export type DocumentPreset =
  | 'auto'
  | 'invoice'
  | 'receipt'
  | 'purchase_order'
  | 'form_id'
  | 'custom';

export type CustomFieldType =
  | 'text'
  | 'number'
  | 'currency'
  | 'date'
  | 'boolean'
  | 'list';

export interface CustomSchemaField {
  id: string;
  key: string;
  label: string;
  type: CustomFieldType;
  description: string;
  required: boolean;
}

export interface CustomSchema {
  id: string;
  name: string;
  description: string;
  fields: CustomSchemaField[];
  updatedAt: string;
}

export interface LineItem {
  id: string;
  sku: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxAmount: number;
  lineTotal: number;
}

export interface ExtractedHeader {
  documentType: string;
  vendorName: string;
  vendorAddress: string;
  vendorTaxId: string;
  customerName: string;
  documentNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  paymentMethod: string;
}

export interface ExtractedFinancials {
  subtotal: number | null;
  taxAmount: number | null;
  taxRatePercent: number | null;
  shippingAmount: number | null;
  discountAmount: number | null;
  tipAmount: number | null;
  totalAmount: number | null;
}

export interface ReconciliationCheck {
  label: string;
  expected: number | null;
  actual: number | null;
  variance: number;
  passed: boolean;
}

export interface ReconciliationResult {
  isBalanced: boolean;
  lineItemsSum: number;
  expectedGrandTotal: number | null;
  varianceAmount: number;
  checks: ReconciliationCheck[];
}

export type CustomFieldValue = string | number | boolean | string[] | null;

export interface ExtractedDocument {
  id: string;
  fileName: string;
  mimeType: string;
  previewDataUrl: string;
  presetUsed: DocumentPreset;
  customSchemaId?: string;
  customSchemaName?: string;
  createdAt: string;
  processingMs: number;
  modelUsed: string;
  status: 'processing' | 'verified' | 'needs_review' | 'error';
  errorMessage?: string;
  header: ExtractedHeader;
  financials: ExtractedFinancials;
  lineItems: LineItem[];
  customFields: Record<string, CustomFieldValue>;
  anomalies: string[];
  rawSummary: string;
  reconciliation: ReconciliationResult;
}

export interface BatchQueueItem {
  id: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
  previewDataUrl: string;
  sizeBytes: number;
  status: 'queued' | 'extracting' | 'completed' | 'error';
  documentId?: string;
  errorMessage?: string;
}
