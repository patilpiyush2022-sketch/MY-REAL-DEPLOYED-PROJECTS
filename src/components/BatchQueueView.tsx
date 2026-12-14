import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Play,
  Square,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import type {
  BatchQueueItem,
  CustomSchema,
  DocumentPreset,
  ExtractedDocument,
} from '../types/extractor';
import {
  buildHeaderLedgerCsv,
  buildLineItemsCsv,
  buildStructuredJsonPayload,
  downloadBlobFile,
} from '../utils/export';
import { formatCurrency } from '../utils/reconciliation';

interface BatchQueueViewProps {
  queue: BatchQueueItem[];
  documents: ExtractedDocument[];
  isProcessingBatch: boolean;
  selectedPreset: DocumentPreset;
  onSelectPreset: (preset: DocumentPreset) => void;
  schemas: CustomSchema[];
  selectedSchemaId: string;
  onSelectSchemaId: (id: string) => void;
  onAddFiles: (files: File[]) => void;
  onRemoveItem: (id: string) => void;
  onClearCompleted: () => void;
  onStartBatch: () => void;
  onStopBatch: () => void;
  onInspectDocument: (docId: string) => void;
}

export const BatchQueueView: React.FC<BatchQueueViewProps> = ({
  queue,
  documents,
  isProcessingBatch,
  selectedPreset,
  onSelectPreset,
  schemas,
  selectedSchemaId,
  onSelectSchemaId,
  onAddFiles,
  onRemoveItem,
  onClearCompleted,
  onStartBatch,
  onStopBatch,
  onInspectDocument,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const queuedCount = queue.filter((q) => q.status === 'queued').length;
  const completedDocs = queue
    .map((q) => documents.find((d) => d.id === q.documentId))
    .filter((d): d is ExtractedDocument => Boolean(d));

  const handleExportSummaryCsv = () => {
    if (completedDocs.length === 0) return;
    downloadBlobFile(
      'ledgerlens-batch-summary.csv',
      buildHeaderLedgerCsv(completedDocs),
      'text/csv;charset=utf-8'
    );
  };

  const handleExportLineItemsCsv = () => {
    if (completedDocs.length === 0) return;
    downloadBlobFile(
      'ledgerlens-batch-line-items.csv',
      buildLineItemsCsv(completedDocs),
      'text/csv;charset=utf-8'
    );
  };

  const handleExportJsonBundle = () => {
    if (completedDocs.length === 0) return;
    const payload = completedDocs.map(buildStructuredJsonPayload);
    downloadBlobFile(
      'ledgerlens-batch-export.json',
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Multi-File Batch Queue
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Queue multiple invoices, receipts, or PDFs and extract them sequentially into a consolidated CSV or JSON ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {completedDocs.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportSummaryCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Summary CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportLineItemsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Line-Items CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportJsonBundle}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON Bundle</span>
              </button>
            </>
          )}

          {isProcessingBatch ? (
            <button
              type="button"
              onClick={onStopBatch}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop Queue</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartBatch}
              disabled={queuedCount === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Process Queue ({queuedCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Batch Configuration & Dropzone */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Batch Extraction Profile
          </h2>
          <select
            value={selectedPreset}
            onChange={(e) => onSelectPreset(e.target.value as DocumentPreset)}
            disabled={isProcessingBatch}
            aria-label="Batch extraction profile"
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
          >
            <option value="auto">Auto-Detect Document Type</option>
            <option value="invoice">Commercial Invoice</option>
            <option value="receipt">Retail / Travel Receipt</option>
            <option value="purchase_order">Purchase Order</option>
            <option value="form_id">Form / ID / Contract</option>
            <option value="custom">Custom Schema</option>
          </select>

          {selectedPreset === 'custom' && (
            <select
              value={selectedSchemaId}
              onChange={(e) => onSelectSchemaId(e.target.value)}
              disabled={isProcessingBatch}
              aria-label="Batch custom schema"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              {schemas.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          <p className="text-xs text-slate-500 leading-relaxed">
            Files are parsed sequentially with rate-safe pacing so large batches complete reliably.
          </p>
        </div>

        <div className="lg:col-span-2">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              if (files.length > 0) onAddFiles(files);
              e.target.value = '';
            }}
          />
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const files = Array.from(e.dataTransfer.files || []);
              if (files.length > 0) onAddFiles(files);
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={`h-full min-h-[140px] cursor-pointer bg-white border-2 border-dashed rounded-xl px-6 py-6 flex flex-col items-center justify-center text-center transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/60'
            }`}
          >
            <UploadCloud className="w-6 h-6 text-slate-500 mb-2" />
            <p className="text-sm font-semibold text-slate-900">
              Add files to queue
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Drop multiple PNG, JPG, WEBP, or PDF files here or click to browse
            </p>
          </div>
        </div>
      </div>

      {/* Queue Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-900">
            Queue Items ({queue.length})
          </span>
          {queue.some((q) => q.status === 'completed' || q.status === 'error') && (
            <button
              type="button"
              onClick={onClearCompleted}
              disabled={isProcessingBatch}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40"
            >
              Clear finished items
            </button>
          )}
        </div>

        {queue.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No files in queue. Drop multiple files above to run a batch extraction.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left font-semibold px-4 py-2.5">File</th>
                  <th className="text-left font-semibold px-4 py-2.5">Vendor / Type</th>
                  <th className="text-right font-semibold px-4 py-2.5">Total</th>
                  <th className="text-left font-semibold px-4 py-2.5">Status</th>
                  <th className="text-right font-semibold px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.map((item) => {
                  const doc = item.documentId
                    ? documents.find((d) => d.id === item.documentId)
                    : undefined;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 truncate max-w-[240px]">
                          {item.fileName}
                        </div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {(item.sizeBytes / 1024).toFixed(0)} KB
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {doc ? (
                          <div>
                            <div className="font-medium text-slate-900">
                              {doc.header.vendorName || '—'}
                            </div>
                            <div className="text-xs text-slate-500">
                              {doc.header.documentType}
                              {doc.header.documentNumber
                                ? ` · ${doc.header.documentNumber}`
                                : ''}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                        {doc
                          ? formatCurrency(
                              doc.financials.totalAmount,
                              doc.header.currency
                            )
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {item.status === 'queued' && (
                          <span className="text-slate-500 font-medium">Queued</span>
                        )}
                        {item.status === 'extracting' && (
                          <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Extracting...</span>
                          </span>
                        )}
                        {item.status === 'completed' && doc && (
                          doc.status === 'verified' ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Balanced</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Needs Review</span>
                            </span>
                          )
                        )}
                        {item.status === 'error' && (
                          <span
                            className="inline-flex items-center gap-1.5 text-red-700 font-medium"
                            title={item.errorMessage}
                          >
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {item.errorMessage || 'Failed'}
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {doc && (
                            <button
                              type="button"
                              onClick={() => onInspectDocument(doc.id)}
                              className="text-xs font-medium text-blue-700 hover:text-blue-800 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-white"
                            >
                              Inspect
                            </button>
                          )}
                          {item.status !== 'extracting' && (
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.id)}
                              aria-label={`Remove ${item.fileName}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
