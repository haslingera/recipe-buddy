// Signing in as a fixed test user without an emailed code, for trying things with several accounts (see
// src/lib/testProfile.web.ts). Runs on the server only, and only where `ENABLE_TEST_LOGIN=1` is set (the EAS preview
// environment, never production). Only addresses of the form `<name>@recipe-buddy.test` can be signed in, so it can
// never sign anyone into a real account, whatever else is set.
import { supabaseUrl } from '../supabaseConfig';

/** The domain of the test users. `.test` is reserved: it can never be a real mailbox. */
export const testDomain = 'recipe-buddy.test';

const namePattern = /^[a-z0-9-]{1,24}$/;

type Env = { ENABLE_TEST_LOGIN?: string; SUPABASE_SECRET_KEY?: string };

export type TestLoginResult =
  | { status: 'ok'; email: string; tokenHash: string }
  | { status: 'off' }
  | { status: 'invalid' }
  | { status: 'failed' };

/** A one-time token the app turns into a session for the test user `name`, who is created the first time. */
export async function testLoginToken(name: unknown, env: Env): Promise<TestLoginResult> {
  if (env.ENABLE_TEST_LOGIN !== '1' || !env.SUPABASE_SECRET_KEY) return { status: 'off' };
  if (typeof name !== 'string' || !namePattern.test(name)) return { status: 'invalid' };
  const email = `${name}@${testDomain}`;
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ type: 'magiclink', email }),
    });
    if (!response.ok) {
      console.warn(`Test login failed: ${response.status} ${(await response.text()).slice(0, 200)}`);
      return { status: 'failed' };
    }
    const tokenHash = ((await response.json()) as { hashed_token?: string }).hashed_token;
    return tokenHash ? { status: 'ok', email, tokenHash } : { status: 'failed' };
  } catch (error) {
    console.warn(`Test login failed: ${error instanceof Error ? error.message : String(error)}`);
    return { status: 'failed' };
  }
}
