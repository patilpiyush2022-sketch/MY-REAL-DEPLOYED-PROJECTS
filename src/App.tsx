import { useEffect, useRef, useState } from 'react';
import {
  ArchiveView,
  MethodologyView,
} from './components/ArchiveAndMethodology';
import { ReportReader } from './components/ReportReader';
import { ResearchLaunchpad } from './components/ResearchLaunchpad';
import { Sidebar } from './components/Sidebar';
import { type AppSection, TopBar } from './components/TopBar';
import type {
  AgentEventLog,
  AgentRole,
  AgentStatus,
  AgentStatusMap,
  CriticAssessment,
  ResearchDepth,
  ResearchDossier,
  ResearchPlan,
  SourceCitation,
  TrackFinding,
} from './types/research';
import { loadDossiers, saveDossiers } from './utils/storage';

const INITIAL_STATUSES: AgentStatusMap = {
  strategist: 'idle',
  researcher: 'idle',
  critic: 'idle',
  editor: 'idle',
};

const COMPLETED_STATUSES: AgentStatusMap = {
  strategist: 'completed',
  researcher: 'completed',
  critic: 'completed',
  editor: 'completed',
};

export default function App() {
  const [dossiers, setDossiers] = useState<ResearchDossier[]>(() => loadDossiers());
  const [activeDossierId, setActiveDossierId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('workspace');
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [agentStatuses, setAgentStatuses] = useState<AgentStatusMap>(INITIAL_STATUSES);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    saveDossiers(dossiers);
  }, [dossiers]);

  const activeDossier =
    dossiers.find((d) => d.id === activeDossierId) ?? null;

  const isRunning = dossiers.some((d) => d.status === 'running');

  const updateDossier = (
    dossierId: string,
    updater: (prev: ResearchDossier) => ResearchDossier
  ) => {
    setDossiers((prev) =>
      prev.map((d) => (d.id === dossierId ? updater(d) : d))
    );
  };

  const markRunningAgentsAsError = () => {
    setAgentStatuses((prev) => ({
      strategist: prev.strategist === 'running' ? 'error' : prev.strategist,
      researcher: prev.researcher === 'running' ? 'error' : prev.researcher,
      critic: prev.critic === 'running' ? 'error' : prev.critic,
      editor: prev.editor === 'running' ? 'error' : prev.editor,
    }));
  };

  const handleStopRun = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    markRunningAgentsAsError();
    if (activeDossierId) {
      updateDossier(activeDossierId, (d) =>
        d.status === 'running'
          ? {
              ...d,
              status: 'error',
              errorMessage: 'Investigation stopped by user.',
            }
          : d
      );
    }
  };

  const handleStartResearch = async (payload: {
    query: string;
    focus: string;
    depth: ResearchDepth;
    seedUrls: string[];
  }) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const dossierId = `dossier-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newDossier: ResearchDossier = {
      id: dossierId,
      query: payload.query,
      focus: payload.focus,
      seedUrls: payload.seedUrls,
      depth: payload.depth,
      createdAt: new Date().toISOString(),
      durationMs: 0,
      plan: null,
      findings: [],
      critic: null,
      sources: [],
      reportMarkdown: '',
      logs: [],
      followUps: [],
      status: 'running',
    };

    setDossiers((prev) => [newDossier, ...prev]);
    setActiveDossierId(dossierId);
    setActiveSection('workspace');
    setAgentStatuses({ ...INITIAL_STATUSES, strategist: 'running' });

    try {
      const response = await fetch('/api/research/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(
          errBody.error || `Server returned ${response.status}`
        );
      }

      if (!response.body) {
        throw new Error('Streaming response unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const processEventBlock = (block: string) => {
        const lines = block.split(/\r?\n/);
        let eventName = 'message';
        const dataLines: string[] = [];

        for (const line of lines) {
          if (!line || line.startsWith(':')) continue;
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }

        if (dataLines.length === 0) return;
        const dataStr = dataLines.join('\n');
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(dataStr);
        } catch {
          return;
        }

        if (eventName === 'agent_status') {
          const agent = parsed.agent as AgentRole;
          const status = parsed.status as AgentStatus;
          setAgentStatuses((prev) => ({ ...prev, [agent]: status }));
        } else if (eventName === 'log') {
          const entry = parsed as unknown as AgentEventLog;
          updateDossier(dossierId, (d) => ({
            ...d,
            logs: [...d.logs, entry],
          }));
        } else if (eventName === 'plan') {
          const plan = parsed as unknown as ResearchPlan;
          updateDossier(dossierId, (d) => ({ ...d, plan }));
        } else if (eventName === 'finding') {
          const finding = parsed.finding as TrackFinding;
          const allSources = parsed.allSources as SourceCitation[];
          updateDossier(dossierId, (d) => ({
            ...d,
            findings: [...d.findings, finding],
            sources: allSources,
          }));
        } else if (eventName === 'critic') {
          const critic = parsed.critic as CriticAssessment;
          const allSources = parsed.allSources as SourceCitation[];
          updateDossier(dossierId, (d) => ({
            ...d,
            critic,
            sources: allSources,
          }));
        } else if (eventName === 'report_chunk') {
          const delta = typeof parsed.delta === 'string' ? parsed.delta : '';
          if (delta) {
            updateDossier(dossierId, (d) => ({
              ...d,
              reportMarkdown: d.reportMarkdown + delta,
            }));
          }
        } else if (eventName === 'done') {
          const durationMs = typeof parsed.durationMs === 'number' ? parsed.durationMs : 0;
          const sources = Array.isArray(parsed.sources)
            ? (parsed.sources as SourceCitation[])
            : [];
          setAgentStatuses(COMPLETED_STATUSES);
          updateDossier(dossierId, (d) => ({
            ...d,
            durationMs,
            sources: sources.length > 0 ? sources : d.sources,
            status: 'completed',
          }));
        } else if (eventName === 'pipeline_error') {
          const errorMsg =
            typeof parsed.error === 'string'
              ? parsed.error
              : 'An error occurred during the research pipeline.';
          markRunningAgentsAsError();
          updateDossier(dossierId, (d) => ({
            ...d,
            status: 'error',
            errorMessage: errorMsg,
          }));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          if (part.trim()) {
            processEventBlock(part);
          }
        }
      }

      if (buffer.trim()) {
        processEventBlock(buffer);
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        return;
      }
      const msg = error instanceof Error ? error.message : 'Failed to execute research stream.';
      markRunningAgentsAsError();
      updateDossier(dossierId, (d) => ({
        ...d,
        status: 'error',
        errorMessage: msg,
      }));
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleAskFollowUp = async (dossierId: string, question: string) => {
    const target = dossiers.find((d) => d.id === dossierId);
    if (!target) return;

    const response = await fetch('/api/research/followup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        reportTitle: target.plan?.reportTitle || target.query,
        reportMarkdown: target.reportMarkdown,
        sources: target.sources,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || 'Follow-up query failed.');
    }

    updateDossier(dossierId, (d) => ({
      ...d,
      followUps: [
        ...(d.followUps || []),
        {
          id: `fu-${Date.now()}`,
          question,
          answer: data.answer || '',
          sources: Array.isArray(data.sources) ? data.sources : [],
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  };

  const handleSelectDossier = (id: string) => {
    const found = dossiers.find((d) => d.id === id);
    if (!found) return;
    setActiveDossierId(id);
    setActiveSection('workspace');
    if (found.status === 'completed') {
      setAgentStatuses(COMPLETED_STATUSES);
    } else if (found.status === 'error') {
      setAgentStatuses({
        strategist: found.plan ? 'completed' : 'error',
        researcher: found.findings.length > 0 ? 'completed' : 'idle',
        critic: found.critic ? 'completed' : 'idle',
        editor: found.reportMarkdown ? 'completed' : 'error',
      });
    }
  };

  const handleDeleteDossier = (id: string) => {
    setDossiers((prev) => prev.filter((d) => d.id !== id));
    if (activeDossierId === id) {
      setActiveDossierId(null);
    }
  };

  const handleNewResearch = () => {
    if (isRunning) return;
    setActiveDossierId(null);
    setActiveSection('workspace');
    setAgentStatuses(INITIAL_STATUSES);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onNewResearch={handleNewResearch}
        onToggleSidebar={() => setIsSidebarOpenMobile((o) => !o)}
        isRunning={isRunning}
      />

      <div className="flex-1 flex min-h-0">
        <Sidebar
          dossiers={dossiers}
          activeDossierId={activeDossierId}
          onSelectDossier={handleSelectDossier}
          onDeleteDossier={handleDeleteDossier}
          isOpenMobile={isSidebarOpenMobile}
          onCloseMobile={() => setIsSidebarOpenMobile(false)}
        />

        <main className="flex-1 min-w-0 overflow-y-auto">
          {activeSection === 'archive' ? (
            <ArchiveView
              dossiers={dossiers}
              onOpenDossier={handleSelectDossier}
              onDeleteDossier={handleDeleteDossier}
              onNewResearch={handleNewResearch}
            />
          ) : activeSection === 'methodology' ? (
            <MethodologyView
              onBackToWorkspace={() => setActiveSection('workspace')}
            />
          ) : activeDossier ? (
            <ReportReader
              dossier={activeDossier}
              agentStatuses={agentStatuses}
              onStopRun={handleStopRun}
              onAskFollowUp={handleAskFollowUp}
            />
          ) : (
            <ResearchLaunchpad
              onStartResearch={handleStartResearch}
              isRunning={isRunning}
            />
          )}
        </main>
      </div>
    </div>
  );
}
