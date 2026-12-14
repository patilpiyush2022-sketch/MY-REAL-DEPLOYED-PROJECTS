import type { ResearchDossier } from '../types/research';

const STORAGE_KEY = 'meridian_research_dossiers_v1';

export function loadDossiers(): ResearchDossier[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDossiers(dossiers: ResearchDossier[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dossiers.slice(0, 30)));
  } catch {
    // Ignore quota errors cleanly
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

export function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function buildExportMarkdown(dossier: ResearchDossier): string {
  const title = dossier.plan?.reportTitle || dossier.query;
  const dateStr = new Date(dossier.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const sourcesBlock =
    dossier.sources.length > 0
      ? `\n\n## Verified Sources\n\n${dossier.sources
          .map((s) => `${s.id}. [${s.title}](${s.url}) (${s.domain})`)
          .join('\n')}`
      : '';

  return `# ${title}\n\n**Research Query:** ${dossier.query}  \n**Depth:** ${dossier.depth} · **Generated:** ${dateStr} · **Sources:** ${dossier.sources.length}\n\n---\n\n${dossier.reportMarkdown}${sourcesBlock}\n`;
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
