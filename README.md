# cursor-usage-mcp

An [MCP](https://modelcontextprotocol.io) server that uses [**mcp-ui**](https://mcpui.dev) (`@mcp-ui/server`) to render an interactive **usage chart** inside clients that support MCP Apps / embedded UI (for example Cursor).

The tool **`show_cursor_usage`** returns:

- A **UI resource** (HTML chart: budget bar, optional meters, optional sparkline).
- **Plain JSON** of the same snapshot for the model.

## Why configure JSON?

Cursor does **not** publish a public HTTP API for **individual** account usage (team analytics APIs are enterprise-oriented). This server therefore reads usage from:

1. **`CURSOR_USAGE_JSON`** — inline JSON in your MCP config `env` (good for copy-paste from a dashboard or a small script).
2. **`CURSOR_USAGE_JSON_PATH`** — path to a JSON file (defaults to `~/.cursor/cursor-usage.json` if unset and that file exists).
3. **`CURSOR_USAGE_URL`** — optional `GET` returning JSON (optional **`CURSOR_USAGE_BEARER_TOKEN`**).
4. **Tool argument** `usageJson` — one-off override string for that invocation.
5. If nothing is configured — a **demo** snapshot so the graph still renders.

See [`examples/sample-usage.json`](examples/sample-usage.json) for the expected shape.

### JSON shape (summary)

| Field | Meaning |
|--------|--------|
| `plan` | Label shown in the header |
| `included.usedUsd` / `included.limitUsd` | Main horizontal bar (USD-style budget) |
| `included.label` | Optional bar title |
| `meters[]` | Extra rows with `used` / optional `limit` / `unit` |
| `series[]` | Points `{ "t": "YYYY-MM-DD", "value": number }` for the line chart |
| `notes` | Footnote in the UI |

## Install

```bash
git clone https://github.com/christianalares/cursor-usage-mcp.git
cd cursor-usage-mcp
npm install
npm run build
```

## Cursor MCP configuration

Add to **global** `~/.cursor/mcp.json` or project `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "cursor-usage": {
      "command": "node",
      "args": ["/absolute/path/to/cursor-usage-mcp/dist/server.js"],
      "env": {
        "CURSOR_USAGE_JSON": "{ \"plan\": \"Pro\", \"included\": { \"usedUsd\": 6.2, \"limitUsd\": 20, \"label\": \"Included API usage\" } }"
      }
    }
  }
}
```

Or point at a file:

```json
{
  "mcpServers": {
    "cursor-usage": {
      "command": "node",
      "args": ["/absolute/path/to/cursor-usage-mcp/dist/server.js"],
      "env": {
        "CURSOR_USAGE_JSON_PATH": "/absolute/path/to/examples/sample-usage.json"
      }
    }
  }
}
```

After editing, restart Cursor or reload MCP servers. Then ask the agent to run **`show_cursor_usage`**.

## Development

```bash
npm run build
npm start
```

The server speaks **stdio** MCP (no HTTP port).

## License

MIT — see [LICENSE](LICENSE).
