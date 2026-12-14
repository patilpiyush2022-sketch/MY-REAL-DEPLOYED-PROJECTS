import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FolderArchive,
  Loader2,
  Moon,
  Plus,
  Search,
  Sun,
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
  theme: 'dark' | 'light';
  onToggleTheme: (next: 'dark' | 'light') => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  documents,
  activeDocumentId,
  onSelectDocument,
  onDeleteDocument,
  onNewIntake,
  theme,
  onToggleTheme,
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
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Balanced</span>
          </span>
        );
      case 'needs_review':
        return (
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Needs Review</span>
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>Extracting</span>
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-medium">
            <XCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Error</span>
          </span>
        );
    }
  };

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B1120] border-r border-slate-200 dark:border-slate-800/90 w-[272px] transition-colors duration-200">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
          Extracted Docs ({documents.length})
        </span>
        <div className="flex items-center gap-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              onNewIntake();
              onCloseMobile();
            }}
            aria-label="New document intake"
            title="New document intake"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </motion.button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="lg:hidden inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3 border-b border-slate-100 dark:border-slate-800/70">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter vendor, # or file..."
            aria-label="Filter extracted documents"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-[#0F1623] focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <FileText className="w-6 h-6 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {documents.length === 0
                ? 'Uploaded invoices, receipts, and forms will appear here.'
                : 'No documents match your filter.'}
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filtered.map((doc) => {
              const isSelected = doc.id === activeDocumentId;
              const title = doc.header.vendorName || doc.fileName;
              const totalText =
                doc.financials.totalAmount !== null
                  ? formatCurrency(
                      doc.financials.totalAmount,
                      doc.header.currency
                    )
                  : '—';

              return (
                <motion.div
                  key={doc.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={`group relative rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-500/40 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    onClick={() => {
                      onSelectDocument(doc.id);
                      onCloseMobile();
                    }}
                    className="w-full text-left px-3 py-2.5 pr-9 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium leading-snug line-clamp-1 text-slate-900 dark:text-slate-100">
                        {title}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        {doc.header.documentNumber || doc.header.documentType}
                      </span>
                      <span className="font-mono font-medium text-slate-900 dark:text-cyan-300 tabular-nums shrink-0">
                        {totalText}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                      {renderStatus(doc.status)}
                      <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                        {formatShortDate(doc.createdAt)}
                      </span>
                    </div>
                  </motion.button>

                  {doc.status !== 'processing' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDocument(doc.id);
                      }}
                      aria-label={`Delete ${title}`}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute right-2 top-2.5 p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-900 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Clean Sidebar Footer: Theme Switch + Direct Project ZIP Download */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/90 space-y-2.5 bg-slate-50/70 dark:bg-[#080D1A]">
        <div
          role="group"
          aria-label="Theme mode"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-lg"
        >
          <button
            type="button"
            onClick={() => onToggleTheme('dark')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              theme === 'dark'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme('light')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              theme === 'light'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Light</span>
          </button>
        </div>

        <a
          href="/api/project-zip"
          download="ledgerlens-document-extractor.zip"
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 dark:hover:border-cyan-500/50 hover:text-indigo-700 dark:hover:text-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FolderArchive className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span>Download Project (.zip)</span>
        </a>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:block shrink-0">{content}</aside>

      <AnimatePresence>
        {isOpenMobile && (
          <div className="no-print fixed inset-0 z-40 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-50 h-full"
            >
              {content}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
