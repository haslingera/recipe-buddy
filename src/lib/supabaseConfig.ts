// The account's server. Both values are public and meant to ship in the app: row level security decides what each
// account may read and change (supabase/migrations). Never put a secret key here. Plain values, so the server's API
// routes can use them too without loading the app's client.
export const supabaseUrl = 'https://nmjrmqyjvuxtlrpmbfze.supabase.co';
export const supabasePublishableKey = 'sb_publishable_4JckDyqvaVGx5htqYo7Nxw_kOVjEXVi';
