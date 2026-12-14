import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { ClutchTheme, DarkClutchTheme, type AppTheme } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type ThemePreference = 'system' | 'light' | 'dark';
const storageKey = 'clutch.theme.preference';

type ThemeState = {
  theme: AppTheme;
  mode: 'light' | 'dark';
  preference: ThemePreference;
  ready: boolean;
  setPreference: (value: ThemePreference) => Promise<void>;
};

const ThemeContext = createContext<ThemeState | null>(null);

export function ClutchThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setValue] = useState<ThemePreference>('system');
  const [ready, setReady] = useState(false);
  const queue = useRef(Promise.resolve());
  const mode = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const value = Platform.OS === 'web'
          ? window.localStorage.getItem(storageKey)
          : await SecureStore.getItemAsync(storageKey);
        if (active && (value === 'light' || value === 'dark' || value === 'system')) setValue(value);
      } catch {
        // Follow the system if storage is unavailable.
      } finally {
        if (active) setReady(true);
      }
    }
    void restore();
    return () => { active = false; };
  }, []);

  async function setPreference(value: ThemePreference) {
    setValue(value);
    const write = queue.current.then(async () => {
      if (Platform.OS === 'web') window.localStorage.setItem(storageKey, value);
      else await SecureStore.setItemAsync(storageKey, value);
    });
    queue.current = write.catch(() => {});
    await write;
  }

  return (
    <ThemeContext.Provider value={{
      theme: mode === 'dark' ? DarkClutchTheme : ClutchTheme, mode, preference, ready, setPreference,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useClutchTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('ClutchThemeProvider is missing.');
  return value;
}

export function useThemeStyles<T>(createStyles: (theme: AppTheme) => T): T {
  const { theme } = useClutchTheme();
  return useMemo(() => createStyles(theme), [createStyles, theme]);
}
