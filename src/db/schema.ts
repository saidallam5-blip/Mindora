import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Learner'),
  avatarUrl: text('avatar_url'),
  xp: integer('xp').notNull().default(0),
  level: integer('level').notNull().default(1),
  coins: integer('coins').notNull().default(100),
  currentStreak: integer('current_streak').notNull().default(0),
  bestStreak: integer('best_streak').notNull().default(0),
  lastActiveDate: text('last_active_date'),
  subscriptionTier: text('subscription_tier').notNull().default('free'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  language: text('language').notNull().default('en'),
  theme: text('theme').notNull().default('light'),
  arabicNumerals: text('arabic_numerals').notNull().default('western'),
  soundEnabled: boolean('sound_enabled').notNull().default(true),
  dailyGoal: integer('daily_goal').notNull().default(10),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userProgress = pgTable('user_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  campaignLevel: integer('campaign_level').notNull().default(1),
  unlockedMechanics: jsonb('unlocked_mechanics')
    .$type<string[]>()
    .notNull()
    .default(['target-number', 'rapid-calc']),
  totalCompleted: integer('total_completed').notNull().default(0),
  totalCorrect: integer('total_correct').notNull().default(0),
  totalTimeMs: integer('total_time_ms').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const skillProfiles = pgTable(
  'skill_profiles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    skillCategory: text('skill_category').notNull(),
    difficultyTier: integer('difficulty_tier').notNull().default(1),
    rating: integer('rating').notNull().default(1000),
    attemptsCount: integer('attempts_count').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    avgTimeMs: integer('avg_time_ms').notNull().default(0),
    consecutiveCorrect: integer('consecutive_correct').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('skill_profiles_user_cat_idx').on(table.userId, table.skillCategory),
  ],
);

export const challengeAttempts = pgTable('challenge_attempts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  challengeFingerprint: text('challenge_fingerprint').notNull(),
  gameId: text('game_id').notNull(),
  skillCategory: text('skill_category').notNull(),
  gameMode: text('game_mode').notNull().default('zen'),
  difficulty: integer('difficulty').notNull().default(1),
  promptText: text('prompt_text').notNull(),
  expectedAnswer: text('expected_answer').notNull(),
  userAnswer: text('user_answer').notNull(),
  isCorrect: boolean('is_correct').notNull(),
  responseTimeMs: integer('response_time_ms').notNull(),
  hintsUsed: integer('hints_used').notNull().default(0),
  xpEarned: integer('xp_earned').notNull().default(0),
  mistakeType: text('mistake_type'),
  explanationText: text('explanation_text'),
  reviewed: boolean('reviewed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userAchievements = pgTable(
  'user_achievements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    achievementKey: text('achievement_key').notNull(),
    unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_achievements_user_key_idx').on(table.userId, table.achievementKey),
  ],
);

export const dailyChallenges = pgTable(
  'daily_challenges',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    challengeDate: text('challenge_date').notNull(),
    seed: text('seed').notNull(),
    score: integer('score').notNull(),
    accuracy: integer('accuracy').notNull(),
    timeMs: integer('time_ms').notNull(),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('daily_challenges_user_date_idx').on(table.userId, table.challengeDate),
  ],
);

export const aiConversations = pgTable('ai_conversations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  language: text('language').notNull().default('en'),
  contextGameId: text('context_game_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiMessages = pgTable('ai_messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .references(() => aiConversations.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  structuredData: jsonb('structured_data').$type<Record<string, unknown> | null>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiUsageLogs = pgTable(
  'ai_usage_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    usageDate: text('usage_date').notNull(),
    messageCount: integer('message_count').notNull().default(0),
  },
  (table) => [
    uniqueIndex('ai_usage_user_date_idx').on(table.userId, table.usageDate),
  ],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
  progress: one(userProgress, {
    fields: [users.id],
    references: [userProgress.userId],
  }),
  skills: many(skillProfiles),
  attempts: many(challengeAttempts),
  achievements: many(userAchievements),
  dailyChallenges: many(dailyChallenges),
  conversations: many(aiConversations),
}));

export const aiConversationsRelations = relations(aiConversations, ({ one, many }) => ({
  user: one(users, {
    fields: [aiConversations.userId],
    references: [users.id],
  }),
  messages: many(aiMessages),
}));

export const aiMessagesRelations = relations(aiMessages, ({ one }) => ({
  conversation: one(aiConversations, {
    fields: [aiMessages.conversationId],
    references: [aiConversations.id],
  }),
}));
