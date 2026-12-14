import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';

import { AppState, Platform } from 'react-native';
import { setPushAccount, unlinkPushDevice } from '@/lib/push-platform';
import { authCallbackUrl, MIN_PASSWORD_LENGTH } from '@/lib/auth';
import { saveProfileAvatar } from '@/lib/profile-avatar';
import { authStorage, getSupabase, isSupabaseConfigured } from '@/lib/supabase';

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

type AuthResult = { error: Error | null };

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  needsPasswordReset: boolean;
  user: AppUser | null;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (
    email: string, password: string, username: string | undefined, initialGame: SupportedGame,
  ) => Promise<AuthResult & { needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<AuthResult>;
  consumeAuthCode: (code: string, flow: 'confirmation' | 'recovery') => Promise<AuthResult>;
  finishPasswordReset: (password: string) => Promise<AuthResult>;
  updateAvatar: (image: ArrayBuffer | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);
const recoveryKey = 'clutch.auth.recovery';

function asError(error: unknown) {
  return error instanceof Error ? error : new Error('Authentication failed. Please try again.');
}

function fallbackUser(user: SupabaseUser): AppUser {
  return {
    id: user.id,
    name: user.user_metadata?.display_name || user.email?.split('@')[0] || 'Player',
    email: user.email ?? '',
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [needsPasswordReset, setNeedsPasswordReset] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const exchange = useRef<{ code: string; flow: string; promise: Promise<AuthResult> }>(undefined);
  const exchanging = useRef(false);
  const recoveryRequired = useRef(false);
  const recoveryEvent = useRef(false);

  const requireRecovery = useCallback((required: boolean) => {
    recoveryRequired.current = required;
    setNeedsPasswordReset(required);
  }, []);
  const appSession = needsPasswordReset ? null : session;
  const userId = appSession?.user.id;
  const email = appSession?.user.email ?? '';
  const user = appSession ? (profile?.id === userId ? profile : fallbackUser(appSession.user)) : null;

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = getSupabase();
    let active = true;
    const recovery = authStorage.getItem(recoveryKey).catch(() => null);
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'INITIAL_SESSION') {
        void recovery.then((saved) => {
          if (!active) return;
          requireRecovery(!!nextSession && saved === 'required');
          setSession(nextSession);
          setIsLoading(false);
        });
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        recoveryEvent.current = true;
        requireRecovery(true);
      }
      if (event === 'SIGNED_OUT') {
        requireRecovery(false);
        setProfile(null);
        void authStorage.removeItem(recoveryKey).catch(() => {});
      }
      setSession(nextSession);
    });

    const appState = Platform.OS === 'web' ? undefined : AppState.addEventListener('change', (state) => {
      if (state === 'active') void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      appState?.remove();
    };
  }, [requireRecovery]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void getSupabase().from('profiles').select('username,display_name,avatar_url')
      .eq('id', userId).abortSignal(controller.signal).maybeSingle().then(({ data }) => {
        if (!controller.signal.aborted && data) {
          setProfile({
            id: userId,
            name: data.display_name || data.username || 'Player',
            email,
            avatarUrl: data.avatar_url,
          });
        }
      });
    return () => controller.abort();
  }, [userId, email]);

  async function signIn(email: string, password: string): Promise<AuthResult> {
    try {
      const { data, error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
      return { error: error ?? (data.session ? null : new Error('No session was created. Please try signing in again.')) };
    } catch (error) {
      return { error: asError(error) };
    }
  }

  async function signUp(email: string, password: string, username: string | undefined, initialGame: SupportedGame) {
    try {
      const name = username?.trim() || email.trim().split('@')[0];
      const { data, error } = await getSupabase().auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: authCallbackUrl('confirmation'),
          data: { username: name, display_name: name, initial_game: initialGame },
        },
      });
      return { error, needsEmailConfirmation: !error && !data.session };
    } catch (error) {
      return { error: asError(error) };
    }
  }

  const signOut = useCallback(async () => {
    await unlinkPushDevice(true).catch(() => {});
    const auth = getSupabase().auth;
    const { error } = await auth.signOut({ scope: 'local' });
    if (error) {
      const { data } = await auth.getSession();
      setPushAccount(data.session?.user.id);
      throw error;
    }
  }, []);

  async function resetPassword(email: string): Promise<AuthResult> {
    try {
      const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: authCallbackUrl('recovery'),
      });
      return { error };
    } catch (error) {
      return { error: asError(error) };
    }
  }

  const consumeAuthCode = useCallback((code: string, flow: 'confirmation' | 'recovery') => {
    if (exchange.current?.code === code && exchange.current.flow === flow) return exchange.current.promise;
    if (recoveryRequired.current || exchanging.current) {
      return Promise.resolve({ error: new Error('Finish the current authentication request first.') });
    }
    exchanging.current = true;
    const promise = (async (): Promise<AuthResult> => {
      let recoveryStarted = false;
      try {
        if (flow === 'recovery') {
          await authStorage.setItem(recoveryKey, 'required');
          requireRecovery(true);
          recoveryStarted = true;
        }
        recoveryEvent.current = false;
        const { data, error } = await getSupabase().auth.exchangeCodeForSession(code);
        if (error) throw error;
        if (!data.session || recoveryEvent.current !== (flow === 'recovery')) {
          await signOut();
          throw new Error('This link does not match the requested action.');
        }
        return { error: null };
      } catch (error) {
        if (recoveryStarted) {
          await authStorage.removeItem(recoveryKey).catch(() => {});
          requireRecovery(false);
        }
        return { error: asError(error) };
      } finally {
        exchanging.current = false;
      }
    })();
    exchange.current = { code, flow, promise };
    return promise;
  }, [requireRecovery, signOut]);

  async function finishPasswordReset(password: string): Promise<AuthResult> {
    if (!needsPasswordReset || !session) return { error: new Error('Open a valid password reset link first.') };
    if (password.length < MIN_PASSWORD_LENGTH) return { error: new Error('Enter a longer password.') };
    try {
      const { error } = await getSupabase().auth.updateUser({ password });
      if (error) throw error;
      await signOut();
      return { error: null };
    } catch (error) {
      return { error: asError(error) };
    }
  }

  async function updateAvatar(image: ArrayBuffer | null) {
    if (!session) throw new Error('Sign in to change your profile photo.');
    const account = fallbackUser(session.user);
    const avatarUrl = await saveProfileAvatar(account.id, image);
    setProfile((previous) => ({ ...(previous?.id === account.id ? previous : account), avatarUrl }));
  }

  return (
    <AuthContext.Provider value={{
      isAuthenticated: !!session, isLoading, needsPasswordReset, user, session: appSession,
      signIn, signUp, signOut, resetPassword, consumeAuthCode, finishPasswordReset, updateAvatar,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is missing.');
  return context;
}
