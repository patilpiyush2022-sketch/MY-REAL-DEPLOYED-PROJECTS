import React, { useMemo, useState } from 'react';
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
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'needs_review' | 'error'>('all');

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
    () => filtered.filter((d) => d.status !== 'processing' && d.status !== 'error'),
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Extraction Ledger &amp; History
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Search, audit, and export all extracted invoices, receipts, purchase orders, and custom forms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/project-zip"
            download="ledgerlens-document-extractor.zip"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>Download Project (.zip)</span>
          </a>
          {exportableDocs.length > 0 && (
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
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON ({exportableDocs.length})</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search vendor, invoice #, type, or file name..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'verified', label: 'Balanced' },
            { id: 'needs_review', label: 'Needs Review' },
            { id: 'error', label: 'Errors' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                setStatusFilter(
                  opt.id as 'all' | 'verified' | 'needs_review' | 'error'
                )
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === opt.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Archive className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-600">
              {documents.length === 0
                ? 'No documents have been extracted yet.'
                : 'No documents match your current search or status filter.'}
            </p>
            {documents.length === 0 && (
              <button
                type="button"
                onClick={onGoToIntake}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Upload First Document
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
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
              <tbody className="divide-y divide-slate-100">
                {filtered.map((doc) => (
                  <tr
                    key={doc.id}
                    onClick={() => onInspectDocument(doc.id)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {doc.header.vendorName || doc.fileName}
                      </div>
                      <div className="text-xs text-slate-400 truncate max-w-[220px]">
                        {doc.fileName}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>{doc.header.documentType || 'Document'}</div>
                      <div className="font-mono text-slate-500">
                        {doc.header.documentNumber || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600">
                      {doc.header.issueDate || formatShortDate(doc.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-mono tabular-nums text-slate-600">
                      {doc.lineItems.length}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(
                        doc.financials.totalAmount,
                        doc.header.currency
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {doc.status === 'verified' ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Balanced</span>
                        </span>
                      ) : doc.status === 'needs_review' ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>
                            {!doc.reconciliation.isBalanced
                              ? `Variance ${doc.reconciliation.varianceAmount.toFixed(2)}`
                              : `${doc.anomalies.length} flag${doc.anomalies.length > 1 ? 's' : ''}`}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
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
                        <button
                          type="button"
                          onClick={() => onInspectDocument(doc.id)}
                          className="text-xs font-medium text-blue-700 hover:text-blue-800 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-white"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDocument(doc.id)}
                          aria-label={`Delete ${doc.fileName}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
