import { useSyncExternalStore } from 'react';

import { supabase } from './supabase';

/** Whether someone is signed in. `unknown` only for the moment the stored session is read at start. */
export type Account =
  | { status: 'unknown' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; userId: string; email: string };

let account: Account = { status: 'unknown' };
let started = false;
const listeners = new Set<() => void>();

function set(next: Account) {
  const same =
    next.status === account.status &&
    (next.status !== 'signedIn' || (account.status === 'signedIn' && next.userId === account.userId && next.email === account.email));
  if (same) return;
  account = next;
  listeners.forEach((listener) => listener());
}

/** Starts following the session once, the first time anything asks for the account. */
function start() {
  if (started) return;
  started = true;
  supabase().auth.onAuthStateChange((_event, session) => {
    set(session?.user ? { status: 'signedIn', userId: session.user.id, email: session.user.email ?? '' } : { status: 'signedOut' });
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAccount(): Account {
  return useSyncExternalStore(
    subscribe,
    () => account,
    () => account,
  );
}

export function currentAccount(): Account {
  start();
  return account;
}

/** Why sending a code or signing in failed, as the screen tells it. */
export type SignInProblem = 'email' | 'tooMany' | 'offline' | 'failed' | 'codeWrong';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function problemOf(error: { status?: number; code?: string; message?: string; name?: string }): SignInProblem {
  if (error.status === 429 || error.code?.startsWith('over_')) return 'tooMany';
  if (error.name === 'AuthRetryableFetchError' || /fetch|network/i.test(error.message ?? '')) return 'offline';
  // Supabase answers a wrong code and one that ran out the same way ("has expired or is invalid")
  if (error.code === 'otp_expired') return 'codeWrong';
  if (error.code === 'email_address_invalid' || error.code === 'validation_failed') return 'email';
  return 'failed';
}

/** Emails a sign-in code. A new address gets an account with it. */
export async function sendCode(email: string): Promise<SignInProblem | null> {
  const address = email.trim();
  if (!emailPattern.test(address)) return 'email';
  try {
    const { error } = await supabase().auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
    if (error) {
      console.warn('Sending the code failed', error.code, error.message);
      return problemOf(error);
    }
    return null;
  } catch (error) {
    console.warn('Sending the code failed', error);
    return 'offline';
  }
}

/** Signs in with the code from the email. */
export async function verifyCode(email: string, code: string): Promise<SignInProblem | null> {
  try {
    const { error } = await supabase().auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    if (!error) return null;
    console.warn('Signing in failed', error.code, error.message);
    const problem = problemOf(error);
    return problem === 'failed' && error.status === 403 ? 'codeWrong' : problem;
  } catch (error) {
    console.warn('Signing in failed', error);
    return 'offline';
  }
}

/** The session to send to the app's own server, so it knows who imports (the daily import limit). */
export async function sessionHeaders(): Promise<Record<string, string>> {
  try {
    const { data } = await supabase().auth.getSession();
    return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {};
  } catch {
    return {};
  }
}
