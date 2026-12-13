import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { GAME_DETAILS, parseGameId } from '@/constants/game-details';
import { type SupportedGame, useAuth } from '@/context/auth-context';
import { mlbbAction, readMlbbProfile } from '@/lib/mlbb-teams';
import { isSupportedGame } from '../../supabase/functions/_shared/game-draft';

type Profile = { game: SupportedGame; id: string; role?: string; rank?: string };
type Stored = { activeGame: SupportedGame; profiles: Profile[] };
type GameSelection = Stored & {
  loading: boolean;
  save: (profile: Profile) => Promise<void>;
  select: (game: SupportedGame) => Promise<void>;
  disconnect: (game: SupportedGame) => Promise<void>;
};

const initial: Stored = { activeGame: 'mlbb', profiles: [] };
const GameContext = createContext<GameSelection | null>(null);

function decode(raw: string | null): Stored {
  if (!raw) return initial;
  const data = JSON.parse(raw) as Partial<Stored>;
  const profiles = Array.isArray(data.profiles) ? data.profiles.filter((item) =>
    item && isSupportedGame(item.game) && typeof item.id === 'string' &&
    !!parseGameId(item.game, item.id) && (!item.role || GAME_DETAILS[item.game].roles.includes(item.role)),
  ) : [];
  return { activeGame: isSupportedGame(data.activeGame) ? data.activeGame : 'mlbb', profiles };
}

function createStorage(key: string, initialGame: SupportedGame) {
  const fallback: Stored = { ...initial, activeGame: initialGame };
  let latest = fallback;
  let queue = Promise.resolve();
  return {
    async load() {
      try {
        const raw = Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
        latest = raw ? decode(raw) : fallback;
      } catch {
        latest = fallback;
      }
      return latest;
    },
    write(transform: (current: Stored) => Stored) {
      const write = queue.then(async () => {
        const next = transform(latest);
        const data = JSON.stringify(next);
        if (Platform.OS === 'web') localStorage.setItem(key, data);
        else await SecureStore.setItemAsync(key, data);
        latest = next;
        return next;
      });
      queue = write.then(() => {}, () => {});
      return write;
    },
  };
}

export function GameSelectionProvider({ children }: { children: ReactNode }) {
  const { session, user } = useAuth();
  const storageKey = `clutch.games.${session?.user.id ?? user?.id ?? 'guest'}`;
  const registrationGame: unknown = session?.user.user_metadata.initial_game;
  const initialGame = isSupportedGame(registrationGame) ? registrationGame : 'mlbb';
  const storage = useMemo(() => createStorage(storageKey, initialGame), [storageKey, initialGame]);
  const [current, setCurrent] = useState<{ storage: typeof storage; value: Stored }>();
  const loading = current?.storage !== storage;

  useEffect(() => {
    let active = true;
    void storage.load().then((value) => {
      if (active) setCurrent({ storage, value });
    });
    return () => { active = false; };
  }, [storage]);

  async function update(transform: (current: Stored) => Stored) {
    const value = await storage.write(transform);
    setCurrent((previous) => previous?.storage === storage ? { storage, value } : previous);
  }

  const userId = session?.user.id;
  const profileRevision = useRef(0);
  useEffect(() => {
    if (!userId || loading) return;
    let active = true;
    const revision = profileRevision.current;
    void readMlbbProfile(userId).then(async (profile) => {
      if (!active || !profile || revision !== profileRevision.current) return;
      const value = await storage.write((state) => revision !== profileRevision.current ? state : ({
        ...state,
        profiles: [...state.profiles.filter((entry) => entry.game !== 'mlbb'), {
          game: 'mlbb', id: profile.game_tag, role: profile.preferred_role ?? undefined, rank: profile.rank ?? undefined,
        }],
      }));
      if (active) setCurrent((previous) => previous?.storage === storage ? { storage, value } : previous);
    }).catch(() => { /* Preserve locally cached game selection when offline. */ });
    return () => { active = false; };
  }, [loading, storage, userId]);

  return (
    <GameContext.Provider value={{
      ...(loading ? initial : current.value),
      loading,
      save: async (profile) => {
        if (profile.game === 'mlbb') {
          if (!userId) throw new Error('Sign in with a CLUTCH account to save your MLBB profile.');
          profileRevision.current++;
          await mlbbAction('save_player', profile);
        }
        await update((state) => ({
          activeGame: profile.game,
          profiles: [...state.profiles.filter((item) => item.game !== profile.game), profile],
        }));
      },
      select: (game) => update((state) => ({ ...state, activeGame: game })),
      disconnect: async (game) => {
        if (game === 'mlbb' && userId) {
          profileRevision.current++;
          await mlbbAction('disconnect_player');
        }
        await update((state) => {
          const profiles = state.profiles.filter((item) => item.game !== game);
          return { profiles, activeGame: state.activeGame === game ? profiles[0]?.game ?? 'mlbb' : state.activeGame };
        });
      },
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGameSelection() {
  const context = useContext(GameContext);
  if (!context) throw new Error('GameSelectionProvider is missing.');
  return context;
}
