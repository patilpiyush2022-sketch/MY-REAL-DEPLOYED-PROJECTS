import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Printer,
  Search,
  Send,
  Square,
} from 'lucide-react';
import type {
  AgentStatusMap,
  ResearchDossier,
  SourceCitation,
} from '../types/research';
import {
  buildExportMarkdown,
  downloadTextFile,
  formatShortDate,
} from '../utils/storage';
import { AgentPipelinePanel } from './AgentPipelinePanel';

type DossierTab = 'report' | 'pipeline' | 'sources';

interface ReportReaderProps {
  dossier: ResearchDossier;
  agentStatuses: AgentStatusMap;
  onStopRun: () => void;
  onAskFollowUp: (dossierId: string, question: string) => Promise<void>;
}

function linkifyCitations(markdown: string, sources: SourceCitation[]): string {
  if (!markdown || sources.length === 0) return markdown;
  const validIds = new Set(sources.map((s) => s.id));

  // Split by fenced code blocks so code examples like arr[1] are left untouched
  const segments = markdown.split(/(```[\s\S]*?```)/g);
  return segments
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment.replace(/\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g, (match, group: string) => {
        const nums = group
          .split(',')
          .map((part) => Number(part.trim()))
          .filter((n) => Number.isInteger(n) && validIds.has(n));
        if (nums.length === 0) return match;
        return nums.map((n) => `[[${n}]](#source-${n})`).join(' ');
      });
    })
    .join('');
}

export const ReportReader: React.FC<ReportReaderProps> = ({
  dossier,
  agentStatuses,
  onStopRun,
  onAskFollowUp,
}) => {
  const [activeTab, setActiveTab] = useState<DossierTab>('report');
  const [copied, setCopied] = useState(false);
  const [sourceFilter, setSourceFilter] = useState('');
  const [highlightedSourceId, setHighlightedSourceId] = useState<number | null>(null);
  const [followUpInput, setFollowUpInput] = useState('');
  const [isAskingFollowUp, setIsAskingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const title = dossier.plan?.reportTitle || dossier.query;
  const isRunning = dossier.status === 'running';
  const hasReportStarted = dossier.reportMarkdown.trim().length > 0;

  const formattedMarkdown = useMemo(
    () => linkifyCitations(dossier.reportMarkdown, dossier.sources),
    [dossier.reportMarkdown, dossier.sources]
  );

  const filteredSources = useMemo(() => {
    const q = sourceFilter.trim().toLowerCase();
    if (!q) return dossier.sources;
    return dossier.sources.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        (s.trackTitle || '').toLowerCase().includes(q)
    );
  }, [dossier.sources, sourceFilter]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildExportMarkdown(dossier));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadMarkdown = () => {
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
    downloadTextFile(`${slug || 'research-dossier'}.md`, buildExportMarkdown(dossier));
  };

  const handlePrint = () => {
    setActiveTab('report');
    window.setTimeout(() => window.print(), 100);
  };

  const handleCitationClick = (sourceId: number) => {
    setHighlightedSourceId(sourceId);
    setActiveTab('sources');
    window.setTimeout(() => {
      const el = document.getElementById(`source-row-${sourceId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = followUpInput.trim();
    if (q.length < 2 || isAskingFollowUp) return;
    setFollowUpError(null);
    setIsAskingFollowUp(true);
    try {
      await onAskFollowUp(dossier.id, q);
      setFollowUpInput('');
    } catch (err) {
      setFollowUpError(err instanceof Error ? err.message : 'Unable to complete follow-up.');
    } finally {
      setIsAskingFollowUp(false);
    }
  };

  const activeStageLabel =
    agentStatuses.strategist === 'running'
      ? 'Lead Strategist is decomposing research tracks'
      : agentStatuses.researcher === 'running'
        ? 'Parallel Field Researchers are gathering live web evidence'
        : agentStatuses.critic === 'running'
          ? 'Verification Critic is auditing cross-track gaps'
          : agentStatuses.editor === 'running'
            ? 'Principal Editor is synthesizing the final dossier'
            : 'Processing investigation';

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 lg:py-10 print-full">
      {/* Dossier Header */}
      <header className="pb-6 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums mb-2">
          <span className="capitalize">{dossier.depth} depth</span>
          <span aria-hidden="true">·</span>
          <span>{dossier.sources.length} verified sources</span>
          {dossier.durationMs > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{(dossier.durationMs / 1000).toFixed(1)}s runtime</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{formatShortDate(dossier.createdAt)}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
          {title}
        </h1>

        <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-3xl">
          {dossier.query}
        </p>

        {/* Sub-navigation tabs & export toolbar */}
        <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Dossier views"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'report'}
              onClick={() => setActiveTab('report')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'report'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Final Report
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pipeline'}
              onClick={() => setActiveTab('pipeline')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'pipeline'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Agent Pipeline &amp; Evidence
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sources'}
              onClick={() => setActiveTab('sources')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                activeTab === 'sources'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sources Ledger ({dossier.sources.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isRunning ? (
              <button
                type="button"
                onClick={onStopRun}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Run</span>
              </button>
            ) : (
              hasReportStarted && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / PDF</span>
                  </button>
                </>
              )
            )}
          </div>
        </div>
      </header>

      {/* Active Streaming Banner */}
      {isRunning && (
        <div className="no-print mt-6 px-4 py-3 bg-blue-50/60 border border-blue-200 rounded-xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Loader2 className="w-4 h-4 text-blue-700 animate-spin shrink-0" />
            <span className="text-sm font-medium text-slate-900">{activeStageLabel}</span>
          </div>
          <span className="text-xs text-slate-600 tabular-nums shrink-0">
            {dossier.sources.length} sources found
          </span>
        </div>
      )}

      {/* Error State */}
      {dossier.status === 'error' && dossier.errorMessage && (
        <div
          role="alert"
          className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-red-900">
              Research Pipeline Interrupted
            </h2>
            <p className="mt-1 text-sm text-red-800">{dossier.errorMessage}</p>
          </div>
        </div>
      )}

      {/* Tab Content */}
      <div className="mt-8">
        {activeTab === 'report' && (
          <div>
            {!hasReportStarted && isRunning ? (
              <AgentPipelinePanel dossier={dossier} agentStatuses={agentStatuses} />
            ) : hasReportStarted ? (
              <>
                <article className="bg-white border border-slate-200 rounded-xl px-6 py-8 sm:px-10 sm:py-10 print-full">
                  <div className="report-prose mx-auto">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: ({ href, children }) => {
                          if (href && href.startsWith('#source-')) {
                            const id = Number(href.replace('#source-', ''));
                            const src = dossier.sources.find((s) => s.id === id);
                            return (
                              <button
                                type="button"
                                onClick={() => handleCitationClick(id)}
                                title={src ? `${src.title} (${src.domain})` : `Source ${id}`}
                                className="inline font-mono text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline px-0.5 cursor-pointer align-baseline"
                              >
                                {children}
                              </button>
                            );
                          }
                          return (
                            <a href={href} target="_blank" rel="noopener noreferrer">
                              {children}
                            </a>
                          );
                        },
                      }}
                    >
                      {formattedMarkdown}
                    </ReactMarkdown>
                  </div>

                  {/* Inline Grounded Citations Summary at bottom of printed/exported report */}
                  {dossier.sources.length > 0 && (
                    <section className="mt-12 pt-8 border-t border-slate-200 max-w-[72ch] mx-auto">
                      <div className="flex items-baseline justify-between mb-4">
                        <h2 className="text-base font-semibold text-slate-900">
                          Grounded Citations ({dossier.sources.length})
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('sources')}
                          className="no-print text-xs font-medium text-blue-700 hover:underline"
                        >
                          Inspect full ledger
                        </button>
                      </div>
                      <ol className="space-y-2 text-sm text-slate-700">
                        {dossier.sources.map((src) => (
                          <li key={src.id} className="flex items-baseline gap-2.5">
                            <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                              [{src.id}]
                            </span>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-900 hover:text-blue-700 hover:underline break-words"
                            >
                              {src.title}
                            </a>
                            <span className="text-xs text-slate-400 shrink-0">
                              · {src.domain}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}
                </article>

                {/* Follow-Up Investigation Section */}
                {!isRunning && dossier.status === 'completed' && (
                  <section className="no-print mt-8 bg-white border border-slate-200 rounded-xl p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                      Follow-Up Investigation
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Ask a targeted question about this report or request fresh verification on a
                      specific claim.
                    </p>

                    {dossier.followUps && dossier.followUps.length > 0 && (
                      <div className="mt-5 space-y-5 divide-y divide-slate-100">
                        {dossier.followUps.map((item) => (
                          <div key={item.id} className="pt-4 first:pt-0">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {item.question}
                            </h3>
                            <div className="mt-2 report-prose text-sm">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {item.answer}
                              </ReactMarkdown>
                            </div>
                            {item.sources.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                                {item.sources.map((src) => (
                                  <a
                                    key={src.url}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                                  >
                                    <span>{src.domain}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleFollowUpSubmit} className="mt-5 flex gap-2">
                      <input
                        type="text"
                        value={followUpInput}
                        onChange={(e) => setFollowUpInput(e.target.value)}
                        placeholder="Ask a follow-up question grounded in this dossier..."
                        aria-label="Follow-up question"
                        className="flex-1 px-4 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                      />
                      <button
                        type="submit"
                        disabled={isAskingFollowUp || followUpInput.trim().length < 2}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                      >
                        {isAskingFollowUp ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>{isAskingFollowUp ? 'Investigating' : 'Ask Agent'}</span>
                      </button>
                    </form>

                    {followUpError && (
                      <p role="alert" className="mt-2 text-xs text-red-700">
                        {followUpError}
                      </p>
                    )}
                  </section>
                )}
              </>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                <p className="text-sm text-slate-600">
                  No synthesized report text was generated for this run. Inspect the Agent Pipeline
                  tab for trace details.
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'pipeline' && (
          <AgentPipelinePanel dossier={dossier} agentStatuses={agentStatuses} />
        )}

        {activeTab === 'sources' && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Verified Web Sources
                </h2>
                <p className="text-xs text-slate-500">
                  Direct grounding URLs collected across research and verification tracks
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  placeholder="Filter by title or domain..."
                  aria-label="Filter sources"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>
            </div>

            {filteredSources.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {dossier.sources.length === 0
                  ? 'Sources will appear here as Field Researchers execute grounded searches.'
                  : 'No sources match your filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4 w-16">Ref</th>
                      <th className="py-2.5 px-4">Source Title &amp; URL</th>
                      <th className="py-2.5 px-4">Domain</th>
                      <th className="py-2.5 px-4">Research Track</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSources.map((src) => {
                      const isHighlighted = highlightedSourceId === src.id;
                      return (
                        <tr
                          key={src.id}
                          id={`source-row-${src.id}`}
                          className={`transition-colors ${
                            isHighlighted ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums align-top">
                            [{src.id}]
                          </td>
                          <td className="py-3 px-4 align-top">
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-slate-900 hover:text-blue-700 hover:underline inline-flex items-start gap-1.5"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-1 text-slate-400" />
                            </a>
                            <div className="mt-0.5 text-xs font-mono text-slate-400 truncate max-w-md">
                              {src.url}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs font-mono text-slate-600 align-top whitespace-nowrap">
                            {src.domain}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 align-top">
                            {src.trackTitle || 'General'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
