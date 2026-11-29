# Documentation

English summary of the project documentation. The detailed Italian documents are the source.

| Document | Content |
|---|---|
| [INSTALL.md](INSTALL.md) | Requirements, store installation, first start, update, reset, common problems. |
| [REFERENCE.md](REFERENCE.md) | Modules, API routes, data layout, security invariants, tests, release steps. |
| [STATUS.md](STATUS.md) | Version, what was verified, what is still open, known limits. |
| [../../opencode_ha/DOCS.md](../../opencode_ha/DOCS.md) | Every add-on option, in the order Home Assistant shows them. |
| [../README.md](../README.md) | Italian index of the documentation. |

## In two lines

The add-on puts a multimodal assistant in the Home Assistant sidebar. Each user has private chats,
photos are stored on the server and served only to the chat owner, and web search is optional. The
only entry point is Ingress: port 4096 is never exposed, and there is no separate login.
