import React from 'react';
import { Download, ExternalLink, Trash2 } from 'lucide-react';
import type { ResearchDossier } from '../types/research';
import { formatShortDate } from '../utils/storage';

interface ArchiveViewProps {
  dossiers: ResearchDossier[];
  onOpenDossier: (id: string) => void;
  onDeleteDossier: (id: string) => void;
  onNewResearch: () => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  dossiers,
  onOpenDossier,
  onDeleteDossier,
  onNewResearch,
}) => {
  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Research Archive
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            All locally stored dossiers, grounded source counts, and execution durations.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-slate-500 tabular-nums">
            {dossiers.length} {dossiers.length === 1 ? 'dossier' : 'dossiers'}
          </span>
          <a
            href="/api/project-zip"
            download="meridian-research-project.zip"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Project (.zip)</span>
          </a>
        </div>
      </div>

      {dossiers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="text-base font-semibold text-slate-900">No saved dossiers yet</h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Launch your first multi-agent investigation to generate a cited research report.
          </p>
          <button
            type="button"
            onClick={onNewResearch}
            className="mt-5 inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
          >
            Create First Dossier
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Report Title</th>
                  <th className="py-3 px-4">Depth</th>
                  <th className="py-3 px-4 text-right">Sources</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {dossiers.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 max-w-md">
                      <button
                        type="button"
                        onClick={() => onOpenDossier(d.id)}
                        className="text-left font-medium text-slate-900 hover:text-blue-700 transition-colors line-clamp-1"
                      >
                        {d.plan?.reportTitle || d.query}
                      </button>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{d.query}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700">{d.depth}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {d.sources.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {d.durationMs > 0 ? `${(d.durationMs / 1000).toFixed(1)}s` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-500">
                      {formatShortDate(d.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenDossier(d.id)}
                          aria-label={`Open ${d.plan?.reportTitle || d.query}`}
                          className="p-1.5 text-slate-500 hover:text-blue-700 rounded hover:bg-slate-100"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        {d.status !== 'running' && (
                          <button
                            type="button"
                            onClick={() => onDeleteDossier(d.id)}
                            aria-label={`Delete ${d.plan?.reportTitle || d.query}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const MethodologyView: React.FC<{ onBackToWorkspace: () => void }> = ({
  onBackToWorkspace,
}) => {
  const agents = [
    {
      num: '01.',
      name: 'Lead Strategist Agent',
      role: 'Decomposition & Query Planning',
      description:
        'Analyzes the user’s thesis, establishes an analytical scope, and structures 2 to 4 non-overlapping investigation tracks with targeted search directives using strict JSON schema outputs.',
    },
    {
      num: '02.',
      name: 'Parallel Field Researchers',
      role: 'Live Web Grounding & URL Context',
      description:
        'Dispatched concurrently across every research track. Each researcher executes live Google Search queries and reads any attached primary URLs, extracting quantitative data and indexing verified citations.',
    },
    {
      num: '03.',
      name: 'Verification & Gap Critic',
      role: 'Adversarial Evidence Auditing',
      description:
        'Audits cross-track findings for temporal caveats, contradictions, and unverified claims. On Standard and Deep Dive runs, autonomously executes a supplemental verification search to close the highest-priority evidence gap.',
    },
    {
      num: '04.',
      name: 'Principal Editor Agent',
      role: 'Structured Synthesis & Attribution',
      description:
        'Synthesizes verified track briefs, comparative tables, and critic caveats into an executive-grade Markdown report with inline numeric citations linked directly to the grounded source ledger.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 lg:py-14">
      <div className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
          Multi-Agent Research Architecture
        </h1>
        <p className="mt-3 text-base text-slate-600 max-w-2xl leading-relaxed">
          Meridian Research replaces single-pass prompting with a deterministic four-stage
          agentic pipeline built around live search grounding and adversarial verification.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {agents.map((agent) => (
          <div
            key={agent.num}
            className="bg-white border border-slate-200 rounded-xl p-6"
          >
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {agent.num}
              </span>
              <span className="text-xs text-slate-500">{agent.role}</span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900">{agent.name}</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {agent.description}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between">
        <p className="text-sm text-slate-600">
          Every report retains full trace logs and direct external links to grounded sources.
        </p>
        <button
          type="button"
          onClick={onBackToWorkspace}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          Return to Workspace
        </button>
      </div>
    </div>
  );
};
