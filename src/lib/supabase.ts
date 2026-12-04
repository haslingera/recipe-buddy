// Gives iOS and Android a `localStorage` backed by SQLite, where the session is kept. The web has its own.
import '@/i18n/storage';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// The account's server. Both values are public and meant to ship in the app: row level security decides what each
// account may read and change (supabase/migrations). Never put a secret key here.
export const supabaseUrl = 'https://nmjrmqyjvuxtlrpmbfze.supabase.co';
export const supabasePublishableKey = 'sb_publishable_4JckDyqvaVGx5htqYo7Nxw_kOVjEXVi';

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
