import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { GenerateContentResponse, Schema } from '@google/genai';
import type {
  CustomFieldValue,
  CustomSchema,
  DocumentPreset,
  ExtractedFinancials,
  ExtractedHeader,
  LineItem,
} from './src/types/extractor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const PRIMARY_TIMEOUT_MS = 14000;

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

let primaryModelCooldownUntil = 0;

function getPreferredStartModel(): string {
  if (Date.now() < primaryModelCooldownUntil) return FALLBACK_MODEL;
  return PRIMARY_MODEL;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is missing. Please configure a valid key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart));
      const apiMsg = parsed?.error?.message;
      const code = parsed?.error?.code;
      if (typeof apiMsg === 'string') {
        if (code === 429) {
          return 'API quota exceeded (429). Upgrade or check your key in Settings > Secrets.';
        }
        if (code === 503) {
          return 'The AI service is temporarily experiencing high demand (503). Please try again shortly.';
        }
        return apiMsg;
      }
    } catch {
      // Fall through to raw message
    }
  }
  return raw;
}

function isQuotaError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return msg.includes('429') || msg.includes('resource_exhausted') || msg.includes('quota');
}

function isDailyQuotaError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return msg.includes('perday') || msg.includes('per day');
}

function parseRetryDelayMs(error: unknown): number | null {
  const raw = error instanceof Error ? error.message : String(error);
  const matchSec =
    raw.match(/retry in\s+([\d.]+)s/i) || raw.match(/"retryDelay"\s*:\s*"([\d.]+)s"/i);
  if (matchSec) {
    const secs = Number(matchSec[1]);
    if (Number.isFinite(secs) && secs > 0 && secs <= 35) {
      return Math.ceil(secs * 1000) + 500;
    }
  }
  return null;
}

function isAuthOrInvalidError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied') ||
    msg.includes('403') ||
    msg.includes('401') ||
    msg.includes('not_found') ||
    msg.includes('404')
  );
}

function isTransientOrTimeout(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('500')
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function generateMultimodalWithFallback(
  ai: GoogleGenAI,
  params: {
    mimeType: string;
    base64Data: string;
    prompt: string;
    systemInstruction: string;
    responseSchema: Schema;
  }
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const startModel = getPreferredStartModel();

  const callModel = async (model: string) => {
    return await withTimeout(
      ai.models.generateContent({
        model,
        contents: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.base64Data,
            },
          },
          { text: params.prompt },
        ],
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          ...(model === PRIMARY_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      }),
      model === PRIMARY_MODEL ? PRIMARY_TIMEOUT_MS : 35000,
      model
    );
  };

  const candidateModels =
    startModel === PRIMARY_MODEL
      ? [PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL, FALLBACK_MODEL]
      : [FALLBACK_MODEL, FALLBACK_MODEL, FALLBACK_MODEL];

  let lastError: unknown;
  for (let idx = 0; idx < candidateModels.length; idx++) {
    const model = candidateModels[idx];
    try {
      const response = await callModel(model);
      return { response, modelUsed: model };
    } catch (err) {
      lastError = err;
      if (isAuthOrInvalidError(err)) {
        throw err;
      }
      if (!isTransientOrTimeout(err) && !isQuotaError(err)) {
        throw err;
      }
      if (model === PRIMARY_MODEL) {
        primaryModelCooldownUntil = isDailyQuotaError(err)
          ? Date.now() + 3_600_000
          : Date.now() + 180_000;
      }
      if (idx < candidateModels.length - 1) {
        const nextModel = candidateModels[idx + 1];
        const parsedWait = isQuotaError(err) ? parseRetryDelayMs(err) : null;
        const waitMs =
          nextModel !== model
            ? 300
            : parsedWait ?? (isQuotaError(err) ? 6000 : 1500);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }

  throw lastError;
}

function safeJsonParse<T>(rawText: string, fallback: T): T {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

function mapCustomFieldTypeToGemini(fieldType: string): Schema {
  switch (fieldType) {
    case 'number':
    case 'currency':
      return { type: Type.NUMBER, nullable: true };
    case 'boolean':
      return { type: Type.BOOLEAN, nullable: true };
    case 'list':
      return {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      };
    default:
      return { type: Type.STRING, nullable: true };
  }
}

function buildExtractionSchema(customSchema?: CustomSchema | null): Schema {
  const customFieldProperties: Record<string, Schema> = {};
  if (customSchema && Array.isArray(customSchema.fields)) {
    for (const field of customSchema.fields) {
      if (!field.key) continue;
      customFieldProperties[field.key] = {
        ...mapCustomFieldTypeToGemini(field.type),
        description: `${field.label}${field.description ? ` — ${field.description}` : ''}`,
      };
    }
  }

  const hasCustomFields = Object.keys(customFieldProperties).length > 0;

  return {
    type: Type.OBJECT,
    properties: {
      header: {
        type: Type.OBJECT,
        properties: {
          documentType: { type: Type.STRING },
          vendorName: { type: Type.STRING },
          vendorAddress: { type: Type.STRING },
          vendorTaxId: { type: Type.STRING },
          customerName: { type: Type.STRING },
          documentNumber: { type: Type.STRING },
          issueDate: { type: Type.STRING },
          dueDate: { type: Type.STRING },
          currency: { type: Type.STRING },
          paymentMethod: { type: Type.STRING },
        },
        required: [
          'documentType',
          'vendorName',
          'vendorAddress',
          'vendorTaxId',
          'customerName',
          'documentNumber',
          'issueDate',
          'dueDate',
          'currency',
          'paymentMethod',
        ],
      },
      financials: {
        type: Type.OBJECT,
        properties: {
          subtotal: { type: Type.NUMBER, nullable: true },
          taxAmount: { type: Type.NUMBER, nullable: true },
          taxRatePercent: { type: Type.NUMBER, nullable: true },
          shippingAmount: { type: Type.NUMBER, nullable: true },
          discountAmount: { type: Type.NUMBER, nullable: true },
          tipAmount: { type: Type.NUMBER, nullable: true },
          totalAmount: { type: Type.NUMBER, nullable: true },
        },
        required: [
          'subtotal',
          'taxAmount',
          'taxRatePercent',
          'shippingAmount',
          'discountAmount',
          'tipAmount',
          'totalAmount',
        ],
      },
      lineItems: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            sku: { type: Type.STRING },
            description: { type: Type.STRING },
            quantity: { type: Type.NUMBER },
            unitPrice: { type: Type.NUMBER },
            taxAmount: { type: Type.NUMBER },
            lineTotal: { type: Type.NUMBER },
          },
          required: [
            'sku',
            'description',
            'quantity',
            'unitPrice',
            'taxAmount',
            'lineTotal',
          ],
        },
      },
      extraFields: {
        type: Type.ARRAY,
        description:
          'Additional key-value fields found on forms, IDs, contracts, or shipping slips (e.g., PO reference, card last 4 digits, tracking ID, EIN).',
        items: {
          type: Type.OBJECT,
          properties: {
            key: { type: Type.STRING },
            value: { type: Type.STRING },
          },
          required: ['key', 'value'],
        },
      },
      ...(hasCustomFields
        ? {
            customFields: {
              type: Type.OBJECT,
              properties: customFieldProperties,
            },
          }
        : {}),
      anomalies: {
        type: Type.ARRAY,
        description:
          'Concrete data quality observations or discrepancies noticed on the document (e.g., duplicate line item, blurred figure, missing tax ID, handwritten adjustment). Empty array if clean.',
        items: { type: Type.STRING },
      },
      rawSummary: {
        type: Type.STRING,
        description: 'Concise 1-2 sentence executive summary of the document.',
      },
    },
    required: [
      'header',
      'financials',
      'lineItems',
      'extraFields',
      ...(hasCustomFields ? ['customFields'] : []),
      'anomalies',
      'rawSummary',
    ],
  };
}

function toFiniteNumberOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function toFiniteNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

// ---------------------------------------------------------------------------
// Pure-Node ZIP generator for full project download
// ---------------------------------------------------------------------------
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function isExcludedZipFile(fileName: string): boolean {
  if (fileName === '.env.example') return false;
  if (fileName.startsWith('.env')) return true;
  if (
    fileName === 'firebase-applet-config.json' ||
    fileName === '.DS_Store' ||
    fileName.endsWith('.zip') ||
    fileName.endsWith('.pem') ||
    fileName.endsWith('.key') ||
    fileName.endsWith('.p12') ||
    fileName.endsWith('.pfx')
  ) {
    return true;
  }
  return false;
}

function collectProjectFiles(rootDir: string): Array<{ relPath: string; content: Buffer }> {
  const excludedTopDirs = new Set(['node_modules', 'dist', '.git', '.aistudio']);
  const results: Array<{ relPath: string; content: Buffer }> = [];

  const walk = (dir: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        if (!excludedTopDirs.has(entry.name)) {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        if (!isExcludedZipFile(entry.name)) {
          results.push({ relPath, content: fs.readFileSync(fullPath) });
        }
      }
    }
  };

  walk(rootDir);
  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

function buildZipArchive(files: Array<{ relPath: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.relPath, 'utf8');
    const uncompressed = file.content;
    const compressed = zlib.deflateRawSync(uncompressed);
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const extractRateBuckets = new Map<string, number[]>();

function checkExtractRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const existing = (extractRateBuckets.get(ip) ?? []).filter((ts) => ts > windowStart);

  if (extractRateBuckets.size > 500) {
    for (const [key, timestamps] of extractRateBuckets.entries()) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        extractRateBuckets.delete(key);
      }
    }
  }

  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = existing[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    extractRateBuckets.set(ip, existing);
    return { allowed: false, retryAfterSec };
  }

  existing.push(now);
  extractRateBuckets.set(ip, existing);
  return { allowed: true, retryAfterSec: 0 };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/project-zip', (_req: Request, res: Response) => {
    try {
      const files = collectProjectFiles(__dirname);
      const zipBuffer = buildZipArchive(files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="ledgerlens-document-extractor.zip"'
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  });

  app.post('/api/extract', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rate = checkExtractRateLimit(clientIp);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Rate limit exceeded. Please wait ${rate.retryAfterSec}s before sending another extraction request.`,
      });
      return;
    }

    try {
      const mimeTypeRaw =
        typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
      const mimeType = mimeTypeRaw === 'image/jpg' ? 'image/jpeg' : mimeTypeRaw;
      const base64Data =
        typeof req.body?.base64Data === 'string' ? req.body.base64Data.trim() : '';
      const fileName =
        typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : 'document';
      const preset = (
        typeof req.body?.preset === 'string' ? req.body.preset : 'auto'
      ) as DocumentPreset;
      const customSchema = req.body?.customSchema as CustomSchema | undefined;

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error:
            'Unsupported file format. Please upload PNG, JPEG, WEBP, GIF, or PDF documents.',
        });
        return;
      }

      if (!base64Data || base64Data.length < 32) {
        res.status(400).json({ error: 'Uploaded document data is empty or invalid.' });
        return;
      }

      const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
      if (estimatedBytes > 15 * 1024 * 1024) {
        res.status(400).json({
          error: 'File exceeds the 15 MB limit. Please upload a smaller image or PDF.',
        });
        return;
      }

      const ai = getAiClient();
      const responseSchema = buildExtractionSchema(
        preset === 'custom' ? customSchema : null
      );

      const presetInstructions: Record<DocumentPreset, string> = {
        auto: 'Automatically classify the document type (Invoice, Receipt, Purchase Order, Form, ID, Contract, or Logistics Document) and extract all structured header, financial, and line-item data.',
        invoice:
          'Treat this as a Commercial/Vendor Invoice. Extract supplier details, invoice number, issue & due dates, payment terms, all itemized line rows, subtotal, tax, shipping/discounts, and total due.',
        receipt:
          'Treat this as a Retail, Dining, or Travel Receipt. Note that receipts may be skewed or thermal-printed; extract merchant name, date/time, card/payment method, itemized items, subtotal, tax, tip (distinguish actual paid Tip from Suggested Tip tables), and final total.',
        purchase_order:
          'Treat this as a Purchase Order (PO). Extract buyer/issuer, vendor, PO number, issue & delivery dates, SKU codes, quantities, unit prices, shipping, tax, and order total.',
        form_id:
          'Treat this as a Structured Form, Tax Document, Contract, or ID. Capture key header identifiers in `header` and place every distinct labeled field or checkbox value into `extraFields`.',
        custom: customSchema
          ? `Extract both standard header context and the exact user-defined fields in \`customFields\` for schema "${customSchema.name}": ${customSchema.fields
              .map((f) => `${f.key} (${f.type}): ${f.description || f.label}`)
              .join('; ')}.`
          : 'Extract all relevant structured fields accurately.',
      };

      const prompt = [
        `Document Filename: "${fileName}"`,
        `Extraction Profile: ${presetInstructions[preset] || presetInstructions.auto}`,
        `Rules:`,
        `1. Transcribe numbers, currencies (3-letter ISO code like USD, EUR, GBP), dates (YYYY-MM-DD when unambiguous, otherwise as printed), and SKUs with zero guessing.`,
        `2. For \`lineItems\`, extract EVERY printed line row exactly as shown—never drop or merge duplicate rows; if a row appears twice on the page, report both rows and flag the potential duplicate in \`anomalies\`.`,
        `3. Do NOT fabricate numbers to force totals to balance. Report the exact printed \`subtotal\`, \`taxAmount\`, \`shippingAmount\`, \`discountAmount\`, \`tipAmount\`, and \`totalAmount\` (use null if absent).`,
        `4. Use empty string "" for absent string fields in \`header\` and 0 for absent numeric \`taxAmount\` inside individual line items.`,
        `5. In \`anomalies\`, list any arithmetic discrepancy, illegible/cropped text, handwritten edits, or duplicate lines you observe.`,
      ].join('\n');

      const { response, modelUsed } = await generateMultimodalWithFallback(ai, {
        mimeType,
        base64Data,
        prompt,
        systemInstruction:
          'You are a high-precision financial & document Vision-Language extraction engine. Return strictly valid JSON matching the schema without inventing unseen values.',
        responseSchema,
      });

      const rawParsed = safeJsonParse<Record<string, unknown>>(response.text ?? '{}', {});
      const rawHeader = (rawParsed.header ?? {}) as Record<string, unknown>;
      const rawFinancials = (rawParsed.financials ?? {}) as Record<string, unknown>;
      const rawItems = Array.isArray(rawParsed.lineItems) ? rawParsed.lineItems : [];
      const rawExtra = Array.isArray(rawParsed.extraFields) ? rawParsed.extraFields : [];
      const rawCustom =
        rawParsed.customFields && typeof rawParsed.customFields === 'object'
          ? (rawParsed.customFields as Record<string, CustomFieldValue>)
          : {};

      const header: ExtractedHeader = {
        documentType: String(rawHeader.documentType || 'Document'),
        vendorName: String(rawHeader.vendorName || ''),
        vendorAddress: String(rawHeader.vendorAddress || ''),
        vendorTaxId: String(rawHeader.vendorTaxId || ''),
        customerName: String(rawHeader.customerName || ''),
        documentNumber: String(rawHeader.documentNumber || ''),
        issueDate: String(rawHeader.issueDate || ''),
        dueDate: String(rawHeader.dueDate || ''),
        currency: String(rawHeader.currency || 'USD').toUpperCase().slice(0, 6) || 'USD',
        paymentMethod: String(rawHeader.paymentMethod || ''),
      };

      const financials: ExtractedFinancials = {
        subtotal: toFiniteNumberOrNull(rawFinancials.subtotal),
        taxAmount: toFiniteNumberOrNull(rawFinancials.taxAmount),
        taxRatePercent: toFiniteNumberOrNull(rawFinancials.taxRatePercent),
        shippingAmount: toFiniteNumberOrNull(rawFinancials.shippingAmount),
        discountAmount: toFiniteNumberOrNull(rawFinancials.discountAmount),
        tipAmount: toFiniteNumberOrNull(rawFinancials.tipAmount),
        totalAmount: toFiniteNumberOrNull(rawFinancials.totalAmount),
      };

      const lineItems: LineItem[] = rawItems.map((item, idx) => {
        const rec = (item ?? {}) as Record<string, unknown>;
        const qty = toFiniteNumber(rec.quantity, 1);
        const unitPrice = toFiniteNumber(rec.unitPrice, 0);
        const taxAmount = toFiniteNumber(rec.taxAmount, 0);
        const lineTotal = toFiniteNumber(rec.lineTotal, qty * unitPrice + taxAmount);
        return {
          id: `li-${Date.now()}-${idx}`,
          sku: String(rec.sku || ''),
          description: String(rec.description || ''),
          quantity: qty,
          unitPrice,
          taxAmount,
          lineTotal,
        };
      });

      const customFields: Record<string, CustomFieldValue> = { ...rawCustom };
      for (const entry of rawExtra) {
        const rec = (entry ?? {}) as Record<string, unknown>;
        const key = String(rec.key || '').trim();
        if (key && !(key in customFields)) {
          customFields[key] = String(rec.value ?? '');
        }
      }

      const anomalies = Array.isArray(rawParsed.anomalies)
        ? rawParsed.anomalies.map((a) => String(a).trim()).filter(Boolean)
        : [];

      const rawSummary = String(rawParsed.rawSummary || '').trim();

      res.json({
        header,
        financials,
        lineItems,
        customFields,
        anomalies,
        rawSummary,
        modelUsed,
        processingMs: Date.now() - startedAt,
      });
    } catch (error) {
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  const isLifecycleStart = process.env.npm_lifecycle_event === 'start';
  const isRunningViaTsx =
    process.execArgv.some((arg) => arg.includes('tsx')) ||
    process.argv.some((arg) => arg.includes('tsx')) ||
    (process.env.npm_lifecycle_script ?? '').includes('tsx');
  const distPath = path.resolve(__dirname, 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distPath, 'index.html'));
  const useProductionStatic =
    process.env.NODE_ENV === 'production' ||
    (isLifecycleStart && hasBuiltDist) ||
    (!isRunningViaTsx && hasBuiltDist && process.env.npm_lifecycle_event !== 'dev');

  if (!useProductionStatic) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LedgerLens server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
