import { FunctionsHttpError } from '@supabase/supabase-js';

import { getSupabase } from '@/lib/supabase';
import { isSupportedGame, type GameDraft, type SupportedGame } from '../../supabase/functions/_shared/game-draft';

export type GameProfile = {
  game: SupportedGame;
  draft: GameDraft;
  emailVerifiedAt: string;
  connectedAt: string;
  lastSyncedAt: string | null;
  dataSource: string;
};

type Request = { game: SupportedGame } & (
  | { action: 'send'; draft: GameDraft }
  | { action: 'verify'; challengeId: string; code: string }
  | { action: 'disconnect' }
);

export class GameLinkError extends Error {
  constructor(message: string, readonly retryAfter = 0) {
    super(message);
  }
}

export async function requestGameProfile(body: Request) {
  const { data, error } = await getSupabase().functions.invoke<{
    challengeId?: string;
    retryAfter?: number;
    ok?: boolean;
  }>('game-profile', { body, timeout: 20_000 });
  if (error instanceof FunctionsHttpError) {
    const result = await error.context.json().catch(() => null);
    throw new GameLinkError(
      result?.error || 'Game linking is temporarily unavailable. Please try again.',
      result?.retryAfter,
    );
  }
  if (error || !data) throw new Error('Could not reach game linking. Check your connection and retry.');
  return data;
}

export async function sendGameCode(game: SupportedGame, draft: GameDraft) {
  const result = await requestGameProfile({ action: 'send', game, draft });
  if (!result.challengeId || !result.retryAfter) throw new Error('Could not start email verification.');
  return { id: result.challengeId, resendAt: Date.now() + result.retryAfter * 1000 };
}

export async function loadGameProfiles(userId: string): Promise<GameProfile[]> {
  const { data, error } = await getSupabase().from('game_accounts')
    .select('game, game_tag, game_email, rank, player_id, server_id, tagline, region, preferred_role, preferred_agent, email_verified_at, connected_at, last_synced_at, data_source')
    .eq('user_id', userId)
    .not('email_verified_at', 'is', null)
    .order('connected_at', { ascending: false });
  if (error) throw new Error('Could not load your game profiles. Please try again.');
  return data.filter((row) => isSupportedGame(row.game)).map((row) => ({
    game: row.game,
    emailVerifiedAt: row.email_verified_at,
    connectedAt: row.connected_at,
    lastSyncedAt: row.last_synced_at,
    dataSource: row.data_source,
    draft: {
      playerId: row.player_id ?? '',
      serverId: row.server_id ?? '',
      nickname: row.game_tag,
      tagline: row.tagline ?? '',
      region: row.region ?? '',
      rank: row.rank ?? '',
      role: row.preferred_role ?? '',
      agent: row.preferred_agent ?? '',
      email: row.game_email ?? '',
    },
  }));
}
