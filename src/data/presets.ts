import type { ResearchDepth } from '../types/research';

export interface ResearchPreset {
  id: string;
  category: string;
  title: string;
  query: string;
  focus: string;
  depth: ResearchDepth;
}

export const RESEARCH_PRESETS: ResearchPreset[] = [
  {
    id: 'solid-state-batteries',
    category: 'Energy & Materials',
    title: 'Solid-State EV Battery Commercialization',
    query:
      'Analyze the current commercialization timeline, manufacturing bottlenecks, and cost parity outlook for solid-state lithium batteries in electric vehicles through 2030.',
    focus: 'Automotive OEM procurement, sulfide vs. oxide electrolytes, and pilot line yields',
    depth: 'standard',
  },
  {
    id: 'enterprise-ai-agents',
    category: 'Enterprise Software',
    title: 'Multi-Agent Systems in Production Workflows',
    query:
      'Evaluate reliability benchmarks, orchestration patterns, latency trade-offs, and failure modes of autonomous multi-agent AI systems in enterprise software.',
    focus: 'Engineering leadership evaluating tool-use verification, cost per task, and guardrails',
    depth: 'standard',
  },
  {
    id: 'eu-cbam-trade',
    category: 'Policy & Macro',
    title: 'EU Carbon Border Adjustment Mechanism Impact',
    query:
      'Assess the economic and supply-chain effects of the European Union Carbon Border Adjustment Mechanism (CBAM) on global steel, aluminum, and fertilizer exporters.',
    focus: 'Compliance reporting obligations, carbon pricing arbitrage, and trade partner responses',
    depth: 'brief',
  },
  {
    id: 'glp1-supply-chain',
    category: 'Biotech & Pharma',
    title: 'GLP-1 Peptide Manufacturing & Biosimilar Outlook',
    query:
      'Examine global peptide synthesis capacity constraints, oral small-molecule GLP-1 candidates, and patent expiration timelines shaping metabolic therapeutics.',
    focus: 'CDMO capital expenditure, cold-chain logistics, and Phase 3 clinical readouts',
    depth: 'deep',
  },
];
