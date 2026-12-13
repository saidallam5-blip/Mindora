import type { DifficultyTier, SkillCategory } from './types.ts';

export interface SkillProfileState {
  skillCategory: SkillCategory;
  difficultyTier: DifficultyTier;
  rating: number;
  attemptsCount: number;
  correctCount: number;
  avgTimeMs: number;
  consecutiveCorrect: number;
}

export const ALL_SKILLS: SkillCategory[] = [
  'mental-math',
  'puzzles-logic',
  'word-problems',
  'spatial-reasoning',
  'sequences',
];

export function createDefaultSkillProfiles(): Record<SkillCategory, SkillProfileState> {
  return {
    'mental-math': {
      skillCategory: 'mental-math',
      difficultyTier: 2,
      rating: 1050,
      attemptsCount: 0,
      correctCount: 0,
      avgTimeMs: 0,
      consecutiveCorrect: 0,
    },
    'puzzles-logic': {
      skillCategory: 'puzzles-logic',
      difficultyTier: 2,
      rating: 1020,
      attemptsCount: 0,
      correctCount: 0,
      avgTimeMs: 0,
      consecutiveCorrect: 0,
    },
    'word-problems': {
      skillCategory: 'word-problems',
      difficultyTier: 2,
      rating: 1000,
      attemptsCount: 0,
      correctCount: 0,
      avgTimeMs: 0,
      consecutiveCorrect: 0,
    },
    'spatial-reasoning': {
      skillCategory: 'spatial-reasoning',
      difficultyTier: 1,
      rating: 980,
      attemptsCount: 0,
      correctCount: 0,
      avgTimeMs: 0,
      consecutiveCorrect: 0,
    },
    sequences: {
      skillCategory: 'sequences',
      difficultyTier: 2,
      rating: 1010,
      attemptsCount: 0,
      correctCount: 0,
      avgTimeMs: 0,
      consecutiveCorrect: 0,
    },
  };
}

export function updateAdaptiveSkill(
  current: SkillProfileState,
  isCorrect: boolean,
  responseTimeMs: number,
  estimatedTimeSec: number,
  hintsUsed: number,
): { next: SkillProfileState; xpEarned: number; coinsEarned: number; tierChanged: -1 | 0 | 1 } {
  const attemptsCount = current.attemptsCount + 1;
  const correctCount = current.correctCount + (isCorrect ? 1 : 0);
  const avgTimeMs = Math.round(
    (current.avgTimeMs * current.attemptsCount + responseTimeMs) / attemptsCount,
  );
  const consecutiveCorrect = isCorrect ? current.consecutiveCorrect + 1 : 0;

  let ratingDelta = 0;
  let tier = current.difficultyTier;
  let tierChanged: -1 | 0 | 1 = 0;

  const fastBonus = responseTimeMs <= estimatedTimeSec * 700 ? 12 : 0;
  const hintPenalty = hintsUsed * 6;

  if (isCorrect) {
    ratingDelta = Math.max(8, 22 + fastBonus - hintPenalty);
    // Promote tier if 3 consecutive clean solves (or high rating threshold)
    if (consecutiveCorrect >= 3 && hintsUsed === 0 && tier < 6) {
      tier = (tier + 1) as DifficultyTier;
      tierChanged = 1;
    }
  } else {
    ratingDelta = -14;
    if (current.consecutiveCorrect === 0 && attemptsCount >= 2 && tier > 1) {
      // Gentle demotion when struggling on consecutive misses
      tier = (tier - 1) as DifficultyTier;
      tierChanged = -1;
    }
  }

  const nextRating = Math.max(600, Math.min(2400, current.rating + ratingDelta));
  const xpEarned = isCorrect
    ? Math.max(15, 25 + current.difficultyTier * 12 + (fastBonus > 0 ? 10 : 0) - hintsUsed * 5)
    : 5;
  const coinsEarned = isCorrect ? 5 + current.difficultyTier * 2 : 0;

  return {
    next: {
      skillCategory: current.skillCategory,
      difficultyTier: tier,
      rating: nextRating,
      attemptsCount,
      correctCount,
      avgTimeMs,
      consecutiveCorrect: tierChanged === 1 ? 0 : consecutiveCorrect,
    },
    xpEarned,
    coinsEarned,
    tierChanged,
  };
}

export function calculateLevelFromXp(xp: number): { level: number; currentLevelXp: number; nextLevelXp: number } {
  // Progressive curve: level L requires 150 * L^1.25 total XP steps
  let level = 1;
  let remaining = xp;
  while (remaining >= Math.round(120 * Math.pow(level, 1.25))) {
    remaining -= Math.round(120 * Math.pow(level, 1.25));
    level++;
  }
  const nextLevelXp = Math.round(120 * Math.pow(level, 1.25));
  return { level, currentLevelXp: remaining, nextLevelXp };
}

export interface AchievementDefinition {
  key: string;
  title: { en: string; fr: string; ar: string };
  desc: { en: string; fr: string; ar: string };
  xpBonus: number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    key: 'first_solve',
    title: { en: 'First Spark', fr: 'Première Étincelle', ar: 'الشرارة الأولى' },
    desc: { en: 'Solve your first brain challenge.', fr: 'Résolvez votre premier défi.', ar: 'أكمل أول تحدٍ ذهني بنجاح.' },
    xpBonus: 50,
  },
  {
    key: 'streak_5',
    title: { en: 'Momentum Builder', fr: 'Série Lancée', ar: 'بداية الانطلاقة' },
    desc: { en: 'Reach a 5-answer winning streak.', fr: 'Atteignez une série de 5 bonnes réponses.', ar: 'حقق سلسلة من 5 إجابات صحيحة متتالية.' },
    xpBonus: 100,
  },
  {
    key: 'speed_demon',
    title: { en: 'Lightning Intuition', fr: 'Éclair Mental', ar: 'سرعة البديهة' },
    desc: { en: 'Solve a mental math challenge in under 6 seconds.', fr: 'Résolvez un calcul mental en moins de 6 s.', ar: 'حل تحدي حساب ذهني في أقل من 6 ثوانٍ.' },
    xpBonus: 120,
  },
  {
    key: 'polymath',
    title: { en: 'Cognitive Polymath', fr: 'Polymathe', ar: 'متعدد المهارات' },
    desc: { en: 'Complete challenges across 4 different skill categories.', fr: 'Réussissez dans 4 disciplines distinctes.', ar: 'أكمل تحديات في 4 مجالات معرفية مختلفة.' },
    xpBonus: 150,
  },
  {
    key: 'daily_champion',
    title: { en: 'Daily Finisher', fr: 'Champion du Jour', ar: 'بطل تحدي اليوم' },
    desc: { en: 'Complete a full Daily Brain Gauntlet.', fr: 'Terminez l’épreuve quotidienne complète.', ar: 'أكمل تحدي اليوم العالمي بالكامل.' },
    xpBonus: 200,
  },
  {
    key: 'genius_tier',
    title: { en: 'Genius Calibration', fr: 'Niveau Génie', ar: 'معيار العبقرية' },
    desc: { en: 'Reach Difficulty Tier 5 or 6 in any skill.', fr: 'Atteignez le palier 5 ou 6 dans une discipline.', ar: 'بلوغ مستوى الصعوبة الخامس أو السادس في أي مهارة.' },
    xpBonus: 250,
  },
];

// Gentle synthesized tactile Web Audio API chimes
let audioCtx: AudioContext | null = null;
export function playTactileTone(type: 'tap' | 'success' | 'error' | 'levelUp', enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const now = audioCtx.currentTime;

    const playNote = (freq: number, start: number, dur: number, gainPeak = 0.05) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type === 'error' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    if (type === 'tap') {
      playNote(520, now, 0.05, 0.03);
    } else if (type === 'success') {
      playNote(523.25, now, 0.12, 0.05);
      playNote(659.25, now + 0.07, 0.16, 0.05);
    } else if (type === 'error') {
      playNote(240, now, 0.14, 0.045);
      playNote(196, now + 0.08, 0.18, 0.04);
    } else if (type === 'levelUp') {
      playNote(523.25, now, 0.12, 0.05);
      playNote(659.25, now + 0.08, 0.12, 0.05);
      playNote(783.99, now + 0.16, 0.22, 0.06);
    }
  } catch {
    // Ignore audio errors on restricted environments
  }
}
