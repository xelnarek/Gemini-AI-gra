import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from './constants';

export {
  canTransition,
  canTransitionPhase,
  FINALE_TITLES,
  getActivePlayers,
  pauseRoundTimer,
  pickHotSeatTarget,
  rankTitleFromScore,
  resumeRoundTimer,
  scoreDuoDuel,
  scoreSoloGame,
  tallyMultiVotes,
  type ActivePlayerRef,
  type MultiTallyResult,
  type SoloScoreResult,
} from './scoring';

export function generateRoomCode(randomFn: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.floor(randomFn() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[Math.min(idx, ROOM_CODE_ALPHABET.length - 1)];
  }
  return code;
}

export function isValidRoomCode(code: string): boolean {
  if (code.length !== ROOM_CODE_LENGTH) return false;
  for (const ch of code) {
    if (!ROOM_CODE_ALPHABET.includes(ch)) return false;
  }
  return true;
}

export function extractJson(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    return trimmed.slice(firstBracket, lastBracket + 1);
  }
  return trimmed;
}

export function recommendedApiUsage(
  playerCount: number,
  current: 'ultra' | 'eco' | 'dynamic'
): 'ultra' | 'eco' | 'dynamic' {
  if (playerCount >= 7 && current === 'ultra') {
    return 'eco';
  }
  return current;
}

export function formatPlayerFallback(nick: string): string {
  const clean = nick.trim() || 'nieznany';
  return `gracz „${clean}”`;
}
