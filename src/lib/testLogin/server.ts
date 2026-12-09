// Signing in as a fixed test user without an emailed code, for trying things with several accounts (see
// src/lib/testProfile.web.ts). Runs on the server only, and only where `ENABLE_TEST_LOGIN=1` is set (the EAS preview
// environment, never production). Only addresses of the form `<name>@recipe-buddy.test` can be signed in, so it can
// never sign anyone into a real account, whatever else is set.
import { deleteTestUser, generateLink, namePattern } from './admin';
import { seedTestWorld } from './seed';

type Env = { ENABLE_TEST_LOGIN?: string; SUPABASE_SECRET_KEY?: string; TEST_LOGIN_KEY?: string };

/**
 * Where test login is on and `TEST_LOGIN_KEY` is set (the long-lived `dev` deployment), only whoever knows the key
 * may use it: the app sends it with every request (header `x-test-login-key`; `?key=` for the one route that is
 * opened as a page). Without the variable (pull request previews) there is no key to ask for.
 */
export function keyAccepted(provided: string | null, env: Env): boolean {
  const key = env.TEST_LOGIN_KEY;
  if (!key) return true;
  if (!provided || provided.length !== key.length) return false;
  // Every character is compared, so the time taken doesn't tell how much of a guess was right
  let difference = 0;
  for (let index = 0; index < key.length; index++) difference |= key.charCodeAt(index) ^ provided.charCodeAt(index);
  return difference === 0;
}

export type TestLoginResult =
  | { status: 'ok'; email: string; tokenHash: string }
  | { status: 'removed' }
  | { status: 'off' }
  | { status: 'key_needed' }
  | { status: 'invalid' }
  | { status: 'failed' };

/**
 * A one-time token the app turns into a session for the test user `name`, who is created the first time. For Lena
 * and Max the starting world (src/lib/testLogin/seed.ts) is made first, so sync finds it. With `reset` the user is
 * deleted first and made new (Lena and Max only together, as their world is shared). With `remove` the user is only
 * deleted, with everything of theirs (the flow tests' throwaway users when they are done; never Lena or Max).
 */
export async function testLoginToken(
  name: unknown,
  env: Env,
  reset = false,
  providedKey: string | null = null,
  remove = false,
): Promise<TestLoginResult> {
  const secret = env.SUPABASE_SECRET_KEY;
  if (env.ENABLE_TEST_LOGIN !== '1' || !secret) return { status: 'off' };
  if (!keyAccepted(providedKey, env)) return { status: 'key_needed' };
  if (typeof name !== 'string' || !namePattern.test(name)) return { status: 'invalid' };
  try {
    const inWorld = name === 'lena' || name === 'max';
    if (remove) {
      if (inWorld) return { status: 'invalid' };
      await deleteTestUser(name, secret);
      return { status: 'removed' };
    }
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
