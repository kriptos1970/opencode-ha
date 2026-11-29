# Security policy

## Supported versions

Security fixes are applied to the latest release only. The current line is **0.7.x**.

## Reporting a vulnerability

Please use **GitHub private vulnerability reporting**:

1. Open the **Security** tab of this repository.
2. Choose **Report a vulnerability**.
3. Describe the problem, the affected version and the smallest reproduction you can share.

Do **not** open a public issue for a security problem. Do not include API keys, Home Assistant tokens, photos or chat content from a real installation in the report.

If private reporting is unavailable, contact the maintainer through the GitHub profile [@kriptos1970](https://github.com/kriptos1970).

## Scope

Examples of issues in scope:

- the Ingress boundary, the Supervisor identity check and the `X-OpenCode-Expected-User` guard;
- handling of provider keys and of the Home Assistant Supervisor token;
- the AI loop, tool definitions and prompt construction;
- media upload validation (magic bytes, size limits, file permissions) and per-owner access;
- the same-origin image proxy and its SSRF protections;
- Markdown rendering, link and image validation in the web interface;
- dependencies shipped with the add-on.

Out of scope: vulnerabilities in Home Assistant itself, in the AI providers (OpenAI, Anthropic, Google, OpenRouter, OpenCode Go), in the search providers (Tavily, Brave, Exa, DuckDuckGo), or in the user's network and hardware.

## Disclosure

Reports are acknowledged on a best-effort basis, usually within a few days. Please allow time for a fix before public disclosure. Credit is given in the release notes unless you prefer to stay anonymous.
