import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
import { ScrollReveal, useClickRipple } from './MotionPrimitives';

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
  const { triggerRipple, rippleLayer } = useClickRipple();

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
    <div className="ledger-ambient-canvas min-h-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-wrap items-start justify-between gap-4"
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Multi-File Batch Queue
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Queue multiple invoices, receipts, or PDFs and extract them sequentially into a consolidated CSV or JSON ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {completedDocs.length > 0 && (
              <>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={handleExportSummaryCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Summary CSV</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={handleExportLineItemsCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  <span>Line-Items CSV</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={handleExportJsonBundle}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>JSON Bundle</span>
                </motion.button>
              </>
            )}

            {isProcessingBatch ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={onStopBatch}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-500 whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop Queue</span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileHover={queuedCount > 0 ? { y: -1 } : undefined}
                whileTap={queuedCount > 0 ? { scale: 0.95 } : undefined}
                onClick={(e) => {
                  triggerRipple(e);
                  onStartBatch();
                }}
                disabled={queuedCount === 0}
                className="relative overflow-hidden inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                {rippleLayer}
                <Play className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">
                  Process Queue ({queuedCount})
                </span>
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Batch Configuration & Dropzone */}
        <ScrollReveal delay={0.04}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-cyan-400">
                Batch Extraction Profile
              </h2>
              <select
                value={selectedPreset}
                onChange={(e) =>
                  onSelectPreset(e.target.value as DocumentPreset)
                }
                disabled={isProcessingBatch}
                aria-label="Batch extraction profile"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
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
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  {schemas.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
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
              <motion.div
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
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
                className={`h-full min-h-[140px] cursor-pointer bg-white dark:bg-[#0F1623] border-2 border-dashed rounded-xl px-6 py-6 flex flex-col items-center justify-center text-center transition-colors ${
                  isDragging
                    ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/30'
                    : 'border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-cyan-400/70 hover:bg-slate-50/60 dark:hover:bg-[#131C2E]'
                }`}
              >
                <UploadCloud className="w-6 h-6 text-cyan-600 dark:text-cyan-400 mb-2" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Add files to queue
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Drop multiple PNG, JPG, WEBP, or PDF files here or click to browse
                </p>
              </motion.div>
            </div>
          </div>
        </ScrollReveal>

        {/* Queue Table */}
        <ScrollReveal delay={0.08}>
          <div className="bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Queue Items ({queue.length})
              </span>
              {queue.some(
                (q) => q.status === 'completed' || q.status === 'error'
              ) && (
                <button
                  type="button"
                  onClick={onClearCompleted}
                  disabled={isProcessingBatch}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
                >
                  Clear finished items
                </button>
              )}
            </div>

            {queue.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No files in queue. Drop multiple files above to run a batch extraction.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-slate-50 dark:bg-[#0B1120] text-xs text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-left font-semibold px-4 py-2.5">
                        File
                      </th>
                      <th className="text-left font-semibold px-4 py-2.5">
                        Vendor / Type
                      </th>
                      <th className="text-right font-semibold px-4 py-2.5">
                        Total
                      </th>
                      <th className="text-left font-semibold px-4 py-2.5">
                        Status
                      </th>
                      <th className="text-right font-semibold px-4 py-2.5">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    <AnimatePresence initial={false}>
                      {queue.map((item) => {
                        const doc = item.documentId
                          ? documents.find((d) => d.id === item.documentId)
                          : undefined;

                        return (
                          <motion.tr
                            key={item.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[240px]">
                                {item.fileName}
                              </div>
                              <div className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                                {(item.sizeBytes / 1024).toFixed(0)} KB
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                              {doc ? (
                                <div>
                                  <div className="font-medium text-slate-900 dark:text-slate-100">
                                    {doc.header.vendorName || '—'}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">
                                    {doc.header.documentType}
                                    {doc.header.documentNumber
                                      ? ` · ${doc.header.documentNumber}`
                                      : ''}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400 dark:text-slate-500">
                                  Pending
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-cyan-300">
                              {doc
                                ? formatCurrency(
                                    doc.financials.totalAmount,
                                    doc.header.currency
                                  )
                                : '—'}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {item.status === 'queued' && (
                                <span className="text-slate-500 dark:text-slate-400 font-medium">
                                  Queued
                                </span>
                              )}
                              {item.status === 'extracting' && (
                                <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-400 font-medium">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Extracting...</span>
                                </span>
                              )}
                              {item.status === 'completed' &&
                                doc &&
                                (doc.status === 'verified' ? (
                                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Balanced</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    <span>Needs Review</span>
                                  </span>
                                ))}
                              {item.status === 'error' && (
                                <span
                                  className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-medium"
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
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.94 }}
                                    onClick={() => onInspectDocument(doc.id)}
                                    className="text-xs font-medium text-indigo-700 dark:text-cyan-300 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                                  >
                                    Inspect
                                  </motion.button>
                                )}
                                {item.status !== 'extracting' && (
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItem(item.id)}
                                    aria-label={`Remove ${item.fileName}`}
                                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
};
