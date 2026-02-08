# Surgeon — CI-Failure Agent for Elastic Agent Builder

**Turn a failed CI run into an evidence-backed diagnosis and a ready PR—with verification.**

Surgeon is a context-driven AI agent that ships fix PRs when CI fails. It combines **hybrid retrieval**, **ES|QL analytics**, **workflow tools**, and **MCP integration** to demonstrate the full power of Elastic Agent Builder.

## The Problem

CI failures waste hours because evidence is scattered across:
- Raw logs and stack traces
- Flaky test patterns
- Recent commits and dependency changes
- Prior incident postmortems

## The Solution

Surgeon turns a failed run into:
1. **Evidence-backed diagnosis** — similar incidents, error signatures, correlated changes
2. **A ready PR** — with the fix and verification
3. **Slack notification** — with the evidence report

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           TRIGGERS                                       │
│  CI webhook (failed job)  │  /build-surgeon comment on PR/issue          │
└─────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    ELASTIC AGENT BUILDER                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │   Search    │  │   ES|QL     │  │  Workflow   │  │    MCP      │    │
│  │   Tools     │  │   Tools     │  │   Tools     │  │   Tools     │    │
│  │ (hybrid)    │  │ (analytics) │  │ (bisect,   │  │ (GitHub,    │    │
│  │             │  │             │  │  rerun)     │  │  Slack)     │    │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘    │
└─────────────────────────────────────────────────────────────────────────┘
                                      │
        ┌─────────────────────────────┼─────────────────────────────┐
        ▼                             ▼                             ▼
┌───────────────┐           ┌───────────────┐           ┌───────────────┐
│   ci_runs     │           │   ci_logs     │           │ repo_knowledge │
│ status, runner│           │ error_sig,    │           │ docs, runbooks │
│ commit, dur   │           │ raw logs      │           │ postmortems    │
└───────────────┘           └───────────────┘           └───────────────┘
```

## Quick Start

> **Want to test it?** See **[docs/TESTING.md](docs/TESTING.md)** for a step-by-step guide.

### 1. Prerequisites

- Elastic Cloud deployment with Agent Builder enabled
- Kibana 8.x+ with `manage_agent_builder` privileges
- Node.js 18+ (for MCP server and ingestion scripts)

### 2. Create Indexes

```bash
# Create Elasticsearch indexes with mappings
./scripts/setup-indexes.sh
```

### 3. Load Sample Data

```bash
npm install
npm run ingest:sample
```

### 4. Deploy Tools and Agent

```bash
# Set your Kibana URL and API key
export KIBANA_URL="https://your-deployment.kb.us-central1.gcp.cloud.es.io"
export ELASTIC_API_KEY="your-api-key"

npm run deploy
```

### 5. Start MCP Server (for GitHub/Slack)

```bash
npm run mcp:start
# Configure MCP connector in Kibana to point to this server
```

### 6. Demo the Agent

In Kibana: **Agents** → **Surgeon** → Chat

Example prompts:
- "Investigate the failed build on main branch, run abc123"
- "What similar failures have we seen this week?"
- "Diagnose and open a fix PR for the latest CI failure"

## Project Structure

```
.
├── README.md
├── package.json
├── docs/
│   ├── ARCHITECTURE.md
│   └── DEMO_FLOW.md          # 3-minute demo script
├── elasticsearch/
│   └── indexes/
│       ├── ci_runs.json
│       ├── ci_logs.json
│       └── repo_knowledge.json
├── kibana/
│   ├── tools/                # Custom tool definitions (API payloads)
│   │   ├── search-ci-logs.json
│   │   ├── search-similar-failures.json
│   │   ├── esql-failure-spike.json
│   │   ├── esql-correlated-changes.json
│   │   └── ...
│   ├── workflows/
│   │   ├── bisect-commits.yaml
│   │   └── rerun-flaky-subset.yaml
│   └── agent/
│       └── surgeon.json
├── mcp-server/               # MCP server for GitHub/Slack
│   ├── index.js
│   ├── package.json
│   └── tools/
│       ├── github.js
│       └── slack.js
└── scripts/
    ├── setup-indexes.sh
    ├── ingest-sample.js
    └── deploy-to-kibana.js
```

## Agent Builder Features Showcased

| Feature | How Surgeon Uses It |
|---------|---------------------|
| **Index Search (hybrid)** | Semantic + keyword search over ci_logs for similar failures |
| **ES|QL tools** | Parameterized analytics: failure spike by runner, top correlated changes |
| **Workflow tools** | Bisect commits, rerun flaky subset, check lockfile diffs |
| **MCP tools** | GitHub: create branch, push patch, open PR. Slack: post evidence report |
| **Multi-step reasoning** | Retrieve → Analyze → Plan → Act → Verify |

## Impact Metrics

| Metric | Before Surgeon | After Surgeon |
|--------|----------------|---------------|
| Median time to first diagnosis | ~45 min | ~3 min |
| Manual steps (log search, reruns, pattern checks) | 8–12 | 1 |
| Hypothesis accuracy (top-3 matches fix) | N/A | Target 85%+ |

## License

MIT
