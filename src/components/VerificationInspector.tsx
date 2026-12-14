import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  CustomFieldValue,
  CustomSchema,
  ExtractedDocument,
  ExtractedFinancials,
  ExtractedHeader,
  LineItem,
} from '../types/extractor';
import {
  buildLineItemsCsv,
  buildStructuredJsonPayload,
  downloadBlobFile,
} from '../utils/export';
import { formatCurrency } from '../utils/reconciliation';
import { DocumentViewerCanvas } from './DocumentViewerCanvas';

interface VerificationInspectorProps {
  document: ExtractedDocument;
  schemas: CustomSchema[];
  onUpdateDocument: (
    docId: string,
    updater: (prev: ExtractedDocument) => ExtractedDocument
  ) => void;
  onReExtract: (doc: ExtractedDocument) => void;
  onBackToIntake: () => void;
}

type InspectorTab = 'fields' | 'custom' | 'audit' | 'json';

function parseNullableNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseFiniteNumber(raw: string): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export const VerificationInspector: React.FC<VerificationInspectorProps> = ({
  document: doc,
  schemas,
  onUpdateDocument,
  onReExtract,
  onBackToIntake,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('fields');
  const [copiedJson, setCopiedJson] = useState(false);
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldValue, setNewFieldValue] = useState('');

  const matchedSchema = useMemo(
    () => schemas.find((s) => s.id === doc.customSchemaId) ?? null,
    [schemas, doc.customSchemaId]
  );

  const jsonString = useMemo(
    () => JSON.stringify(buildStructuredJsonPayload(doc), null, 2),
    [doc]
  );

  const handleHeaderChange = <K extends keyof ExtractedHeader>(
    field: K,
    value: ExtractedHeader[K]
  ) => {
    onUpdateDocument(doc.id, (prev) => ({
      ...prev,
      header: { ...prev.header, [field]: value },
    }));
  };

  const handleFinancialChange = <K extends keyof ExtractedFinancials>(
    field: K,
    rawValue: string
  ) => {
    const parsed = parseNullableNumber(rawValue);
    onUpdateDocument(doc.id, (prev) => ({
      ...prev,
      financials: { ...prev.financials, [field]: parsed },
    }));
  };

  const handleLineItemChange = <K extends keyof LineItem>(
    itemId: string,
    field: K,
    value: LineItem[K]
  ) => {
    onUpdateDocument(doc.id, (prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) =>
        item.id === itemId ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleAddLineItem = () => {
    const newItem: LineItem = {
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sku: '',
      description: 'New line item',
      quantity: 1,
      unitPrice: 0,
      taxAmount: 0,
      lineTotal: 0,
    };
    onUpdateDocument(doc.id, (prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, newItem],
    }));
  };

  const handleDeleteLineItem = (itemId: string) => {
    onUpdateDocument(doc.id, (prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((item) => item.id !== itemId),
    }));
  };

  const handleCustomFieldChange = (key: string, value: CustomFieldValue) => {
    onUpdateDocument(doc.id, (prev) => ({
      ...prev,
      customFields: {
        ...prev.customFields,
        [key]: value,
      },
    }));
  };

  const handleDeleteCustomField = (key: string) => {
    onUpdateDocument(doc.id, (prev) => {
      const next = { ...prev.customFields };
      delete next[key];
      return { ...prev, customFields: next };
    });
  };

  const handleAddCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    const k = newFieldKey.trim();
    if (!k) return;
    handleCustomFieldChange(k, newFieldValue.trim());
    setNewFieldKey('');
    setNewFieldValue('');
  };

  const handleDismissAnomaly = (idx: number) => {
    onUpdateDocument(doc.id, (prev) => ({
      ...prev,
      anomalies: prev.anomalies.filter((_, i) => i !== idx),
    }));
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleExportJson = () => {
    const baseName = doc.fileName.replace(/\.[^.]+$/, '') || doc.id;
    downloadBlobFile(
      `${baseName}-extracted.json`,
      jsonString,
      'application/json'
    );
  };

  const handleExportLineItemsCsv = () => {
    const baseName = doc.fileName.replace(/\.[^.]+$/, '') || doc.id;
    downloadBlobFile(
      `${baseName}-line-items.csv`,
      buildLineItemsCsv([doc]),
      'text/csv;charset=utf-8'
    );
  };

  const schemaFieldKeys = new Set(
    matchedSchema ? matchedSchema.fields.map((f) => f.key) : []
  );
  const extraCustomEntries = Object.entries(doc.customFields).filter(
    ([key]) => !schemaFieldKeys.has(key)
  );

  const statusNode = (() => {
    switch (doc.status) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Balanced &amp; Verified</span>
          </span>
        );
      case 'needs_review':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Needs Review</span>
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Extracting...</span>
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>Extraction Error</span>
          </span>
        );
    }
  })();

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      {/* Top Action & Context Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToIntake}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>New Upload</span>
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-slate-900 truncate">
                {doc.header.vendorName || doc.fileName}
              </h1>
              {statusNode}
            </div>
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5 tabular-nums">
              <span>{doc.header.documentType || 'Document'}</span>
              {doc.header.documentNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{doc.header.documentNumber}</span>
                </>
              )}
              {doc.processingMs > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{(doc.processingMs / 1000).toFixed(2)}s</span>
                </>
              )}
              {doc.customSchemaName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Schema: {doc.customSchemaName}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {doc.status !== 'processing' && (
          <div className="flex flex-wrap items-center gap-2">
            {doc.previewDataUrl && (
              <button
                type="button"
                onClick={() => onReExtract(doc)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Re-extract</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copiedJson ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleExportLineItemsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Split Verification Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Pane: Original Document Viewer */}
        <div className="xl:col-span-5 xl:sticky xl:top-20">
          <DocumentViewerCanvas
            fileName={doc.fileName}
            mimeType={doc.mimeType}
            previewDataUrl={doc.previewDataUrl}
          />
        </div>

        {/* Right Pane: Structured Verification & Reconciliation */}
        <div className="xl:col-span-7 space-y-4">
          {doc.status === 'processing' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-700 animate-spin mx-auto" />
              <h2 className="text-base font-semibold text-slate-900">
                Parsing document with Vision-Language AI
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Extracting header identifiers, line-item grids, tax figures, and running deterministic arithmetic checks on <span className="font-medium text-slate-700">{doc.fileName}</span>.
              </p>
            </div>
          ) : doc.status === 'error' ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 space-y-3">
              <div className="flex items-start gap-3">
                <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-red-900">
                    Extraction Failed
                  </h2>
                  <p className="text-sm text-red-800 mt-1">
                    {doc.errorMessage || 'An unexpected error occurred while reading this document.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                {doc.previewDataUrl && (
                  <button
                    type="button"
                    onClick={() => onReExtract(doc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Extraction</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToIntake}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  <span>Upload Another File</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Deterministic Math Reconciliation Card */}
              <div
                className={`border rounded-xl p-4 space-y-3 ${
                  doc.reconciliation.isBalanced && doc.anomalies.length === 0
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {doc.reconciliation.isBalanced && doc.anomalies.length === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-slate-900">
                      {doc.reconciliation.isBalanced
                        ? doc.anomalies.length > 0
                          ? `Totals balance, ${doc.anomalies.length} anomaly flag${doc.anomalies.length > 1 ? 's' : ''} to review`
                          : 'Arithmetic reconciliation balanced'
                        : `Arithmetic variance detected (${formatCurrency(
                            doc.reconciliation.varianceAmount,
                            doc.header.currency
                          )})`}
                    </span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700">
                    Line Sum: {formatCurrency(doc.reconciliation.lineItemsSum, doc.header.currency)}
                    {' · '}
                    Grand Total: {formatCurrency(doc.financials.totalAmount, doc.header.currency)}
                  </div>
                </div>

                {doc.reconciliation.checks.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {doc.reconciliation.checks.map((check, i) => (
                      <div
                        key={i}
                        className="bg-white/90 border border-slate-200/80 rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-800 truncate">
                            {check.label}
                          </div>
                          <div className="text-slate-500 font-mono tabular-nums mt-0.5">
                            Expected {formatCurrency(check.expected, doc.header.currency)} · Actual{' '}
                            {formatCurrency(check.actual, doc.header.currency)}
                          </div>
                        </div>
                        <span
                          className={`font-mono font-semibold tabular-nums shrink-0 ${
                            check.passed ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {check.passed
                            ? 'OK'
                            : `${check.variance > 0 ? '+' : ''}${check.variance.toFixed(2)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Inspector Tabs */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="border-b border-slate-200 px-4 flex items-center gap-6 overflow-x-auto">
                  {[
                    { id: 'fields', label: 'Structured Fields' },
                    {
                      id: 'custom',
                      label: `Custom & Extra (${Object.keys(doc.customFields).length})`,
                    },
                    {
                      id: 'audit',
                      label: `Anomalies & Audit (${doc.anomalies.length})`,
                    },
                    { id: 'json', label: 'Raw JSON' },
                  ].map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as InspectorTab)}
                        className={`py-3 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'border-blue-700 text-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Tab 1: Structured Header, Financials & Line Items */}
                {activeTab === 'fields' && (
                  <div className="p-5 space-y-6">
                    {/* Header Grid */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Header &amp; Counterparty Details
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Vendor / Issuer
                          </span>
                          <input
                            type="text"
                            value={doc.header.vendorName}
                            onChange={(e) =>
                              handleHeaderChange('vendorName', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Document Number
                          </span>
                          <input
                            type="text"
                            value={doc.header.documentNumber}
                            onChange={(e) =>
                              handleHeaderChange('documentNumber', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Document Type
                          </span>
                          <input
                            type="text"
                            value={doc.header.documentType}
                            onChange={(e) =>
                              handleHeaderChange('documentType', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Issue Date
                          </span>
                          <input
                            type="text"
                            value={doc.header.issueDate}
                            onChange={(e) =>
                              handleHeaderChange('issueDate', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Due Date
                          </span>
                          <input
                            type="text"
                            value={doc.header.dueDate}
                            onChange={(e) =>
                              handleHeaderChange('dueDate', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Currency (ISO)
                          </span>
                          <input
                            type="text"
                            value={doc.header.currency}
                            onChange={(e) =>
                              handleHeaderChange(
                                'currency',
                                e.target.value.toUpperCase()
                              )
                            }
                            className="w-full px-2.5 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Bill To / Customer
                          </span>
                          <input
                            type="text"
                            value={doc.header.customerName}
                            onChange={(e) =>
                              handleHeaderChange('customerName', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Vendor Tax ID / VAT
                          </span>
                          <input
                            type="text"
                            value={doc.header.vendorTaxId}
                            onChange={(e) =>
                              handleHeaderChange('vendorTaxId', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Payment Method / Terms
                          </span>
                          <input
                            type="text"
                            value={doc.header.paymentMethod}
                            onChange={(e) =>
                              handleHeaderChange('paymentMethod', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Financials Grid */}
                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Financial Totals (Edits Recalculate Reconciliation Live)
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {[
                          { key: 'subtotal', label: 'Subtotal' },
                          { key: 'taxAmount', label: 'Tax' },
                          { key: 'shippingAmount', label: 'Shipping' },
                          { key: 'discountAmount', label: 'Discount' },
                          { key: 'tipAmount', label: 'Tip' },
                          { key: 'totalAmount', label: 'Grand Total' },
                        ].map(({ key, label }) => {
                          const typedKey = key as keyof ExtractedFinancials;
                          const val = doc.financials[typedKey];
                          return (
                            <label key={key} className="block space-y-1">
                              <span className="text-xs font-medium text-slate-600">
                                {label}
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                value={val === null ? '' : String(val)}
                                placeholder="—"
                                onChange={(e) =>
                                  handleFinancialChange(typedKey, e.target.value)
                                }
                                className={`w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border rounded-lg focus:bg-white focus:outline-none focus:border-blue-600 ${
                                  key === 'totalAmount'
                                    ? 'bg-slate-100 border-slate-300 font-semibold text-slate-900'
                                    : 'bg-slate-50 border-slate-200 text-slate-900'
                                }`}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Line Items Table */}
                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Line Items ({doc.lineItems.length})
                        </h3>
                        <button
                          type="button"
                          onClick={handleAddLineItem}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Line Item</span>
                        </button>
                      </div>

                      {doc.lineItems.length === 0 ? (
                        <div className="border border-dashed border-slate-200 rounded-lg py-6 text-center text-xs text-slate-500">
                          No line items extracted. Click &ldquo;Add Line Item&rdquo; to enter rows manually.
                        </div>
                      ) : (
                        <div className="overflow-x-auto border border-slate-200 rounded-lg">
                          <table className="w-full text-xs border-collapse">
                            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                              <tr>
                                <th className="text-left font-semibold px-2.5 py-2 w-24">
                                  SKU
                                </th>
                                <th className="text-left font-semibold px-2.5 py-2 min-w-[180px]">
                                  Description
                                </th>
                                <th className="text-right font-semibold px-2.5 py-2 w-16">
                                  Qty
                                </th>
                                <th className="text-right font-semibold px-2.5 py-2 w-24">
                                  Unit Price
                                </th>
                                <th className="text-right font-semibold px-2.5 py-2 w-20">
                                  Tax
                                </th>
                                <th className="text-right font-semibold px-2.5 py-2 w-24">
                                  Line Total
                                </th>
                                <th className="w-9 px-1.5 py-2" aria-label="Remove row" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {doc.lineItems.map((item) => (
                                <tr key={item.id} className="hover:bg-slate-50/70">
                                  <td className="p-1.5">
                                    <input
                                      type="text"
                                      value={item.sku}
                                      onChange={(e) =>
                                        handleLineItemChange(
                                          item.id,
                                          'sku',
                                          e.target.value
                                        )
                                      }
                                      className="w-full px-2 py-1 text-xs font-mono bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      type="text"
                                      value={item.description}
                                      onChange={(e) =>
                                        handleLineItemChange(
                                          item.id,
                                          'description',
                                          e.target.value
                                        )
                                      }
                                      className="w-full px-2 py-1 text-xs bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none text-slate-900"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      type="number"
                                      step="any"
                                      value={item.quantity}
                                      onChange={(e) =>
                                        handleLineItemChange(
                                          item.id,
                                          'quantity',
                                          parseFiniteNumber(e.target.value)
                                        )
                                      }
                                      className="w-full px-2 py-1 text-xs text-right font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.unitPrice}
                                      onChange={(e) =>
                                        handleLineItemChange(
                                          item.id,
                                          'unitPrice',
                                          parseFiniteNumber(e.target.value)
                                        )
                                      }
                                      className="w-full px-2 py-1 text-xs text-right font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.taxAmount}
                                      onChange={(e) =>
                                        handleLineItemChange(
                                          item.id,
                                          'taxAmount',
                                          parseFiniteNumber(e.target.value)
                                        )
                                      }
                                      className="w-full px-2 py-1 text-xs text-right font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.lineTotal}
                                      onChange={(e) =>
                                        handleLineItemChange(
                                          item.id,
                                          'lineTotal',
                                          parseFiniteNumber(e.target.value)
                                        )
                                      }
                                      className="w-full px-2 py-1 text-xs text-right font-mono font-semibold tabular-nums bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none text-slate-900"
                                    />
                                  </td>
                                  <td className="p-1 text-center">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteLineItem(item.id)}
                                      aria-label="Delete line item"
                                      className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab 2: Custom Schema & Extra Fields */}
                {activeTab === 'custom' && (
                  <div className="p-5 space-y-6">
                    {matchedSchema && (
                      <div className="space-y-3">
                        <div>
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Schema Template: {matchedSchema.name}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {matchedSchema.description}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {matchedSchema.fields.map((field) => {
                            const val = doc.customFields[field.key];
                            return (
                              <div key={field.id} className="space-y-1">
                                <label className="text-xs font-medium text-slate-700 flex items-center justify-between gap-2">
                                  <span>{field.label}</span>
                                  <span className="font-mono text-[11px] text-slate-400">
                                    {field.key}
                                  </span>
                                </label>
                                {field.type === 'boolean' ? (
                                  <select
                                    value={
                                      val === true
                                        ? 'true'
                                        : val === false
                                          ? 'false'
                                          : ''
                                    }
                                    onChange={(e) =>
                                      handleCustomFieldChange(
                                        field.key,
                                        e.target.value === ''
                                          ? null
                                          : e.target.value === 'true'
                                      )
                                    }
                                    className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                                  >
                                    <option value="">Not detected</option>
                                    <option value="true">True / Yes</option>
                                    <option value="false">False / No</option>
                                  </select>
                                ) : field.type === 'list' ? (
                                  <input
                                    type="text"
                                    value={
                                      Array.isArray(val)
                                        ? val.join(', ')
                                        : String(val ?? '')
                                    }
                                    onChange={(e) =>
                                      handleCustomFieldChange(
                                        field.key,
                                        e.target.value
                                          .split(',')
                                          .map((s) => s.trim())
                                          .filter(Boolean)
                                      )
                                    }
                                    placeholder="Comma-separated items"
                                    className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
                                  />
                                ) : (
                                  <input
                                    type={
                                      field.type === 'number' ||
                                      field.type === 'currency'
                                        ? 'number'
                                        : 'text'
                                    }
                                    step="any"
                                    value={val === null || val === undefined ? '' : String(val)}
                                    onChange={(e) =>
                                      handleCustomFieldChange(
                                        field.key,
                                        field.type === 'number' ||
                                          field.type === 'currency'
                                          ? parseNullableNumber(e.target.value)
                                          : e.target.value
                                      )
                                    }
                                    className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Extracted Extra Key-Value Fields
                      </h3>
                      {extraCustomEntries.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No additional key-value fields recorded on this document.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                          {extraCustomEntries.map(([key, val]) => (
                            <div
                              key={key}
                              className="p-2.5 flex items-center gap-3"
                            >
                              <span className="text-xs font-mono font-medium text-slate-600 w-44 shrink-0 truncate">
                                {key}
                              </span>
                              <input
                                type="text"
                                value={
                                  Array.isArray(val)
                                    ? val.join(', ')
                                    : String(val ?? '')
                                }
                                onChange={(e) =>
                                  handleCustomFieldChange(key, e.target.value)
                                }
                                className="flex-1 px-2.5 py-1 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
                              />
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomField(key)}
                                aria-label={`Delete ${key}`}
                                className="p-1 rounded text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={handleAddCustomField}
                        className="pt-2 flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          value={newFieldKey}
                          onChange={(e) => setNewFieldKey(e.target.value)}
                          placeholder="Field key (e.g., poReference)"
                          className="w-48 px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
                        />
                        <input
                          type="text"
                          value={newFieldValue}
                          onChange={(e) => setNewFieldValue(e.target.value)}
                          placeholder="Field value"
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Field</span>
                        </button>
                      </form>
                    </div>
                  </div>
                )}

                {/* Tab 3: Anomalies & Audit */}
                {activeTab === 'audit' && (
                  <div className="p-5 space-y-5">
                    {doc.rawSummary && (
                      <div className="space-y-1.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Executive Document Summary
                        </h3>
                        <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                          {doc.rawSummary}
                        </p>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Vision &amp; Audit Flags ({doc.anomalies.length})
                      </h3>
                      {doc.anomalies.length === 0 ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-center gap-2.5 text-sm text-emerald-800">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>No layout or data-quality anomalies flagged.</span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {doc.anomalies.map((anomaly, idx) => (
                            <div
                              key={idx}
                              className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 flex items-start justify-between gap-3"
                            >
                              <div className="flex items-start gap-2.5 text-sm text-slate-800">
                                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                                <span>{anomaly}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDismissAnomaly(idx)}
                                className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-2.5 py-1 hover:bg-slate-50 whitespace-nowrap shrink-0"
                              >
                                Mark Resolved
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab 4: Raw JSON */}
                {activeTab === 'json' && (
                  <div className="p-4">
                    <pre className="bg-slate-900 text-slate-100 text-xs font-mono p-4 rounded-lg overflow-x-auto max-h-[560px] leading-relaxed">
                      {jsonString}
                    </pre>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
