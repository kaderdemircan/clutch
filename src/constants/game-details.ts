import type { SupportedGame } from '@/context/auth-context';

export const GAME_DETAILS = {
  mlbb: {
    short: 'MLBB', region: 'Global / TR', rank: 'Mythic', characters: 'Heroes',
    roles: ['EXP Lane', 'Jungler', 'Mid Lane', 'Gold Lane', 'Roamer'],
    placeholder: '123456789 (1234)', team: 'TEAM PHOENIX',
  },
  lol: {
    short: 'LoL', region: 'EU West', rank: 'Diamond', characters: 'Champions',
    roles: ['Top', 'Jungle', 'Mid', 'Bot / ADC', 'Support'],
    placeholder: 'PlayerName#EUW', team: 'RIFT SENTINELS',
  },
  valorant: {
    short: 'Valorant', region: 'Europe', rank: 'Ascendant', characters: 'Agents',
    roles: ['Duelist', 'Initiator', 'Controller', 'Sentinel'],
    placeholder: 'PlayerName#TR1', team: 'SPIKE GUARD',
  },
} satisfies Record<SupportedGame, {
  short: string; region: string; rank: string; characters: string;
  roles: string[]; placeholder: string; team: string;
}>;

export function parseGameId(game: SupportedGame, input: string): string | null {
  const value = input.trim();
  if (game === 'mlbb') {
    const match = /^(\d{1,20})\s*\(\s*(\d{1,10})\s*\)$/.exec(value);
    return match ? `${match[1]} (${match[2]})` : null;
  }
  const match = /^([^#\r\n]+)#([\p{L}\p{N}]{3,5})$/u.exec(value);
  const name = match?.[1].trim() ?? '';
  return match && [...name].length >= 3 && [...name].length <= 16 ? `${name}#${match[2]}` : null;
}
