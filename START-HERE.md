# Betty Jo's Mahjong • Claude handoff

Extract the entire folder, open it as the project root in Claude Code and paste the prompt below. Keep all eight files together. This is a build brief. No application dependencies are needed to read it.

## Opening prompt

> Build Betty Jo's Mahjong in this folder. Read CLAUDE.md and every document it links before coding. Preserve the brief. The five rounds of product decisions are complete. Implement the full first release including daily play, with the exact About text in MESSAGES.md. Start with a short plan and then execute all eight stages without waiting between them. Use the documented defaults where details were left open. Keep future themes and layouts out of the first release. Run the checks in TESTING.md and fix failures. Return local launch instructions, test results, screenshots, remaining limitations and deployment instructions for both hosts. Leave publishing to me.

## Deployment after Claude finishes

Use one stable HTTPS address for play. Saves belong to a browser profile and origin. Export before moving between hosts or devices. Anyone with access to a public deployment can read the dedication.

1. Install the Node version Claude records in the README. From the project root run `npm ci`, `npm test`, `npm run build` and `npm run preview`. Open the printed URL. Check the release checklist before publishing.
2. **GitHub Pages** — Push the project to a GitHub repository. In Settings → Pages choose GitHub Actions. Run Claude's included Pages workflow on the default branch. It should build with Vite base `/<repository-name>/` for project Pages or `/` for a root domain, upload dist and deploy it with the official Pages actions. Open the URL reported by the deployment.
3. **Cloudflare Pages** — In Workers & Pages create a Pages project, connect the repository, choose the production branch and set the project root to the directory containing package.json. Use `npm run build`, output `dist`, base `/` and the same Node version. Deploy and open the supplied pages.dev URL. Leave analytics off.
4. On the chosen site, wait for offline readiness. Use Install in supporting desktop browsers, Add to Dock in supported Mac Safari versions or Share → Add to Home Screen in iPhone Safari. Launch once online from the installed icon and verify offline reopening. Directly opening index.html from disk will not register a service worker.
