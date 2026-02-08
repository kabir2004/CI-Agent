# Surgeon Architecture

## Multi-Step Flow

### 1. Trigger

- **CI webhook**: Pipeline sends failed job metadata (job_id, branch, commit, runner, logs URL)
- **Slash command**: `/build-surgeon` comment on GitHub PR or issue

### 2. Retrieve Context (Search Tools)

1. **Pull failing job's logs** — Index search over `ci_logs` by job_id
2. **Extract error signature** — Stack trace normalization (e.g., `AssertionError: expected X got Y`)
3. **Hybrid-search similar failures** — Semantic + BM25 over `ci_logs` using error signature + log chunk embeddings

### 3. Analyze Patterns (ES|QL Tools)

1. **Failure spike detection** — Is this failure spiking today vs last 7 days?
2. **Runner correlation** — Only on certain runners? (e.g., `ubuntu-latest` vs `macos-14`)
3. **Correlated changes** — Top changed files, packages, environments in failing commits
4. **Dependency bump check** — Failures after lockfile/package.json changes

### 4. Plan & Act (Workflow + MCP Tools)

1. **Workflow: Rerun flaky subset** — Trigger CI with only suspected tests
2. **Workflow: Bisect commits** — Narrow down which commit introduced the failure
3. **Workflow: Lockfile diff** — Compare package-lock.json across commits
4. **MCP: GitHub** — Create branch, apply patch, open PR
5. **MCP: Slack** — Post evidence report to #ci-failures

### 5. Verify & Explain

1. **Trigger CI on branch** — Via GitHub API or workflow
2. **Evidence report** — Structured output:
   - Similar incidents found (count, links)
   - ES|QL stats (spike, runner correlation, top changes)
   - Change hypothesis
   - Actions taken (PR link, Slack thread)

## Index Schemas

### ci_runs

| Field | Type | Description |
|-------|------|-------------|
| run_id | keyword | Unique run identifier |
| job_id | keyword | Job within pipeline |
| status | keyword | failed, passed, skipped |
| branch | keyword | main, feature/x, etc. |
| commit_sha | keyword | Git commit SHA |
| commit_message | text | First line of commit |
| runner | keyword | ubuntu-latest, macos-14, etc. |
| started_at | date | ISO 8601 |
| duration_ms | long | Job duration |
| pipeline_url | keyword | Link to run |
| changed_files | keyword[] | Files in commit |
| changed_packages | keyword[] | Package names from lockfile |

### ci_logs

| Field | Type | Description |
|-------|------|-------------|
| log_id | keyword | Unique log chunk ID |
| job_id | keyword | Links to ci_runs |
| raw_log | text | Raw log content |
| error_signature | keyword | Normalized error (AssertionError: ...) |
| stack_trace | text | Extracted stack trace |
| log_level | keyword | ERROR, WARN, etc. |
| timestamp | date | When logged |
| embedding | dense_vector | For semantic search (optional) |

### repo_knowledge

| Field | Type | Description |
|-------|------|-------------|
| doc_id | keyword | Unique doc ID |
| title | text | Doc title |
| content | text | Full content |
| doc_type | keyword | runbook, postmortem, docs |
| tags | keyword[] | Keywords |
| embedding | dense_vector | For hybrid retrieval |

## Tool Inventory

### Index Search Tools

- `surgeon.search_ci_logs` — Search ci_logs by natural language (error text, job context)
- `surgeon.search_similar_failures` — Hybrid search for semantically similar failures
- `surgeon.search_repo_knowledge` — Search runbooks and postmortems

### ES|QL Tools

- `surgeon.failure_spike` — Failure count by day, detect spike (params: error_sig, days)
- `surgeon.runner_correlation` — Failures by runner (params: error_sig, time_range)
- `surgeon.top_correlated_changes` — Most common changed files in failing commits
- `surgeon.recent_dependency_changes` — Lockfile/package changes in failing window

### Workflow Tools

- `surgeon.bisect_commits` — Bisect to find introducing commit
- `surgeon.rerun_flaky_subset` — Rerun only suspected tests
- `surgeon.check_lockfile_diff` — Diff lockfile between passing and failing commits

### MCP Tools

- `github.create_branch` — Create fix branch from base
- `github.push_patch` — Push patch to branch
- `github.create_pr` — Open PR with title, body, labels
- `slack.post_evidence_report` — Post report to channel

## Security Considerations

- API keys for Elastic, GitHub, Slack stored in Kibana secrets or env vars
- MCP server runs with least-privilege tokens
- PR creation restricted to specific repos
- Log data may contain secrets — redaction in ingestion pipeline
