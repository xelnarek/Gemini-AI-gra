import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email'),
  displayName: text('display_name'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const playerStats = pgTable('player_stats', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  played: integer('played').notNull().default(0),
  won: integer('won').notNull().default(0),
  bestScore: integer('best_score').notNull().default(0),
  totalScore: integer('total_score').notNull().default(0),
  currentStreak: integer('current_streak').notNull().default(0),
  bestStreak: integer('best_streak').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const soloCases = pgTable(
  'solo_cases',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    gameId: text('game_id').notNull().unique(),
    title: text('title').notNull(),
    theme: text('theme').notNull(),
    mode: text('mode').notNull(),
    won: boolean('won').notNull().default(false),
    score: integer('score').notNull().default(0),
    maxScore: integer('max_score').notNull().default(300),
    rankTitle: text('rank_title').notNull().default('Świadek Przypadkowy'),
    culpritName: text('culprit_name').notNull().default(''),
    motive: text('motive').notNull().default(''),
    method: text('method').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('solo_cases_user_created_idx').on(table.userId, table.createdAt)]
);

export const passPlayArchive = pgTable(
  'pass_play_archive',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    gameId: text('game_id').notNull().unique(),
    title: text('title').notNull(),
    theme: text('theme').notNull(),
    playerCount: integer('player_count').notNull().default(2),
    modeVariant: text('mode_variant').notNull().default('coop_npc'),
    won: boolean('won').notNull().default(false),
    culpritName: text('culprit_name').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('pass_play_user_created_idx').on(table.userId, table.createdAt)]
);
