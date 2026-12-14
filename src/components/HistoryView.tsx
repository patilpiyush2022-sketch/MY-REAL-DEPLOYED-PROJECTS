import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderArchive,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ExtractedDocument } from '../types/extractor';
import {
  buildHeaderLedgerCsv,
  buildLineItemsCsv,
  buildStructuredJsonPayload,
  downloadBlobFile,
} from '../utils/export';
import { formatCurrency } from '../utils/reconciliation';
import { formatShortDate } from '../utils/storage';
import { ScrollReveal, useClickRipple } from './MotionPrimitives';

interface HistoryViewProps {
  documents: ExtractedDocument[];
  onInspectDocument: (id: string) => void;
  onDeleteDocument: (id: string) => void;
  onGoToIntake: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  documents,
  onInspectDocument,
  onDeleteDocument,
  onGoToIntake,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'verified' | 'needs_review' | 'error'
  >('all');
  const { triggerRipple: triggerZipRipple, rippleLayer: zipRippleLayer } =
    useClickRipple();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (!q) return true;
      return (
        doc.fileName.toLowerCase().includes(q) ||
        doc.header.vendorName.toLowerCase().includes(q) ||
        doc.header.documentNumber.toLowerCase().includes(q) ||
        doc.header.documentType.toLowerCase().includes(q)
      );
    });
  }, [documents, query, statusFilter]);

  const exportableDocs = useMemo(
    () =>
      filtered.filter((d) => d.status !== 'processing' && d.status !== 'error'),
    [filtered]
  );

  const handleExportSummaryCsv = () => {
    if (exportableDocs.length === 0) return;
    downloadBlobFile(
      'ledgerlens-ledger-summary.csv',
      buildHeaderLedgerCsv(exportableDocs),
      'text/csv;charset=utf-8'
    );
  };

  const handleExportLineItemsCsv = () => {
    if (exportableDocs.length === 0) return;
    downloadBlobFile(
      'ledgerlens-line-items.csv',
      buildLineItemsCsv(exportableDocs),
      'text/csv;charset=utf-8'
    );
  };

  const handleExportJsonBundle = () => {
    if (exportableDocs.length === 0) return;
    downloadBlobFile(
      'ledgerlens-export.json',
      JSON.stringify(exportableDocs.map(buildStructuredJsonPayload), null, 2),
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
              Extraction Ledger &amp; History
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Search, audit, and export all extracted invoices, receipts, purchase orders, and custom forms.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <motion.a
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={triggerZipRipple}
              href="/api/project-zip"
              download="ledgerlens-document-extractor.zip"
              className="relative overflow-hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 rounded-lg whitespace-nowrap shrink-0 shadow-sm shadow-indigo-950/20"
            >
              {zipRippleLayer}
              <FolderArchive className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">Download Project (.zip)</span>
            </motion.a>
            {exportableDocs.length > 0 && (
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
                  <span>Export JSON ({exportableDocs.length})</span>
                </motion.button>
              </>
            )}
          </div>
        </motion.div>

        {/* Filters */}
        <ScrollReveal delay={0.04}>
          <div className="bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search vendor, invoice #, type, or file name..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg">
              {[
                { id: 'all', label: 'All' },
                { id: 'verified', label: 'Balanced' },
                { id: 'needs_review', label: 'Needs Review' },
                { id: 'error', label: 'Errors' },
              ].map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setStatusFilter(
                        opt.id as 'all' | 'verified' | 'needs_review' | 'error'
                      )
                    }
                    className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="history-filter-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 bg-indigo-600 rounded-md"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Ledger Table */}
        <ScrollReveal delay={0.08}>
          <div className="bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <Archive className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {documents.length === 0
                    ? 'No documents have been extracted yet.'
                    : 'No documents match your current search or status filter.'}
                </p>
                {documents.length === 0 && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={onGoToIntake}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-cyan-600 rounded-lg hover:from-indigo-500 hover:to-cyan-500"
                  >
                    Upload First Document
                  </motion.button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-slate-50 dark:bg-[#0B1120] text-xs text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-left font-semibold px-4 py-2.5">
                        Vendor / File
                      </th>
                      <th className="text-left font-semibold px-4 py-2.5">
                        Type &amp; Doc #
                      </th>
                      <th className="text-left font-semibold px-4 py-2.5">
                        Issue Date
                      </th>
                      <th className="text-right font-semibold px-4 py-2.5">
                        Lines
                      </th>
                      <th className="text-right font-semibold px-4 py-2.5">
                        Total
                      </th>
                      <th className="text-left font-semibold px-4 py-2.5">
                        Reconciliation
                      </th>
                      <th className="text-right font-semibold px-4 py-2.5">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filtered.map((doc, idx) => (
                      <motion.tr
                        key={doc.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.2,
                          delay: Math.min(idx * 0.03, 0.25),
                        }}
                        onClick={() => onInspectDocument(doc.id)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {doc.header.vendorName || doc.fileName}
                          </div>
                          <div className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-[220px]">
                            {doc.fileName}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          <div>{doc.header.documentType || 'Document'}</div>
                          <div className="font-mono text-slate-500 dark:text-slate-400">
                            {doc.header.documentNumber || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {doc.header.issueDate ||
                            formatShortDate(doc.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {doc.lineItems.length}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-cyan-300">
                          {formatCurrency(
                            doc.financials.totalAmount,
                            doc.header.currency
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {doc.status === 'verified' ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Balanced</span>
                            </span>
                          ) : doc.status === 'needs_review' ? (
                            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>
                                {!doc.reconciliation.isBalanced
                                  ? `Variance ${doc.reconciliation.varianceAmount.toFixed(
                                      2
                                    )}`
                                  : `${doc.anomalies.length} flag${
                                      doc.anomalies.length > 1 ? 's' : ''
                                    }`}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-medium">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Error</span>
                            </span>
                          )}
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => onInspectDocument(doc.id)}
                              className="text-xs font-medium text-indigo-700 dark:text-cyan-300 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                            >
                              Inspect
                            </motion.button>
                            <button
                              type="button"
                              onClick={() => onDeleteDocument(doc.id)}
                              aria-label={`Delete ${doc.fileName}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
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
