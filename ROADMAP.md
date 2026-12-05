# Roadmap

OpenCode HA is a self-hosted chat add-on for Home Assistant. This file lists what is actually still open; released changes are in [CHANGELOG.md](CHANGELOG.md) and verification notes are in [docs/STATUS.md](docs/STATUS.md).

Current version: **0.7.1** (5 December 2026).

## Done

- [x] **0.7.1 — search only when it helps**: the `web_search` tool is no longer called by default; the model searches only for current facts or on an explicit request, and asks first when unsure.
- [x] **0.7.0 — GitHub packaging**: public repository, add-on store assets (icon, logo, add-on README, English option labels), English and Italian README, CI, release workflow and multi-architecture images on GHCR.
- [x] **0.6.0 — Markdown, web links, images and global model**: full safe Markdown, same-origin image proxy, search images in a gallery, global model chosen in the add-on options.
- [x] **0.5.1 — freer composer**: photo camera button removed, model selector moved to the add-on options.
- [x] **0.5.0 — light assistant**: the OpenCode engine was replaced by a single Node process with the AI SDK. Private chats per Home Assistant user, photos, paginated history, optional web search, trash.

## Open

- [ ] **English interface**. The web interface is currently Italian only. The add-on options have English labels, the README and the docs are bilingual, but the screens themselves are not translated yet.
- [ ] **Field validation on 0.7.x**: installation from the add-on store on a clean Home Assistant instance, update from 0.6.0 with real data, and a check that the GHCR image is pulled instead of a local build.
- [ ] **Search provider fallbacks**: when the configured provider returns 429 the model is told that search is unavailable; a second provider is not tried automatically.
- [ ] **Per-user spending visibility**: there is no per-user quota or token accounting in the interface. The administrator sees only aggregate diagnostics.
- [ ] **Streaming of search images**: images are attached at the end of the answer, not while it streams.

## Explicitly out of scope

- Shell, filesystem or project tools. The add-on has no `bash`, `edit`, `write`, LSP, MCP or subagents, and that is a design decision, not a missing feature.
- Direct access on port 4096. The only entry point is Home Assistant Ingress.
- Sharing a chat between users. Every chat belongs to exactly one Home Assistant user; even the app administrator cannot read it.
- Automatic data migration from 0.4.x. The 0.5.0 reset is one-time and explicit.
