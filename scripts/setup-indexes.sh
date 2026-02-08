#!/usr/bin/env bash
# Create Surgeon Elasticsearch indexes
# Requires: ES_URL and ELASTIC_API_KEY (or .env)

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
INDEXES_DIR="$PROJECT_ROOT/elasticsearch/indexes"

if [ -f "$PROJECT_ROOT/.env" ]; then
  set -a
  source "$PROJECT_ROOT/.env"
  set +a
fi

ES_URL="${ES_URL:-http://localhost:9200}"

CURL_OPTS=(-s -X PUT -H "Content-Type: application/json")
[ -n "$ELASTIC_API_KEY" ] && CURL_OPTS+=(-H "Authorization: ApiKey $ELASTIC_API_KEY")

echo "Using Elasticsearch at $ES_URL"

for f in "$INDEXES_DIR"/*.json; do
  name=$(basename "$f" .json)
  echo "Creating index template for $name..."
  curl "${CURL_OPTS[@]}" "$ES_URL/_index_template/surgeon-$name" -d @"$f" || true
done

# Create actual indices
for name in ci_runs ci_logs repo_knowledge; do
  echo "Creating index $name..."
  curl "${CURL_OPTS[@]}" "$ES_URL/$name" -d '{}' || true
done

echo "Done. Run npm run ingest:sample to load sample data."
