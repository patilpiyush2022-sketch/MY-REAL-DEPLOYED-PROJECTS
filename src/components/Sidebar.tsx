import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { ExtractedDocument } from '../types/extractor';
import { formatCurrency } from '../utils/reconciliation';
import { formatShortDate } from '../utils/storage';

interface SidebarProps {
  documents: ExtractedDocument[];
  activeDocumentId: string | null;
  onSelectDocument: (id: string) => void;
  onDeleteDocument: (id: string) => void;
  onNewIntake: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  documents,
  activeDocumentId,
  onSelectDocument,
  onDeleteDocument,
  onNewIntake,
  isOpenMobile,
  onCloseMobile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (d) =>
        d.fileName.toLowerCase().includes(q) ||
        d.header.vendorName.toLowerCase().includes(q) ||
        d.header.documentNumber.toLowerCase().includes(q) ||
        d.header.documentType.toLowerCase().includes(q)
    );
  }, [documents, searchQuery]);

  const renderStatus = (status: ExtractedDocument['status']) => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Balanced</span>
          </span>
        );
      case 'needs_review':
        return (
          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Needs Review</span>
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>Extracting</span>
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
            <XCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Error</span>
          </span>
        );
    }
  };

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[272px]">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-slate-500">
          Extracted Docs ({documents.length})
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onNewIntake();
              onCloseMobile();
            }}
            aria-label="New document intake"
            title="New document intake"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="lg:hidden inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3 border-b border-slate-100">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter vendor, # or file..."
            aria-label="Filter extracted documents"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <FileText className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-500 leading-relaxed">
              {documents.length === 0
                ? 'Uploaded invoices, receipts, and forms will appear here.'
                : 'No documents match your filter.'}
            </p>
          </div>
        ) : (
          filtered.map((doc) => {
            const isSelected = doc.id === activeDocumentId;
            const title = doc.header.vendorName || doc.fileName;
            const totalText =
              doc.financials.totalAmount !== null
                ? formatCurrency(doc.financials.totalAmount, doc.header.currency)
                : '—';

            return (
              <div
                key={doc.id}
                className={`group relative rounded-lg transition-colors ${
                  isSelected
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectDocument(doc.id);
                    onCloseMobile();
                  }}
                  className="w-full text-left px-3 py-2.5 pr-9 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium leading-snug line-clamp-1 text-slate-900">
                      {title}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 truncate">
                      {doc.header.documentNumber || doc.header.documentType}
                    </span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                      {totalText}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                    {renderStatus(doc.status)}
                    <span className="text-slate-400 tabular-nums">
                      {formatShortDate(doc.createdAt)}
                    </span>
                  </div>
                </button>

                {doc.status !== 'processing' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteDocument(doc.id);
                    }}
                    aria-label={`Delete ${title}`}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute right-2 top-2.5 p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-white transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:block shrink-0">{content}</aside>

      {isOpenMobile && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
