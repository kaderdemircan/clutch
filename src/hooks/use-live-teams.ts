import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/context/auth-context';
import { getSupabase } from '@/lib/supabase';

type Change = { table: string; filter?: string };
type Result<T> = { key: string; data?: T; error?: string; loading: boolean };

export function useLiveTeams<T>(key: string, load: (userId: string) => Promise<T>, changes: readonly Change[], enabled = true) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const requestKey = `${userId ?? ''}:${key}`;
  const [value, setValue] = useState<Result<T>>();
  const request = useRef(0);
  const channelId = useId();

  const refresh = useCallback(async () => {
    if (!userId || !enabled) return;
    const id = ++request.current;
    setValue((previous) => previous?.key === requestKey ? { ...previous, loading: true } : { key: requestKey, loading: true });
    try {
      const data = await load(userId);
      if (request.current === id) setValue({ key: requestKey, data, loading: false });
    } catch (error) {
      if (request.current === id) {
        setValue((previous) => ({ key: requestKey, data: previous?.key === requestKey ? previous.data : undefined,
          error: error instanceof Error ? error.message : 'Could not load data.', loading: false }));
      }
    }
  }, [enabled, load, requestKey, userId]);

  useEffect(() => {
    if (!userId || !enabled) return;

    let active = true;
    let scheduled: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if (!active) return;
      clearTimeout(scheduled);
      scheduled = setTimeout(() => { void refresh(); }, 150);
    };
    schedule();
    const channel = getSupabase().channel(`mlbb-${channelId}-${requestKey}`);
    for (const { table, filter } of changes) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: filter?.replace('$user', userId) }, schedule);
    }
    channel.subscribe((status) => { if (status === 'SUBSCRIBED') schedule(); });
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') schedule(); });
    return () => {
      active = false;
      clearTimeout(scheduled);
      appState.remove();
      void getSupabase().removeChannel(channel);
    };
  }, [channelId, changes, enabled, refresh, requestKey, userId]);

  const current = value?.key === requestKey ? value : undefined;
  return { ...current, loading: !!userId && enabled && (current?.loading ?? true), refresh, userId };
}
