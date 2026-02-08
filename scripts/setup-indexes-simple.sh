#!/usr/bin/env bash
# Simple index creation (no templates) - use if setup-indexes.sh fails
set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

[ -f "$PROJECT_ROOT/.env" ] && set -a && source "$PROJECT_ROOT/.env" && set +a
ES_URL="${ES_URL:-http://localhost:9200}"
CURL_OPTS=(-s -X PUT -H "Content-Type: application/json")
[ -n "$ELASTIC_API_KEY" ] && CURL_OPTS+=(-H "Authorization: ApiKey $ELASTIC_API_KEY")

echo "Creating indexes at $ES_URL..."

curl "${CURL_OPTS[@]}" "$ES_URL/ci_runs" -d '{
  "mappings": {
    "properties": {
      "run_id": {"type": "keyword"},
      "job_id": {"type": "keyword"},
      "status": {"type": "keyword"},
      "branch": {"type": "keyword"},
      "commit_sha": {"type": "keyword"},
      "commit_message": {"type": "text"},
      "runner": {"type": "keyword"},
      "started_at": {"type": "date"},
      "duration_ms": {"type": "long"},
      "changed_files": {"type": "keyword"},
      "changed_packages": {"type": "keyword"},
      "error_summary": {"type": "text"},
      "failure_reason": {"type": "keyword"}
    }
  }
}'
echo " ci_runs"

curl "${CURL_OPTS[@]}" "$ES_URL/ci_logs" -d '{
  "mappings": {
    "properties": {
      "log_id": {"type": "keyword"},
      "job_id": {"type": "keyword"},
      "run_id": {"type": "keyword"},
      "raw_log": {"type": "text"},
      "error_signature": {"type": "keyword"},
      "stack_trace": {"type": "text"},
      "log_level": {"type": "keyword"},
      "test_name": {"type": "keyword"},
      "timestamp": {"type": "date"}
    }
  }
}'
echo " ci_logs"

curl "${CURL_OPTS[@]}" "$ES_URL/repo_knowledge" -d '{
  "mappings": {
    "properties": {
      "doc_id": {"type": "keyword"},
      "title": {"type": "text"},
      "content": {"type": "text"},
      "doc_type": {"type": "keyword"},
      "tags": {"type": "keyword"},
      "updated_at": {"type": "date"}
    }
  }
}'
echo " repo_knowledge"

echo "Done. Run: npm run ingest:sample"
