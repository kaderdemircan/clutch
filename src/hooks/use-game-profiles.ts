import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/context/auth-context';
import { loadGameProfiles, type GameProfile } from '@/lib/game-profile';

export function useGameProfiles() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [result, setResult] = useState<{ userId: string; reloadCount: number; profiles: GameProfile[]; error?: string }>();
  const [reloadCount, setReloadCount] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!userId) return;
    let active = true;
    loadGameProfiles(userId).then(
      (profiles) => { if (active) setResult({ userId, reloadCount, profiles }); },
      (error: Error) => { if (active) setResult({ userId, reloadCount, profiles: [], error: error.message }); },
    );
    return () => { active = false; };
  }, [userId, reloadCount]));

  const current = userId && result?.userId === userId && result.reloadCount === reloadCount ? result : undefined;
  return {
    profiles: current?.profiles ?? [],
    error: current?.error,
    loading: !!userId && !current,
    reload: () => setReloadCount((count) => count + 1),
  };
}
