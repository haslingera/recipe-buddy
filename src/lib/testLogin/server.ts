// Signing in as a fixed test user without an emailed code, for trying things with several accounts (see
// src/lib/testProfile.web.ts). Runs on the server only, and only where `ENABLE_TEST_LOGIN=1` is set (the EAS preview
// environment, never production). Only addresses of the form `<name>@recipe-buddy.test` can be signed in, so it can
// never sign anyone into a real account, whatever else is set.
import { deleteTestUser, generateLink, namePattern } from './admin';
import { seedTestWorld } from './seed';

type Env = { ENABLE_TEST_LOGIN?: string; SUPABASE_SECRET_KEY?: string };

export type TestLoginResult =
  | { status: 'ok'; email: string; tokenHash: string }
  | { status: 'off' }
  | { status: 'invalid' }
  | { status: 'failed' };

/**
 * A one-time token the app turns into a session for the test user `name`, who is created the first time. For Lena
 * and Max the starting world (src/lib/testLogin/seed.ts) is made first, so sync finds it. With `reset` the user is
 * deleted first and made new (Lena and Max only together, as their world is shared).
 */
export async function testLoginToken(name: unknown, env: Env, reset = false): Promise<TestLoginResult> {
  const secret = env.SUPABASE_SECRET_KEY;
  if (env.ENABLE_TEST_LOGIN !== '1' || !secret) return { status: 'off' };
  if (typeof name !== 'string' || !namePattern.test(name)) return { status: 'invalid' };
  try {
    const inWorld = name === 'lena' || name === 'max';
    if (reset) {
      for (const user of inWorld ? ['lena', 'max'] : [name]) await deleteTestUser(user, secret);
    }
    if (inWorld) {
      try {
        await seedTestWorld(secret);
      } catch (error) {
        // Signing in still works without the starting world
        console.warn(`Test data failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    const link = await generateLink(name, secret);
    return link ? { status: 'ok', email: link.email, tokenHash: link.tokenHash } : { status: 'failed' };
  } catch (error) {
    console.warn(`Test login failed: ${error instanceof Error ? error.message : String(error)}`);
    return { status: 'failed' };
  }
}
