# OpenCode HA

Open the panel from the Home Assistant sidebar and sign in with your Home Assistant user. No
account, no password and no port: the add-on is reachable only through Ingress, and the identity
comes from the Supervisor.

The first user listed in `admin_user_ids` is enabled automatically. Everybody else opens the panel
and waits: an administrator enables them in **Settings → Users**, inside the panel.

## Options

| Option | Meaning |
|---|---|
| `admin_user_ids` | Home Assistant user IDs (not usernames) allowed to manage access and diagnostics. |
| `installation_action` | One-time choice for the 0.5.x data space. Leave `ask` until you have decided. |
| `opencode_go_api_key` | OpenCode Go key. The model catalogue is read from OpenCode; the key stays on the server. |
| `default_model` | The model used by all chats. `auto` uses the first available model. The list is fixed per release. |
| `max_concurrent_requests` | Simultaneous AI requests, 1 to 4. Keep 1 for the lowest memory use; other requests get a 409 and are invited to retry. |
| `web_search_provider` | `none` (default), `tavily`, `brave`, `exa` or `duckduckgo`. |
| `web_search_api_key` | Key of the chosen provider. Not needed for `none` or `duckduckgo`. |
| `web_search_results` | Results returned to the model, 1 to 8. |
| `providers` | Other AI services: `openai`, `anthropic`, `google`, `openrouter` or `custom` (OpenAI compatible). Each one needs an id, a name, a type, a key and at least one model. |

Restart the add-on after changing the model, a provider or the search configuration.

### Choosing a model

The model is chosen by the administrator, not in the chat: this release ships a fixed list, so a
model added by the provider requires a new add-on version. If a photo needs a model that reads
images and `default_model` does not, the server uses the first model that does; with no vision
model available the request fails with a clear message.

### Web search

Search has no switch in the interface: when a provider is configured the model receives the tool
and decides when to use it. Without a provider the model answers from its own knowledge. Search
results and images are untrusted data: they are shown, never executed.

## Where the data is

Everything is inside the add-on data volume:

- `/data/options.json` — the add-on options, readable only by the add-on (`0600`).
- `/data/ui-v05/state.json` — users, chats, media metadata.
- `/data/ui-v05/chats/<chatID>.jsonl` — messages, append-only and read in pages.
- `/data/ui-v05/media/<mediaID>.<ext>` — photos, one file per image.
- `/data/ui-v05/go-models.json` — cache of the OpenCode Go catalogue.

A Home Assistant backup of the add-on includes all of it. The `/share` mapping exists only for
the one-time 0.4.x backup during the 0.5.0 reset and for the backups written in
`/share/opencode-backups`.

## Reset

`installation_action` is a one-time switch for the 0.5.x data space, and it is validated on every
start:

- `fresh_0_5_0` — saves a backup of the 0.4.x data in `/data/backups/fresh-0.5.0` and
  `/share/opencode-backups/fresh-0.5.0`, then starts an empty space. Recommended.
- `fresh_0_5_0_no_backup` — deletes the 0.4.x data once, without a backup.
- `ask` — stops the add-on if 0.4.x data is found, and changes nothing.

The `fresh_0_4_*` values are accepted only for compatibility with older installations. A marker
file prevents the reset from running again. Chats from 0.4.x are not migrated: the backup is
there if you want to go back.

## Trash

A deleted chat stays in the trash, read-only, until it is deleted permanently. Restoring it keeps
every message and photo. Permanent deletion removes the JSONL file, the photos and the metadata.

## Removing the add-on

Uninstalling the add-on removes the container, not the data volume. Delete the uninstalled add-on
data from Home Assistant if you really want the chats and photos gone.
