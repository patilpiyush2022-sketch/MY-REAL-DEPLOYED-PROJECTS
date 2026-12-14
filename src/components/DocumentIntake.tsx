import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  ClipboardPaste,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Layers,
  Receipt,
  ScanLine,
  Sliders,
  UploadCloud,
} from 'lucide-react';
import { SAMPLE_DOCUMENTS, type SampleDocument } from '../data/samples';
import type { CustomSchema, DocumentPreset } from '../types/extractor';
import { DocumentScanner3D } from './DocumentScanner3D';
import { ScrollReveal, useClickRipple } from './MotionPrimitives';

interface DocumentIntakeProps {
  selectedPreset: DocumentPreset;
  onSelectPreset: (preset: DocumentPreset) => void;
  schemas: CustomSchema[];
  selectedSchemaId: string;
  onSelectSchemaId: (id: string) => void;
  onFilesSelected: (files: File[]) => void;
  onSampleSelected: (sample: SampleDocument) => void;
  onOpenSchemaBuilder: () => void;
  errorMessage?: string | null;
  isExtracting: boolean;
}

const PRESET_OPTIONS: Array<{
  id: DocumentPreset;
  label: string;
  description: string;
  accent: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'auto',
    label: 'Auto-Detect',
    description: 'Classifies document type automatically',
    accent: 'text-indigo-600 dark:text-indigo-400',
    icon: Layers,
  },
  {
    id: 'invoice',
    label: 'Commercial Invoice',
    description: 'Vendor billing, terms & line items',
    accent: 'text-cyan-600 dark:text-cyan-400',
    icon: FileText,
  },
  {
    id: 'receipt',
    label: 'Retail / Travel Receipt',
    description: 'Thermal slips, tax, tip & card details',
    accent: 'text-emerald-600 dark:text-emerald-400',
    icon: Receipt,
  },
  {
    id: 'purchase_order',
    label: 'Purchase Order',
    description: 'SKUs, quantities, freight & ship-to',
    accent: 'text-violet-600 dark:text-violet-400',
    icon: FileSpreadsheet,
  },
  {
    id: 'form_id',
    label: 'Form / ID / Contract',
    description: 'Key-value fields, checkboxes & dates',
    accent: 'text-amber-600 dark:text-amber-400',
    icon: FileCheck2,
  },
  {
    id: 'custom',
    label: 'Custom Schema',
    description: 'Use your saved field template',
    accent: 'text-sky-600 dark:text-sky-400',
    icon: Sliders,
  },
];

export const DocumentIntake: React.FC<DocumentIntakeProps> = ({
  selectedPreset,
  onSelectPreset,
  schemas,
  selectedSchemaId,
  onSelectSchemaId,
  onFilesSelected,
  onSampleSelected,
  onOpenSchemaBuilder,
  errorMessage,
  isExtracting,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredSample, setHoveredSample] = useState<SampleDocument | null>(
    null
  );
  const [failedSampleImages, setFailedSampleImages] = useState<
    Record<string, boolean>
  >({});
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { triggerRipple: triggerDropRipple, rippleLayer: dropRippleLayer } =
    useClickRipple();

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        onFilesSelected(pastedFiles);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onFilesSelected]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      onFilesSelected(dropped);
    }
  };

  return (
    <div className="ledger-ambient-canvas min-h-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 lg:py-9 space-y-8">
        {/* Hero Split with Interactive 3D Optical Scanner Rig */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-4"
          >
            <h1 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-[1.15]">
              Multimodal Document &amp; Invoice Extractor
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Upload invoices, crumpled thermal receipts, purchase orders, or PDFs. Vision-language parsing extracts structured fields and line items while deterministic math reconciliation flags discrepancies before export.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/80 dark:bg-[#0F1623]/90 border border-slate-200 dark:border-slate-800">
                <ScanLine className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Optical Parsing
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Line items, tax &amp; vendor headers
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/80 dark:bg-[#0F1623]/90 border border-slate-200 dark:border-slate-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Math Reconciliation
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Auto-flags subtotal &amp; tax drift
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/80 dark:bg-[#0F1623]/90 border border-slate-200 dark:border-slate-800">
                <Box className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    3D Inspection Desk
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Raking light &amp; paper surface audit
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5"
          >
            <DocumentScanner3D
              previewImageUrl={hoveredSample?.imageUrl ?? null}
              activeLabel={
                hoveredSample ? hoveredSample.title : 'Optical Extraction Rig'
              }
            />
          </motion.div>
        </div>

        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-rose-900 dark:text-rose-100">
                Notice
              </p>
              <p className="mt-0.5">{errorMessage}</p>
            </div>
          </motion.div>
        )}

        {/* Extraction Profile Selector */}
        <ScrollReveal delay={0.04}>
          <section className="bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  1. Extraction Profile
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Choose a document template or define custom fields.
                </p>
              </div>
              {selectedPreset === 'custom' && (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedSchemaId}
                    onChange={(e) => onSelectSchemaId(e.target.value)}
                    aria-label="Select custom schema"
                    className="text-sm bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    {schemas.map((schema) => (
                      <option key={schema.id} value={schema.id}>
                        {schema.name} ({schema.fields.length} fields)
                      </option>
                    ))}
                  </select>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={onOpenSchemaBuilder}
                    className="text-xs font-medium text-indigo-700 dark:text-cyan-300 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Edit Schemas
                  </motion.button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {PRESET_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = selectedPreset === option.id;
                return (
                  <motion.button
                    key={option.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => onSelectPreset(option.id)}
                    className={`relative text-left p-3 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      active
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-500 dark:border-cyan-400/70 text-slate-900 dark:text-white'
                        : 'bg-white dark:bg-[#131C2E] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#172236]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-2 ${option.accent}`} />
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                      {option.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                      {option.description}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>
        </ScrollReveal>

        {/* Drag & Drop / Clipboard Intake Zone */}
        <ScrollReveal delay={0.08}>
          <section>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (files.length > 0) {
                  onFilesSelected(files);
                }
                e.target.value = '';
              }}
            />

            <motion.div
              whileHover={isExtracting ? undefined : { y: -2 }}
              whileTap={isExtracting ? undefined : { scale: 0.99 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={(e) => {
                if (!isExtracting) {
                  triggerDropRipple(e);
                  inputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isExtracting) {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              className={`relative overflow-hidden cursor-pointer bg-white dark:bg-[#0F1623] border-2 border-dashed rounded-xl px-6 py-10 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isDragging
                  ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/30'
                  : 'border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-cyan-400/70 hover:bg-slate-50/70 dark:hover:bg-[#131C2E]'
              } ${isExtracting ? 'opacity-60 pointer-events-none' : ''}`}
            >
              {dropRippleLayer}
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500/15 to-cyan-500/15 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center mx-auto mb-4 text-indigo-600 dark:text-cyan-300">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  Drop a document here, click to browse, or paste from clipboard
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  Supports PNG, JPG, WEBP, GIF, and multi-page PDF up to 15 MB. Drop multiple files to open Batch Queue.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <span className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-cyan-600 rounded-lg shadow-sm shadow-indigo-950/20">
                    Select File(s)
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#162033] rounded-lg border border-slate-200 dark:border-slate-700">
                    <ClipboardPaste className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>Ctrl+V / Cmd+V Paste Supported</span>
                  </span>
                </div>
              </div>
            </motion.div>
          </section>
        </ScrollReveal>

        {/* Pre-loaded Realistic Samples */}
        <ScrollReveal delay={0.12}>
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                2. Try Realistic Sample Documents
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hover to preview on the 3D optical rig or click to run instant extraction &amp; math reconciliation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 [perspective:900px]">
              {SAMPLE_DOCUMENTS.map((sample, idx) => {
                const imgFailed = failedSampleImages[sample.id];
                const categoryColors = [
                  'text-cyan-700 dark:text-cyan-400',
                  'text-emerald-700 dark:text-emerald-400',
                  'text-indigo-700 dark:text-indigo-400',
                ];
                return (
                  <motion.button
                    key={sample.id}
                    type="button"
                    disabled={isExtracting}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{
                      duration: 0.3,
                      delay: idx * 0.06,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileTap={{ scale: 0.975 }}
                    onMouseEnter={() => setHoveredSample(sample)}
                    onFocus={() => setHoveredSample(sample)}
                    onMouseLeave={(e) => {
                      setHoveredSample((cur) =>
                        cur?.id === sample.id ? null : cur
                      );
                      e.currentTarget.style.transform = '';
                    }}
                    onBlur={() =>
                      setHoveredSample((cur) =>
                        cur?.id === sample.id ? null : cur
                      )
                    }
                    onPointerMove={(e) => {
                      if (
                        window.matchMedia('(prefers-reduced-motion: reduce)')
                          .matches
                      ) {
                        return;
                      }
                      const rect = e.currentTarget.getBoundingClientRect();
                      const nx =
                        ((e.clientX - rect.left) / rect.width - 0.5) * 2;
                      const ny =
                        ((e.clientY - rect.top) / rect.height - 0.5) * 2;
                      const rx = (-ny * 4).toFixed(2);
                      const ry = (nx * 4).toFixed(2);
                      e.currentTarget.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
                    }}
                    onClick={() => onSampleSelected(sample)}
                    className="group text-left bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-indigo-500 dark:hover:border-cyan-400/70 transition-[border-color,transform] duration-150 ease-out will-change-transform disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 flex flex-col"
                  >
                    <div className="h-44 w-full bg-slate-100 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 overflow-hidden flex items-center justify-center">
                      {imgFailed ? (
                        <div className="p-4 text-center text-slate-400 dark:text-slate-500">
                          <FileText className="w-8 h-8 mx-auto mb-1" />
                          <span className="text-xs font-medium">
                            {sample.category}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={sample.imageUrl}
                          alt={sample.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedSampleImages((prev) => ({
                              ...prev,
                              [sample.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div
                          className={`text-xs font-semibold ${
                            categoryColors[idx % categoryColors.length]
                          }`}
                        >
                          {sample.category}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {sample.title}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {sample.subtitle}
                        </p>
                      </div>
                      <div className="pt-2 text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-indigo-600 dark:group-hover:text-cyan-300 transition-colors">
                        Run extraction &rarr;
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>
        </ScrollReveal>
      </div>
    </div>
  );
};
