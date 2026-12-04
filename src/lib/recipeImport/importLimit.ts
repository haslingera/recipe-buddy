// How often a visitor may have the language model read a recipe each day, so one stranger can't use up the model's
// daily quota for everyone. Imports a page's own recipe data reads don't count. Runs on the server only.
import { supabasePublishableKey, supabaseUrl } from '../supabaseConfig';

/** Model imports a day without an account (per network address), and with one. */
export const anonymousLimit = 5;
export const accountLimit = 40;

type Env = { SUPABASE_SECRET_KEY?: string };

/** The signed-in account's id, if the request carries a valid session from the app. */
async function accountOf(request: Request): Promise<string | null> {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabasePublishableKey, authorization: `Bearer ${token}` },
    });
    if (!response.ok) return null;
    return ((await response.json()) as { id?: string }).id ?? null;
  } catch {
    return null;
  }
}

/** The visitor's network address, hashed: only needed to tell visitors apart, so it is never stored as it is. */
async function addressOf(request: Request): Promise<string> {
  const address =
    request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`recipebuddy:${address}`));
  return Array.from(new Uint8Array(digest).slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Counts one model import for whoever sent the request and answers whether it is within today's limit. Without the
 * secret key, or when the count can't be reached, the import goes ahead: the limit only guards the quota.
 */
export async function withinImportLimit(request: Request, env: Env): Promise<boolean> {
  const secret = env.SUPABASE_SECRET_KEY;
  if (!secret) {
    console.warn('Import limit off: SUPABASE_SECRET_KEY is not set');
    return true;
  }
  try {
    const account = await accountOf(request);
    const key = account ? `account:${account}` : `address:${await addressOf(request)}`;
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/count_import`, {
      method: 'POST',
      headers: { apikey: secret, 'content-type': 'application/json' },
      body: JSON.stringify({ p_key: key, p_limit: account ? accountLimit : anonymousLimit }),
    });
    if (!response.ok) {
      console.warn(`Import limit not checked: ${response.status} ${(await response.text()).slice(0, 200)}`);
      return true;
    }
    return (await response.json()) === true;
  } catch (error) {
    console.warn(`Import limit not checked: ${error instanceof Error ? error.message : String(error)}`);
    return true;
  }
}
