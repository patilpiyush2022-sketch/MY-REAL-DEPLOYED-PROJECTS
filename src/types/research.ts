export type ResearchDepth = 'brief' | 'standard' | 'deep';

export type AgentRole = 'strategist' | 'researcher' | 'critic' | 'editor';

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface SourceCitation {
  id: number;
  title: string;
  url: string;
  domain: string;
  trackTitle?: string;
}

export interface ResearchTrackPlan {
  id: string;
  title: string;
  angle: string;
  searchQueries: string[];
  rationale: string;
}

export interface ResearchPlan {
  reportTitle: string;
  objective: string;
  executiveFocus: string;
  tracks: ResearchTrackPlan[];
}

export interface TrackFinding {
  trackId: string;
  trackTitle: string;
  summary: string;
  keyFacts: string[];
  searchQueriesUsed: string[];
  sources: SourceCitation[];
}

export interface CriticAssessment {
  coverageSummary: string;
  consensusPoints: string[];
  identifiedGaps: string[];
  verificationQuery: string | null;
  verificationFinding?: string;
  verificationSources?: SourceCitation[];
}

export interface AgentEventLog {
  id: string;
  timestamp: string;
  agent: AgentRole;
  agentLabel: string;
  message: string;
  detail?: string;
}

export interface FollowUpMessage {
  id: string;
  question: string;
  answer: string;
  sources: SourceCitation[];
  createdAt: string;
}

export interface ResearchDossier {
  id: string;
  query: string;
  focus: string;
  seedUrls: string[];
  depth: ResearchDepth;
  createdAt: string;
  durationMs: number;
  plan: ResearchPlan | null;
  findings: TrackFinding[];
  critic: CriticAssessment | null;
  sources: SourceCitation[];
  reportMarkdown: string;
  logs: AgentEventLog[];
  followUps: FollowUpMessage[];
  status: 'running' | 'completed' | 'error';
  errorMessage?: string;
}

export type AgentStatusMap = Record<AgentRole, AgentStatus>;
