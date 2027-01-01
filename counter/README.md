# Private scoreboard

A small Cloudflare Worker that counts how often Betty Jo's Mahjong is opened, started and won, and shows the totals on one page behind a password, with the owner's own games apart from everyone else's. It fits well inside Cloudflare's free plan. If it is ever down or over its limit, the game plays on as usual.

## What it keeps

- How many visits, starts and wins happened in each hour, by kind of game and size, and whether they were the owner's
- How many browsers arrived each hour, by how many days they had been away. This counts players without giving them an id.
- The total time of all wins, for the average
- The ten fastest wins of each kind, with and without help, the owner's and other people's, each with its hour

It keeps no names, addresses, cookies from players, or anything that links one game to another. A visitor's network address is used in memory for up to a minute to slow down floods, and is never stored. Request logs are off.

Anyone determined could send made-up counts, because the game has no accounts. Limits on rate and values keep that from doing much.

## Set it up once

1. Open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), choose Create application, and import this repository from GitHub.
2. Keep the name `betty-jos-scoreboard`. Set the root directory to `counter`, set the production branch to this repository's default branch, leave the build command empty, and keep the deploy command `npx wrangler deploy`. Deploy.
3. In the Worker's Settings, under Variables and Secrets, add a Secret named `SCOREBOARD_PASSWORD`. Use a long password you use nowhere else. Deploy.
4. Open the Worker's `workers.dev` address and sign in. Each device stays signed in for a year. Changing the password signs every device out.

Cloudflare should publish the scoreboard again each time this folder changes on the production branch. If the page looks out of date after a merge, check the Worker's Settings, Build: the branch must be this repository's default branch and the root directory `counter`. Build history is under Deployments.

The password lives only in Cloudflare. Never put it in this repository.

To count your own games as yours, choose This Device Is Mine on the scoreboard, once in each browser you play in. It opens the game and leaves a mark in that browser. An iPhone keeps a Home Screen copy's data apart from Safari's, so a copy installed there cannot be marked and counts as another player.

`GAME_URL` in `wrangler.jsonc` is the game's address, and only its site is counted. Change it if the game moves.

## Work on it

Run these in this folder:

```sh
npm ci
npm test
npm run typecheck
```

The tests run the real Worker on this computer, without a Cloudflare account. To try the page by hand, put `SCOREBOARD_PASSWORD=anything` in a file named `.dev.vars` and run `npm run dev`.
