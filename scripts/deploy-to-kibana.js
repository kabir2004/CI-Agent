#!/usr/bin/env node
/**
 * Deploy Surgeon tools and agent to Kibana Agent Builder
 *
 * Requires: KIBANA_URL, ELASTIC_API_KEY (or .env)
 *
 * Usage:
 *   KIBANA_URL=https://... ELASTIC_API_KEY=... node scripts/deploy-to-kibana.js
 */

import { readFileSync, readdirSync } from "fs";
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

async function api(method, path, body = null) {
  const base = process.env.KIBANA_URL?.replace(/\/$/, "") || "http://localhost:5601";
  const url = `${base}${path.startsWith("/") ? "" : "/"}${path}`;
  const headers = {
    "kbn-xsrf": "true",
    "Content-Type": "application/json",
    "x-elastic-internal-origin": "Kibana",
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
    throw new Error(`API ${method} ${path}: ${res.status} ${text}`);
  }
  return res.headers.get("content-type")?.includes("json") ? res.json() : res.text();
}

async function main() {
  await loadEnv();
  const space = process.env.KIBANA_SPACE || "";
  const prefix = space ? `/s/${space}` : "";

  console.log("Deploying Surgeon tools...");
  const toolsDir = join(ROOT, "kibana", "tools");
  const toolFiles = readdirSync(toolsDir).filter((f) => f.endsWith(".json"));
  for (const f of toolFiles) {
    const path = join(toolsDir, f);
    const spec = JSON.parse(readFileSync(path, "utf8"));
    // API expects: id, type, description, tags, configuration (do NOT send "name" - not in schema)
    const payload = {
      id: spec.id,
      type: spec.type,
      description: spec.description || "",
      tags: spec.tags || [],
      configuration: spec.configuration || {},
    };
    try {
      await api("POST", `${prefix}/api/agent_builder/tools`, payload);
      console.log("  Created tool:", spec.id);
    } catch (e) {
      if (e.message?.includes("409") || e.message?.includes("already exists")) {
        console.log("  Tool exists, skipping:", spec.id);
      } else {
        console.error("  FAILED tool:", spec.id);
        throw e;
      }
    }
  }

  console.log("Deploying Surgeon agent...");
  const agentPath = join(ROOT, "kibana", "agent", "surgeon.json");
  const agent = JSON.parse(readFileSync(agentPath, "utf8"));
  try {
    await api("POST", `${prefix}/api/agent_builder/agents`, agent);
    console.log("  Created agent:", agent.id);
  } catch (e) {
    if (e.message?.includes("409") || e.message?.includes("already exists")) {
      await api("PUT", `${prefix}/api/agent_builder/agents/${agent.id}`, agent);
      console.log("  Updated agent:", agent.id);
    } else throw e;
  }

  console.log("Done. Open Kibana → Agents → Surgeon to chat.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
