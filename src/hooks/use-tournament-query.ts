import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

export function useTournamentQuery<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError('');
    try {
      const result = await load();
      if (request.current === id) setData(result);
    } catch (cause) {
      if (request.current === id) setError(cause instanceof Error ? cause.message : 'Could not load tournaments.');
    } finally {
      if (request.current === id) setLoading(false);
    }
  }, [load]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { request.current += 1; };
  }, [refresh]));

  return { data, loading, error, refresh };
}
