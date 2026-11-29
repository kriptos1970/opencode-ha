# Contributing to OpenCode HA

Thanks for your interest in the project. OpenCode HA is maintained in spare time, so small and focused pull requests are the easiest to review.

## Before you start

- Open an issue for non-trivial changes, so the approach can be discussed first.
- For security problems **do not open a public issue**: follow [SECURITY.md](SECURITY.md).
- Never commit credentials, `options.json`, real chats or photos from a real installation.

## Development setup

Requirements: Node.js 22 (the version used by the container image).

```sh
cd opencode_ha
npm ci
npm test
```

There is no build step: the web interface is plain ES modules served by the gateway. For a local preview with a simulated AI provider and demo data, run `node scripts/preview.mjs` from the repository root (the script starts an HTTP server on `127.0.0.1:4199` and needs no key). Screenshots for the README are captured with `node scripts/capture-screenshots.mjs` while the preview is running.

## Tests

```sh
npm test
node --check gateway.mjs
```

CI runs `npm ci` and `npm test` on every push and pull request. A change is ready when CI is green and the manual checks below have been done.

Manual checks for anything that touches the interface: Home Assistant in **Safari** and the Home Assistant app on a **physical iPhone**. Responsive previews on the Mac are not a substitute.

## Pull requests

- Keep one topic per pull request and link the related issue.
- Add or update tests when behavior changes. Tests must not require the network or real keys.
- Update `CHANGELOG.md` for user-visible changes and the relevant document in `docs/` when limits or verification details change.
- Bump the version in every place listed in `AGENTS.md` §10 when preparing a release: `config.yaml`, `package.json`, the footer in `mobile/index.html`, the version in `gateway.mjs` and the log line at startup.
- Do not include `node_modules/`, `backup/`, `work/` or `releases/`.
- The interface is in Italian by design. Keep user-facing strings consistent with the existing wording and do not duplicate the same message in several places.
- New files under `mobile/` must be added to the `names` list in `gateway.mjs`, otherwise they return 404.

## Code style

The existing style is part of the project: one-space indentation, one statement per line, compressed braces, single quotes, semicolons. Do not reformat files you are not changing. Do not add dependencies unless the standard library cannot do the job: the runtime dependencies are the AI SDK and its providers, and the server uses only Node modules.
