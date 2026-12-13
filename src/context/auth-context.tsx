import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';

import { saveProfileAvatar } from '@/lib/profile-avatar';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

export type SupportedGame = 'mlbb' | 'lol' | 'valorant';

export interface GameMatch {
  id: string;
  heroOrAgent: string;
  result: 'VICTORY' | 'DEFEAT';
  kda: string;
  roleOrPosition: string;
  isMvp?: boolean;
  scoreOrRating?: string;
  statExtra?: string;
}

export interface GameAccount {
  game: SupportedGame;
  gameTitle: string;
  gameEmail: string;
  gameTag: string;
  region: string;
  rank: string;
  isVerified: boolean;
  lastSyncedAt: string;
  favoriteCharacters: string[];
  matches: GameMatch[];
  stats: {
    winRate: string;
    totalMatches: number;
    mvpCount: number;
    killAvg: string;
    deathAvg: string;
    assistAvg: string;
    secondaryMetricLabel: string;
    secondaryMetricValue: string;
  };
}

export const GAME_PRESETS: Record<
  SupportedGame,
  {
    title: string;
    defaultRank: string;
    defaultRegion: string;
    favoriteCharacters: string[];
    stats: GameAccount['stats'];
    matches: GameMatch[];
  }
> = {
  mlbb: {
    title: 'Mobile Legends: Bang Bang',
    defaultRank: 'Mythic Immortal (124 Stars)',
    defaultRegion: 'Global / TR',
    favoriteCharacters: ['Benedetta', 'Chou', 'Paquito'],
    stats: {
      winRate: '64%',
      totalMatches: 218,
      mvpCount: 32,
      killAvg: '19.8',
      deathAvg: '2.5',
      assistAvg: '5.8',
      secondaryMetricLabel: 'Push Rate',
      secondaryMetricValue: '74%',
    },
    matches: [
      { id: 'm1', heroOrAgent: 'Benedetta', result: 'VICTORY', kda: '24 / 3 / 4', roleOrPosition: 'EXP Lane', isMvp: true, statExtra: '18.2k Gold' },
      { id: 'm2', heroOrAgent: 'Chou', result: 'VICTORY', kda: '18 / 2 / 6', roleOrPosition: 'EXP Lane', isMvp: true, statExtra: '14.5k Gold' },
      { id: 'm3', heroOrAgent: 'Paquito', result: 'VICTORY', kda: '21 / 4 / 5', roleOrPosition: 'EXP Lane', isMvp: false, statExtra: '16.0k Gold' },
      { id: 'm4', heroOrAgent: 'Benedetta', result: 'VICTORY', kda: '16 / 1 / 8', roleOrPosition: 'EXP Lane', isMvp: false, statExtra: '15.1k Gold' },
      { id: 'm5', heroOrAgent: 'Fanny', result: 'DEFEAT', kda: '12 / 6 / 3', roleOrPosition: 'Jungler', isMvp: false, statExtra: '12.8k Gold' },
    ],
  },
  lol: {
    title: 'League of Legends',
    defaultRank: 'Grandmaster (480 LP)',
    defaultRegion: 'EU West',
    favoriteCharacters: ['Ahri', 'Jinx', 'Yasuo'],
    stats: {
      winRate: '67%',
      totalMatches: 284,
      mvpCount: 46,
      killAvg: '11.4',
      deathAvg: '3.1',
      assistAvg: '8.6',
      secondaryMetricLabel: 'CS/Min',
      secondaryMetricValue: '8.9',
    },
    matches: [
      { id: 'l1', heroOrAgent: 'Ahri', result: 'VICTORY', kda: '14 / 2 / 9', roleOrPosition: 'Mid Lane', isMvp: true, statExtra: '248 CS' },
      { id: 'l2', heroOrAgent: 'Jinx', result: 'VICTORY', kda: '19 / 3 / 7', roleOrPosition: 'Bot Lane', isMvp: true, statExtra: '312 CS' },
      { id: 'l3', heroOrAgent: 'Yasuo', result: 'VICTORY', kda: '11 / 4 / 8', roleOrPosition: 'Mid Lane', isMvp: false, statExtra: '260 CS' },
      { id: 'l4', heroOrAgent: 'Lee Sin', result: 'VICTORY', kda: '9 / 1 / 14', roleOrPosition: 'Jungler', isMvp: false, statExtra: '185 CS' },
      { id: 'l5', heroOrAgent: 'Sylas', result: 'DEFEAT', kda: '8 / 7 / 5', roleOrPosition: 'Mid Lane', isMvp: false, statExtra: '194 CS' },
    ],
  },
  valorant: {
    title: 'Valorant',
    defaultRank: 'Immortal 3 (310 RR)',
    defaultRegion: 'Frankfurt',
    favoriteCharacters: ['Jett', 'Reyna', 'Omen'],
    stats: {
      winRate: '62%',
      totalMatches: 195,
      mvpCount: 39,
      killAvg: '21.6',
      deathAvg: '11.2',
      assistAvg: '6.4',
      secondaryMetricLabel: 'Headshot %',
      secondaryMetricValue: '34.2%',
    },
    matches: [
      { id: 'v1', heroOrAgent: 'Jett', result: 'VICTORY', kda: '28 / 11 / 4', roleOrPosition: 'Duelist', isMvp: true, statExtra: 'ACS 342' },
      { id: 'v2', heroOrAgent: 'Reyna', result: 'VICTORY', kda: '24 / 13 / 6', roleOrPosition: 'Duelist', isMvp: true, statExtra: 'ACS 298' },
      { id: 'v3', heroOrAgent: 'Omen', result: 'VICTORY', kda: '18 / 9 / 12', roleOrPosition: 'Controller', isMvp: false, statExtra: 'ACS 245' },
      { id: 'v4', heroOrAgent: 'Sova', result: 'VICTORY', kda: '15 / 8 / 16', roleOrPosition: 'Initiator', isMvp: false, statExtra: 'ACS 215' },
      { id: 'v5', heroOrAgent: 'Jett', result: 'DEFEAT', kda: '22 / 18 / 3', roleOrPosition: 'Duelist', isMvp: false, statExtra: 'ACS 260' },
    ],
  },
};

export interface AppUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: AppUser | null;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (
    email: string,
    password: string,
    username: string | undefined,
    initialGame: SupportedGame
  ) => Promise<{ error: Error | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  updateAvatar: (image: ArrayBuffer | null) => Promise<void>;
  login: (email?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isLoading: true,
  user: null,
  session: null,
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signOut: async () => {},
  resetPassword: async () => ({ error: null }),
  updateAvatar: async () => { throw new Error('Sign in to change your profile photo.'); },
  login: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);

  // Helper to sync user profile with Supabase PostgreSQL database
  const syncProfile = async (supabaseUser: SupabaseUser) => {
    try {
      const email = supabaseUser.email ?? '';
      const fallbackName = email ? email.split('@')[0] : 'Player';

      // 1. Fetch profile from public.profiles
      const { data: profile } = await getSupabase()
        .from('profiles')
        .select('*')
        .eq('id', supabaseUser.id)
        .maybeSingle();

      if (profile) {
        setUser({
          id: supabaseUser.id,
          name: profile.display_name || profile.username || fallbackName,
          email,
          avatarUrl: profile.avatar_url,
        });
      } else {
        // Create profile row if it doesn't exist yet
        const username =
          (supabaseUser.user_metadata?.username as string) || fallbackName.toLowerCase();
        const displayName =
          (supabaseUser.user_metadata?.display_name as string) || fallbackName;

        await getSupabase().from('profiles').upsert({
          id: supabaseUser.id,
          username,
          display_name: displayName,
        });

        setUser({
          id: supabaseUser.id,
          name: displayName,
          email,
        });
      }

    } catch (err) {
      console.warn('Profile synchronization error:', err);
      // Fallback local user
      setUser({
        id: supabaseUser.id,
        name: supabaseUser.email ? supabaseUser.email.split('@')[0] : 'Player',
        email: supabaseUser.email ?? 'player@clutch.gg',
      });
    }
  };

  // Restore session on app launch
  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = getSupabase();
    let isMounted = true;

    async function restoreSession() {
      try {
        const { data: { session: initialSession }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('Supabase getSession error:', error.message);
        }

        if (initialSession?.user && isMounted) {
          setSession(initialSession);
          setIsAuthenticated(true);
          await syncProfile(initialSession.user);
        }
      } catch (err) {
        console.warn('Failed to restore session:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    // Listen for auth state changes (sign in, sign out, token refresh)
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!isMounted) return;

        setSession(newSession);

        if (newSession?.user) {
          setIsAuthenticated(true);
          await syncProfile(newSession.user);
        } else if (event === 'SIGNED_OUT') {
          setIsAuthenticated(false);
          setUser(null);
        }

        setIsLoading(false);
      }
    );

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Real Email & Password Sign In
  const signIn = async (email: string, password: string): Promise<{ error: Error | null }> => {
    try {
      const { data, error } = await getSupabase().auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { error: new Error(error.message) };
      }

      if (data.session && data.user) {
        setSession(data.session);
        setIsAuthenticated(true);
        await syncProfile(data.user);
      }

      return { error: null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Login failed') };
    }
  };

  // Real User Registration
  const signUp = async (
    email: string,
    password: string,
    username: string | undefined,
    initialGame: SupportedGame
  ): Promise<{ error: Error | null; needsEmailConfirmation?: boolean }> => {
    try {
      const trimmedEmail = email.trim();
      const autoUsername = username?.trim() || trimmedEmail.split('@')[0];

      const { data, error } = await getSupabase().auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            username: autoUsername,
            display_name: autoUsername,
            initial_game: initialGame,
          },
        },
      });

      if (error) {
        return { error: new Error(error.message), needsEmailConfirmation: false };
      }

      const needsConfirmation = !data.session;

      if (data.session && data.user) {
        setSession(data.session);
        setIsAuthenticated(true);
        await syncProfile(data.user);
      }

      return { error: null, needsEmailConfirmation: needsConfirmation };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Registration failed'), needsEmailConfirmation: false };
    }
  };

  // Real Sign Out
  const signOut = async () => {
    try {
      await getSupabase().auth.signOut();
    } catch (err) {
      console.warn('Supabase signOut error:', err);
    } finally {
      setSession(null);
      setUser(null);
      setIsAuthenticated(false);
    }
  };

  // Real Password Reset
  const resetPassword = async (email: string): Promise<{ error: Error | null }> => {
    try {
      const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim());
      if (error) {
        return { error: new Error(error.message) };
      }
      return { error: null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Password reset failed') };
    }
  };

  // Legacy/Demo login helper for backwards compatibility
  const login = (email?: string) => {
    const defaultEmail = email || 'player@clutch.gg';
    setUser({
      id: 'demo-user-id',
      name: defaultEmail.split('@')[0],
      email: defaultEmail,
    });
    setIsAuthenticated(true);
  };

  const logout = () => {
    signOut();
  };

  const updateAvatar = async (image: ArrayBuffer | null) => {
    const userId = session?.user.id;
    if (!userId) throw new Error('Sign in to change your profile photo.');

    const avatarUrl = await saveProfileAvatar(userId, image);
    setUser((previous) => previous?.id === userId ? { ...previous, avatarUrl } : previous);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        user,
        session,
        signIn,
        signUp,
        signOut,
        resetPassword,
        updateAvatar,
        login,
        logout,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
