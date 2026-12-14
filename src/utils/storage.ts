import type { CustomSchema, ExtractedDocument } from '../types/extractor';

const DOCS_STORAGE_KEY = 'ledgerlens_documents_v1';
const SCHEMAS_STORAGE_KEY = 'ledgerlens_custom_schemas_v1';

export const DEFAULT_CUSTOM_SCHEMAS: CustomSchema[] = [
  {
    id: 'schema-w9-tax',
    name: 'Vendor W-9 / Tax Form',
    description: 'Extracts legal entity name, tax classification, EIN/TIN, and certification signature details.',
    updatedAt: '2026-12-14T00:00:00.000Z',
    fields: [
      {
        id: 'f1',
        key: 'legalName',
        label: 'Legal Business Name',
        type: 'text',
        description: 'Name as shown on income tax return (Line 1)',
        required: true,
      },
      {
        id: 'f2',
        key: 'taxClassification',
        label: 'Tax Classification',
        type: 'text',
        description: 'Checked entity classification (e.g., LLC, C Corp, Sole Proprietor)',
        required: true,
      },
      {
        id: 'f3',
        key: 'einOrTin',
        label: 'EIN / TIN Number',
        type: 'text',
        description: 'Employer Identification Number or Taxpayer ID',
        required: true,
      },
      {
        id: 'f4',
        key: 'isSigned',
        label: 'Signature Present',
        type: 'boolean',
        description: 'Whether Part II certification is signed and dated',
        required: true,
      },
    ],
  },
  {
    id: 'schema-shipping-bol',
    name: 'Freight Bill of Lading',
    description: 'Extracts carrier details, tracking/BOL numbers, weight, and package counts.',
    updatedAt: '2026-12-14T00:00:00.000Z',
    fields: [
      {
        id: 'b1',
        key: 'bolNumber',
        label: 'BOL Number',
        type: 'text',
        description: 'Bill of Lading reference number',
        required: true,
      },
      {
        id: 'b2',
        key: 'carrierName',
        label: 'Carrier Name',
        type: 'text',
        description: 'Freight or logistics carrier name',
        required: true,
      },
      {
        id: 'b3',
        key: 'grossWeightKg',
        label: 'Gross Weight',
        type: 'number',
        description: 'Total shipment weight numeric value',
        required: false,
      },
      {
        id: 'b4',
        key: 'packageCount',
        label: 'Handling Units / Pallets',
        type: 'number',
        description: 'Total pallet or carton count',
        required: false,
      },
      {
        id: 'b5',
        key: 'handlingInstructions',
        label: 'Special Instructions',
        type: 'list',
        description: 'List of freight handling notes or hazmat flags',
        required: false,
      },
    ],
  },
];

export function loadDocuments(): ExtractedDocument[] {
  try {
    const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as ExtractedDocument[]).map((doc) =>
      doc.status === 'processing'
        ? {
            ...doc,
            status: 'error',
            errorMessage:
              'Extraction was interrupted (page reloaded or connection lost). Please re-extract or upload again.',
          }
        : doc
    );
  } catch {
    return [];
  }
}

export function saveDocuments(docs: ExtractedDocument[]): {
  ok: boolean;
  trimmedPreviews: boolean;
} {
  const trimmed = docs.slice(0, 25);
  try {
    window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(trimmed));
    return { ok: true, trimmedPreviews: false };
  } catch {
    // Progressively strip heavy previewDataUrl from oldest documents first until it fits
    for (let keepPreviews = Math.min(6, trimmed.length); keepPreviews >= 0; keepPreviews--) {
      try {
        const compact = trimmed.map((d, idx) =>
          idx >= keepPreviews ? { ...d, previewDataUrl: '' } : d
        );
        window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(compact));
        return { ok: true, trimmedPreviews: true };
      } catch {
        // Try keeping fewer previews
      }
    }
    return { ok: false, trimmedPreviews: true };
  }
}

export function loadSchemas(): CustomSchema[] {
  try {
    const raw = window.localStorage.getItem(SCHEMAS_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOM_SCHEMAS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_CUSTOM_SCHEMAS;
  } catch {
    return DEFAULT_CUSTOM_SCHEMAS;
  }
}

export function saveSchemas(schemas: CustomSchema[]): void {
  try {
    window.localStorage.setItem(SCHEMAS_STORAGE_KEY, JSON.stringify(schemas));
  } catch {
    // Ignore quota errors
  }
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export async function fileToPayload(file: File): Promise<{
  base64Data: string;
  previewDataUrl: string;
  mimeType: string;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
    reader.readAsDataURL(file);
  });

  const commaIdx = dataUrl.indexOf(',');
  const base64Data = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const mimeType = file.type || 'image/jpeg';

  // Compress oversized raster images for fast thumbnail persistence if needed
  return {
    base64Data,
    previewDataUrl: dataUrl,
    mimeType,
  };
}
