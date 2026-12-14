import React, { useMemo, useState } from 'react';
import { FileText, Loader2, Search, Trash2, X } from 'lucide-react';
import type { ResearchDossier } from '../types/research';
import { formatShortDate } from '../utils/storage';

interface SidebarProps {
  dossiers: ResearchDossier[];
  activeDossierId: string | null;
  onSelectDossier: (id: string) => void;
  onDeleteDossier: (id: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  dossiers,
  activeDossierId,
  onSelectDossier,
  onDeleteDossier,
  isOpenMobile,
  onCloseMobile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dossiers;
    return dossiers.filter(
      (d) =>
        d.query.toLowerCase().includes(q) ||
        (d.plan?.reportTitle || '').toLowerCase().includes(q) ||
        d.focus.toLowerCase().includes(q)
    );
  }, [dossiers, searchQuery]);

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[272px]">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-slate-500">
          Saved Dossiers ({dossiers.length})
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-100">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter saved reports..."
            aria-label="Filter saved reports"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <FileText className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-500 leading-relaxed">
              {dossiers.length === 0
                ? 'Completed research reports will appear here for quick reference.'
                : 'No dossiers match your search filter.'}
            </p>
          </div>
        ) : (
          filtered.map((dossier) => {
            const isSelected = dossier.id === activeDossierId;
            const title = dossier.plan?.reportTitle || dossier.query;
            const depthLabel =
              dossier.depth === 'brief'
                ? 'Brief'
                : dossier.depth === 'deep'
                  ? 'Deep'
                  : 'Standard';

            return (
              <div
                key={dossier.id}
                className={`group relative rounded-lg transition-colors ${
                  isSelected
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectDossier(dossier.id);
                    onCloseMobile();
                  }}
                  className="w-full text-left px-3 py-2.5 pr-9 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <div className="flex items-start gap-2">
                    {dossier.status === 'running' && (
                      <Loader2 className="w-3.5 h-3.5 text-blue-700 animate-spin shrink-0 mt-1" />
                    )}
                    <span className="text-sm font-medium leading-snug line-clamp-2 text-slate-900">
                      {title}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums truncate">
                    <span>{depthLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dossier.sources.length} sources</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(dossier.createdAt)}</span>
                  </div>
                </button>

                {dossier.status !== 'running' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteDossier(dossier.id);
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
