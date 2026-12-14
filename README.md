# 🔬 Meridian Research

### AI-Powered Multi-Agent Research & Intelligence Platform

<div align="center">

**Turn complex questions into structured, evidence-backed research reports.**

Built with React, TypeScript, Node.js, Express, and Google Gemini.

</div>

---

## ✨ Overview

**Meridian Research** is an AI-powered research platform that breaks a complex research question into focused investigation tracks, gathers web-grounded evidence, audits findings for gaps and caveats, and synthesizes the results into a structured research dossier.

Instead of relying on a single AI response, Meridian uses a four-stage agentic workflow. Each stage has a defined responsibility, while the interface exposes the research plan, track findings, verification results, source links, and live execution status.

## 🚀 Key Features

- **Four-stage AI research pipeline** — Strategist, Field Researchers, Verification Critic, and Principal Editor work through a coordinated workflow.
- **Configurable research depth** — Choose Brief, Standard, or Deep Dive investigations.
- **Web-grounded research** — Uses Google Search grounding through the Gemini API when available.
- **Reference URL context** — Add up to five URLs to provide starting material for an investigation.
- **Evidence review** — The critic identifies consensus points, gaps, contradictions, and caveats; Standard and Deep Dive runs can perform an additional verification search.
- **Cited research reports** — Generates structured Markdown reports with inline numbered citations linked to a source ledger when grounding sources are returned.
- **Live pipeline visibility** — Follow agent status, execution logs, research tracks, and streamed report generation.
- **Follow-up investigation** — Ask additional questions using the generated dossier as context.
- **Research archive** — Reopen or delete saved dossiers from the archive.
- **Export options** — Copy or download reports as Markdown and use the browser print dialog to save or print a report as PDF.
- **Starter research briefs** — Load example prompts covering energy, enterprise AI, policy, and biotech topics.

## 🧠 How the Multi-Agent Workflow Works

| Stage | Agent | What it does |
|---|---|---|
| 01 | 🧭 **Lead Strategist** | Interprets the research question and creates focused, non-overlapping investigation tracks. |
| 02 | 🔎 **Field Researchers** | Investigate the tracks, gather findings, and collect source information using Google Search grounding. |
| 03 | 🛡️ **Verification Critic** | Reviews the collected evidence, summarizes areas of agreement, and identifies gaps or caveats. Standard and Deep Dive runs may perform a supplemental verification search. |
| 04 | ✍️ **Principal Editor** | Synthesizes the findings into a structured research report with comparisons, caveats, and source-linked citations. |

### Investigation Depth

| Mode | Research tracks | Intended use |
|---|---:|---|
| **Brief** | 2 | A focused overview. |
| **Standard** | 3 | A balanced investigation with verification when needed. |
| **Deep Dive** | 4 | A broader investigation with additional analytical detail and verification when needed. |

## 🛠️ Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS 4, Vite |
| Backend | Node.js, Express |
| AI Integration | Google Gemini API via `@google/genai` |
| Web Research | Gemini Google Search grounding and URL context |
| UI and Rendering | Lucide React, Motion, React Markdown, Remark GFM |
| Local Persistence | Browser `localStorage` |

## 🏗️ Project Structure

```text
meridian-research/
├── src/
│   ├── components/
│   │   ├── TopBar.tsx
│   │   ├── Sidebar.tsx
│   │   ├── ResearchLaunchpad.tsx
│   │   ├── AgentPipelinePanel.tsx
│   │   ├── ArchiveAndMethodology.tsx
│   │   └── ReportReader.tsx
│   ├── data/
│   │   └── presets.ts
│   ├── types/
│   │   └── research.ts
│   ├── utils/
│   │   └── storage.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── server.ts
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── .env.example
```

## ⚙️ Getting Started

### Prerequisites

- Node.js and npm
- A Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/<your-repository>.git
cd <your-repository>
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Your Environment

Create a `.env` file in the project root using the example file:

```bash
cp .env.example .env
```

Open `.env` and add your Gemini API key:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

**Important:** Keep your API key private. Do not commit `.env` or expose the key in frontend code.

### 4. Start the Application

```bash
npm run dev
```

Open **http://localhost:3000** in your browser.

## 📖 Using Meridian Research

1. Enter a research question or thesis in the workspace.
2. Optionally specify an analytical focus or target audience.
3. Select **Brief**, **Standard**, or **Deep Dive** research depth.
4. Optionally attach up to five reference URLs.
5. Start the research and follow the agent pipeline as it runs.
6. Review the research blueprint, track findings, verification audit, final report, and available source links.
7. Ask follow-up questions or copy, download, and print the report.

## 📜 Available API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check. |
| `GET` | `/api/project-zip` | Downloads a ZIP archive of the project files. |
| `POST` | `/api/research/stream` | Starts a research run and streams pipeline events and report content. |
| `POST` | `/api/research/followup` | Answers a follow-up question using the existing dossier and web search. |

## 🧪 Useful Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the Express server with the Vite development middleware. |
| `npm run build` | Builds the frontend using Vite. |
| `npm run preview` | Runs Vite's frontend preview server. |
| `npm run lint` | Runs the TypeScript compiler without emitting files. |
| `npm run clean` | Removes the generated `dist` directory and `server.js` file. |

## 💾 Data & Research Notes

- Saved research dossiers are stored in the browser's **localStorage**, not in a remote database.
- The application keeps up to **30** dossiers in the local archive for the current browser profile.
- Source citations are collected from Gemini grounding metadata. A report may have no external source links when grounding is unavailable or returns no sources.
- Google Search grounding can be affected by API availability and quota limits. The server includes fallback handling, so a run may continue with analytical synthesis without grounded web sources.
- Follow-up answers and newly returned sources are associated with the relevant saved dossier in the browser.

## 🔐 Environment Variables

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Required. API key used for Gemini requests. |
| `PORT` | Optional. Server port; defaults to `3000`. |
| `APP_URL` | Included in the example environment file for hosted environments. |

## 🗺️ Future Improvements

Potential areas for future development include:

- User authentication and personalized research workspaces.
- Shared cloud storage for research dossiers.
- Configurable AI model selection.
- Collaborative research workspaces.

## 🤝 Contributing

Contributions, ideas, and suggestions are welcome.

To propose a change:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Commit your changes (`git commit -m "Add your feature"`).
4. Push the branch and open a Pull Request.

## 📄 License

No license file is currently included in this repository. Add a `LICENSE` file before distributing the project under specific reuse permissions.

---

<div align="center">

### 🔬 Meridian Research

**Research Smarter. Discover Deeper. Think Beyond.**

*Built with AI, powered by collaboration, designed for intelligent discovery.*

</div>
:::
