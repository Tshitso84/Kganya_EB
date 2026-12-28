import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let client: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export const supabase = client;

export function requireSupabase(): SupabaseClient {
  if (!client) {
    throw new Error(
      'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment or GitHub Actions variables.',
    );
  }
  return client;
}

export async function signInWithGoogle() {
  const sb = requireSupabase();
  const basePath = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  const redirectTo = `${window.location.origin}${basePath}`;
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) {
    throw error;
  }
}

export async function signOutSupabase() {
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) {
    throw error;
  }
}
