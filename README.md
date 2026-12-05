<div align="center">

<img src="opencode_ha/logo.png" alt="OpenCode HA" width="250">

# OpenCode HA

**Private AI chat for every Home Assistant user, in the sidebar.**<br>
Chats per person, photos from the phone, safe Markdown, optional web search.

[![Release](https://img.shields.io/badge/release-0.7.1-0d9488)](https://github.com/kriptos1970/opencode-ha/releases)
[![CI](https://github.com/kriptos1970/opencode-ha/actions/workflows/ci.yml/badge.svg)](https://github.com/kriptos1970/opencode-ha/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![Architectures](https://img.shields.io/badge/arch-aarch64%20%7C%20amd64-lightgrey)

[![Open your Home Assistant instance and add the OpenCode HA repository](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fkriptos1970%2Fopencode-ha)

<img src="docs/screenshots/readme/desktop-conversation.jpg" alt="A chat with a photo, a table and a source link" width="880">

<sub>Real interface, demo data. The interface is in Italian; the add-on options and these docs are bilingual.</sub>

</div>

## Why another AI add-on

Home Assistant users usually end up with one of three things: a cloud integration that reads the
whole house, a chat on a laptop that knows nothing about Home Assistant, or an agent runtime with a
shell and a filesystem. OpenCode HA is none of them.

- **One chat per person, private by construction.** Identity comes from the Supervisor through
  Ingress. There is no login, no shared account and no administrator view of other people's chats.
- **No agent runtime.** A single Node process calls the AI provider with the AI SDK. No
  `opencode serve`, no child processes, no shell, no project filesystem, no LSP, no subagents.
  Idle memory is in the order of 70–100 MB.
- **Photos from the gallery or the camera.** Images are resized in the browser, validated on the
  server (magic bytes, 5 MB limit), stored as `0600` files and served only to the chat owner.
- **Answers that look right.** Headings, tables, code blocks, links, automatic URLs and images are
  rendered from a Markdown parser; raw HTML is never injected.
- **Search when it helps, not always.** With a Tavily, Brave, Exa or DuckDuckGo key the model gets
  a `web_search` tool, but it calls it only when the answer needs current facts or you ask for a
  search. Sources and images appear under the answer only when search was actually used.
- **Keys stay on the server.** Nothing is stored in the browser: no provider key, no Supervisor
  token, no model list with credentials.

## Screenshots

| Phones | Chats |
|---|---|
| <img src="docs/screenshots/readme/phone-conversation.jpg" alt="Conversation on a phone" width="260"> | <img src="docs/screenshots/readme/phone-chats.jpg" alt="Chat list on a phone" width="260"> |

## Install

1. Home Assistant → **Settings** → **Add-ons** → **Add-on store** → ⋮ → **Repositories**
2. Add `https://github.com/kriptos1970/opencode-ha`
3. Install **OpenCode HA**, start it and open the **Web UI**

The entry point is Ingress only: there is no port to expose and no direct URL. Images are
prebuilt for `aarch64` and `amd64` on GHCR, so nothing is compiled on your device.

Then, in the add-on **Configuration** tab:

| Option | What to do |
|---|---|
| `admin_user_ids` | Your Home Assistant user ID (the first one is enabled automatically). |
| `opencode_go_api_key` | Paste your OpenCode Go key to load the model catalogue. |
| `default_model` | Pick the model used by every chat; `auto` takes the first available one. |
| `web_search_provider` | Optional: `tavily` (free tier), `brave`, `exa` or `duckduckgo`. |

Restart the add-on after changing the model or a provider. Every option, and where the data lives,
is documented in [opencode_ha/DOCS.md](opencode_ha/DOCS.md).

## Privacy and security

- Provider and search keys live in `/data/options.json` (`0600`) and never reach the browser, the
  SSE stream or an error message.
- The gateway accepts requests only from the Supervisor address, only with a valid
  `X-Ingress-Path`, and checks `Origin` on every non-GET request.
- Media files are checked by magic bytes, limited to 5 MB, stored `0600` and served only to the
  owner of the chat.
- Web images go through a same-origin proxy that rejects loopback and private addresses,
  non-image content and files over 5 MB.
- Search results and page content are treated as untrusted data: they are displayed, never
  executed.
- There is no shell, no filesystem tool and no way to read another user's chat, including for the
  app administrator.

The full invariant list is in [docs/REFERENCE.md](docs/REFERENCE.md).

## Requirements and footprint

Home Assistant with add-on support on `aarch64` or `amd64`. The image is Node 22; the AI SDK and
its providers are the only runtime dependencies. A photo answer peaks at roughly 150–250 MB; idle
is 70–100 MB. `max_concurrent_requests` stays at 1 by default to keep memory flat.

## Status, honestly

Version **0.7.1**, in use on a real installation, with 19 test files that need no network and no
key. The packaging field check of the one-click install and of the update from 0.6.0 still applies
and is listed in [ROADMAP.md](ROADMAP.md). Manual checks for the interface are done in Safari and
in the Home Assistant app on a physical iPhone; local responsive previews are not a substitute.

## Documentation

- [Install and first start](docs/INSTALL.md) · [English summary](docs/en/INSTALL.md)
- [Options, data and reset](opencode_ha/DOCS.md)
- [Reference: modules, routes, permissions](docs/REFERENCE.md)
- [Status and verification](docs/STATUS.md)
- [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)
- Italiano: [README.it.md](README.it.md) · [docs/README.md](docs/README.md)

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: the style is
deliberately plain (one-space indentation, no build step, no new dependencies without a reason) and
behavior changes need tests. Security problems go to [SECURITY.md](SECURITY.md), never to a public
issue.

## License

MIT — see [LICENSE](LICENSE). OpenCode HA is an independent project, not affiliated with Home
Assistant, OpenAI, Anthropic, Google, OpenRouter, OpenCode or the search providers.
