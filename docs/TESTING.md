# How to Test Surgeon

Follow these steps to get Surgeon running end-to-end.

## Prerequisites

1. **Elastic Cloud** (easiest)
   - Sign up: https://cloud.elastic.co/registration
   - Create a deployment (or use a trial)
   - Agent Builder must be enabled (included in newer deployments)

2. **Node.js 18+**
   ```bash
   node --version   # should be v18 or higher
   ```

3. **Connection details**
   - In Elastic Cloud → your deployment → **Open Kibana**
   - Go to **Management** → **Stack Management** → **API Keys**
   - Create an API key with `manage_agent_builder` and cluster `all` permissions
   - Note your Kibana URL (e.g. `https://xxx.kb.us-central1.gcp.cloud.es.io`)
   - Note your Elasticsearch URL (e.g. `https://xxx.es.us-central1.gcp.cloud.es.io`)

---

## Step 1: Configure environment

```bash
cd "/Users/kabir/CI Agent"
cp .env.example .env
```

Edit `.env`:

```bash
# Elasticsearch (for indexes + ingestion)
ES_URL=https://YOUR-DEPLOYMENT.es.us-central1.gcp.cloud.es.io

# Kibana (for Agent Builder deploy)
KIBANA_URL=https://YOUR-DEPLOYMENT.kb.us-central1.gcp.cloud.es.io

# Same API key for both (with manage_agent_builder + cluster access)
ELASTIC_API_KEY=YOUR_API_KEY
```

---

## Step 2: Install dependencies

```bash
npm install
```

---

## Step 3: Create indexes

```bash
./scripts/setup-indexes.sh
```

If that fails (e.g. index template permissions), use the simpler script:

```bash
chmod +x scripts/setup-indexes-simple.sh
./scripts/setup-indexes-simple.sh
```

If you see curl errors (e.g. "could not resolve host"), the ES URL may be wrong. Run manually to debug:

```bash
curl -X PUT "$ES_URL/ci_runs" \
  -H "Content-Type: application/json" \
  -H "Authorization: ApiKey $ELASTIC_API_KEY" \
  -d '{
    "mappings": {
      "properties": {
        "run_id": {"type": "keyword"},
        "job_id": {"type": "keyword"},
        "status": {"type": "keyword"},
        "branch": {"type": "keyword"},
        "commit_sha": {"type": "keyword"},
        "runner": {"type": "keyword"},
        "started_at": {"type": "date"},
        "failure_reason": {"type": "keyword"},
        "changed_files": {"type": "keyword"},
        "changed_packages": {"type": "keyword"}
      }
    }
  }'
```

Repeat for `ci_logs` and `repo_knowledge` if needed (or use the full index JSON from `elasticsearch/indexes/`).

---

## Step 4: Load sample data

```bash
npm run ingest:sample
```

You should see: `Indexed 3 runs`, `Indexed 2 log chunks`, `Indexed 2 knowledge docs`.

Verify in Kibana: **Analytics** → **Discover** → create data view for `ci_runs`, `ci_logs`, `repo_knowledge`.

---

## Step 5: Deploy Surgeon to Kibana

```bash
npm run deploy
```

This creates the custom tools and the Surgeon agent via the Kibana API. You should see:
```
Created tool: surgeon.search_ci_logs
Created tool: surgeon.search_similar_failures
...
Created agent: surgeon
```

---

## Step 6: Test the agent

1. Open Kibana → **Agents** (in the sidebar; enable from **Management** → **Stack Management** → **Kibana** → **Features** if needed)
2. Select **Surgeon** from the agent list
3. In the chat, try:

   **"Investigate the failed build for job build-42 on main. What's going on?"**

   The agent should:
   - Search `ci_logs` for build-42
   - Find similar failures
   - Run ES|QL analytics (failure spike, runner correlation)
   - Return a diagnosis with evidence

4. Other test prompts:
   - "What similar failures have we seen?"
   - "Which files are most often changed when this error occurs?"

---

## Troubleshooting

### "Agent Builder" not in Kibana
- Ensure your Elastic Cloud deployment includes Agent Builder (generally available in 8.14+)
- Check **Stack Management** → **Kibana** → **Features** for Agent Builder

### "401 Unauthorized" or "403 Forbidden"
- Regenerate the API key with `manage_agent_builder` and cluster `all`
- Confirm `KIBANA_URL` and `ES_URL` match your deployment

### Tools fail with "index not found"
- Re-run `./scripts/setup-indexes.sh` and `npm run ingest:sample`
- In Discover, confirm `ci_runs`, `ci_logs`, `repo_knowledge` exist and have documents

### ES|QL tools return empty
- The sample data uses `failure_reason: "AssertionError: expected 200 got 401"`
- When testing failure_spike or runner_correlation, the agent must pass that exact string (or a substring) as `error_signature`

### MCP (GitHub/Slack) not working
- MCP tools are optional for basic testing
- To add them: start `npm run mcp:start`, configure an MCP connector in Kibana, and bulk-import the MCP tools. See `mcp-server/README.md`

---

## Minimal test (no Elastic Cloud)

If you don’t have Elastic Cloud yet:

1. Run Elasticsearch + Kibana locally (e.g. Docker):
   ```bash
   docker run -d -p 9200:9200 -p 5601:5601 docker.elastic.co/elasticsearch/elasticsearch:8.14.0
   ```
2. Set `.env`:
   ```
   ES_URL=http://localhost:9200
   KIBANA_URL=http://localhost:5601
   ```
3. Use basic auth or a generated API key and follow steps 2–6 above.

Note: Agent Builder may require an Elastic Cloud or enterprise setup; check the [Elastic Agent Builder docs](https://www.elastic.co/docs/solutions/search/elastic-agent-builder) for your version.
