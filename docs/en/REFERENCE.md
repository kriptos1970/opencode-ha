# Reference

Summary of [../REFERENCE.md](../REFERENCE.md) (Italian is the source).

## Architecture

One Node 22 process. `gateway.mjs` handles HTTP, the Supervisor identity, Ingress and `Origin`
checks, assets and CSP; `application.mjs` exposes the REST API, SSE, media, trash, users and
diagnostics; `chat.mjs` streams the answer with the AI SDK and runs the optional `web_search` tool.
There is no `opencode serve`, no child process, no shell and no project filesystem.

| Module | Responsibility |
|---|---|
| `gateway.mjs` | HTTP server, identity, Ingress and Origin checks, in-memory assets, startup |
| `application.mjs` | REST routes, SSE, media, trash, users, diagnostics |
| `store.mjs` | v5 metadata: users, chats, media records, atomic writes |
| `messages.mjs` | JSONL append, paginated reads from the end, deletion |
| `media.mjs` | Magic bytes, 5 MB limit, `0600` files, per-owner access |
| `models.mjs` | Go catalogue models plus configured providers, global model |
| `chat.mjs` | Streaming, vision, search tool, abort, persistence |
| `search.mjs` | Tavily, Brave, Exa, DuckDuckGo with timeout and 429 cooldown |
| `image-proxy.mjs` | Same-origin image proxy with anti-SSRF checks |
| `fresh.mjs` | One-time 0.5.0 reset with or without backup |

## Data

`/data/options.json` (options, `0600`), `/data/ui-v05/state.json`, `/data/ui-v05/chats/*.jsonl`,
`/data/ui-v05/media/*`, `/data/ui-v05/go-models.json`, and the reset backups under
`/data/backups/fresh-0.5.0` and `/share/opencode-backups/fresh-0.5.0`.

## Security invariants

- Keys stay on the server: never in the browser, the SSE stream, the logs or an error message.
- Only the Supervisor address is accepted, `X-Ingress-Path` is validated, and `Origin` must match
  `Host` on every non-GET request.
- `X-OpenCode-Expected-User` stops an old tab from acting as another user (`409`).
- Media: magic bytes, 5 MB limit, `0600`, owner-only access.
- Web images: same-origin proxy that rejects loopback, private addresses, non-image content and
  files over 5 MB.
- Search results are untrusted data: displayed, never executed.
- No shell, filesystem or write tools, and no administrator access to other users' chats.

## Tests

From `opencode_ha`: `npm test`. Nineteen test files with simulated providers; no network, no keys,
no Docker. `node --check <file>.mjs` for a quick syntax check.
