// Signs a test profile's tab in as its test user (`?testProfile=lena` → lena@recipe-buddy.test), once, when the
// tab has no session. Only where the server has test login on; anywhere else it does nothing and the profile is just
// an empty device to sign in on by hand.
import { useEffect } from 'react';

import { useAccount } from '../account';
import { setMyName } from '../sharing';
import { supabase } from '../supabase';
import { showDevTools } from '../devTools';
import { signsInByItself, takeResetRequest, testLoginKey, testProfile } from '../testProfile';

let tried = false;

async function signInAsProfile(profile: string, reset: boolean) {
  try {
    const response = await fetch('/test-login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(testLoginKey() ? { 'x-test-login-key': testLoginKey() as string } : {}) },
      body: JSON.stringify({ name: profile, reset }),
    });
    // The key is missing or wrong: the screen atlas asks for it, then opens this address again
    if (response.status === 401 && showDevTools && window.top === window.self && window.location.pathname !== '/dev/screens') {
      window.location.replace(`/dev/screens?then=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return null;
    }
    if (!response.ok) return null;
    const { tokenHash } = (await response.json()) as { tokenHash: string };
    const { data, error } = await supabase().auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
    return error ? null : data.user?.id ?? null;
  } catch {
    return null;
  }
}

/** Used once by the root layout. */
export function useTestLogin() {
  const account = useAccount();
  const profile = testProfile();
  const signedOut = account.status === 'signedOut';
  useEffect(() => {
    if (!profile || !signedOut || tried || !signsInByItself(profile)) return;
    tried = true;
    signInAsProfile(profile, takeResetRequest()).then((userId) => {
      // The test user is called by its profile's name ("Lena"), so nothing asks for one
      if (userId) void setMyName(userId, profile.charAt(0).toUpperCase() + profile.slice(1));
    });
  }, [profile, signedOut]);
}
