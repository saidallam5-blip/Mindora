import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  checkAiQuotaForUser,
  deleteConversationInDb,
  getConversationHistoryForPrompt,
  getLeaderboardData,
  getUserConversations,
  getUserFullState,
  markAttemptReviewedInDb,
  recordAttemptInDb,
  recordDailyCompletionInDb,
  saveAiConversationTurn,
  syncUserFromToken,
  updatePreferencesForUser,
} from './src/db/repository.ts';
import { generateDailyGauntlet } from './src/engine/generators.ts';
import { createDailySeed, getTodayUtcDateString } from './src/engine/prng.ts';
import type { DifficultyTier, GameMode, SkillCategory } from './src/engine/types.ts';
import type { Language } from './src/i18n/translations.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { getActiveAIProvider } from './src/server/aiService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '256kb' }));

const allowedOrigins = new Set<string>([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);
if (process.env['APP_URL']) {
  allowedOrigins.add(process.env['APP_URL'].replace(/\/+$/, ''));
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Sliding-window rate limiter for AI endpoints
const aiRateStore = new Map<string, number[]>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (aiRateStore.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    aiRateStore.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  aiRateStore.set(key, timestamps);
  return true;
}

function parseLanguage(val: unknown): Language {
  return val === 'ar' || val === 'fr' ? val : 'en';
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', provider: getActiveAIProvider().providerName });
});

// Public daily challenge metadata & deterministic gauntlet
app.get('/api/daily/today', (req: Request, res: Response) => {
  const lang = parseLanguage(req.query['lang']);
  const dateStr = getTodayUtcDateString();
  const seed = createDailySeed(dateStr);
  const challenges = generateDailyGauntlet(seed, lang);
  res.json({ dateStr, seed, challenges });
});

// Public leaderboard (returns anonymized display names & scores only)
app.get('/api/leaderboard', async (_req: Request, res: Response) => {
  try {
    const data = await getLeaderboardData(getTodayUtcDateString());
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load leaderboard';
    res.status(500).json({ error: message });
  }
});

// Sync Firebase user into PostgreSQL and return full state
app.post('/api/user/sync', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const displayName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    const avatarUrl = typeof req.user!.picture === 'string' ? req.user!.picture : undefined;
    await syncUserFromToken(uid, email, displayName, avatarUrl);
    const state = await getUserFullState(uid);
    res.json(state);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sync user';
    res.status(500).json({ error: message });
  }
});

// Get full user profile & analytics
app.get('/api/user/state', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const state = await getUserFullState(uid);
    if (!state) {
      res.status(404).json({ error: 'User profile not initialized' });
      return;
    }
    res.json(state);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch user state';
    res.status(500).json({ error: message });
  }
});

// Update preferences
app.patch('/api/user/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const updated = await updatePreferencesForUser(uid, {
      language:
        body['language'] === 'en' || body['language'] === 'fr' || body['language'] === 'ar'
          ? body['language']
          : undefined,
      theme: body['theme'] === 'light' || body['theme'] === 'dark' ? body['theme'] : undefined,
      arabicNumerals:
        body['arabicNumerals'] === 'western' || body['arabicNumerals'] === 'eastern'
          ? body['arabicNumerals']
          : undefined,
      soundEnabled: typeof body['soundEnabled'] === 'boolean' ? body['soundEnabled'] : undefined,
      dailyGoal: typeof body['dailyGoal'] === 'number' ? body['dailyGoal'] : undefined,
      subscriptionTier:
        body['subscriptionTier'] === 'free' || body['subscriptionTier'] === 'pro'
          ? body['subscriptionTier']
          : undefined,
    });
    res.json({ preferences: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update preferences';
    res.status(500).json({ error: message });
  }
});

// Record challenge attempt & update adaptive skill engine
app.post('/api/attempts', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body['gameId'] !== 'string' || typeof body['skillCategory'] !== 'string') {
      res.status(400).json({ error: 'Invalid attempt payload' });
      return;
    }
    const result = await recordAttemptInDb(uid, {
      challengeFingerprint: String(body['challengeFingerprint'] ?? ''),
      gameId: String(body['gameId']),
      skillCategory: body['skillCategory'] as SkillCategory,
      gameMode: (body['gameMode'] as GameMode) ?? 'zen',
      difficulty: Math.max(1, Math.min(6, Number(body['difficulty'] ?? 1))) as DifficultyTier,
      estimatedTimeSec: Number(body['estimatedTimeSec'] ?? 30),
      promptText: String(body['promptText'] ?? ''),
      expectedAnswer: String(body['expectedAnswer'] ?? ''),
      userAnswer: String(body['userAnswer'] ?? ''),
      isCorrect: Boolean(body['isCorrect']),
      responseTimeMs: Number(body['responseTimeMs'] ?? 5000),
      hintsUsed: Number(body['hintsUsed'] ?? 0),
      mistakeType: typeof body['mistakeType'] === 'string' ? body['mistakeType'] : undefined,
      explanationText:
        typeof body['explanationText'] === 'string' ? body['explanationText'] : undefined,
      campaignLevel: typeof body['campaignLevel'] === 'number' ? body['campaignLevel'] : undefined,
    });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to record attempt';
    res.status(500).json({ error: message });
  }
});

// Mark mistake reviewed in Error Review Center
app.post('/api/errors/:id/review', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid attempt ID' });
      return;
    }
    await markAttemptReviewedInDb(req.user!.uid, id);
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to mark reviewed';
    res.status(500).json({ error: message });
  }
});

// Submit Daily Challenge completion
app.post('/api/daily/submit', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const dateStr = getTodayUtcDateString();
    const seed = createDailySeed(dateStr);
    const result = await recordDailyCompletionInDb(
      req.user!.uid,
      dateStr,
      seed,
      Math.max(0, Math.round(Number(body['score'] ?? 0))),
      Math.max(0, Math.min(100, Math.round(Number(body['accuracy'] ?? 0)))),
      Math.max(1000, Math.round(Number(body['timeMs'] ?? 10000))),
    );
    res.json({ dailyCompletion: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to submit daily score';
    res.status(500).json({ error: message });
  }
});

// AI Conversations History
app.get('/api/ai/conversations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const conversations = await getUserConversations(req.user!.uid);
    res.json({ conversations });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch AI conversations';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/ai/conversations/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid conversation ID' });
      return;
    }
    await deleteConversationInDb(req.user!.uid, id);
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete conversation';
    res.status(500).json({ error: message });
  }
});

// Streaming AI Brain Coach (SSE)
app.post('/api/ai/coach/stream', optionalAuth, async (req: AuthRequest, res: Response) => {
  const clientIp = req.ip ?? 'unknown';
  if (!checkRateLimit(`coach:${req.user?.uid ?? clientIp}`, 20, 60_000)) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const message = typeof body['message'] === 'string' ? body['message'].trim() : '';
  if (!message || message.length > 1500) {
    res.status(400).json({ error: 'Message must be between 1 and 1500 characters.' });
    return;
  }

  const language = parseLanguage(body['language']);
  const conversationId =
    typeof body['conversationId'] === 'number' && body['conversationId'] > 0
      ? body['conversationId']
      : null;

  let skillSummary = typeof body['skillSummary'] === 'string' ? body['skillSummary'] : undefined;
  let recentMistakes =
    typeof body['recentMistakes'] === 'string' ? body['recentMistakes'] : undefined;
  let history: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  if (req.user) {
    const quota = await checkAiQuotaForUser(req.user.uid);
    if (!quota.allowed) {
      res.status(429).json({
        error: `Daily AI Coach limit (${quota.limit} messages) reached. Upgrade to Pro for unlimited sessions.`,
      });
      return;
    }
    const state = await getUserFullState(req.user.uid);
    if (state) {
      skillSummary = state.skills
        .map(
          (s) =>
            `${s.skillCategory}: Tier ${s.difficultyTier}/6, ${
              s.attemptsCount > 0 ? Math.round((s.correctCount / s.attemptsCount) * 100) : 0
            }% accuracy`,
        )
        .join('; ');
      const errors = state.recentAttempts.filter((a) => !a.isCorrect).slice(0, 5);
      if (errors.length > 0) {
        recentMistakes = errors
          .map((e) => `${e.gameId} (${e.mistakeType ?? 'slip'}): "${e.promptText.slice(0, 60)}"`)
          .join(' | ');
      }
    }
    if (conversationId) {
      const dbHistory = await getConversationHistoryForPrompt(req.user.uid, conversationId);
      history = dbHistory.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }));
    }
  } else if (Array.isArray(body['guestHistory'])) {
    history = (body['guestHistory'] as Array<{ role?: unknown; content?: unknown }>)
      .slice(-6)
      .filter((m) => typeof m.content === 'string')
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content).slice(0, 600),
      }));
  }

  const activeChallengeRaw = body['activeChallenge'] as Record<string, unknown> | undefined;
  const activeChallenge =
    activeChallengeRaw && typeof activeChallengeRaw['prompt'] === 'string'
      ? {
          gameId: String(activeChallengeRaw['gameId'] ?? 'general'),
          prompt: String(activeChallengeRaw['prompt']).slice(0, 500),
          userAnswer:
            typeof activeChallengeRaw['userAnswer'] === 'string'
              ? activeChallengeRaw['userAnswer'].slice(0, 120)
              : undefined,
          expectedAnswer:
            typeof activeChallengeRaw['expectedAnswer'] === 'string'
              ? activeChallengeRaw['expectedAnswer'].slice(0, 120)
              : undefined,
        }
      : undefined;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  let fullReply = '';
  try {
    const provider = getActiveAIProvider();
    for await (const chunk of provider.streamTutorResponse(message, {
      language,
      skillSummary,
      recentMistakes,
      activeChallenge,
      history,
    })) {
      fullReply += chunk;
      res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunk })}\n\n`);
    }

    let savedMeta: { conversationId: number | null; aiMessagesUsedToday?: number } = {
      conversationId,
    };
    if (req.user && fullReply.trim()) {
      savedMeta = await saveAiConversationTurn(
        req.user.uid,
        conversationId,
        language,
        activeChallenge?.gameId ?? null,
        message,
        fullReply,
      );
    }

    res.write(`data: ${JSON.stringify({ type: 'done', ...savedMeta })}\n\n`);
    res.end();
  } catch (err) {
    console.error('AI Coach stream error:', err);
    const errorMessage =
      err instanceof Error ? err.message : 'Unable to reach AI Coach right now.';
    res.write(`data: ${JSON.stringify({ type: 'error', error: errorMessage })}\n\n`);
    res.end();
  }
});

// AI Custom Verified Challenge Generator
app.post('/api/ai/generate-drills', optionalAuth, async (req: AuthRequest, res: Response) => {
  const clientIp = req.ip ?? 'unknown';
  if (!checkRateLimit(`drills:${req.user?.uid ?? clientIp}`, 10, 60_000)) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment.' });
    return;
  }

  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic =
      typeof body['topic'] === 'string' && body['topic'].trim()
        ? body['topic'].trim().slice(0, 200)
        : 'mental percentages and multi-step arithmetic';
    const difficulty = Math.max(1, Math.min(6, Number(body['difficulty'] ?? 3))) as DifficultyTier;
    const count = Math.max(1, Math.min(5, Number(body['count'] ?? 3)));
    const language = parseLanguage(body['language']);

    const provider = getActiveAIProvider();
    const drills = await provider.generateVerifiedDrills({
      topic,
      difficulty,
      count,
      language,
    });

    if (drills.length === 0) {
      res.status(502).json({
        error: 'Generated drills did not pass deterministic math verification. Please retry.',
      });
      return;
    }

    res.json({ drills });
  } catch (err) {
    console.error('AI drill generation error:', err);
    const errorMessage = err instanceof Error ? err.message : 'Failed to generate AI drills';
    res.status(500).json({ error: errorMessage });
  }
});

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Cortexa server listening on http://0.0.0.0:3000');
  });
}

void startServer();
