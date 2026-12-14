import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import type {
  AgentRole,
  AgentStatus,
  AgentStatusMap,
  ResearchDossier,
} from '../types/research';
import { formatTime } from '../utils/storage';

interface AgentPipelinePanelProps {
  dossier: ResearchDossier;
  agentStatuses: AgentStatusMap;
}

const STAGE_META: Array<{
  role: AgentRole;
  index: string;
  title: string;
  subtitle: string;
}> = [
  {
    role: 'strategist',
    index: '01.',
    title: 'Lead Strategist',
    subtitle: 'Decomposes thesis into research tracks',
  },
  {
    role: 'researcher',
    index: '02.',
    title: 'Field Researchers',
    subtitle: 'Parallel live web-grounded search',
  },
  {
    role: 'critic',
    index: '03.',
    title: 'Verification Critic',
    subtitle: 'Audits gaps & corroborates claims',
  },
  {
    role: 'editor',
    index: '04.',
    title: 'Principal Editor',
    subtitle: 'Synthesizes cited executive report',
  },
];

function StatusIndicator({ status }: { status: AgentStatus }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Complete</span>
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Active</span>
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
        <AlertCircle className="w-3.5 h-3.5" />
        <span>Halted</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
      <Circle className="w-3.5 h-3.5" />
      <span>Queued</span>
    </span>
  );
}

export const AgentPipelinePanel: React.FC<AgentPipelinePanelProps> = ({
  dossier,
  agentStatuses,
}) => {
  return (
    <div className="space-y-8">
      {/* 4-Stage Pipeline Bar */}
      <section aria-label="Agent pipeline stages">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {STAGE_META.map((stage) => {
            const status = agentStatuses[stage.role];
            const isActive = status === 'running';
            return (
              <div
                key={stage.role}
                className={`p-4 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-blue-50/40 border-blue-300'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stage.index}
                  </span>
                  <StatusIndicator status={status} />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{stage.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
                  {stage.subtitle}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage 1 Output: Strategist Blueprint */}
      {dossier.plan && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                01. Research Blueprint
              </h2>
              <p className="mt-1 text-sm text-slate-600">{dossier.plan.objective}</p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {dossier.plan.tracks.length} parallel tracks
            </span>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {dossier.plan.tracks.map((track, idx) => (
              <div key={track.id} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Track 0{idx + 1}: {track.title}
                  </h3>
                  <span className="text-xs text-slate-500 shrink-0 tabular-nums">
                    {track.searchQueries.length} queries
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{track.angle}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slate-500">
                  {track.searchQueries.map((q) => (
                    <span key={q}>“{q}”</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Stage 2 Output: Parallel Field Researcher Findings */}
      {dossier.findings.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              02. Grounded Field Evidence
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {dossier.findings.length} tracks reported
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {dossier.findings.map((finding, idx) => (
              <article
                key={finding.trackId}
                className="bg-white border border-slate-200 rounded-xl p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Researcher 0{idx + 1} · {finding.trackTitle}
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {finding.sources.length} sources grounded
                  </span>
                </div>

                <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                  {finding.summary}
                </p>

                {finding.keyFacts.length > 0 && (
                  <ul className="mt-3 space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                    {finding.keyFacts.map((fact, fIdx) => (
                      <li key={fIdx} className="leading-relaxed">
                        {fact}
                      </li>
                    ))}
                  </ul>
                )}

                {finding.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-x-4 gap-y-1.5">
                    {finding.sources.map((src) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline tabular-nums"
                      >
                        <span className="font-mono">[{src.id}]</span>
                        <span className="max-w-[220px] truncate">{src.domain}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Stage 3 Output: Critic Audit */}
      {dossier.critic && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            03. Verification &amp; Gap Audit
          </h2>
          <p className="mt-3 text-sm text-slate-700 leading-relaxed">
            {dossier.critic.coverageSummary}
          </p>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Corroborated Consensus
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                {dossier.critic.consensusPoints.map((pt, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {pt}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Identified Gaps &amp; Caveats
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                {dossier.critic.identifiedGaps.map((gap, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {gap}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {dossier.critic.verificationFinding && (
            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-900 mb-1">
                Supplemental Verification Search ·{' '}
                <span className="font-mono font-normal text-slate-500">
                  {dossier.critic.verificationQuery}
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {dossier.critic.verificationFinding}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Execution Chronology */}
      {dossier.logs.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              Execution Chronology
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {dossier.logs.length} events
            </span>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {dossier.logs.map((entry) => (
              <div
                key={entry.id}
                className="py-2 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 text-xs"
              >
                <span className="font-mono text-slate-400 tabular-nums shrink-0">
                  {formatTime(entry.timestamp)}
                </span>
                <span className="font-semibold text-slate-800 w-36 shrink-0">
                  {entry.agentLabel}
                </span>
                <div className="flex-1 text-slate-700">
                  <span>{entry.message}</span>
                  {entry.detail && (
                    <span className="text-slate-400"> · {entry.detail}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
