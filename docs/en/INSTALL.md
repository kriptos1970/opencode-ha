# Install

1. Home Assistant → **Settings** → **Add-ons** → **Add-on store** → ⋮ → **Repositories**.
2. Add `https://github.com/kriptos1970/opencode-ha` and refresh.
3. Install **OpenCode HA**, start it, open the **Web UI** from the sidebar.

The image is prebuilt for `aarch64` and `amd64` on GHCR: nothing is compiled on your device, and no
port is exposed.

## First start

- Open the **Assistente** panel. If you are not an administrator, your access waits until an
  administrator enables it in **Settings → Users** inside the panel.
- In the add-on **Configuration** tab, set `admin_user_ids`, `opencode_go_api_key` and
  `default_model`, then restart.
- Optional: `web_search_provider` and `web_search_api_key` enable the search tool. Tavily has a free
  tier; DuckDuckGo needs no key.

## Update and reset

Updates come from the add-on store and pull the prebuilt image for your architecture.

If you are coming from 0.4.x, the 0.5.0 data space requires an explicit one-time choice in
`installation_action`:

| Value | Effect |
|---|---|
| `ask` | Stops the add-on if 0.4.x data is found, and changes nothing. |
| `fresh_0_5_0` | Backs up the 0.4.x data in `/data/backups/fresh-0.5.0` and `/share/opencode-backups/fresh-0.5.0`, then starts an empty space. |
| `fresh_0_5_0_no_backup` | Deletes the 0.4.x data once, without a backup. |

Chats from 0.4.x are not migrated. Uninstalling the add-on does not delete the data volume.

Full details and troubleshooting: [../INSTALL.md](../INSTALL.md) (Italian).
