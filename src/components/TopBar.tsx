import React from 'react';
import { motion } from 'motion/react';
import { Menu, Upload } from 'lucide-react';
import { useClickRipple } from './MotionPrimitives';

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
  const { triggerRipple, rippleLayer } = useClickRipple();

  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'extractor', label: 'Extractor' },
    { id: 'batch', label: 'Batch Queue' },
    { id: 'schemas', label: 'Schemas' },
    { id: 'history', label: 'History' },
  ];

  return (
    <header className="no-print sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 px-4 lg:px-6 flex items-center justify-between gap-6 transition-colors duration-200">
      {/* Zone 1: Brand wordmark + mobile sidebar toggle */}
      <div className="flex items-center gap-3 shrink-0">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={onToggleSidebar}
          aria-label="Toggle extracted documents sidebar"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Menu className="w-5 h-5" />
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => onSelectSection('extractor')}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
        >
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-gradient-to-br from-indigo-600 to-cyan-500 text-white text-xs font-mono font-semibold shadow-sm shadow-indigo-500/25">
            LL
          </span>
          <span>LedgerLens</span>
        </motion.button>
      </div>

      {/* Zone 2: Single-line workspace navigation with gliding active underline */}
      <nav className="hidden md:flex items-center gap-6 text-sm font-medium overflow-x-auto">
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelectSection(item.id)}
              className={`relative py-2 whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-sm ${
                isActive
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'batch' && batchActiveCount > 0 && (
                <span className="text-xs font-mono tabular-nums text-cyan-600 dark:text-cyan-400 font-semibold">
                  ({batchActiveCount})
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId="topbar-active-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 rounded-full"
                />
              )}
            </motion.button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action with tactile click ripple */}
      <div className="flex items-center shrink-0">
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.96 }}
          onClick={(e) => {
            triggerRipple(e);
            onTriggerUpload();
          }}
          className="relative overflow-hidden inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 rounded-lg shadow-sm shadow-indigo-950/20 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1120]"
        >
          {rippleLayer}
          <Upload className="w-4 h-4 relative z-10" />
          <span className="relative z-10">Upload Document</span>
        </motion.button>
      </div>
    </header>
  );
};
