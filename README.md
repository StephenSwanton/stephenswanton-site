# stephenswanton-site
Agent website for stephenswanton.realtor

## Claude Code tooling (Dec 11, 2026)

Project skills in `.claude/` load automatically for any Claude Code session in this repo:

- `.claude/skills/impeccable` (Impeccable 4.13.8, from github.com/pbakaus/impeccable at bc91dce): `/impeccable audit`, `critique`, `polish` and more. Its engine binary downloads from the project's GitHub releases on first use, checksum-verified. The optional edit hook is not installed.
- `.claude/commands/web-interface-guidelines.md` (Vercel Web Interface Guidelines): `/web-interface-guidelines index.html`.

Netlify publishes the repo root, so `/.claude/*` is blocked in `netlify.toml`.

Checks that work in the cloud workspace with the preinstalled Playwright: screenshots, axe-core accessibility scans (`@axe-core/playwright`), and Lighthouse pointed at a Playwright-launched Chromium (`--remote-debugging-port`, then `npx lighthouse URL --port=...`). The Chrome DevTools and Playwright MCP servers start here but cannot open a browser as root, so they are meant for a session on Stephen's Mac.
