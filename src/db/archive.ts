import { desc, eq } from 'drizzle-orm';
import { getDb, hasSqlConfig } from './index.ts';
import { passPlayArchive, playerStats, soloCases, users } from './schema.ts';

export class ArchiveDbError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ArchiveDbError';
  }
}

export interface ArchiveUserInput {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface SaveSoloCaseInput {
  gameId: string;
  title: string;
  theme: string;
  mode: string;
  won: boolean;
  score: number;
  maxScore: number;
  rankTitle: string;
  culpritName: string;
  motive: string;
  method: string;
}

export interface SavePassPlayInput {
  gameId: string;
  title: string;
  theme: string;
  playerCount: number;
  modeVariant: 'saboteur' | 'coop_npc';
  won: boolean;
  culpritName: string;
}

export interface LeaderboardEntry {
  displayName: string;
  bestScore: number;
  won: number;
  played: number;
}

async function ensureUserRow(
  tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],
  user: ArchiveUserInput
) {
  const [row] = await tx
    .insert(users)
    .values({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: user.email,
        displayName: user.displayName,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}

export async function recordSoloCaseInDb(user: ArchiveUserInput, entry: SaveSoloCaseInput) {
  if (!hasSqlConfig()) throw new ArchiveDbError('Baza danych nie jest obecnie dostępna.');
  try {
    const db = getDb();
    return await db.transaction(async (tx) => {
      const userRow = await ensureUserRow(tx, user);
      const inserted = await tx
        .insert(soloCases)
        .values({
          userId: userRow.id,
          gameId: entry.gameId,
          title: entry.title,
          theme: entry.theme,
          mode: entry.mode,
          won: entry.won,
          score: entry.score,
          maxScore: entry.maxScore,
          rankTitle: entry.rankTitle,
          culpritName: entry.culpritName,
          motive: entry.motive,
          method: entry.method,
        })
        .onConflictDoNothing({ target: soloCases.gameId })
        .returning({ id: soloCases.id });

      const existingStats = await tx
        .select()
        .from(playerStats)
        .where(eq(playerStats.userId, userRow.id))
        .limit(1);

      if (inserted.length > 0 || existingStats.length === 0) {
        const prev = existingStats[0];
        const isNew = inserted.length > 0;
        const nextPlayed = (prev?.played ?? 0) + (isNew ? 1 : 0);
        const nextWon = (prev?.won ?? 0) + (isNew && entry.won ? 1 : 0);
        const nextBestScore = Math.max(prev?.bestScore ?? 0, entry.score);
        const nextTotalScore = (prev?.totalScore ?? 0) + (isNew ? entry.score : 0);
        const nextStreak = isNew
          ? entry.won
            ? (prev?.currentStreak ?? 0) + 1
            : 0
          : prev?.currentStreak ?? 0;
        const nextBestStreak = Math.max(prev?.bestStreak ?? 0, nextStreak);

        await tx
          .insert(playerStats)
          .values({
            userId: userRow.id,
            played: nextPlayed,
            won: nextWon,
            bestScore: nextBestScore,
            totalScore: nextTotalScore,
            currentStreak: nextStreak,
            bestStreak: nextBestStreak,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: playerStats.userId,
            set: {
              played: nextPlayed,
              won: nextWon,
              bestScore: nextBestScore,
              totalScore: nextTotalScore,
              currentStreak: nextStreak,
              bestStreak: nextBestStreak,
              updatedAt: new Date(),
            },
          });
      }

      return { saved: inserted.length > 0 };
    });
  } catch (err) {
    throw new ArchiveDbError('Nie udało się zapisać sprawy w archiwum.', { cause: err });
  }
}

export async function recordPassPlayInDb(user: ArchiveUserInput, entry: SavePassPlayInput) {
  if (!hasSqlConfig()) throw new ArchiveDbError('Baza danych nie jest obecnie dostępna.');
  try {
    const db = getDb();
    return await db.transaction(async (tx) => {
      const userRow = await ensureUserRow(tx, user);
      const inserted = await tx
        .insert(passPlayArchive)
        .values({
          userId: userRow.id,
          gameId: entry.gameId,
          title: entry.title,
          theme: entry.theme,
          playerCount: entry.playerCount,
          modeVariant: entry.modeVariant,
          won: entry.won,
          culpritName: entry.culpritName,
        })
        .onConflictDoNothing({ target: passPlayArchive.gameId })
        .returning({ id: passPlayArchive.id });
      return { saved: inserted.length > 0 };
    });
  } catch (err) {
    throw new ArchiveDbError('Nie udało się zapisać partii Pass & Play.', { cause: err });
  }
}

export async function getUserArchiveFromDb(uid: string) {
  if (!hasSqlConfig()) throw new ArchiveDbError('Baza danych nie jest obecnie dostępna.');
  try {
    const db = getDb();
    const [userRow] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!userRow) {
      return {
        stats: { played: 0, won: 0, bestScore: 0, totalScore: 0, currentStreak: 0, bestStreak: 0 },
        soloHistory: [],
        passPlayHistory: [],
      };
    }

    const [statsRow] = await db
      .select()
      .from(playerStats)
      .where(eq(playerStats.userId, userRow.id))
      .limit(1);

    const soloRows = await db
      .select({
        id: soloCases.gameId,
        title: soloCases.title,
        theme: soloCases.theme,
        mode: soloCases.mode,
        won: soloCases.won,
        score: soloCases.score,
        maxScore: soloCases.maxScore,
        rankTitle: soloCases.rankTitle,
        culpritName: soloCases.culpritName,
        createdAt: soloCases.createdAt,
      })
      .from(soloCases)
      .where(eq(soloCases.userId, userRow.id))
      .orderBy(desc(soloCases.createdAt))
      .limit(50);

    const ppRows = await db
      .select({
        id: passPlayArchive.gameId,
        title: passPlayArchive.title,
        theme: passPlayArchive.theme,
        playerCount: passPlayArchive.playerCount,
        modeVariant: passPlayArchive.modeVariant,
        won: passPlayArchive.won,
        culpritName: passPlayArchive.culpritName,
        createdAt: passPlayArchive.createdAt,
      })
      .from(passPlayArchive)
      .where(eq(passPlayArchive.userId, userRow.id))
      .orderBy(desc(passPlayArchive.createdAt))
      .limit(30);

    return {
      stats: {
        played: statsRow?.played ?? 0,
        won: statsRow?.won ?? 0,
        bestScore: statsRow?.bestScore ?? 0,
        totalScore: statsRow?.totalScore ?? 0,
        currentStreak: statsRow?.currentStreak ?? 0,
        bestStreak: statsRow?.bestStreak ?? 0,
      },
      soloHistory: soloRows.map((row) => ({
        schemaVersion: 1,
        id: row.id,
        dateIso: row.createdAt.toISOString(),
        title: row.title,
        theme: row.theme,
        mode: row.mode,
        won: row.won,
        score: row.score,
        rankTitle: row.rankTitle,
        culpritName: row.culpritName,
      })),
      passPlayHistory: ppRows.map((row) => ({
        id: row.id,
        dateIso: row.createdAt.toISOString(),
        title: row.title,
        theme: row.theme,
        playerCount: row.playerCount,
        modeVariant: row.modeVariant,
        won: row.won,
        culpritName: row.culpritName,
      })),
    };
  } catch (err) {
    throw new ArchiveDbError('Nie udało się odczytać archiwum spraw.', { cause: err });
  }
}

export async function getLeaderboardFromDb(limit = 10): Promise<LeaderboardEntry[]> {
  if (!hasSqlConfig()) return [];
  try {
    const db = getDb();
    const rows = await db
      .select({
        displayName: users.displayName,
        bestScore: playerStats.bestScore,
        won: playerStats.won,
        played: playerStats.played,
      })
      .from(playerStats)
      .innerJoin(users, eq(playerStats.userId, users.id))
      .orderBy(desc(playerStats.bestScore), desc(playerStats.won))
      .limit(Math.max(1, Math.min(25, limit)));

    return rows.map((row) => ({
      displayName: row.displayName?.trim() || 'Anonimowy Śledczy',
      bestScore: row.bestScore,
      won: row.won,
      played: row.played,
    }));
  } catch (err) {
    throw new ArchiveDbError('Nie udało się odczytać rankingu śledczych.', { cause: err });
  }
}

export async function clearUserArchiveFromDb(uid: string) {
  if (!hasSqlConfig()) throw new ArchiveDbError('Baza danych nie jest obecnie dostępna.');
  try {
    const db = getDb();
    const [userRow] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!userRow) return { deleted: false };
    await db.transaction(async (tx) => {
      await tx.delete(soloCases).where(eq(soloCases.userId, userRow.id));
      await tx.delete(passPlayArchive).where(eq(passPlayArchive.userId, userRow.id));
      await tx.delete(playerStats).where(eq(playerStats.userId, userRow.id));
    });
    return { deleted: true };
  } catch (err) {
    throw new ArchiveDbError('Nie udało się wyczyścić archiwum.', { cause: err });
  }
}
