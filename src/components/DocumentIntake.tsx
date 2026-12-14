import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Layers,
  Receipt,
  Sliders,
  UploadCloud,
} from 'lucide-react';
import { SAMPLE_DOCUMENTS, type SampleDocument } from '../data/samples';
import type { CustomSchema, DocumentPreset } from '../types/extractor';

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
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'auto',
    label: 'Auto-Detect',
    description: 'Classifies document type automatically',
    icon: Layers,
  },
  {
    id: 'invoice',
    label: 'Commercial Invoice',
    description: 'Vendor billing, terms & line items',
    icon: FileText,
  },
  {
    id: 'receipt',
    label: 'Retail / Travel Receipt',
    description: 'Thermal slips, tax, tip & card details',
    icon: Receipt,
  },
  {
    id: 'purchase_order',
    label: 'Purchase Order',
    description: 'SKUs, quantities, freight & ship-to',
    icon: FileSpreadsheet,
  },
  {
    id: 'form_id',
    label: 'Form / ID / Contract',
    description: 'Key-value fields, checkboxes & dates',
    icon: FileCheck2,
  },
  {
    id: 'custom',
    label: 'Custom Schema',
    description: 'Use your saved field template',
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
  const [failedSampleImages, setFailedSampleImages] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);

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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Multimodal Document &amp; Invoice Extractor
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
          Upload invoices, crumpled receipts, purchase orders, or PDFs. Vision-language parsing extracts structured fields and line items while deterministic math reconciliation flags discrepancies before export.
        </p>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-900">Extraction notice</p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Extraction Profile Selector */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              1. Extraction Profile
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose a document template or define custom fields.
            </p>
          </div>
          {selectedPreset === 'custom' && (
            <div className="flex items-center gap-2">
              <select
                value={selectedSchemaId}
                onChange={(e) => onSelectSchemaId(e.target.value)}
                aria-label="Select custom schema"
                className="text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {schemas.map((schema) => (
                  <option key={schema.id} value={schema.id}>
                    {schema.name} ({schema.fields.length} fields)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onOpenSchemaBuilder}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Edit Schemas
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {PRESET_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = selectedPreset === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectPreset(option.id)}
                className={`text-left p-3 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-2 ${
                    active ? 'text-blue-700' : 'text-slate-500'
                  }`}
                />
                <div className="text-xs font-semibold text-slate-900 leading-tight">
                  {option.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                  {option.description}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Drag & Drop / Clipboard Intake Zone */}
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

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!isExtracting) inputRef.current?.click();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isExtracting) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`cursor-pointer bg-white border-2 border-dashed rounded-xl px-6 py-10 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            isDragging
              ? 'border-blue-600 bg-blue-50/50'
              : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/60'
          } ${isExtracting ? 'opacity-60 pointer-events-none' : ''}`}
        >
          <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-4 text-slate-700">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-base font-semibold text-slate-900">
            Drop a document here, click to browse, or paste from clipboard
          </p>
          <p className="text-sm text-slate-500 mt-1.5">
            Supports PNG, JPG, WEBP, GIF, and multi-page PDF up to 15 MB. Drop multiple files to open Batch Queue.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg">
              Select File(s)
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg border border-slate-200">
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Ctrl+V / Cmd+V Paste Supported</span>
            </span>
          </div>
        </div>
      </section>

      {/* Pre-loaded Realistic Samples */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Try Realistic Sample Documents
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              One-click extraction on realistic commercial documents to test reconciliation &amp; anomaly detection.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SAMPLE_DOCUMENTS.map((sample) => {
            const imgFailed = failedSampleImages[sample.id];
            return (
              <button
                key={sample.id}
                type="button"
                disabled={isExtracting}
                onClick={() => onSampleSelected(sample)}
                className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-blue-600 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 flex flex-col"
              >
                <div className="h-44 w-full bg-slate-100 border-b border-slate-200 overflow-hidden flex items-center justify-center">
                  {imgFailed ? (
                    <div className="p-4 text-center text-slate-400">
                      <FileText className="w-8 h-8 mx-auto mb-1" />
                      <span className="text-xs font-medium">{sample.category}</span>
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
                      className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-blue-700">
                      {sample.category}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {sample.title}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {sample.subtitle}
                    </p>
                  </div>
                  <div className="pt-2 text-xs font-medium text-slate-700 group-hover:text-blue-700">
                    Run extraction &rarr;
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
