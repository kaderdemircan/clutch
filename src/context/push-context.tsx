import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { router, useRootNavigationState } from 'expo-router';
import { AppState } from 'react-native';

import { useAuth } from '@/context/auth-context';
import { useTeamNotices } from '@/context/team-notices';
import { markNoticesRead } from '@/lib/mlbb-teams';
import { isNoticeId, openNoticeDestination, readNotice } from '@/lib/notice-navigation';
import { listenForPush, listenForPushToken, setPushAccount, supportsPush, syncPushDevice, unlinkPushDevice } from '@/lib/push-platform';
import { getSupabase } from '@/lib/supabase';

type Preferences = { enabled: boolean; teams: boolean; messages: boolean; tournaments: boolean; coaching: boolean };
type PushSettings = {
  supported: boolean;
  preferences?: Preferences;
  deviceReady: boolean;
  busy: boolean;
  error: string;
  change: (key: keyof Preferences, value: boolean) => Promise<void>;
  retry: () => Promise<void>;
};
const PushContext = createContext<PushSettings | null>(null);

export function PushProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const navigation = useRootNavigationState();
  const navReady = !!navigation?.key;
  const { refresh: refreshNotices } = useTeamNotices();
  const [stored, setStored] = useState<{ userId: string; preferences: Preferences }>();
  const preferences = stored?.userId === userId ? stored?.preferences : undefined;
  const [deviceReady, setDeviceReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<string | undefined>(undefined);

  const retry = useCallback(async () => {
    if (!supportsPush || !userId || pending.current === userId) return;
    pending.current = userId;
    setBusy(true);
    setError('');
    try {
      const response = await getSupabase().rpc('get_clutch_push_preferences');
      if (response.error) throw new Error('Could not load push preferences.');
      if (pending.current === userId) setStored({ userId, preferences: response.data as Preferences });
    } catch {
      setError('Could not load push preferences. Try again.');
    } finally {
      if (pending.current === userId) {
        pending.current = undefined;
        setBusy(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    setPushAccount(userId);
    const load = setTimeout(() => void retry(), 0);
    return () => {
      clearTimeout(load);
      setPushAccount();
    };
  }, [retry, userId]);

  const enabled = preferences?.enabled === true;
  useEffect(() => {
    if (!supportsPush || !userId || !enabled) return;
    let active = true;
    const settle = (request: Promise<boolean>) => {
      void request.then((result) => {
        if (active) {
          setDeviceReady(result);
          if (result) setError('');
        }
      }).catch(() => {
        if (active) {
          setDeviceReady(false);
          setError('Could not register this device for push notifications.');
        }
      });
    };
    const state = AppState.addEventListener('change', (next) => {
      if (next === 'active') settle(syncPushDevice(userId));
    });
    const token = listenForPushToken(userId, settle);
    settle(syncPushDevice(userId));
    return () => {
      active = false;
      state.remove();
      token.remove();
    };
  }, [enabled, userId]);

  const lastTap = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!supportsPush || !navReady || !userId) return;
    let active = true;
    const unsubscribe = listenForPush(() => void refreshNotices(), (noticeId) => {
      if (!isNoticeId(noticeId) || noticeId === lastTap.current) return;
      lastTap.current = noticeId;
      void readNotice(noticeId, userId).then((notice) => {
        if (!active || !notice) return;
        if (!openNoticeDestination(notice)) router.push('/notifications');
        if (!notice.is_read) void markNoticesRead(userId, noticeId).then(refreshNotices).catch(() => {});
      }).catch(() => {
        if (active) router.push('/notifications');
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [navReady, refreshNotices, userId]);

  async function change(key: keyof Preferences, value: boolean) {
    if (!supportsPush || !userId || pending.current === userId) return;
    pending.current = userId;
    setBusy(true);
    setError('');
    try {
      if (key === 'enabled' && value) {
        if (!await syncPushDevice(userId, true)) throw new Error('Could not register this device.');
        setDeviceReady(true);
      }
      const response = await getSupabase().rpc('set_clutch_push_preference', { p_key: key, p_value: value });
      if (response.error) throw new Error('Could not save push preferences. Try again.');
      if (pending.current === userId) setStored({ userId, preferences: response.data as Preferences });
      if (key === 'enabled' && !value) {
        setDeviceReady(false);
        await unlinkPushDevice();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save push preferences.');
    } finally {
      if (pending.current === userId) {
        pending.current = undefined;
        setBusy(false);
      }
    }
  }

  return (
    <PushContext.Provider value={{ supported: supportsPush, preferences, deviceReady, busy, error, change, retry }}>
      {children}
    </PushContext.Provider>
  );
}

export function usePushSettings() {
  const state = useContext(PushContext);
  if (!state) throw new Error('PushProvider is missing.');
  return state;
}
