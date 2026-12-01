export const supportedGames = ['mlbb', 'lol', 'valorant'] as const;
export type SupportedGame = (typeof supportedGames)[number];

type Field = { key: string; label: string; max: number; numeric?: boolean };
const email = { key: 'email', label: 'Email address', max: 254 };
const rank = { key: 'rank', label: 'Rank', max: 50 };
const riotFields = [
  { key: 'nickname', label: 'Riot ID / Game name', max: 16 },
  { key: 'tagline', label: 'Tagline (#)', max: 6 },
  { key: 'region', label: 'Server / Region', max: 50 },
  email, rank,
] as const;

export const gameFields: Record<SupportedGame, readonly Field[]> = {
  mlbb: [
    { key: 'playerId', label: 'Player ID', max: 20, numeric: true },
    { key: 'serverId', label: 'Server ID', max: 10, numeric: true },
    { key: 'nickname', label: 'Nickname', max: 50 },
    email, rank, { key: 'role', label: 'Preferred role', max: 50 },
  ],
  lol: [...riotFields, { key: 'role', label: 'Preferred position', max: 50 }],
  valorant: [
    ...riotFields,
    { key: 'agent', label: 'Preferred agent', max: 50 },
    { key: 'role', label: 'Preferred role', max: 50 },
  ],
};

export type GameDraft = Record<string, string>;
export function isSupportedGame(value: unknown): value is SupportedGame {
  return supportedGames.some((game) => game === value);
}

export function parseGameDraft(game: SupportedGame, input: unknown): GameDraft {
  if (!input || typeof input !== 'object') throw new Error('Enter your player details.');
  const draft: GameDraft = {};
  for (const { key, label, max, numeric } of gameFields[game]) {
    const value = (input as GameDraft)[key];
    if (typeof value !== 'string' || /[\r\n]/.test(value)) throw new Error(`Enter a valid ${label.toLowerCase()}.`);
    const cleaned = key === 'tagline' ? value.trim().replace(/^#/, '') : value.trim();
    if (!cleaned || cleaned.length > (key === 'tagline' ? 5 : max) || (numeric && !/^\d+$/.test(cleaned))) {
      throw new Error(`Enter a valid ${label.toLowerCase()}.`);
    }
    draft[key] = cleaned;
  }
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(draft.email)) {
    throw new Error('Enter a valid email address.');
  }
  if (game !== 'mlbb' && (
    [...draft.nickname].length < 3 || draft.nickname.includes('#')
    || !/^[\p{L}\p{N}]{3,5}$/u.test(draft.tagline)
  )) throw new Error('Enter a Riot game name (3–16 characters) and a tagline (3–5 letters or digits).');
  return draft;
}
