import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { BatchQueueView } from './components/BatchQueueView';
import { DocumentIntake } from './components/DocumentIntake';
import { HistoryView } from './components/HistoryView';
import { ScrollProgressAndTop } from './components/MotionPrimitives';
import { SchemaBuilderView } from './components/SchemaBuilderView';
import { Sidebar } from './components/Sidebar';
import { type AppSection, TopBar } from './components/TopBar';
import { VerificationInspector } from './components/VerificationInspector';
import { fetchSamplePayload, type SampleDocument } from './data/samples';
import type {
  BatchQueueItem,
  CustomSchema,
  DocumentPreset,
  ExtractedDocument,
  ExtractedFinancials,
  ExtractedHeader,
  LineItem,
} from './types/extractor';
import {
  computeReconciliation,
  deriveDocumentStatus,
} from './utils/reconciliation';
import {
  fileToPayload,
  loadDocuments,
  loadSchemas,
  saveDocuments,
  saveSchemas,
} from './utils/storage';

const THEME_STORAGE_KEY = 'ledgerlens_theme_v1';

const SUPPORTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const EMPTY_HEADER: ExtractedHeader = {
  documentType: 'Document',
  vendorName: '',
  vendorAddress: '',
  vendorTaxId: '',
  customerName: '',
  documentNumber: '',
  issueDate: '',
  dueDate: '',
  currency: 'USD',
  paymentMethod: '',
};

const EMPTY_FINANCIALS: ExtractedFinancials = {
  subtotal: null,
  taxAmount: null,
  taxRatePercent: null,
  shippingAmount: null,
  discountAmount: null,
  tipAmount: null,
  totalAmount: null,
};

function splitDataUrl(dataUrl: string): { mimeType: string; base64Data: string } {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    return { mimeType: 'image/jpeg', base64Data: dataUrl };
  }
  const meta = dataUrl.slice(0, commaIdx);
  const mimeMatch = meta.match(/data:([^;]+);/i);
  return {
    mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
    base64Data: dataUrl.slice(commaIdx + 1),
  };
}

function loadInitialTheme(): 'dark' | 'light' {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'light'
      ? 'light'
      : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    loadInitialTheme()
  );
  const [documents, setDocuments] = useState<ExtractedDocument[]>(() =>
    loadDocuments()
  );
  const [schemas, setSchemas] = useState<CustomSchema[]>(() => loadSchemas());
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('extractor');
  const [selectedPreset, setSelectedPreset] = useState<DocumentPreset>('auto');
  const [selectedSchemaId, setSelectedSchemaId] = useState<string>(
    () => loadSchemas()[0]?.id ?? ''
  );
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [batchQueue, setBatchQueue] = useState<BatchQueueItem[]>([]);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);

  const batchStopRef = useRef(false);
  const globalUploadInputRef = useRef<HTMLInputElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const result = saveDocuments(documents);
    if (!result.ok) {
      setIntakeError(
        'Browser localStorage quota is full. Delete older documents in History or export your ledger to avoid losing new extractions.'
      );
    }
  }, [documents]);

  useEffect(() => {
    saveSchemas(schemas);
  }, [schemas]);

  const activeDocument = useMemo(
    () => documents.find((d) => d.id === activeDocumentId) ?? null,
    [documents, activeDocumentId]
  );

  const activeSchema = useMemo(
    () => schemas.find((s) => s.id === selectedSchemaId) ?? schemas[0] ?? null,
    [schemas, selectedSchemaId]
  );

  const isExtractingSingle = useMemo(
    () => documents.some((d) => d.status === 'processing'),
    [documents]
  );

  const runExtractionRequest = useCallback(
    async (params: {
      docId: string;
      fileName: string;
      mimeType: string;
      base64Data: string;
      previewDataUrl: string;
      preset: DocumentPreset;
      customSchema?: CustomSchema | null;
    }): Promise<ExtractedDocument> => {
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: params.fileName,
          mimeType: params.mimeType,
          base64Data: params.base64Data,
          preset: params.preset,
          customSchema:
            params.preset === 'custom' ? params.customSchema : undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : `Extraction failed with status ${response.status}`
        );
      }

      const header: ExtractedHeader = data.header ?? EMPTY_HEADER;
      const financials: ExtractedFinancials =
        data.financials ?? EMPTY_FINANCIALS;
      const lineItems: LineItem[] = Array.isArray(data.lineItems)
        ? data.lineItems
        : [];
      const anomalies: string[] = Array.isArray(data.anomalies)
        ? data.anomalies
        : [];
      const reconciliation = computeReconciliation(financials, lineItems);
      const status = deriveDocumentStatus(reconciliation, anomalies, false);

      return {
        id: params.docId,
        fileName: params.fileName,
        mimeType: params.mimeType,
        previewDataUrl: params.previewDataUrl,
        presetUsed: params.preset,
        customSchemaId:
          params.preset === 'custom' ? params.customSchema?.id : undefined,
        customSchemaName:
          params.preset === 'custom' ? params.customSchema?.name : undefined,
        createdAt: new Date().toISOString(),
        processingMs:
          typeof data.processingMs === 'number' ? data.processingMs : 0,
        modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : '',
        status,
        header,
        financials,
        lineItems,
        customFields:
          data.customFields && typeof data.customFields === 'object'
            ? data.customFields
            : {},
        anomalies,
        rawSummary: typeof data.rawSummary === 'string' ? data.rawSummary : '',
        reconciliation,
      };
    },
    []
  );

  const extractSinglePayload = useCallback(
    async (payload: {
      fileName: string;
      mimeType: string;
      base64Data: string;
      previewDataUrl: string;
      presetOverride?: DocumentPreset;
      existingDocId?: string;
    }) => {
      setIntakeError(null);
      const preset = payload.presetOverride ?? selectedPreset;
      const schemaToUse = preset === 'custom' ? activeSchema : null;
      const docId =
        payload.existingDocId ??
        `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const placeholder: ExtractedDocument = {
        id: docId,
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        previewDataUrl: payload.previewDataUrl,
        presetUsed: preset,
        customSchemaId: schemaToUse?.id,
        customSchemaName: schemaToUse?.name,
        createdAt: new Date().toISOString(),
        processingMs: 0,
        modelUsed: '',
        status: 'processing',
        header: { ...EMPTY_HEADER },
        financials: { ...EMPTY_FINANCIALS },
        lineItems: [],
        customFields: {},
        anomalies: [],
        rawSummary: '',
        reconciliation: computeReconciliation(EMPTY_FINANCIALS, []),
      };

      setDocuments((prev) => {
        const exists = prev.some((d) => d.id === docId);
        return exists
          ? prev.map((d) => (d.id === docId ? placeholder : d))
          : [placeholder, ...prev];
      });
      setActiveDocumentId(docId);
      setActiveSection('extractor');

      try {
        const completed = await runExtractionRequest({
          docId,
          fileName: payload.fileName,
          mimeType: payload.mimeType,
          base64Data: payload.base64Data,
          previewDataUrl: payload.previewDataUrl,
          preset,
          customSchema: schemaToUse,
        });
        setDocuments((prev) =>
          prev.map((d) => (d.id === docId ? completed : d))
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Document extraction failed.';
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === docId
              ? { ...d, status: 'error', errorMessage: msg }
              : d
          )
        );
      }
    },
    [activeSchema, runExtractionRequest, selectedPreset]
  );

  const handleAddFilesToBatch = useCallback(async (files: File[]) => {
    setIntakeError(null);
    const validFiles = files.filter((f) =>
      SUPPORTED_MIME_TYPES.has((f.type || '').toLowerCase())
    );
    if (validFiles.length === 0) {
      setIntakeError(
        'Unsupported file format. Please select PNG, JPG, WEBP, GIF, or PDF files.'
      );
      return;
    }

    const items: BatchQueueItem[] = [];
    for (const file of validFiles) {
      try {
        const payload = await fileToPayload(file);
        items.push({
          id: `bq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name,
          mimeType: payload.mimeType,
          base64Data: payload.base64Data,
          previewDataUrl: payload.previewDataUrl,
          sizeBytes: file.size,
          status: 'queued',
        });
      } catch {
        // Skip unreadable files
      }
    }

    if (items.length > 0) {
      setBatchQueue((prev) => [...prev, ...items]);
    }
  }, []);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      setIntakeError(null);
      if (files.length === 0) return;

      const validFiles = files.filter((f) =>
        SUPPORTED_MIME_TYPES.has((f.type || '').toLowerCase())
      );

      if (validFiles.length === 0) {
        setIntakeError(
          'Unsupported file format. Please upload PNG, JPG, WEBP, GIF, or PDF documents.'
        );
        return;
      }

      if (validFiles.length > 1) {
        await handleAddFilesToBatch(validFiles);
        setActiveSection('batch');
        return;
      }

      const file = validFiles[0];
      if (file.size > 15 * 1024 * 1024) {
        setIntakeError(
          'File exceeds the 15 MB limit. Please upload a smaller file.'
        );
        return;
      }

      try {
        const payload = await fileToPayload(file);
        await extractSinglePayload({
          fileName: file.name,
          mimeType: payload.mimeType,
          base64Data: payload.base64Data,
          previewDataUrl: payload.previewDataUrl,
        });
      } catch (err) {
        setIntakeError(
          err instanceof Error ? err.message : 'Unable to read selected file.'
        );
      }
    },
    [extractSinglePayload, handleAddFilesToBatch]
  );

  const handleSampleSelected = useCallback(
    async (sample: SampleDocument) => {
      setIntakeError(null);
      try {
        const payload = await fetchSamplePayload(sample);
        setSelectedPreset(sample.preset);
        await extractSinglePayload({
          fileName: payload.fileName,
          mimeType: payload.mimeType,
          base64Data: payload.base64Data,
          previewDataUrl: payload.previewDataUrl,
          presetOverride: sample.preset,
        });
      } catch (err) {
        setIntakeError(
          err instanceof Error ? err.message : 'Failed to load sample document.'
        );
      }
    },
    [extractSinglePayload]
  );

  const handleUpdateDocument = useCallback(
    (docId: string, updater: (prev: ExtractedDocument) => ExtractedDocument) => {
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id !== docId) return doc;
          const updated = updater(doc);
          const reconciliation = computeReconciliation(
            updated.financials,
            updated.lineItems
          );
          const status = deriveDocumentStatus(
            reconciliation,
            updated.anomalies,
            updated.status === 'error'
          );
          return {
            ...updated,
            reconciliation,
            status,
          };
        })
      );
    },
    []
  );

  const handleReExtract = useCallback(
    async (doc: ExtractedDocument) => {
      if (!doc.previewDataUrl) return;
      const { mimeType, base64Data } = splitDataUrl(doc.previewDataUrl);
      await extractSinglePayload({
        fileName: doc.fileName,
        mimeType: doc.mimeType || mimeType,
        base64Data,
        previewDataUrl: doc.previewDataUrl,
        presetOverride: doc.presetUsed,
        existingDocId: doc.id,
      });
    },
    [extractSinglePayload]
  );

  const handleDeleteDocument = useCallback(
    (id: string) => {
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      if (activeDocumentId === id) {
        setActiveDocumentId(null);
      }
    },
    [activeDocumentId]
  );

  const handleStartBatch = useCallback(async () => {
    const queuedItems = batchQueue.filter((item) => item.status === 'queued');
    if (queuedItems.length === 0 || isProcessingBatch) return;

    batchStopRef.current = false;
    setIsProcessingBatch(true);
    const schemaToUse = selectedPreset === 'custom' ? activeSchema : null;

    for (let i = 0; i < queuedItems.length; i++) {
      if (batchStopRef.current) break;
      const item = queuedItems[i];
      const docId = `doc-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`;

      setBatchQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, status: 'extracting' } : q
        )
      );

      try {
        const completed = await runExtractionRequest({
          docId,
          fileName: item.fileName,
          mimeType: item.mimeType,
          base64Data: item.base64Data,
          previewDataUrl: item.previewDataUrl,
          preset: selectedPreset,
          customSchema: schemaToUse,
        });

        setDocuments((prev) => [completed, ...prev]);
        setBatchQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'completed', documentId: docId }
              : q
          )
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Batch extraction failed.';
        setBatchQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'error', errorMessage: msg } : q
          )
        );
      }

      if (i < queuedItems.length - 1 && !batchStopRef.current) {
        await new Promise((r) => setTimeout(r, 1200));
      }
    }

    setIsProcessingBatch(false);
  }, [
    activeSchema,
    batchQueue,
    isProcessingBatch,
    runExtractionRequest,
    selectedPreset,
  ]);

  const handleStopBatch = () => {
    batchStopRef.current = true;
    setIsProcessingBatch(false);
  };

  const batchActiveCount = batchQueue.filter(
    (q) => q.status === 'queued' || q.status === 'extracting'
  ).length;

  const currentViewKey =
    activeSection === 'extractor'
      ? activeDocument
        ? `inspector-${activeDocument.id}`
        : 'intake'
      : activeSection;

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-screen flex flex-col bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100 transition-colors duration-200 overflow-hidden">
        <input
          ref={globalUploadInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length > 0) {
              void handleFilesSelected(files);
            }
            e.target.value = '';
          }}
        />

        <TopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          onTriggerUpload={() => globalUploadInputRef.current?.click()}
          onToggleSidebar={() => setIsSidebarOpenMobile((o) => !o)}
          batchActiveCount={batchActiveCount}
        />

        <ScrollProgressAndTop containerRef={mainScrollRef} />

        <div className="flex-1 flex min-h-0">
          <Sidebar
            documents={documents}
            activeDocumentId={activeDocumentId}
            onSelectDocument={(id) => {
              setActiveDocumentId(id);
              setActiveSection('extractor');
            }}
            onDeleteDocument={handleDeleteDocument}
            onNewIntake={() => {
              setActiveDocumentId(null);
              setActiveSection('extractor');
            }}
            theme={theme}
            onToggleTheme={setTheme}
            isOpenMobile={isSidebarOpenMobile}
            onCloseMobile={() => setIsSidebarOpenMobile(false)}
          />

          <main
            ref={mainScrollRef}
            className="flex-1 min-w-0 overflow-y-auto relative"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={currentViewKey}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="min-h-full"
              >
                {activeSection === 'batch' ? (
                  <BatchQueueView
                    queue={batchQueue}
                    documents={documents}
                    isProcessingBatch={isProcessingBatch}
                    selectedPreset={selectedPreset}
                    onSelectPreset={setSelectedPreset}
                    schemas={schemas}
                    selectedSchemaId={selectedSchemaId}
                    onSelectSchemaId={setSelectedSchemaId}
                    onAddFiles={(files) => void handleAddFilesToBatch(files)}
                    onRemoveItem={(id) =>
                      setBatchQueue((prev) => prev.filter((q) => q.id !== id))
                    }
                    onClearCompleted={() =>
                      setBatchQueue((prev) =>
                        prev.filter(
                          (q) =>
                            q.status === 'queued' || q.status === 'extracting'
                        )
                      )
                    }
                    onStartBatch={() => void handleStartBatch()}
                    onStopBatch={handleStopBatch}
                    onInspectDocument={(docId) => {
                      setActiveDocumentId(docId);
                      setActiveSection('extractor');
                    }}
                  />
                ) : activeSection === 'schemas' ? (
                  <SchemaBuilderView
                    schemas={schemas}
                    onSaveSchemas={setSchemas}
                    onUseSchemaInExtractor={(schemaId) => {
                      setSelectedSchemaId(schemaId);
                      setSelectedPreset('custom');
                      setActiveDocumentId(null);
                      setActiveSection('extractor');
                    }}
                  />
                ) : activeSection === 'history' ? (
                  <HistoryView
                    documents={documents}
                    onInspectDocument={(id) => {
                      setActiveDocumentId(id);
                      setActiveSection('extractor');
                    }}
                    onDeleteDocument={handleDeleteDocument}
                    onGoToIntake={() => {
                      setActiveDocumentId(null);
                      setActiveSection('extractor');
                    }}
                  />
                ) : activeDocument ? (
                  <VerificationInspector
                    document={activeDocument}
                    schemas={schemas}
                    onUpdateDocument={handleUpdateDocument}
                    onReExtract={(doc) => void handleReExtract(doc)}
                    onBackToIntake={() => setActiveDocumentId(null)}
                  />
                ) : (
                  <DocumentIntake
                    selectedPreset={selectedPreset}
                    onSelectPreset={setSelectedPreset}
                    schemas={schemas}
                    selectedSchemaId={selectedSchemaId}
                    onSelectSchemaId={setSelectedSchemaId}
                    onFilesSelected={(files) => void handleFilesSelected(files)}
                    onSampleSelected={(sample) =>
                      void handleSampleSelected(sample)
                    }
                    onOpenSchemaBuilder={() => setActiveSection('schemas')}
                    errorMessage={intakeError}
                    isExtracting={isExtractingSingle}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
