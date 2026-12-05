import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';


// ---------------------------------------------------------------------------
// Environment variables – these MUST be set in .env.local before the client
// can reach a real Supabase project. The app opens without an active session
// when they are missing.
// ---------------------------------------------------------------------------
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

// ---------------------------------------------------------------------------
// Secure storage adapter (native) / localStorage fallback (web)
// ---------------------------------------------------------------------------
const ExpoSecureStoreAdapter = {
  getItem: (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      try {
        return Promise.resolve(localStorage.getItem(key));
      } catch {
        return Promise.resolve(null);
      }
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        localStorage.setItem(key, value);
      } catch {
        // quota exceeded – silently ignore
      }
      return Promise.resolve();
    }
    return SecureStore.setItemAsync(key, value);
  },
  removeItem: (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
      return Promise.resolve();
    }
    return SecureStore.deleteItemAsync(key);
  },
};

// ---------------------------------------------------------------------------
// Supabase client singleton
// ---------------------------------------------------------------------------
let supabase: SupabaseClient | undefined;

export function getSupabase() {
  if (!isSupabaseConfigured()) {
    throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.local to connect to Supabase.');
  }

  supabase ??= createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: ExpoSecureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return supabase;
}

// ---------------------------------------------------------------------------
// Helper: check whether the client has valid credentials configured.
// Use this to skip session restoration when Supabase is unavailable.
// ---------------------------------------------------------------------------
export function isSupabaseConfigured(): boolean {
  return (
    /^https?:\/\/[^/\s]+/i.test(supabaseUrl) &&
    !supabaseUrl.includes('YOUR_PROJECT_REF') &&
    supabaseAnonKey.trim().length > 0 &&
    !supabaseAnonKey.includes('your-supabase')
  );
}
