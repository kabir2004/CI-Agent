# Surgeon — 3-Minute Demo Flow

**Goal:** Show a failing pipeline → agent pulls similar past failures + ES|QL analysis → opens a fix PR → green re-run + Slack update.

---

## Pre-Demo Setup (5 min)

1. **Elastic Cloud + Agent Builder**
   - Ensure indexes `ci_runs`, `ci_logs`, `repo_knowledge` exist and have sample data.
   - Run `npm run ingest:sample` if needed.
   - Run `npm run deploy` to create tools and Surgeon agent.

2. **MCP Server (optional for full demo)**
   - Start `npm run mcp:start`
   - Configure MCP connector in Kibana pointing to the Surgeon MCP server.
   - Set `GITHUB_TOKEN` and `SLACK_WEBHOOK_URL` in env for PR + Slack actions.

3. **Sample Failing Run**
   - Have at least one failed `ci_runs` record and corresponding `ci_logs` with an error signature.

---

## Demo Script (3 min)

### 0:00 — “We have a failed pipeline”

**Say:**  
> “Our main branch build failed. Normally we’d dig through logs, search for similar failures, and try a fix. Let’s have Surgeon do it.”

**Do:**  
Open Surgeon in Kibana → Agents → Surgeon → Chat.

**Type:**
> “Investigate the failed build for job `build-42` on main. What’s going on?”

---

### 0:30 — Retrieve context (Search tools)

**Watch:**  
Surgeon uses:

- `surgeon.search_ci_logs` → pulls logs, extracts error signature
- `surgeon.search_similar_failures` → finds past similar failures
- `surgeon.search_repo_knowledge` → checks runbooks

**Say:**  
> “Notice how it’s using hybrid search—both keyword and semantic—to find similar incidents instead of us manually grepping logs.”

---

### 1:00 — Analyze patterns (ES|QL tools)

**Watch:**  
Surgeon runs:

- `surgeon.failure_spike` → “Is this failure spiking today?”
- `surgeon.runner_correlation` → “Only on certain runners?”
- `surgeon.top_correlated_changes` → “Which files show up most in failing commits?”

**Say:**  
> “ES|QL gives us step-by-step analytics: spike detection, runner correlation, and top correlated changes. No ad-hoc SQL—it’s built for this kind of piped analysis.”

---

### 1:45 — Plan + act (MCP tools)

**Type:**
> “Open a fix PR with your diagnosis and ship it.”

**Watch:**  
Surgeon:

1. Forms a hypothesis from the evidence
2. Calls `github_create_branch`
3. (Assumes fix is applied or describes what to change)
4. Calls `github_create_pr` with evidence in the body
5. Calls `slack_post_evidence_report` to #ci-failures

**Say:**  
> “MCP tools let the agent talk to GitHub and Slack. The PR body includes the evidence report—similar incidents, ES|QL stats, and the hypothesis.”

---

### 2:30 — Verify + explain

**Watch:**  
Surgeon summarizes:

- Similar incidents found
- ES|QL findings (spike, runner correlation, top changes)
- Change hypothesis
- PR link and note that CI will re-run on the branch

**Say:**  
> “That’s the full loop: failed run → evidence-backed diagnosis → PR with verification. We’ve cut manual log searching, reruns, and pattern checks down to a single agent interaction.”

---

### 3:00 — End

**Say:**  
> “Surgeon showcases Elastic Agent Builder: hybrid retrieval, ES|QL analytics, workflow tools, and MCP integration—all in a real, measurable use case.”

---

## Backup Prompts (if something breaks)

- “What similar failures have we seen this week?”
- “Which files are most often changed when this error occurs?”
- “Is this failure only happening on macos runners?”
- “Summarize the evidence for job build-42 and suggest a fix.”

---

## Impact Metrics to Mention

| Metric                     | Before Surgeon | After Surgeon |
|----------------------------|----------------|---------------|
| Median time to diagnosis   | ~45 min        | ~3 min        |
| Manual steps (log search, reruns, pattern checks) | 8–12 | 1 |
| Hypothesis accuracy (top-3 matches fix) | N/A   | Target 85%+   |
