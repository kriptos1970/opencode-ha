# OpenCode HA

**A private AI chat for every Home Assistant user, inside the sidebar.** One Node process, no
external agent runtime, no shell and no access to your configuration files.

- **One private chat per user.** Identity comes from Home Assistant through Ingress; nobody,
  not even the app administrator, can read another user's chats.
- **Photos from the phone.** Attach a picture from the gallery (on a phone the picker also offers
  the camera). Images are normalised and stored on your instance.
- **Full Markdown and web links.** Headings, lists, tables, code blocks, links and images are
  rendered safely, with no raw HTML.
- **Optional web search.** Add a Tavily, Brave, Exa or DuckDuckGo key and the model decides when
  to search, quoting sources and showing the images it found.
- **Model chosen by the administrator.** Pick the model once in the add-on options; the interface
  has no model selector, so the composer stays simple.
- **Trash instead of irreversible deletes**, paginated history, and keys that never leave the
  server.

## Install

1. Settings → Add-ons → Add-on store → ⋮ → **Repositories**
2. Add `https://github.com/kriptos1970/opencode-ha`
3. Install **OpenCode HA**, start it and open the **Web UI** (Ingress, no port exposed)

The image is prebuilt for `aarch64` and `amd64` on GHCR, so installation does not compile anything
on your device.

## Privacy

No account, no telemetry, no external service required. Chats, photos and settings stay on your
Home Assistant instance; only the messages you send go to the AI provider you configured, and
only if you enabled web search do the queries go to the search provider.

## Links

- [Options and data](DOCS.md)
- [Changelog](https://github.com/kriptos1970/opencode-ha/blob/main/CHANGELOG.md)
- [Project README](https://github.com/kriptos1970/opencode-ha#readme)
- [Issues](https://github.com/kriptos1970/opencode-ha/issues)

MIT licensed. OpenCode HA is an independent project, not affiliated with Home Assistant, OpenAI,
Anthropic, Google, OpenRouter or the search providers.
