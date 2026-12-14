import React from 'react';
import { Menu, Upload } from 'lucide-react';

export type AppSection = 'extractor' | 'batch' | 'schemas' | 'history';

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onTriggerUpload: () => void;
  onToggleSidebar: () => void;
  batchActiveCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  onTriggerUpload,
  onToggleSidebar,
  batchActiveCount,
}) => {
  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'extractor', label: 'Extractor' },
    { id: 'batch', label: 'Batch Queue' },
    { id: 'schemas', label: 'Schemas' },
    { id: 'history', label: 'History' },
  ];

  return (
    <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-6">
      {/* Zone 1: Brand wordmark + mobile sidebar toggle */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle extracted documents sidebar"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => onSelectSection('extractor')}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-blue-700 text-white text-xs font-mono font-semibold">
            LL
          </span>
          <span>LedgerLens</span>
        </button>
      </div>

      {/* Zone 2: Single-line workspace navigation */}
      <nav className="hidden md:flex items-center gap-6 text-sm font-medium overflow-x-auto">
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm ${
                isActive
                  ? 'text-slate-900 border-blue-700'
                  : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'batch' && batchActiveCount > 0 && (
                <span className="text-xs font-mono tabular-nums text-blue-700 font-semibold">
                  ({batchActiveCount})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Document</span>
        </button>
      </div>
    </header>
  );
};
