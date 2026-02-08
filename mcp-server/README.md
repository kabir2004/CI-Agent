# Surgeon MCP Server

MCP server exposing GitHub and Slack tools for the Surgeon CI-failure agent.

## Tools

- **github_create_branch** — Create a fix branch from base ref
- **github_create_pr** — Open PR with evidence report
- **slack_post_evidence_report** — Post evidence to #ci-failures

## Setup

1. Install dependencies (from project root):
   ```bash
   npm install
   ```

2. Set environment variables:
   ```bash
   export GITHUB_TOKEN=ghp_xxx
   export SLACK_WEBHOOK_URL=https://hooks.slack.com/...
   ```

3. Run the server:
   ```bash
   npm run mcp:start
   # or: node mcp-server/index.js
   ```

## Kibana MCP Connector

1. In Kibana: **Stack Management** → **Connectors** → **Create connector**
2. Select **MCP** type
3. Configure:
   - **Command:** `node`
   - **Args:** `["/absolute/path/to/CI Agent/mcp-server/index.js"]`
   - Or use stdio transport URL if supported

4. **Tools** → **Bulk import MCP tools** → Select the Surgeon MCP connector
5. Import `github_create_branch`, `github_create_pr`, `slack_post_evidence_report`
6. Add these tools to the Surgeon agent

## SDK Note

This server uses `@modelcontextprotocol/sdk` v1. If you see import or API errors, check that the SDK's `Server` and `StdioServerTransport` match the expected API. The MCP protocol uses JSON-RPC over stdio with `tools/list` and `tools/call` methods.
