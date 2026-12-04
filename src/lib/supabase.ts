// Gives iOS and Android a `localStorage` backed by SQLite, where the session is kept. The web has its own.
import '@/i18n/storage';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { supabasePublishableKey, supabaseUrl } from './supabaseConfig';
import { testProfile } from './testProfile';

let client: SupabaseClient | null = null;

/**
 * The Supabase client, created on first use: the web build also renders on the server, which has no `localStorage`
 * and must never hold a session.
 */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        storage: localStorage,
        autoRefreshToken: true,
        persistSession: true,
        // Sign-in is a code typed into the app, never a link back into it
        detectSessionInUrl: false,
        // A test profile's tab (web) is a device of its own. The key also names the channel through which tabs pass
        // sign-ins to each other, so it has to differ, not only the storage.
        ...(testProfile() ? { storageKey: `sb-test-${testProfile()}-auth-token` } : {}),
      },
    });
    // On iOS and Android the session is only kept fresh while the app is in front
    if (Platform.OS !== 'web') {
      AppState.addEventListener('change', (state) => {
        if (state === 'active') client?.auth.startAutoRefresh();
        else client?.auth.stopAutoRefresh();
      });
    }
  }
  return client;
}
