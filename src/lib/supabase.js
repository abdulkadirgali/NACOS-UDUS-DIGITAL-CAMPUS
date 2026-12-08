import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase env vars missing. Copy .env.example to .env and fill in your values.'
  );
} else if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/i.test(supabaseUrl)) {
  // e.g. "https://supabase.co" (no project ref) is blocked by the CSP and never reaches the API.
  console.error(
    `VITE_SUPABASE_URL looks wrong ("${supabaseUrl}"). It must be your project URL, e.g. https://<project-ref>.supabase.co`
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export default supabase;