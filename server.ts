import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { GenerateContentResponse } from '@google/genai';
import type {
  AgentRole,
  AgentStatus,
  CriticAssessment,
  ResearchDepth,
  ResearchPlan,
  SourceCitation,
  TrackFinding,
} from './src/types/research.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const PRIMARY_TIMEOUT_MS = 12000;

let primaryModelCooldownUntil = 0;
let searchGroundingCooldownUntil = 0;

function getPreferredStartModel(override?: string): string {
  if (override) return override;
  if (Date.now() < primaryModelCooldownUntil) return FALLBACK_MODEL;
  return PRIMARY_MODEL;
}

function isSearchGroundingAvailable(): boolean {
  return Date.now() >= searchGroundingCooldownUntil;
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
  try {
    const parsed = JSON.parse(raw);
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
    // Raw message is plain text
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

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction?: string;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
    tools?: Array<Record<string, unknown>>;
    thinkingLevel?: ThinkingLevel;
  },
  options?: {
    preferredModel?: string;
    isAborted?: () => boolean;
    onFallback?: (reason: string) => void;
  }
): Promise<{ response: GenerateContentResponse; modelUsed: string; searchUnavailable: boolean }> {
  if (options?.isAborted?.()) {
    throw new Error('Request aborted');
  }

  const startModel = getPreferredStartModel(options?.preferredModel);

  const buildConfig = (
    model: string,
    includeTools: boolean
  ): Record<string, unknown> => {
    const cfg: Record<string, unknown> = {};
    if (params.systemInstruction) cfg.systemInstruction = params.systemInstruction;
    if (params.responseMimeType) cfg.responseMimeType = params.responseMimeType;
    if (params.responseSchema) cfg.responseSchema = params.responseSchema;
    if (includeTools && params.tools && params.tools.length > 0) {
      cfg.tools = params.tools;
    }
    if (model === PRIMARY_MODEL && params.thinkingLevel) {
      cfg.thinkingConfig = { thinkingLevel: params.thinkingLevel };
    }
    return cfg;
  };

  let searchUnavailable = !isSearchGroundingAvailable();
  const hasSearchTool = Boolean(
    params.tools?.some((t) => Object.prototype.hasOwnProperty.call(t, 'googleSearch'))
  );

  const callModel = async (model: string, includeTools: boolean) => {
    const nonSearchTools = params.tools?.filter(
      (t) => !Object.prototype.hasOwnProperty.call(t, 'googleSearch')
    );
    const config =
      includeTools && !searchUnavailable
        ? buildConfig(model, true)
        : {
            ...buildConfig(model, false),
            ...(nonSearchTools && nonSearchTools.length > 0 ? { tools: nonSearchTools } : {}),
          };
    return await withTimeout(
      ai.models.generateContent({
        model,
        contents: params.contents,
        config,
      }),
      model === PRIMARY_MODEL ? PRIMARY_TIMEOUT_MS : 25000,
      model
    );
  };

  const candidateModels =
    startModel === PRIMARY_MODEL
      ? [PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL, FALLBACK_MODEL]
      : Date.now() < primaryModelCooldownUntil
        ? [FALLBACK_MODEL, FALLBACK_MODEL, FALLBACK_MODEL, FALLBACK_MODEL]
        : [FALLBACK_MODEL, PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (let idx = 0; idx < candidateModels.length; idx++) {
    const model = candidateModels[idx];
    if (options?.isAborted?.()) {
      throw new Error('Request aborted');
    }

    try {
      const response = await callModel(model, !searchUnavailable);
      return { response, modelUsed: model, searchUnavailable };
    } catch (err) {
      lastError = err;
      if (options?.isAborted?.() || isAuthOrInvalidError(err)) {
        throw err;
      }

      if (hasSearchTool && !searchUnavailable && isQuotaError(err)) {
        searchUnavailable = true;
        searchGroundingCooldownUntil = Date.now() + 300_000;
        options?.onFallback?.(
          'Google Search grounding quota unavailable on current key — switching to analytical synthesis'
        );
        try {
          const response = await callModel(model, false);
          return { response, modelUsed: model, searchUnavailable };
        } catch (innerErr) {
          lastError = innerErr;
          if (!isTransientOrTimeout(innerErr) && !isQuotaError(innerErr)) {
            throw innerErr;
          }
        }
      } else if (!isTransientOrTimeout(err) && !isQuotaError(err)) {
        throw err;
      }

      if (model === PRIMARY_MODEL) {
        primaryModelCooldownUntil = isDailyQuotaError(lastError)
          ? Date.now() + 3_600_000
          : Date.now() + 180_000;
      }

      if (idx < candidateModels.length - 1) {
        const nextModel = candidateModels[idx + 1];
        const parsedWait = isQuotaError(lastError) ? parseRetryDelayMs(lastError) : null;
        const waitMs =
          nextModel !== model
            ? 300
            : parsedWait ?? (isQuotaError(lastError) ? 8000 : idx === 0 ? 1500 : 3000);

        if (nextModel !== model) {
          options?.onFallback?.(`Switching to ${nextModel} due to upstream demand`);
        } else {
          options?.onFallback?.(
            `Rate limit / upstream busy — retrying ${nextModel} in ${(waitMs / 1000).toFixed(0)}s`
          );
        }
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }

  throw lastError;
}

async function streamWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    thinkingLevel?: ThinkingLevel;
  },
  options?: {
    preferredModel?: string;
    isAborted?: () => boolean;
    onFallback?: (reason: string) => void;
  }
) {
  if (options?.isAborted?.()) {
    throw new Error('Request aborted');
  }

  const startModel = getPreferredStartModel(options?.preferredModel);

  const openStream = (model: string) =>
    withTimeout(
      ai.models.generateContentStream({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          ...(model === PRIMARY_MODEL && params.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: params.thinkingLevel } }
            : {}),
        },
      }),
      model === PRIMARY_MODEL ? PRIMARY_TIMEOUT_MS : 25000,
      model
    );

  try {
    return await openStream(startModel);
  } catch (err) {
    if (options?.isAborted?.() || isAuthOrInvalidError(err)) {
      throw err;
    }
    if (startModel === PRIMARY_MODEL && isTransientOrTimeout(err)) {
      primaryModelCooldownUntil = Date.now() + 120_000;
    }
    const nextModel =
      startModel === PRIMARY_MODEL
        ? FALLBACK_MODEL
        : Date.now() < primaryModelCooldownUntil
          ? FALLBACK_MODEL
          : PRIMARY_MODEL;
    options?.onFallback?.(`Pacing synthesis stream with ${nextModel}`);
    try {
      await new Promise((r) => setTimeout(r, isQuotaError(err) ? 6000 : 1500));
      return await openStream(nextModel);
    } catch (fallbackErr) {
      if (isQuotaError(fallbackErr) || isTransientOrTimeout(fallbackErr)) {
        await new Promise((r) => setTimeout(r, 5000));
        return await openStream(FALLBACK_MODEL);
      }
      throw fallbackErr;
    }
  }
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

function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'web-source';
  }
}

class SourceRegistry {
  private byUrl = new Map<string, SourceCitation>();
  private ordered: SourceCitation[] = [];

  addFromGrounding(
    chunks: Array<{ web?: { uri?: string; title?: string } }> | undefined,
    trackTitle?: string
  ): SourceCitation[] {
    if (!chunks || !Array.isArray(chunks)) return [];
    const addedForCall: SourceCitation[] = [];

    for (const chunk of chunks) {
      const uri = chunk.web?.uri?.trim();
      if (!uri) continue;

      const existing = this.byUrl.get(uri);
      if (existing) {
        if (!addedForCall.some((s) => s.id === existing.id)) {
          addedForCall.push(existing);
        }
        continue;
      }

      const citation: SourceCitation = {
        id: this.ordered.length + 1,
        title: chunk.web?.title?.trim() || extractDomain(uri),
        url: uri,
        domain: extractDomain(uri),
        trackTitle,
      };
      this.byUrl.set(uri, citation);
      this.ordered.push(citation);
      addedForCall.push(citation);
    }

    return addedForCall;
  }

  all(): SourceCitation[] {
    return [...this.ordered];
  }
}

function formatNow(): string {
  return new Date().toISOString();
}

function buildPlanSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      reportTitle: {
        type: Type.STRING,
        description: 'Crisp editorial title for the final research report.',
      },
      objective: {
        type: Type.STRING,
        description: 'Clear one-sentence core research objective.',
      },
      executiveFocus: {
        type: Type.STRING,
        description: 'Target decision-maker framing and analytical scope.',
      },
      tracks: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            angle: { type: Type.STRING },
            searchQueries: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            rationale: { type: Type.STRING },
          },
          required: ['id', 'title', 'angle', 'searchQueries', 'rationale'],
        },
      },
    },
    required: ['reportTitle', 'objective', 'executiveFocus', 'tracks'],
  };
}

function buildCriticSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      coverageSummary: {
        type: Type.STRING,
        description: 'Overall evaluation of evidence strength and completeness.',
      },
      consensusPoints: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      identifiedGaps: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      verificationQuery: {
        type: Type.STRING,
        description:
          'A targeted web search query to verify an open claim or fill the most important gap, or empty string if coverage is sufficient.',
      },
    },
    required: [
      'coverageSummary',
      'consensusPoints',
      'identifiedGaps',
      'verificationQuery',
    ],
  };
}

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

function collectProjectFiles(rootDir: string): Array<{ relPath: string; content: Buffer }> {
  const excludedTopDirs = new Set(['node_modules', 'dist', '.git', '.aistudio']);
  const excludedFiles = new Set(['.env', '.env.local', 'firebase-applet-config.json']);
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
        if (!excludedFiles.has(entry.name) && !entry.name.endsWith('.zip')) {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: formatNow() });
  });

  app.get('/api/project-zip', (_req: Request, res: Response) => {
    try {
      const files = collectProjectFiles(__dirname);
      const zipBuffer = buildZipArchive(files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="meridian-research-project.zip"'
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  });

  app.post('/api/research/stream', async (req: Request, res: Response) => {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const focus = typeof req.body?.focus === 'string' ? req.body.focus.trim() : '';
    const depthInput = req.body?.depth as ResearchDepth | undefined;
    const depth: ResearchDepth =
      depthInput === 'brief' || depthInput === 'deep' ? depthInput : 'standard';

    const seedUrls: string[] = Array.isArray(req.body?.seedUrls)
      ? req.body.seedUrls
          .filter((u: unknown): u is string => typeof u === 'string')
          .map((u: string) => u.trim())
          .filter((u: string) => /^https?:\/\//i.test(u))
          .slice(0, 5)
      : [];

    if (rawQuery.length < 3) {
      res.status(400).json({ error: 'Please enter a research topic of at least 3 characters.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let aborted = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        aborted = true;
      }
    });

    const keepAliveTimer = setInterval(() => {
      if (!aborted && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 8000);

    const sendEvent = (event: string, data: unknown) => {
      if (aborted || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const emitStatus = (agent: AgentRole, status: AgentStatus) => {
      sendEvent('agent_status', { agent, status });
    };

    const emitLog = (
      agent: AgentRole,
      agentLabel: string,
      message: string,
      detail?: string
    ) => {
      sendEvent('log', {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: formatNow(),
        agent,
        agentLabel,
        message,
        detail,
      });
    };

    const startedAt = Date.now();
    const registry = new SourceRegistry();
    let searchGroundingDisabled = !isSearchGroundingAvailable();
    let preferredModel: string = getPreferredStartModel();

    try {
      const ai = getAiClient();
      const trackCount = depth === 'brief' ? 2 : depth === 'deep' ? 4 : 3;

      // ------------------------------------------------------------------
      // STAGE 1: Lead Strategist (Planner Agent)
      // ------------------------------------------------------------------
      emitStatus('strategist', 'running');
      emitLog(
        'strategist',
        'Lead Strategist',
        `Decomposing research question into ${trackCount} specialized investigation tracks`,
        focus ? `Focus framing: ${focus}` : undefined
      );

      const planPrompt = [
        `You are the Lead Research Strategist in a multi-agent research system.`,
        `User Research Topic: "${rawQuery}"`,
        focus ? `Target Audience / Analytical Focus: "${focus}"` : '',
        seedUrls.length > 0 ? `User Provided Reference URLs: ${seedUrls.join(', ')}` : '',
        `Research Depth: ${depth.toUpperCase()} (design exactly ${trackCount} distinct, non-overlapping research tracks).`,
        `For each track, provide a crisp title, an analytical angle, 2-3 concrete web search queries, and why this track matters.`,
      ]
        .filter(Boolean)
        .join('\n');

      const { response: planResponse, modelUsed: planModel } = await generateWithFallback(
        ai,
        {
          contents: planPrompt,
          systemInstruction:
            'Design rigorous, non-overlapping research plans for parallel autonomous web researchers. Always return valid JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: buildPlanSchema(),
          thinkingLevel: ThinkingLevel.LOW,
        },
        {
          preferredModel,
          isAborted: () => aborted,
          onFallback: (reason) => emitLog('strategist', 'Lead Strategist', reason),
        }
      );
      preferredModel = planModel;

      if (aborted) return;

      const parsedPlan = safeJsonParse<Partial<ResearchPlan>>(
        planResponse.text ?? '{}',
        {}
      );
      const plan: ResearchPlan = {
        reportTitle: parsedPlan.reportTitle || rawQuery,
        objective: parsedPlan.objective || rawQuery,
        executiveFocus: parsedPlan.executiveFocus || focus || 'Comprehensive executive synthesis',
        tracks:
          Array.isArray(parsedPlan.tracks) && parsedPlan.tracks.length > 0
            ? parsedPlan.tracks.slice(0, trackCount).map((t, idx) => ({
                id: t.id || `track-${idx + 1}`,
                title: t.title || `Investigation Track ${idx + 1}`,
                angle: t.angle || '',
                searchQueries: Array.isArray(t.searchQueries)
                  ? t.searchQueries.slice(0, 3)
                  : [rawQuery],
                rationale: t.rationale || '',
              }))
            : Array.from({ length: trackCount }).map((_, idx) => ({
                id: `track-${idx + 1}`,
                title: `Investigation Track ${idx + 1}`,
                angle: rawQuery,
                searchQueries: [rawQuery],
                rationale: 'Core thematic investigation',
              })),
      };

      sendEvent('plan', plan);
      emitStatus('strategist', 'completed');
      emitLog(
        'strategist',
        'Lead Strategist',
        `Research blueprint approved: "${plan.reportTitle}"`,
        `${plan.tracks.length} parallel tracks queued`
      );

      // ------------------------------------------------------------------
      // STAGE 2: Field Researchers (Google Search Grounded)
      // ------------------------------------------------------------------
      emitStatus('researcher', 'running');
      emitLog(
        'researcher',
        'Field Researchers',
        `Dispatching ${plan.tracks.length} investigation agents`
      );

      const runTrack = async (track: ResearchPlan['tracks'][number], index: number): Promise<TrackFinding> => {
        if (aborted) {
          return {
            trackId: track.id,
            trackTitle: track.title,
            summary: '',
            keyFacts: [],
            searchQueriesUsed: [],
            sources: [],
          };
        }

        emitLog(
          'researcher',
          `Researcher 0${index + 1}`,
          `Investigating: ${track.title}`,
          track.searchQueries.join(' · ')
        );

        const includeSeedUrls = index === 0 && seedUrls.length > 0;
        const tools: Array<Record<string, unknown>> = [];
        if (!searchGroundingDisabled && isSearchGroundingAvailable()) {
          tools.push({ googleSearch: {} });
        }
        if (includeSeedUrls) {
          tools.push({ urlContext: {} });
        }

        const researchPrompt = [
          `Research Objective: ${plan.objective}`,
          `Your Assigned Track: ${track.title}`,
          `Analytical Angle: ${track.angle}`,
          `Focus Queries: ${track.searchQueries.join('; ')}`,
          includeSeedUrls
            ? `Examine and incorporate relevant facts from these user-provided URLs: ${seedUrls.join(', ')}`
            : '',
          `Instructions:`,
          `1. Gather verifiable facts, quantitative figures, dates, and primary viewpoints.`,
          `2. Write a structured analytical brief with:`,
          `   - A concise synthesis paragraph (3-5 sentences).`,
          `   - 4 to 6 crisp, evidence-backed bullet points starting with "- " containing concrete data, benchmarks, or named entities.`,
          `   - Note any disagreements or caveats across sources.`,
        ]
          .filter(Boolean)
          .join('\n');

        let searchNoticeLogged = false;
        const { response, modelUsed, searchUnavailable } = await generateWithFallback(
          ai,
          {
            contents: researchPrompt,
            systemInstruction:
              'You are a meticulous investigative researcher. Rely strictly on verifiable facts, concrete mechanisms, dates, and quantitative evidence.',
            tools: tools.length > 0 ? tools : undefined,
            thinkingLevel: ThinkingLevel.LOW,
          },
          {
            preferredModel,
            isAborted: () => aborted,
            onFallback: (reason) => {
              if (!searchNoticeLogged) {
                searchNoticeLogged = true;
                emitLog('researcher', `Researcher 0${index + 1}`, reason);
              }
            },
          }
        );
        preferredModel = modelUsed;

        if (searchUnavailable) {
          searchGroundingDisabled = true;
        }

        const rawText = (response.text ?? '').trim();
        const groundingMeta = response.candidates?.[0]?.groundingMetadata;
        const chunks = groundingMeta?.groundingChunks as
          | Array<{ web?: { uri?: string; title?: string } }>
          | undefined;
        const queriesUsed = Array.isArray(groundingMeta?.webSearchQueries)
          ? (groundingMeta.webSearchQueries as string[])
          : track.searchQueries;

        const trackSources = registry.addFromGrounding(chunks, track.title);

        const lines = rawText.split('\n').map((l) => l.trim());
        const bullets = lines
          .filter((l) => l.startsWith('- ') || l.startsWith('* '))
          .map((l) => l.replace(/^[-*]\s+/, '').trim())
          .slice(0, 6);
        const summaryLines = lines.filter(
          (l) => l.length > 0 && !l.startsWith('- ') && !l.startsWith('* ') && !l.startsWith('#')
        );

        const finding: TrackFinding = {
          trackId: track.id,
          trackTitle: track.title,
          summary: summaryLines.slice(0, 3).join(' ') || rawText.slice(0, 500),
          keyFacts: bullets.length > 0 ? bullets : [rawText.slice(0, 300)],
          searchQueriesUsed: queriesUsed,
          sources: trackSources,
        };

        if (!aborted) {
          sendEvent('finding', { finding, allSources: registry.all() });
          emitLog(
            'researcher',
            `Researcher 0${index + 1}`,
            `Completed "${track.title}"`,
            trackSources.length > 0
              ? `${trackSources.length} web sources indexed`
              : 'Analytical brief compiled'
          );
        }

        return finding;
      };

      // Run Track 1 first to probe search grounding availability, then run remaining tracks cleanly
      const findings: TrackFinding[] = [];
      if (plan.tracks.length > 0) {
        findings.push(await runTrack(plan.tracks[0], 0));
      }
      if (plan.tracks.length > 1 && !aborted) {
        const rest = await Promise.all(
          plan.tracks.slice(1).map((track, idx) => runTrack(track, idx + 1))
        );
        findings.push(...rest);
      }

      if (aborted) return;
      emitStatus('researcher', 'completed');

      // ------------------------------------------------------------------
      // STAGE 3: Verification & Gap Critic Agent
      // ------------------------------------------------------------------
      emitStatus('critic', 'running');
      emitLog(
        'critic',
        'Verification Critic',
        'Auditing cross-track evidence for gaps, contradictions, and unverified claims'
      );

      const findingsDigest = findings
        .map(
          (f) =>
            `### Track: ${f.trackTitle}\nSummary: ${f.summary}\nKey Facts:\n${f.keyFacts
              .map((k) => `- ${k}`)
              .join('\n')}${
              f.sources.length > 0
                ? `\nSources (${f.sources.length}): ${f.sources
                    .map((s) => `[${s.id}] ${s.title} (${s.domain})`)
                    .join(', ')}`
                : ''
            }`
        )
        .join('\n\n');

      const { response: criticResponse, modelUsed: criticModel } = await generateWithFallback(
        ai,
        {
          contents: [
            `Original Research Question: "${rawQuery}"`,
            `Objective: ${plan.objective}`,
            `Collected Field Findings:\n${findingsDigest}`,
            `Critically evaluate coverage, list 3-4 consensus points, list 2-3 remaining gaps/caveats, and propose ONE targeted verification search query if a major claim or data gap needs corroboration (or "" if none needed).`,
          ].join('\n\n'),
          systemInstruction:
            'You are an adversarial research critic and fact-checker. Identify blind spots, temporal caveats, or missing comparative metrics. Return valid JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: buildCriticSchema(),
          thinkingLevel: ThinkingLevel.LOW,
        },
        {
          preferredModel,
          isAborted: () => aborted,
          onFallback: (reason) => emitLog('critic', 'Verification Critic', reason),
        }
      );
      preferredModel = criticModel;

      if (aborted) return;

      const parsedCritic = safeJsonParse<{
        coverageSummary?: string;
        consensusPoints?: string[];
        identifiedGaps?: string[];
        verificationQuery?: string;
      }>(criticResponse.text ?? '{}', {});

      const verificationQuery = parsedCritic.verificationQuery?.trim() || null;
      const critic: CriticAssessment = {
        coverageSummary:
          parsedCritic.coverageSummary || 'Evidence gathered across primary investigation tracks.',
        consensusPoints: Array.isArray(parsedCritic.consensusPoints)
          ? parsedCritic.consensusPoints
          : [],
        identifiedGaps: Array.isArray(parsedCritic.identifiedGaps)
          ? parsedCritic.identifiedGaps
          : [],
        verificationQuery,
      };

      if (depth !== 'brief' && verificationQuery) {
        emitLog(
          'critic',
          'Verification Critic',
          'Running autonomous supplemental verification pass',
          verificationQuery
        );

        const { response: verifyResponse } = await generateWithFallback(
          ai,
          {
            contents: `Verify and gather specific evidence for: "${verificationQuery}" in the context of "${rawQuery}". Provide concise, factual findings with numbers and dates where available.`,
            tools: !searchGroundingDisabled ? [{ googleSearch: {} }] : undefined,
            thinkingLevel: ThinkingLevel.LOW,
          },
          { preferredModel, isAborted: () => aborted }
        );

        const verifyChunks = verifyResponse.candidates?.[0]?.groundingMetadata?.groundingChunks as
          | Array<{ web?: { uri?: string; title?: string } }>
          | undefined;
        const verifySources = registry.addFromGrounding(verifyChunks, 'Critic Verification');
        critic.verificationFinding = (verifyResponse.text ?? '').trim();
        critic.verificationSources = verifySources;
      }

      if (aborted) return;
      sendEvent('critic', { critic, allSources: registry.all() });
      emitStatus('critic', 'completed');
      emitLog(
        'critic',
        'Verification Critic',
        'Audit complete — ready for final synthesis',
        registry.all().length > 0
          ? `${registry.all().length} total verified sources available`
          : 'Cross-track audit verified'
      );

      // ------------------------------------------------------------------
      // STAGE 4: Principal Editor Agent (Streaming Synthesis)
      // ------------------------------------------------------------------
      emitStatus('editor', 'running');
      emitLog(
        'editor',
        'Principal Editor',
        'Synthesizing final research dossier',
        `Formatting ${depth} executive report`
      );

      const allSources = registry.all();
      const hasGroundedSources = allSources.length > 0;
      const sourceCatalog = hasGroundedSources
        ? allSources.map((s) => `[${s.id}] ${s.title} — ${s.url}`).join('\n')
        : 'No external web URLs were indexed for this run.';

      const editorWordGuidance =
        depth === 'brief'
          ? 'Target approximately 700-1,000 words. Be crisp, dense, and executive.'
          : depth === 'deep'
            ? 'Target approximately 1,600-2,200 words. Provide deep analytical rigor, nuanced trade-offs, and detailed comparative tables.'
            : 'Target approximately 1,100-1,500 words. Balance depth with clear executive scannability.';

      const citationInstruction = hasGroundedSources
        ? '6. Do NOT append a References/Sources list at the bottom—the UI renders an interactive citation ledger directly from the source registry. Cite claims inline using bracketed numbers like [1] or [2, 4] matching ONLY IDs from the Available Numbered Sources list.'
        : '6. Do NOT invent or output bracketed numeric citations like [1] or [2], and do NOT fabricate URLs or a References section at the bottom.';

      const editorPrompt = [
        `# Synthesis Task`,
        `Write an authoritative, publication-grade research report titled: "${plan.reportTitle}"`,
        `Original Prompt: "${rawQuery}"`,
        focus ? `Target Focus: ${focus}` : '',
        `${editorWordGuidance}`,
        ``,
        `## Grounded Evidence by Track`,
        findings
          .map(
            (f) =>
              `### ${f.trackTitle}\n${f.summary}\nKey Findings:\n${f.keyFacts
                .map((k) => `- ${k}`)
                .join('\n')}${
                f.sources.length > 0
                  ? `\nTrack Sources: ${f.sources.map((s) => `[${s.id}]`).join(' ')}`
                  : ''
              }`
          )
          .join('\n\n'),
        ``,
        `## Critic Audit & Verification`,
        `Coverage: ${critic.coverageSummary}`,
        `Consensus Points: ${critic.consensusPoints.join(' | ')}`,
        `Gaps & Caveats: ${critic.identifiedGaps.join(' | ')}`,
        critic.verificationFinding
          ? `Supplemental Verification (${critic.verificationQuery}): ${critic.verificationFinding}`
          : '',
        ``,
        `## Available Numbered Sources`,
        sourceCatalog,
        ``,
        `## Required Report Structure (Clean GitHub-Flavored Markdown)`,
        `1. Start directly with "## Executive Summary" (do not repeat the H1 title, as the UI displays the title header above the prose).`,
        `2. Include well-structured thematic "##" sections covering each core dimension of the research.`,
        `3. Include at least one clean Markdown comparison table summarizing key dimensions, metrics, or trade-offs.`,
        `4. Include "## Cross-Verification & Caveats" addressing contradictions, uncertainty, and data limitations identified by the critic.`,
        `5. End with "## Strategic Outlook & Recommendations" with concrete, actionable takeaways.`,
        citationInstruction,
      ]
        .filter(Boolean)
        .join('\n');

      const editorSystemInstruction =
        'You are a Principal Research Editor at an institutional think tank. Write crisp, analytical, objective prose with zero fluff, zero meta-commentary about being an AI, and strict grounding in the supplied evidence.';

      let accumulatedReport = '';
      let streamCompleted = false;

      for (let streamAttempt = 1; streamAttempt <= 3 && !streamCompleted && !aborted; streamAttempt++) {
        const promptForAttempt =
          accumulatedReport.length === 0
            ? editorPrompt
            : `${editorPrompt}\n\n## Partial Draft Already Output (Continue seamlessly from the exact point where the text stopped without repeating earlier headings)\n${accumulatedReport.slice(-1200)}`;

        try {
          const streamResult = await streamWithFallback(
            ai,
            {
              contents: promptForAttempt,
              systemInstruction: editorSystemInstruction,
              thinkingLevel: ThinkingLevel.MEDIUM,
            },
            {
              preferredModel,
              isAborted: () => aborted,
              onFallback: (reason) => emitLog('editor', 'Principal Editor', reason),
            }
          );

          for await (const chunk of streamResult) {
            if (aborted) break;
            const delta = chunk.text;
            if (delta) {
              accumulatedReport += delta;
              sendEvent('report_chunk', { delta });
            }
          }
          streamCompleted = true;
        } catch (streamErr) {
          if (aborted || isAuthOrInvalidError(streamErr)) {
            throw streamErr;
          }
          if (streamAttempt === 3 || (!isTransientOrTimeout(streamErr) && !isQuotaError(streamErr))) {
            throw streamErr;
          }
          emitLog(
            'editor',
            'Principal Editor',
            `Stream interrupted by upstream demand — resuming synthesis (attempt ${streamAttempt + 1})`
          );
          await new Promise((r) => setTimeout(r, 2000));
        }
      }

      if (aborted) return;

      const durationMs = Date.now() - startedAt;
      emitStatus('editor', 'completed');
      emitLog(
        'editor',
        'Principal Editor',
        `Dossier finalized in ${(durationMs / 1000).toFixed(1)}s`,
        hasGroundedSources
          ? `${allSources.length} verified citations linked`
          : 'Synthesized executive dossier complete'
      );
      sendEvent('done', {
        durationMs,
        sources: allSources,
      });
      res.end();
    } catch (error) {
      const msg = getErrorMessage(error);
      emitLog('editor', 'Pipeline', 'Research pipeline halted', msg);
      sendEvent('pipeline_error', { error: msg });
      res.end();
    } finally {
      clearInterval(keepAliveTimer);
    }
  });

  app.post('/api/research/followup', async (req: Request, res: Response) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const reportTitle =
        typeof req.body?.reportTitle === 'string' ? req.body.reportTitle.trim() : 'Research Report';
      const reportMarkdown =
        typeof req.body?.reportMarkdown === 'string' ? req.body.reportMarkdown : '';
      const existingSources = Array.isArray(req.body?.sources)
        ? (req.body.sources as SourceCitation[])
        : [];

      if (question.length < 2) {
        res.status(400).json({ error: 'Please provide a follow-up question.' });
        return;
      }

      const ai = getAiClient();
      const { response } = await generateWithFallback(ai, {
        contents: [
          `Report Title: ${reportTitle}`,
          `Report Content:\n${reportMarkdown.slice(0, 14000)}`,
          existingSources.length > 0
            ? `Existing Citations:\n${existingSources
                .map((s) => `[${s.id}] ${s.title} (${s.url})`)
                .join('\n')}`
            : '',
          `User Follow-Up Question: "${question}"`,
          `Answer clearly and concisely based on the dossier above. Keep the response focused (2-4 paragraphs or crisp bullets).`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        tools: [{ googleSearch: {} }],
        thinkingLevel: ThinkingLevel.LOW,
      });

      const registry = new SourceRegistry();
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks as
        | Array<{ web?: { uri?: string; title?: string } }>
        | undefined;
      const newSources = registry.addFromGrounding(chunks, 'Follow-up Search');

      res.json({
        answer: (response.text ?? '').trim(),
        sources: newSources,
      });
    } catch (error) {
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Research server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
