// The server's side of signing in as a test user: a one-time token from Supabase's admin API (secret key), which the
// app, or this server for the starting world (seed.ts), turns into a session. Server only.
import { supabasePublishableKey, supabaseUrl } from '../supabaseConfig';

/** The domain of the test users. `.test` is reserved: it can never be a real mailbox. */
export const testDomain = 'recipe-buddy.test';

export const namePattern = /^[a-z0-9-]{1,24}$/;

export type Link = { email: string; tokenHash: string; userId: string };

/** A new one-time token for the test user `name` (created the first time). */
export async function generateLink(name: string, secret: string): Promise<Link | null> {
  const email = `${name}@${testDomain}`;
  const response = await fetch(`${supabaseUrl}/auth/v1/admin/generate_link`, {
    method: 'POST',
    headers: { apikey: secret, authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', email }),
  });
  if (!response.ok) {
    console.warn(`Test login failed: ${response.status} ${(await response.text()).slice(0, 200)}`);
    return null;
  }
  const body = (await response.json()) as { hashed_token?: string; id?: string };
  return body.hashed_token && body.id ? { email, tokenHash: body.hashed_token, userId: body.id } : null;
}

export type Session = { userId: string; accessToken: string };

/** A session of the test user `name` for this server's own calls, which then go the way the user's would. */
export async function sessionFor(name: string, secret: string): Promise<Session> {
  const link = await generateLink(name, secret);
  if (!link) throw new Error(`no link for ${name}`);
  const response = await fetch(`${supabaseUrl}/auth/v1/verify`, {
    method: 'POST',
    headers: { apikey: supabasePublishableKey, 'content-type': 'application/json' },
    body: JSON.stringify({ token_hash: link.tokenHash, type: 'email' }),
  });
  if (!response.ok) throw new Error(`session for ${name}: ${response.status}`);
  const { access_token: accessToken } = (await response.json()) as { access_token: string };
  return { userId: link.userId, accessToken };
}

/**
 * Deletes the test user `name` with everything of theirs (their collections and the recipes in them, their
 * memberships, their name). Never any other account: it must be on the test domain.
 */
export async function deleteTestUser(name: string, secret: string) {
  const link = await generateLink(name, secret);
  if (!link || !link.email.endsWith(`@${testDomain}`)) return;
  const response = await fetch(`${supabaseUrl}/auth/v1/admin/users/${link.userId}`, {
    method: 'DELETE',
    headers: { apikey: secret, authorization: `Bearer ${secret}` },
  });
  if (!response.ok) throw new Error(`deleting ${name}: ${response.status}`);
}
