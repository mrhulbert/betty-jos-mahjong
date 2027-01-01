import { readEvent } from './events.ts';
import { REPORT_DAYS, scoreboardPage, setupPage, signInPage } from './page.ts';
import { isSignedIn, passwordMatches, signedInCookie, signedOutCookie } from './signIn.ts';
import type { Totals } from './totals.ts';

export { Totals } from './totals.ts';

interface Env {
  TOTALS: DurableObjectNamespace<Totals>;
  COUNT_LIMIT: RateLimit;
  SIGN_IN_LIMIT: RateLimit;
  GAME_URL: string;
  /** A secret set in the Cloudflare dashboard. Missing until the owner adds it. */
  SCOREBOARD_PASSWORD?: string;
}

const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
};
const html = (body: string, status = 200) => new Response(body, { status, headers: PAGE_HEADERS });
const goHome = (cookie: string) => new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': cookie } });

// Used only to slow down floods, in memory for a minute. It is never stored.
const visitor = (request: Request) => request.headers.get('CF-Connecting-IP') ?? 'unknown';

async function count(request: Request, env: Env): Promise<Response> {
  const game = new URL(env.GAME_URL).origin;
  const headers = { 'Access-Control-Allow-Origin': game, Vary: 'Origin' };
  if (request.headers.get('Origin') !== game) return new Response(null, { status: 403, headers });
  if (Number(request.headers.get('Content-Length') ?? Infinity) > 200) return new Response(null, { status: 413, headers });
  const play = readEvent(await request.text());
  if (!play) return new Response(null, { status: 400, headers });
  if (!(await env.COUNT_LIMIT.limit({ key: visitor(request) })).success) return new Response(null, { status: 429, headers });
  await totals(env).add(play);
  // The game looks for exactly 200. The first version of this service answered 204 and could
  // not count players, so a browser must not take that as having been counted.
  return new Response('counted', { status: 200, headers });
}

const totals = (env: Env) => env.TOTALS.get(env.TOTALS.idFromName('totals'));

async function signIn(request: Request, env: Env, password: string): Promise<Response> {
  if (!(await env.SIGN_IN_LIMIT.limit({ key: visitor(request) })).success) {
    return html(signInPage('Too many tries. Wait a minute, then try again.'), 429);
  }
  const given = (await request.formData()).get('password');
  if (typeof given !== 'string' || !(await passwordMatches(given, password))) {
    return html(signInPage('That password is not right.'), 401);
  }
  return goHome(await signedInCookie(password));
}

export default {
  async fetch(request, env) {
    const route = `${request.method} ${new URL(request.url).pathname}`;
    if (route === 'POST /count') return count(request, env);

    const password = env.SCOREBOARD_PASSWORD;
    if (route === 'GET /') {
      if (!password) return html(setupPage(), 503);
      if (!(await isSignedIn(request, password))) return html(signInPage());
      const report = await totals(env).report(REPORT_DAYS);
      return html(scoreboardPage(report, env.GAME_URL, (request.cf?.timezone as string | undefined) ?? 'UTC'));
    }
    if (route === 'POST /sign-in' && password) return signIn(request, env, password);
    if (route === 'POST /sign-out') return goHome(signedOutCookie());
    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
