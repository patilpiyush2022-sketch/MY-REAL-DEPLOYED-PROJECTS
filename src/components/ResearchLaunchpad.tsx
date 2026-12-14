import React, { useState } from 'react';
import { ArrowRight, Link2, Plus, X } from 'lucide-react';
import { RESEARCH_PRESETS } from '../data/presets';
import type { ResearchDepth } from '../types/research';

interface ResearchLaunchpadProps {
  onStartResearch: (payload: {
    query: string;
    focus: string;
    depth: ResearchDepth;
    seedUrls: string[];
  }) => void;
  isRunning: boolean;
}

export const ResearchLaunchpad: React.FC<ResearchLaunchpadProps> = ({
  onStartResearch,
  isRunning,
}) => {
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState('');
  const [depth, setDepth] = useState<ResearchDepth>('standard');
  const [showUrls, setShowUrls] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [seedUrls, setSeedUrls] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setValidationError('Seed URLs must begin with http:// or https://');
      return;
    }
    if (seedUrls.includes(trimmed)) {
      setUrlInput('');
      return;
    }
    if (seedUrls.length >= 5) {
      setValidationError('You can attach up to 5 reference URLs per investigation.');
      return;
    }
    setValidationError(null);
    setSeedUrls((prev) => [...prev, trimmed]);
    setUrlInput('');
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = query.trim();
    if (cleaned.length < 3) {
      setValidationError('Enter a research question of at least 3 characters.');
      return;
    }
    setValidationError(null);
    onStartResearch({
      query: cleaned,
      focus: focus.trim(),
      depth,
      seedUrls,
    });
  };

  const applyPreset = (presetId: string) => {
    const found = RESEARCH_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setQuery(found.query);
    setFocus(found.focus);
    setDepth(found.depth);
    setValidationError(null);
  };

  const depthOptions: Array<{ id: ResearchDepth; label: string; detail: string }> = [
    { id: 'brief', label: 'Brief', detail: '2 tracks' },
    { id: 'standard', label: 'Standard', detail: '3 tracks + verify' },
    { id: 'deep', label: 'Deep Dive', detail: '4 tracks + verify' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 lg:py-14">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
          Autonomous Multi-Agent Research
        </h1>
        <p className="mt-3 text-base text-slate-600 max-w-2xl leading-relaxed">
          Enter an investigative question below. A Lead Strategist decomposes your brief into
          parallel web-grounded research tracks, a Verification Critic audits evidence gaps, and a
          Principal Editor synthesizes a cited dossier.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div>
          <label
            htmlFor="research-query"
            className="block text-sm font-semibold text-slate-900 mb-2"
          >
            Research Question or Thesis
          </label>
          <textarea
            id="research-query"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleSubmit();
              }
            }}
            rows={4}
            placeholder="e.g., Evaluate the economics, grid integration constraints, and commercial readiness of sodium-ion battery storage compared to LFP systems through 2028."
            className="w-full px-4 py-3 text-base text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors resize-y"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="research-focus"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Analytical Focus or Audience (optional)
            </label>
            <input
              id="research-focus"
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="e.g., Institutional infrastructure investors, technical risks"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Investigation Depth
            </span>
            <div
              role="group"
              aria-label="Investigation depth"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
            >
              {depthOptions.map((opt) => {
                const active = depth === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDepth(opt.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {depthOptions.find((d) => d.id === depth)?.detail} · live Google Search grounding
            </p>
          </div>
        </div>

        {/* Optional Reference URLs */}
        <div className="pt-1">
          {!showUrls && seedUrls.length === 0 ? (
            <button
              type="button"
              onClick={() => setShowUrls(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Attach primary reference URLs (optional)</span>
            </button>
          ) : (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="seed-url-input" className="text-xs font-semibold text-slate-700">
                  Reference URLs for Direct Context Reading (max 5)
                </label>
                {seedUrls.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setShowUrls(false)}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Hide
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  id="seed-url-input"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddUrl();
                    }
                  }}
                  placeholder="https://example.com/primary-paper-or-report"
                  className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={handleAddUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add URL</span>
                </button>
              </div>
              {seedUrls.length > 0 && (
                <ul className="space-y-1.5">
                  {seedUrls.map((url) => (
                    <li
                      key={url}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono text-slate-700"
                    >
                      <span className="truncate">{url}</span>
                      <button
                        type="button"
                        onClick={() => setSeedUrls((prev) => prev.filter((u) => u !== url))}
                        aria-label={`Remove ${url}`}
                        className="text-slate-400 hover:text-red-600 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {validationError && (
          <div
            role="alert"
            className="px-3.5 py-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
          >
            {validationError}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs text-slate-500">
            Press <kbd className="font-mono px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-700">Ctrl</kbd> +{' '}
            <kbd className="font-mono px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-700">Enter</kbd> to launch
          </span>

          <button
            type="submit"
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <span>Start Research</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>

      {/* Preset Brief Templates */}
      <section className="mt-10">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-900">Starter Research Briefs</h2>
          <span className="text-xs text-slate-500">Click any brief to load into composer</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {RESEARCH_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                <span>{preset.category}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{preset.depth} depth</span>
              </div>
              <h3 className="text-base font-semibold text-slate-900 leading-snug">
                {preset.title}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                {preset.query}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
