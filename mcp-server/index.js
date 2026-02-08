#!/usr/bin/env node
/**
 * Surgeon MCP Server
 * Exposes GitHub and Slack tools for the Surgeon CI-failure agent.
 * Configure in Kibana: Add MCP connector pointing to this server.
 *
 * Environment variables:
 *   GITHUB_TOKEN - GitHub API token (repo scope)
 *   SLACK_WEBHOOK_URL - Slack incoming webhook for #ci-failures
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const server = new Server(
  { name: "surgeon-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// ---------------------------------------------------------------------------
// GitHub Tools
// ---------------------------------------------------------------------------

server.setRequestHandler("tools/call", async (request) => {
  const { name, arguments: args } = request.params;
  // Tool implementations are in the switch below
  switch (name) {
    case "github_create_branch": {
      const { repo, branch_name, base_ref } = args || {};
      const token = process.env.GITHUB_TOKEN;
      if (!token) return { content: [{ type: "text", text: "GITHUB_TOKEN not configured" }] };
      try {
        const refRes = await fetch(`https://api.github.com/repos/${repo}/commits/${base_ref}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!refRes.ok) return { content: [{ type: "text", text: `Failed to resolve base ref: ${refRes.status}` }] };
        const commit = await refRes.json();
        const sha = commit.sha;
        const createRes = await fetch(`https://api.github.com/repos/${repo}/git/refs`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ref: `refs/heads/${branch_name}`, sha }),
        });
        if (!createRes.ok) {
          const err = await createRes.text();
          return { content: [{ type: "text", text: `Failed to create branch: ${err}` }] };
        }
        return { content: [{ type: "text", text: `Created branch ${branch_name} from ${base_ref} (${sha})` }] };
      } catch (e) {
        return { content: [{ type: "text", text: `Error: ${e.message}` }] };
      }
    }
    case "github_create_pr": {
      const { repo, title, head, base = "main", body, labels } = args || {};
      const token = process.env.GITHUB_TOKEN;
      if (!token) return { content: [{ type: "text", text: "GITHUB_TOKEN not configured" }] };
      try {
        const res = await fetch(`https://api.github.com/repos/${repo}/pulls`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title, head, base, body, ...(labels?.length && { labels }) }),
        });
        if (!res.ok) {
          const err = await res.text();
          return { content: [{ type: "text", text: `Failed to create PR: ${err}` }] };
        }
        const pr = await res.json();
        return { content: [{ type: "text", text: `Opened PR #${pr.number}: ${pr.html_url}` }] };
      } catch (e) {
        return { content: [{ type: "text", text: `Error: ${e.message}` }] };
      }
    }
    case "slack_post_evidence_report": {
      const { channel = "#ci-failures", job_id, branch, commit_sha, similar_incidents_count, hypothesis, actions_taken, esql_stats } = args || {};
      const webhook = process.env.SLACK_WEBHOOK_URL;
      if (!webhook) return { content: [{ type: "text", text: "SLACK_WEBHOOK_URL not configured" }] };
      const blocks = [
        { type: "header", text: { type: "plain_text", text: "🔧 Surgeon CI Evidence Report", emoji: true } },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*Job:* \`${job_id}\`` },
            { type: "mrkdwn", text: `*Branch:* ${branch}` },
            { type: "mrkdwn", text: `*Commit:* \`${commit_sha}\`` },
            ...(similar_incidents_count != null ? [{ type: "mrkdwn", text: `*Similar incidents:* ${similar_incidents_count}` }] : []),
          ],
        },
        { type: "section", text: { type: "mrkdwn", text: `*Hypothesis:* ${hypothesis}` } },
        { type: "section", text: { type: "mrkdwn", text: `*Actions taken:* ${actions_taken}` } },
        ...(esql_stats ? [{ type: "section", text: { type: "mrkdwn", text: `*Analytics:* ${esql_stats}` } }] : []),
      ];
      try {
        const res = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel, blocks }),
        });
        if (!res.ok) return { content: [{ type: "text", text: `Slack API error: ${res.status}` }] };
        return { content: [{ type: "text", text: `Posted evidence report to ${channel}` }] };
      } catch (e) {
        return { content: [{ type: "text", text: `Error: ${e.message}` }] };
      }
    }
    default:
      return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
});

server.setRequestHandler("tools/list", async () => ({
  tools: [
    {
      name: "github_create_branch",
      description: "Create a new branch from a base ref for applying a fix",
      inputSchema: {
        type: "object",
        properties: {
          repo: { type: "string", description: "Repository in owner/repo format (e.g. acme/my-app)" },
          branch_name: { type: "string", description: "Name of the new branch (e.g. fix/ci-flaky-test)" },
          base_ref: { type: "string", description: "Base ref to branch from (branch name or SHA)" },
        },
        required: ["repo", "branch_name", "base_ref"],
      },
    },
    {
      name: "github_create_pr",
      description: "Open a pull request with fix title, description, and evidence report",
      inputSchema: {
        type: "object",
        properties: {
          repo: { type: "string", description: "Repository owner/repo" },
          title: { type: "string", description: "PR title (e.g. fix: resolve flaky test)" },
          head: { type: "string", description: "Branch with the fix" },
          base: { type: "string", description: "Target branch", default: "main" },
          body: { type: "string", description: "PR body with evidence report" },
          labels: { type: "array", items: { type: "string" } },
        },
        required: ["repo", "title", "head", "body"],
      },
    },
    {
      name: "slack_post_evidence_report",
      description: "Post the CI failure evidence report to Slack #ci-failures",
      inputSchema: {
        type: "object",
        properties: {
          channel: { type: "string", default: "#ci-failures" },
          job_id: { type: "string" },
          branch: { type: "string" },
          commit_sha: { type: "string" },
          similar_incidents_count: { type: "number" },
          hypothesis: { type: "string" },
          actions_taken: { type: "string" },
          esql_stats: { type: "string" },
        },
        required: ["job_id", "branch", "commit_sha", "hypothesis", "actions_taken"],
      },
    },
  ],
}));

// ---------------------------------------------------------------------------
// Run server
// ---------------------------------------------------------------------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Surgeon MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
