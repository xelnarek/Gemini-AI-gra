export type EntrySearchParams = {
  client?: string | string[];
  room?: string | string[];
};

function first(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Preserve old multiplayer invitations during the Unity-first migration. */
export function shouldUseLegacyWeb(params: EntrySearchParams): boolean {
  return first(params.client) === 'web' || Boolean(first(params.room)?.trim());
}

export function buildLegacyRoomInvite(origin: string, roomCode: string): string {
  const invite = new URL('/', origin);
  invite.searchParams.set('client', 'web');
  invite.searchParams.set('room', roomCode);
  return invite.toString();
}
