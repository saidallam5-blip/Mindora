import { and, desc, eq } from 'drizzle-orm';
import {
  ACHIEVEMENTS,
  ALL_SKILLS,
  calculateLevelFromXp,
  createDefaultSkillProfiles,
  updateAdaptiveSkill,
} from '../engine/adaptive.ts';
import { getTodayUtcDateString } from '../engine/prng.ts';
import type { DifficultyTier, GameMode, SkillCategory } from '../engine/types.ts';
import { db } from './index.ts';
import {
  aiConversations,
  aiMessages,
  aiUsageLogs,
  challengeAttempts,
  dailyChallenges,
  skillProfiles,
  userAchievements,
  userPreferences,
  userProgress,
  users,
} from './schema.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`DB error (${context}):`, error);
  throw new Error('Database query failed. Please try again later.', { cause: error });
}

export async function syncUserFromToken(
  uid: string,
  email: string,
  displayName?: string,
  avatarUrl?: string,
) {
  try {
    const safeName = (displayName?.trim() || email.split('@')[0] || 'Learner').slice(0, 60);
    const upserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: safeName,
        avatarUrl: avatarUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: safeName,
          avatarUrl: avatarUrl ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();

    const user = upserted[0]!;

    await db
      .insert(userPreferences)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: userPreferences.userId });

    await db
      .insert(userProgress)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: userProgress.userId });

    const defaults = createDefaultSkillProfiles();
    for (const cat of ALL_SKILLS) {
      const d = defaults[cat];
      await db
        .insert(skillProfiles)
        .values({
          userId: user.id,
          skillCategory: cat,
          difficultyTier: d.difficultyTier,
          rating: d.rating,
        })
        .onConflictDoNothing({
          target: [skillProfiles.userId, skillProfiles.skillCategory],
        });
    }

    return user;
  } catch (error) {
    wrapDbError('syncUserFromToken', error);
  }
}

export async function getUserFullState(uid: string) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) return null;

    const [prefsRows, progressRows, skillRows, attemptRows, achRows, dailyRows, usageRows] =
      await Promise.all([
        db.select().from(userPreferences).where(eq(userPreferences.userId, user.id)).limit(1),
        db.select().from(userProgress).where(eq(userProgress.userId, user.id)).limit(1),
        db.select().from(skillProfiles).where(eq(skillProfiles.userId, user.id)),
        db
          .select()
          .from(challengeAttempts)
          .where(eq(challengeAttempts.userId, user.id))
          .orderBy(desc(challengeAttempts.createdAt))
          .limit(60),
        db.select().from(userAchievements).where(eq(userAchievements.userId, user.id)),
        db
          .select()
          .from(dailyChallenges)
          .where(
            and(
              eq(dailyChallenges.userId, user.id),
              eq(dailyChallenges.challengeDate, getTodayUtcDateString()),
            ),
          )
          .limit(1),
        db
          .select()
          .from(aiUsageLogs)
          .where(
            and(
              eq(aiUsageLogs.userId, user.id),
              eq(aiUsageLogs.usageDate, getTodayUtcDateString()),
            ),
          )
          .limit(1),
      ]);

    return {
      user,
      preferences: prefsRows[0] ?? null,
      progress: progressRows[0] ?? null,
      skills: skillRows,
      recentAttempts: attemptRows,
      achievements: achRows.map((a) => a.achievementKey),
      dailyCompleted: dailyRows[0] ?? null,
      aiMessagesUsedToday: usageRows[0]?.messageCount ?? 0,
    };
  } catch (error) {
    wrapDbError('getUserFullState', error);
  }
}

export async function updatePreferencesForUser(
  uid: string,
  patch: {
    language?: 'en' | 'fr' | 'ar';
    theme?: 'light' | 'dark';
    arabicNumerals?: 'western' | 'eastern';
    soundEnabled?: boolean;
    dailyGoal?: number;
    subscriptionTier?: 'free' | 'pro';
  },
) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) throw new Error('User not found');

    if (patch.subscriptionTier) {
      await db
        .update(users)
        .set({ subscriptionTier: patch.subscriptionTier, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    const prefSet: Partial<typeof userPreferences.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.language) prefSet.language = patch.language;
    if (patch.theme) prefSet.theme = patch.theme;
    if (patch.arabicNumerals) prefSet.arabicNumerals = patch.arabicNumerals;
    if (typeof patch.soundEnabled === 'boolean') prefSet.soundEnabled = patch.soundEnabled;
    if (typeof patch.dailyGoal === 'number') {
      prefSet.dailyGoal = Math.max(3, Math.min(50, Math.round(patch.dailyGoal)));
    }

    const updated = await db
      .update(userPreferences)
      .set(prefSet)
      .where(eq(userPreferences.userId, user.id))
      .returning();

    return updated[0];
  } catch (error) {
    wrapDbError('updatePreferencesForUser', error);
  }
}

export async function recordAttemptInDb(
  uid: string,
  input: {
    challengeFingerprint: string;
    gameId: string;
    skillCategory: SkillCategory;
    gameMode: GameMode;
    difficulty: DifficultyTier;
    estimatedTimeSec: number;
    promptText: string;
    expectedAnswer: string;
    userAnswer: string;
    isCorrect: boolean;
    responseTimeMs: number;
    hintsUsed: number;
    mistakeType?: string;
    explanationText?: string;
    campaignLevel?: number;
  },
) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) throw new Error('User not found');

    const skillRows = await db
      .select()
      .from(skillProfiles)
      .where(
        and(
          eq(skillProfiles.userId, user.id),
          eq(skillProfiles.skillCategory, input.skillCategory),
        ),
      )
      .limit(1);

    const defaults = createDefaultSkillProfiles()[input.skillCategory];
    const currentSkill = skillRows[0]
      ? {
          skillCategory: input.skillCategory,
          difficultyTier: Math.max(1, Math.min(6, skillRows[0].difficultyTier)) as DifficultyTier,
          rating: skillRows[0].rating,
          attemptsCount: skillRows[0].attemptsCount,
          correctCount: skillRows[0].correctCount,
          avgTimeMs: skillRows[0].avgTimeMs,
          consecutiveCorrect: skillRows[0].consecutiveCorrect,
        }
      : defaults;

    const adapted = updateAdaptiveSkill(
      currentSkill,
      input.isCorrect,
      input.responseTimeMs,
      input.estimatedTimeSec,
      input.hintsUsed,
    );

    await db
      .insert(skillProfiles)
      .values({
        userId: user.id,
        skillCategory: input.skillCategory,
        difficultyTier: adapted.next.difficultyTier,
        rating: adapted.next.rating,
        attemptsCount: adapted.next.attemptsCount,
        correctCount: adapted.next.correctCount,
        avgTimeMs: adapted.next.avgTimeMs,
        consecutiveCorrect: adapted.next.consecutiveCorrect,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [skillProfiles.userId, skillProfiles.skillCategory],
        set: {
          difficultyTier: adapted.next.difficultyTier,
          rating: adapted.next.rating,
          attemptsCount: adapted.next.attemptsCount,
          correctCount: adapted.next.correctCount,
          avgTimeMs: adapted.next.avgTimeMs,
          consecutiveCorrect: adapted.next.consecutiveCorrect,
          updatedAt: new Date(),
        },
      });

    await db.insert(challengeAttempts).values({
      userId: user.id,
      challengeFingerprint: input.challengeFingerprint,
      gameId: input.gameId,
      skillCategory: input.skillCategory,
      gameMode: input.gameMode,
      difficulty: input.difficulty,
      promptText: input.promptText.slice(0, 1200),
      expectedAnswer: input.expectedAnswer.slice(0, 300),
      userAnswer: input.userAnswer.slice(0, 300),
      isCorrect: input.isCorrect,
      responseTimeMs: Math.max(100, Math.min(3600000, Math.round(input.responseTimeMs))),
      hintsUsed: Math.max(0, Math.min(10, Math.round(input.hintsUsed))),
      xpEarned: adapted.xpEarned,
      mistakeType: input.mistakeType ?? null,
      explanationText: input.explanationText?.slice(0, 1000) ?? null,
    });

    // Update user XP, coins, streak
    const today = getTodayUtcDateString();
    const yesterdayDate = new Date();
    yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
    const yesterday = getTodayUtcDateString(yesterdayDate);

    let newStreak = user.currentStreak;
    if (user.lastActiveDate !== today) {
      newStreak = user.lastActiveDate === yesterday ? user.currentStreak + 1 : 1;
    }
    const bestStreak = Math.max(user.bestStreak, newStreak);
    const nextXp = user.xp + adapted.xpEarned;
    const { level } = calculateLevelFromXp(nextXp);

    await db
      .update(users)
      .set({
        xp: nextXp,
        level,
        coins: user.coins + adapted.coinsEarned,
        currentStreak: newStreak,
        bestStreak,
        lastActiveDate: today,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const progRows = await db
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, user.id))
      .limit(1);
    const prog = progRows[0];
    const nextCampaign =
      input.isCorrect && input.campaignLevel && prog && input.campaignLevel >= prog.campaignLevel
        ? Math.min(120, input.campaignLevel + 1)
        : (prog?.campaignLevel ?? 1);

    await db
      .update(userProgress)
      .set({
        campaignLevel: nextCampaign,
        totalCompleted: (prog?.totalCompleted ?? 0) + 1,
        totalCorrect: (prog?.totalCorrect ?? 0) + (input.isCorrect ? 1 : 0),
        totalTimeMs: (prog?.totalTimeMs ?? 0) + Math.round(input.responseTimeMs),
        updatedAt: new Date(),
      })
      .where(eq(userProgress.userId, user.id));

    // Check achievements
    const existingAch = await db
      .select()
      .from(userAchievements)
      .where(eq(userAchievements.userId, user.id));
    const owned = new Set(existingAch.map((a) => a.achievementKey));
    const newlyUnlocked: string[] = [];

    const tryUnlock = async (key: string) => {
      if (!owned.has(key)) {
        owned.add(key);
        newlyUnlocked.push(key);
        await db
          .insert(userAchievements)
          .values({ userId: user.id, achievementKey: key })
          .onConflictDoNothing();
      }
    };

    if (input.isCorrect) {
      await tryUnlock('first_solve');
      if (adapted.next.consecutiveCorrect >= 5) await tryUnlock('streak_5');
      if (input.skillCategory === 'mental-math' && input.responseTimeMs <= 6000) {
        await tryUnlock('speed_demon');
      }
      if (adapted.next.difficultyTier >= 5) {
        await tryUnlock('genius_tier');
      }
      const allUserSkills = await db
        .select()
        .from(skillProfiles)
        .where(eq(skillProfiles.userId, user.id));
      if (allUserSkills.filter((s) => s.correctCount > 0).length >= 4) {
        await tryUnlock('polymath');
      }
    }

    const achBonusXp = newlyUnlocked.reduce(
      (sum, k) => sum + (ACHIEVEMENTS.find((a) => a.key === k)?.xpBonus ?? 0),
      0,
    );
    if (achBonusXp > 0) {
      const updatedTotalXp = nextXp + achBonusXp;
      await db
        .update(users)
        .set({
          xp: updatedTotalXp,
          level: calculateLevelFromXp(updatedTotalXp).level,
        })
        .where(eq(users.id, user.id));
    }

    return {
      xpEarned: adapted.xpEarned + achBonusXp,
      coinsEarned: adapted.coinsEarned,
      tierChanged: adapted.tierChanged,
      nextTier: adapted.next.difficultyTier,
      newlyUnlocked,
    };
  } catch (error) {
    wrapDbError('recordAttemptInDb', error);
  }
}

export async function markAttemptReviewedInDb(uid: string, attemptId: number) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) throw new Error('User not found');

    await db
      .update(challengeAttempts)
      .set({ reviewed: true })
      .where(and(eq(challengeAttempts.id, attemptId), eq(challengeAttempts.userId, user.id)));
  } catch (error) {
    wrapDbError('markAttemptReviewedInDb', error);
  }
}

export async function recordDailyCompletionInDb(
  uid: string,
  dateStr: string,
  seed: string,
  score: number,
  accuracy: number,
  timeMs: number,
) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) throw new Error('User not found');

    const inserted = await db
      .insert(dailyChallenges)
      .values({
        userId: user.id,
        challengeDate: dateStr,
        seed,
        score,
        accuracy,
        timeMs,
      })
      .onConflictDoNothing({
        target: [dailyChallenges.userId, dailyChallenges.challengeDate],
      })
      .returning();

    if (inserted.length > 0) {
      await db
        .insert(userAchievements)
        .values({ userId: user.id, achievementKey: 'daily_champion' })
        .onConflictDoNothing();
      const bonusXp = 150;
      const nextXp = user.xp + bonusXp;
      await db
        .update(users)
        .set({
          xp: nextXp,
          level: calculateLevelFromXp(nextXp).level,
          coins: user.coins + 40,
        })
        .where(eq(users.id, user.id));
    }

    return inserted[0] ?? null;
  } catch (error) {
    wrapDbError('recordDailyCompletionInDb', error);
  }
}

export async function getLeaderboardData(dateStr: string) {
  try {
    const [topXp, topDaily] = await Promise.all([
      db
        .select({
          id: users.id,
          displayName: users.displayName,
          level: users.level,
          xp: users.xp,
          currentStreak: users.currentStreak,
        })
        .from(users)
        .orderBy(desc(users.xp))
        .limit(15),
      db
        .select({
          displayName: users.displayName,
          level: users.level,
          score: dailyChallenges.score,
          accuracy: dailyChallenges.accuracy,
          timeMs: dailyChallenges.timeMs,
        })
        .from(dailyChallenges)
        .innerJoin(users, eq(dailyChallenges.userId, users.id))
        .where(eq(dailyChallenges.challengeDate, dateStr))
        .orderBy(desc(dailyChallenges.score))
        .limit(15),
    ]);

    return { topXp, topDaily };
  } catch (error) {
    wrapDbError('getLeaderboardData', error);
  }
}

export async function getUserConversations(uid: string) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) return [];

    const convs = await db
      .select()
      .from(aiConversations)
      .where(eq(aiConversations.userId, user.id))
      .orderBy(desc(aiConversations.updatedAt))
      .limit(20);

    const results = await Promise.all(
      convs.map(async (c) => {
        const msgs = await db
          .select()
          .from(aiMessages)
          .where(eq(aiMessages.conversationId, c.id))
          .orderBy(aiMessages.createdAt);
        return { ...c, messages: msgs };
      }),
    );
    return results;
  } catch (error) {
    wrapDbError('getUserConversations', error);
  }
}

export async function getConversationHistoryForPrompt(uid: string, conversationId: number) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) return [];

    const conv = await db
      .select()
      .from(aiConversations)
      .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, user.id)))
      .limit(1);
    if (!conv[0]) return [];

    return await db
      .select()
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
      .orderBy(aiMessages.createdAt)
      .limit(20);
  } catch (error) {
    wrapDbError('getConversationHistoryForPrompt', error);
  }
}

export async function saveAiConversationTurn(
  uid: string,
  conversationId: number | null,
  language: string,
  contextGameId: string | null,
  userMessage: string,
  assistantMessage: string,
  structuredData: Record<string, unknown> | null = null,
) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) throw new Error('User not found');

    let convId = conversationId;
    if (convId) {
      const existing = await db
        .select()
        .from(aiConversations)
        .where(and(eq(aiConversations.id, convId), eq(aiConversations.userId, user.id)))
        .limit(1);
      if (!existing[0]) {
        convId = null;
      }
    }

    if (!convId) {
      const title = userMessage.trim().slice(0, 64) || 'Coaching Session';
      const created = await db
        .insert(aiConversations)
        .values({
          userId: user.id,
          title,
          language,
          contextGameId,
        })
        .returning();
      convId = created[0]!.id;
    } else {
      await db
        .update(aiConversations)
        .set({ updatedAt: new Date() })
        .where(eq(aiConversations.id, convId));
    }

    await db.insert(aiMessages).values([
      {
        conversationId: convId,
        role: 'user',
        content: userMessage,
      },
      {
        conversationId: convId,
        role: 'assistant',
        content: assistantMessage,
        structuredData,
      },
    ]);

    const today = getTodayUtcDateString();
    const existingUsage = await db
      .select()
      .from(aiUsageLogs)
      .where(and(eq(aiUsageLogs.userId, user.id), eq(aiUsageLogs.usageDate, today)))
      .limit(1);
    const nextCount = (existingUsage[0]?.messageCount ?? 0) + 1;

    await db
      .insert(aiUsageLogs)
      .values({ userId: user.id, usageDate: today, messageCount: nextCount })
      .onConflictDoUpdate({
        target: [aiUsageLogs.userId, aiUsageLogs.usageDate],
        set: { messageCount: nextCount },
      });

    return { conversationId: convId, aiMessagesUsedToday: nextCount };
  } catch (error) {
    wrapDbError('saveAiConversationTurn', error);
  }
}

export async function deleteConversationInDb(uid: string, conversationId: number) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) return;
    await db
      .delete(aiConversations)
      .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, user.id)));
  } catch (error) {
    wrapDbError('deleteConversationInDb', error);
  }
}

export async function checkAiQuotaForUser(uid: string): Promise<{ allowed: boolean; used: number; limit: number }> {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) return { allowed: true, used: 0, limit: 15 };
    const limit = user.subscriptionTier === 'pro' ? 9999 : 15;
    const today = getTodayUtcDateString();
    const usage = await db
      .select()
      .from(aiUsageLogs)
      .where(and(eq(aiUsageLogs.userId, user.id), eq(aiUsageLogs.usageDate, today)))
      .limit(1);
    const used = usage[0]?.messageCount ?? 0;
    return { allowed: used < limit, used, limit };
  } catch (error) {
    wrapDbError('checkAiQuotaForUser', error);
  }
}
