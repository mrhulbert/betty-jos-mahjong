/** One password, kept as a Cloudflare secret, and a signed cookie that says it was given. */
const COOKIE = '__Host-scoreboard';
const YEAR = 365 * 24 * 3600;
const bytes = (text: string) => new TextEncoder().encode(text);

export async function passwordMatches(given: string, password: string): Promise<boolean> {
  const [a, b] = await Promise.all([given, password].map((text) => crypto.subtle.digest('SHA-256', bytes(text))));
  return crypto.subtle.timingSafeEqual(a!, b!);
}

// Signed with the password itself, so changing it signs every device out.
const key = (password: string) =>
  crypto.subtle.importKey('raw', bytes(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

const cookie = (value: string, seconds: number) =>
  `${COOKIE}=${value}; Max-Age=${seconds}; Path=/; Secure; HttpOnly; SameSite=Lax`;

export async function signedInCookie(password: string): Promise<string> {
  const expires = String(Math.floor(Date.now() / 1000) + YEAR);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', await key(password), bytes(expires)));
  return cookie(`${expires}.${Array.from(signature, (b) => b.toString(16).padStart(2, '0')).join('')}`, YEAR);
}

export const signedOutCookie = () => cookie('', 0);

export async function isSignedIn(request: Request, password: string): Promise<boolean> {
  const found = new RegExp(`(?:^|; )${COOKIE}=(\\d+)\\.([0-9a-f]{64})(?:;|$)`).exec(request.headers.get('Cookie') ?? '');
  if (!found || Number(found[1]) * 1000 < Date.now()) return false;
  const signature = Uint8Array.from(found[2]!.match(/../g)!, (pair) => parseInt(pair, 16));
  return crypto.subtle.verify('HMAC', await key(password), signature, bytes(found[1]!));
}
