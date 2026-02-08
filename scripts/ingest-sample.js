#!/usr/bin/env node
/**
 * Ingest sample CI runs, logs, and repo knowledge for Surgeon demo
 *
 * Requires: ES_URL, ELASTIC_API_KEY (or .env)
 */

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

async function loadEnv() {
  try {
    const dotenv = await import("dotenv");
    dotenv.config({ path: join(ROOT, ".env") });
  } catch (_) {}
}

async function es(method, path, body = null) {
  const base = process.env.ES_URL?.replace(/\/$/, "") || "http://localhost:9200";
  const url = `${base}${path}`;
  const headers = {
    "Content-Type": "application/json",
    ...(process.env.ELASTIC_API_KEY && {
      Authorization: `ApiKey ${process.env.ELASTIC_API_KEY}`,
    }),
  };
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`ES ${method} ${path}: ${res.status} ${text}`);
  }
  return res.headers.get("content-type")?.includes("json") ? res.json() : res.text();
}

const SAMPLE_RUNS = [
  {
    run_id: "run-001",
    job_id: "build-42",
    pipeline_id: "pipeline-main",
    status: "failed",
    branch: "main",
    commit_sha: "abc123def456",
    commit_message: "feat: add auth middleware",
    author: "dev@example.com",
    runner: "ubuntu-latest",
    runner_os: "linux",
    started_at: new Date().toISOString(),
    finished_at: new Date().toISOString(),
    duration_ms: 180000,
    pipeline_url: "https://github.com/acme/app/actions/runs/1",
    job_url: "https://github.com/acme/app/actions/runs/1/jobs/42",
    changed_files: ["src/auth/middleware.ts", "package.json"],
    changed_packages: ["jsonwebtoken"],
    error_summary: "AssertionError: expected 200 got 401",
    failure_reason: "AssertionError: expected 200 got 401",
  },
  {
    run_id: "run-002",
    job_id: "build-41",
    status: "failed",
    branch: "main",
    commit_sha: "bbb222",
    runner: "macos-14",
    started_at: new Date(Date.now() - 86400000).toISOString(),
    failure_reason: "AssertionError: expected 200 got 401",
    changed_files: ["src/auth/middleware.ts"],
  },
  {
    run_id: "run-003",
    job_id: "build-40",
    status: "passed",
    branch: "main",
    commit_sha: "ccc333",
    runner: "ubuntu-latest",
    started_at: new Date(Date.now() - 172800000).toISOString(),
  },
];

const SAMPLE_LOGS = [
  {
    log_id: "log-001",
    job_id: "build-42",
    run_id: "run-001",
    raw_log: "FAIL src/auth/middleware.test.ts\n  ● auth middleware › returns 200 for valid token\n    AssertionError: expected 200 got 401\n      at Object.<anonymous> (src/auth/middleware.test.ts:42:12)",
    error_signature: "AssertionError: expected 200 got 401",
    stack_trace: "at Object.<anonymous> (src/auth/middleware.test.ts:42:12)",
    log_level: "ERROR",
    timestamp: new Date().toISOString(),
    test_name: "auth middleware › returns 200 for valid token",
  },
  {
    log_id: "log-002",
    job_id: "build-42",
    run_id: "run-001",
    raw_log: "JWT verification failed: token expired",
    error_signature: "JWT verification failed",
    log_level: "WARN",
    timestamp: new Date().toISOString(),
  },
];

const SAMPLE_KNOWLEDGE = [
  {
    doc_id: "runbook-auth-fail",
    title: "Auth middleware 401 runbook",
    content: "When auth tests fail with 401, check: 1) JWT_SECRET env var is set in CI. 2) Token expiry in test fixtures. 3) Clock skew on macos runners.",
    doc_type: "runbook",
    tags: ["auth", "401", "ci"],
    updated_at: new Date().toISOString(),
  },
  {
    doc_id: "postmortem-2024-01",
    title: "Postmortem: Flaky auth tests Jan 2024",
    content: "Root cause: JWT test tokens had 1h expiry. macos-14 runners had clock drift. Fix: Use mock time in tests or longer-lived tokens.",
    doc_type: "postmortem",
    tags: ["auth", "flaky", "macos"],
    updated_at: new Date().toISOString(),
  },
];

async function main() {
  await loadEnv();

  console.log("Ingesting sample ci_runs...");
  for (const doc of SAMPLE_RUNS) {
    await es("POST", `/ci_runs/_doc`, doc);
  }
  console.log(`  Indexed ${SAMPLE_RUNS.length} runs`);

  console.log("Ingesting sample ci_logs...");
  for (const doc of SAMPLE_LOGS) {
    await es("POST", `/ci_logs/_doc`, doc);
  }
  console.log(`  Indexed ${SAMPLE_LOGS.length} log chunks`);

  console.log("Ingesting sample repo_knowledge...");
  for (const doc of SAMPLE_KNOWLEDGE) {
    await es("POST", `/repo_knowledge/_doc`, doc);
  }
  console.log(`  Indexed ${SAMPLE_KNOWLEDGE.length} knowledge docs`);

  await es("POST", "/_refresh?index=ci_runs,ci_logs,repo_knowledge");
  console.log("Done. You can now chat with Surgeon about job build-42.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
