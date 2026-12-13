import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { evaluateArithmeticExpression } from '../engine/validator.ts';
import type { Challenge, DifficultyTier, SkillCategory } from '../engine/types.ts';
import type { Language } from '../i18n/translations.ts';

export interface CoachContext {
  language: Language;
  skillSummary?: string;
  recentMistakes?: string;
  activeChallenge?: {
    gameId: string;
    prompt: string;
    userAnswer?: string;
    expectedAnswer?: string;
  };
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface AIProviderAdapter {
  readonly providerName: string;
  streamTutorResponse(message: string, ctx: CoachContext): AsyncGenerator<string, void, unknown>;
  generateVerifiedDrills(params: {
    topic: string;
    difficulty: DifficultyTier;
    count: number;
    language: Language;
  }): Promise<Challenge[]>;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildTutorSystemInstruction(ctx: CoachContext): string {
  const langName =
    ctx.language === 'ar'
      ? 'Arabic (natural, clear, modern educational Arabic)'
      : ctx.language === 'fr'
        ? 'French (natural, encouraging pedagogical French)'
        : 'English (clear, warm pedagogical English)';

  return [
    `You are Cortexa Coach, an expert personal mathematics and cognitive reasoning tutor.`,
    `Always reply in ${langName}.`,
    `Pedagogical rules:`,
    `1. Guide the learner step by step instead of immediately giving away the final answer—unless they explicitly ask for the full solution or already submitted an attempt.`,
    `2. Adapt explanations to the learner's level; use concrete numerical examples or mental math shortcuts (e.g. splitting numbers, 10% anchors, complements).`,
    `3. When analyzing a wrong answer, pinpoint the exact cognitive or arithmetic slip kindly and show an easier mental method.`,
    `4. Keep mathematical expressions crisp and clean in standard notation.`,
    `5. Keep responses concise, structured, and encouraging (under 220 words unless a full walkthrough is requested).`,
    ctx.skillSummary ? `Learner skill profile: ${ctx.skillSummary}` : '',
    ctx.recentMistakes ? `Recent mistake patterns: ${ctx.recentMistakes}` : '',
    ctx.activeChallenge
      ? `Active exercise context -> Game: ${ctx.activeChallenge.gameId} | Prompt: "${ctx.activeChallenge.prompt}"${
          ctx.activeChallenge.userAnswer
            ? ` | Learner's answer: "${ctx.activeChallenge.userAnswer}"`
            : ''
        }${
          ctx.activeChallenge.expectedAnswer
            ? ` | Reference solution (do NOT reveal upfront unless asked): "${ctx.activeChallenge.expectedAnswer}"`
            : ''
        }`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

class GeminiAIProvider implements AIProviderAdapter {
  readonly providerName = 'gemini';

  async *streamTutorResponse(
    message: string,
    ctx: CoachContext,
  ): AsyncGenerator<string, void, unknown> {
    const ai = createGeminiClient();
    const systemInstruction = buildTutorSystemInstruction(ctx);

    const historyLines = (ctx.history ?? [])
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Learner' : 'Coach'}: ${m.content}`)
      .join('\n');

    const fullPrompt = historyLines
      ? `Previous conversation:\n${historyLines}\n\nLearner's new message:\n${message}`
      : message;

    const stream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents: fullPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    for await (const chunk of stream) {
      const txt = chunk.text;
      if (txt) {
        yield txt;
      }
    }
  }

  async generateVerifiedDrills(params: {
    topic: string;
    difficulty: DifficultyTier;
    count: number;
    language: Language;
  }): Promise<Challenge[]> {
    const ai = createGeminiClient();
    const safeCount = Math.max(1, Math.min(5, params.count));
    const langLabel =
      params.language === 'ar' ? 'Arabic' : params.language === 'fr' ? 'French' : 'English';

    const prompt = [
      `Generate ${safeCount} original mental mathematics or word problem drills about: "${params.topic}".`,
      `Target difficulty tier: ${params.difficulty} out of 6 (1=Beginner, 6=Genius).`,
      `Write prompt, hint, and explanation in ${langLabel}.`,
      `CRITICAL: Every item MUST include a pure arithmetic "verificationExpression" (using only digits, +, -, *, /, parentheses, and decimal points) whose exact numeric evaluation equals the true answer.`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            drills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  prompt: {
                    type: Type.STRING,
                    description: 'The question text in the requested language.',
                  },
                  verificationExpression: {
                    type: Type.STRING,
                    description:
                      'Pure arithmetic expression using only numbers, +, -, *, /, (, ) that evaluates to the exact answer.',
                  },
                  skillCategory: {
                    type: Type.STRING,
                    description: 'One of: mental-math, word-problems, sequences',
                  },
                  hint: {
                    type: Type.STRING,
                    description: 'A helpful progressive hint without revealing the final number.',
                  },
                  explanation: {
                    type: Type.STRING,
                    description: 'Step-by-step mathematical explanation.',
                  },
                },
                required: ['prompt', 'verificationExpression', 'hint', 'explanation'],
              },
            },
          },
          required: ['drills'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as {
      drills?: Array<{
        prompt: string;
        verificationExpression: string;
        skillCategory?: string;
        hint: string;
        explanation: string;
      }>;
    };

    const verified: Challenge[] = [];
    for (let i = 0; i < (parsed.drills ?? []).length; i++) {
      const item = parsed.drills![i]!;
      const evalCheck = evaluateArithmeticExpression(item.verificationExpression);
      if (!evalCheck.ok) {
        continue; // Discard any drill that fails deterministic verification
      }
      const rounded = Math.round(evalCheck.value * 1000) / 1000;
      const skill: SkillCategory =
        item.skillCategory === 'word-problems' || item.skillCategory === 'sequences'
          ? item.skillCategory
          : 'mental-math';

      verified.push({
        id: `ai-${Date.now()}-${i}`,
        fingerprint: `ai:${item.verificationExpression}`,
        seed: `ai-${Date.now()}-${i}`,
        gameId: skill === 'word-problems' ? 'word-problems' : 'rapid-calc',
        skillCategory: skill,
        difficulty: params.difficulty,
        estimatedTimeSec: 25 + params.difficulty * 5,
        prompt: item.prompt,
        expectedAnswer: String(rounded),
        hints: [item.hint],
        explanation: `${item.explanation} (${item.verificationExpression} = ${rounded})`,
        payload: {
          kind: 'numeric-input',
          story: item.prompt,
        },
        metadata: {
          language: params.language,
          subType: 'ai-verified-drill',
        },
      });
    }

    return verified;
  }
}

export function getActiveAIProvider(): AIProviderAdapter {
  // Configurable provider architecture: defaults to Google Gemini; extensible via AI_PROVIDER
  const configured = (process.env['AI_PROVIDER'] ?? 'gemini').toLowerCase();
  switch (configured) {
    case 'gemini':
    default:
      return new GeminiAIProvider();
  }
}
