import { createContext, type ReactNode, useContext } from 'react';

import { useLiveTeams } from '@/hooks/use-live-teams';
import { readNotices } from '@/lib/mlbb-teams';

const changes = [{ table: 'notifications', filter: 'user_id=eq.$user' }] as const;
const NoticeContext = createContext<ReturnType<typeof useLiveTeams<Awaited<ReturnType<typeof readNotices>>>> | null>(null);

export function TeamNoticesProvider({ children }: { children: ReactNode }) {
  const value = useLiveTeams('notifications', readNotices, changes);
  return <NoticeContext.Provider value={value}>{children}</NoticeContext.Provider>;
}

export function useTeamNotices() {
  const value = useContext(NoticeContext);
  if (!value) throw new Error('TeamNoticesProvider is missing.');
  return value;
}
