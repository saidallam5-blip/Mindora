import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  ACHIEVEMENTS,
  calculateLevelFromXp,
  createDefaultSkillProfiles,
  playTactileTone,
  updateAdaptiveSkill,
  type SkillProfileState,
} from '../engine/adaptive.ts';
import { getTodayUtcDateString } from '../engine/prng.ts';
import type {
  Challenge,
  DifficultyTier,
  GameId,
  GameMode,
  SkillCategory,
} from '../engine/types.ts';
import {
  formatLocalizedNumber,
  TRANSLATIONS,
  type ArabicNumerals,
  type Language,
  type Translations,
} from '../i18n/translations.ts';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';

export type NavTab = 'home' | 'games' | 'daily' | 'coach' | 'profile';

export interface AttemptRecord {
  id: number;
  challengeFingerprint: string;
  gameId: string;
  skillCategory: string;
  gameMode: string;
  difficulty: number;
  promptText: string;
  expectedAnswer: string;
  userAnswer: string;
  isCorrect: boolean;
  responseTimeMs: number;
  hintsUsed: number;
  xpEarned: number;
  mistakeType: string | null;
  explanationText: string | null;
  reviewed: boolean;
  createdAt: string;
}

export interface ActiveGameSession {
  gameId: GameId;
  mode: GameMode;
  campaignLevel?: number;
  customDrills?: Challenge[];
}

interface GuestStoredState {
  xp: number;
  coins: number;
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  campaignLevel: number;
  totalCompleted: number;
  totalCorrect: number;
  totalTimeMs: number;
  skills: Record<SkillCategory, SkillProfileState>;
  recentAttempts: AttemptRecord[];
  achievements: string[];
  dailyCompletedDate: string | null;
  dailyScore: number | null;
  subscriptionTier: 'free' | 'pro';
}

const GUEST_STORAGE_KEY = 'cortexa_guest_state_v1';
const PREFS_STORAGE_KEY = 'cortexa_prefs_v1';

function loadInitialPrefs(): {
  language: Language;
  theme: 'light' | 'dark';
  arabicNumerals: ArabicNumerals;
  soundEnabled: boolean;
  dailyGoal: number;
} {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return {
        language:
          parsed['language'] === 'ar' || parsed['language'] === 'fr' ? parsed['language'] : 'en',
        theme: parsed['theme'] === 'dark' ? 'dark' : 'light',
        arabicNumerals: parsed['arabicNumerals'] === 'eastern' ? 'eastern' : 'western',
        soundEnabled: parsed['soundEnabled'] !== false,
        dailyGoal: typeof parsed['dailyGoal'] === 'number' ? parsed['dailyGoal'] : 10,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    language: 'en',
    theme: 'light',
    arabicNumerals: 'western',
    soundEnabled: true,
    dailyGoal: 10,
  };
}

function loadGuestState(): GuestStoredState {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as GuestStoredState;
    }
  } catch {
    // ignore
  }
  return {
    xp: 0,
    coins: 100,
    currentStreak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    campaignLevel: 1,
    totalCompleted: 0,
    totalCorrect: 0,
    totalTimeMs: 0,
    skills: createDefaultSkillProfiles(),
    recentAttempts: [],
    achievements: [],
    dailyCompletedDate: null,
    dailyScore: null,
    subscriptionTier: 'free',
  };
}

interface AppContextValue {
  t: Translations;
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  arabicNumerals: ArabicNumerals;
  setArabicNumerals: (n: ArabicNumerals) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  fmtNum: (val: number | string, isEquation?: boolean) => string;

  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  activeSession: ActiveGameSession | null;
  launchGame: (
    gameId: GameId,
    mode?: GameMode,
    campaignLevel?: number,
    customDrills?: Challenge[],
  ) => void;
  exitGame: () => void;

  coachContextChallenge: {
    challenge: Challenge;
    userAnswer?: string;
  } | null;
  askCoachWithContext: (challenge: Challenge, userAnswer?: string) => void;
  clearCoachContext: () => void;

  firebaseUser: FirebaseUser | null;
  authLoading: boolean;
  syncError: string | null;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;

  // Unified user stats (cloud when signed in, local guest otherwise)
  displayName: string;
  xp: number;
  level: number;
  levelProgress: { currentLevelXp: number; nextLevelXp: number };
  coins: number;
  currentStreak: number;
  bestStreak: number;
  campaignLevel: number;
  totalCompleted: number;
  totalCorrect: number;
  totalTimeMs: number;
  dailyGoal: number;
  todayCompletedCount: number;
  subscriptionTier: 'free' | 'pro';
  toggleSubscriptionPreview: () => void;
  aiMessagesUsedToday: number;
  setAiMessagesUsedToday: (count: number) => void;

  skills: Record<SkillCategory, SkillProfileState>;
  recentAttempts: AttemptRecord[];
  achievements: string[];
  dailyCompletedToday: { score: number; accuracy: number; timeMs: number } | null;

  recordAttempt: (input: {
    challenge: Challenge;
    gameMode: GameMode;
    userAnswer: string;
    isCorrect: boolean;
    responseTimeMs: number;
    hintsUsed: number;
    mistakeType?: string;
  }) => Promise<{
    xpEarned: number;
    coinsEarned: number;
    tierChanged: -1 | 0 | 1;
    newlyUnlocked: string[];
  }>;
  markErrorReviewed: (attemptId: number) => Promise<void>;
  recordDailyResult: (score: number, accuracy: number, timeMs: number) => Promise<void>;
  refreshCloudState: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialPrefs = loadInitialPrefs();
  const [language, setLanguageState] = useState<Language>(initialPrefs.language);
  const [theme, setThemeState] = useState<'light' | 'dark'>(initialPrefs.theme);
  const [arabicNumerals, setArabicNumeralsState] = useState<ArabicNumerals>(
    initialPrefs.arabicNumerals,
  );
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(initialPrefs.soundEnabled);
  const [dailyGoal, setDailyGoal] = useState<number>(initialPrefs.dailyGoal);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [activeSession, setActiveSession] = useState<ActiveGameSession | null>(null);
  const [coachContextChallenge, setCoachContextChallenge] = useState<{
    challenge: Challenge;
    userAnswer?: string;
  } | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [guest, setGuest] = useState<GuestStoredState>(() => loadGuestState());
  const [cloudState, setCloudState] = useState<{
    user: {
      displayName: string;
      xp: number;
      level: number;
      coins: number;
      currentStreak: number;
      bestStreak: number;
      subscriptionTier: string;
    };
    progress: {
      campaignLevel: number;
      totalCompleted: number;
      totalCorrect: number;
      totalTimeMs: number;
    };
    skills: Record<SkillCategory, SkillProfileState>;
    recentAttempts: AttemptRecord[];
    achievements: string[];
    dailyCompleted: { score: number; accuracy: number; timeMs: number } | null;
    aiMessagesUsedToday: number;
  } | null>(null);

  const [aiMessagesUsedToday, setAiMessagesUsedToday] = useState(0);

  // Sync HTML dir, lang, and .dark class
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ language, theme, arabicNumerals, soundEnabled, dailyGoal }),
      );
    } catch {
      // ignore
    }
  }, [language, theme, arabicNumerals, soundEnabled, dailyGoal]);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guest));
    } catch {
      // ignore
    }
  }, [guest]);

  const applyCloudPayload = useCallback((data: Record<string, unknown>) => {
    const u = data['user'] as Record<string, unknown> | undefined;
    const prefs = data['preferences'] as Record<string, unknown> | undefined;
    const prog = data['progress'] as Record<string, unknown> | undefined;
    const skillRows = (data['skills'] as Array<Record<string, unknown>> | undefined) ?? [];
    const attempts = (data['recentAttempts'] as AttemptRecord[] | undefined) ?? [];
    const achievements = (data['achievements'] as string[] | undefined) ?? [];
    const dailyCompleted = data['dailyCompleted'] as
      | { score: number; accuracy: number; timeMs: number }
      | null
      | undefined;

    if (prefs) {
      if (prefs['language'] === 'en' || prefs['language'] === 'fr' || prefs['language'] === 'ar') {
        setLanguageState(prefs['language']);
      }
      if (prefs['theme'] === 'light' || prefs['theme'] === 'dark') {
        setThemeState(prefs['theme']);
      }
      if (prefs['arabicNumerals'] === 'western' || prefs['arabicNumerals'] === 'eastern') {
        setArabicNumeralsState(prefs['arabicNumerals']);
      }
      if (typeof prefs['soundEnabled'] === 'boolean') {
        setSoundEnabledState(prefs['soundEnabled']);
      }
      if (typeof prefs['dailyGoal'] === 'number') {
        setDailyGoal(prefs['dailyGoal']);
      }
    }

    const skillMap = createDefaultSkillProfiles();
    for (const row of skillRows) {
      const cat = row['skillCategory'] as SkillCategory;
      if (cat && skillMap[cat]) {
        skillMap[cat] = {
          skillCategory: cat,
          difficultyTier: Math.max(1, Math.min(6, Number(row['difficultyTier'] ?? 1))) as DifficultyTier,
          rating: Number(row['rating'] ?? 1000),
          attemptsCount: Number(row['attemptsCount'] ?? 0),
          correctCount: Number(row['correctCount'] ?? 0),
          avgTimeMs: Number(row['avgTimeMs'] ?? 0),
          consecutiveCorrect: Number(row['consecutiveCorrect'] ?? 0),
        };
      }
    }

    const usedToday = Number(data['aiMessagesUsedToday'] ?? 0);
    setAiMessagesUsedToday(usedToday);

    if (u) {
      setCloudState({
        user: {
          displayName: String(u['displayName'] ?? 'Learner'),
          xp: Number(u['xp'] ?? 0),
          level: Number(u['level'] ?? 1),
          coins: Number(u['coins'] ?? 100),
          currentStreak: Number(u['currentStreak'] ?? 0),
          bestStreak: Number(u['bestStreak'] ?? 0),
          subscriptionTier: String(u['subscriptionTier'] ?? 'free'),
        },
        progress: {
          campaignLevel: Number(prog?.['campaignLevel'] ?? 1),
          totalCompleted: Number(prog?.['totalCompleted'] ?? 0),
          totalCorrect: Number(prog?.['totalCorrect'] ?? 0),
          totalTimeMs: Number(prog?.['totalTimeMs'] ?? 0),
        },
        skills: skillMap,
        recentAttempts: attempts,
        achievements,
        dailyCompleted: dailyCompleted ?? null,
        aiMessagesUsedToday: usedToday,
      });
    }
  }, []);

  const refreshCloudState = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const res = await authFetch('/api/user/sync', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to sync profile');
      const data = (await res.json()) as Record<string, unknown>;
      applyCloudPayload(data);
      setSyncError(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sync failed');
    }
  }, [applyCloudPayload]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await refreshCloudState();
      } else {
        setCloudState(null);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [refreshCloudState]);

  const patchCloudPrefs = useCallback(
    async (patch: Record<string, unknown>) => {
      if (!auth.currentUser) return;
      try {
        await authFetch('/api/user/preferences', {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
      } catch {
        // non-blocking preference sync
      }
    },
    [],
  );

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    void patchCloudPrefs({ language: lang });
  };

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setThemeState(next);
    void patchCloudPrefs({ theme: next });
  };

  const setArabicNumerals = (n: ArabicNumerals) => {
    setArabicNumeralsState(n);
    void patchCloudPrefs({ arabicNumerals: n });
  };

  const setSoundEnabled = (v: boolean) => {
    setSoundEnabledState(v);
    void patchCloudPrefs({ soundEnabled: v });
  };

  const signIn = async () => {
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sign-in cancelled');
    }
  };

  const signOutUser = async () => {
    await logOut();
    setCloudState(null);
  };

  const toggleSubscriptionPreview = () => {
    const current = cloudState ? cloudState.user.subscriptionTier : guest.subscriptionTier;
    const next: 'free' | 'pro' = current === 'pro' ? 'free' : 'pro';
    if (cloudState) {
      setCloudState({
        ...cloudState,
        user: { ...cloudState.user, subscriptionTier: next },
      });
      void patchCloudPrefs({ subscriptionTier: next });
    } else {
      setGuest((prev) => ({ ...prev, subscriptionTier: next }));
    }
  };

  const launchGame = (
    gameId: GameId,
    mode: GameMode = 'zen',
    campaignLevel?: number,
    customDrills?: Challenge[],
  ) => {
    setActiveSession({ gameId, mode, campaignLevel, customDrills });
  };

  const exitGame = () => {
    setActiveSession(null);
  };

  const askCoachWithContext = (challenge: Challenge, userAnswer?: string) => {
    setCoachContextChallenge({ challenge, userAnswer });
    setActiveSession(null);
    setActiveTab('coach');
  };

  const clearCoachContext = () => {
    setCoachContextChallenge(null);
  };

  const recordAttempt = async (input: {
    challenge: Challenge;
    gameMode: GameMode;
    userAnswer: string;
    isCorrect: boolean;
    responseTimeMs: number;
    hintsUsed: number;
    mistakeType?: string;
  }) => {
    playTactileTone(input.isCorrect ? 'success' : 'error', soundEnabled);

    if (auth.currentUser) {
      const res = await authFetch('/api/attempts', {
        method: 'POST',
        body: JSON.stringify({
          challengeFingerprint: input.challenge.fingerprint,
          gameId: input.challenge.gameId,
          skillCategory: input.challenge.skillCategory,
          gameMode: input.gameMode,
          difficulty: input.challenge.difficulty,
          estimatedTimeSec: input.challenge.estimatedTimeSec,
          promptText: input.challenge.prompt,
          expectedAnswer: input.challenge.expectedAnswer,
          userAnswer: input.userAnswer,
          isCorrect: input.isCorrect,
          responseTimeMs: input.responseTimeMs,
          hintsUsed: input.hintsUsed,
          mistakeType: input.mistakeType,
          explanationText: input.challenge.explanation,
          campaignLevel: input.challenge.metadata.campaignLevel,
        }),
      });
      const data = (await res.json()) as {
        xpEarned: number;
        coinsEarned: number;
        tierChanged: -1 | 0 | 1;
        newlyUnlocked: string[];
      };
      await refreshCloudState();
      return data;
    }

    // Local guest update
    const cat = input.challenge.skillCategory;
    const currentSkill = guest.skills[cat];
    const adapted = updateAdaptiveSkill(
      currentSkill,
      input.isCorrect,
      input.responseTimeMs,
      input.challenge.estimatedTimeSec,
      input.hintsUsed,
    );

    const today = getTodayUtcDateString();
    const yesterdayDate = new Date();
    yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
    const yesterday = getTodayUtcDateString(yesterdayDate);

    let newStreak = guest.currentStreak;
    if (guest.lastActiveDate !== today) {
      newStreak = guest.lastActiveDate === yesterday ? guest.currentStreak + 1 : 1;
    }
    const owned = new Set(guest.achievements);
    const newlyUnlocked: string[] = [];
    const unlock = (k: string) => {
      if (!owned.has(k)) {
        owned.add(k);
        newlyUnlocked.push(k);
      }
    };

    const nextSkills = { ...guest.skills, [cat]: adapted.next };
    if (input.isCorrect) {
      unlock('first_solve');
      if (adapted.next.consecutiveCorrect >= 5) unlock('streak_5');
      if (cat === 'mental-math' && input.responseTimeMs <= 6000) unlock('speed_demon');
      if (adapted.next.difficultyTier >= 5) unlock('genius_tier');
      if (Object.values(nextSkills).filter((s) => s.correctCount > 0).length >= 4) {
        unlock('polymath');
      }
    }
    const achBonus = newlyUnlocked.reduce(
      (sum, k) => sum + (ACHIEVEMENTS.find((a) => a.key === k)?.xpBonus ?? 0),
      0,
    );

    const attemptRecord: AttemptRecord = {
      id: Date.now(),
      challengeFingerprint: input.challenge.fingerprint,
      gameId: input.challenge.gameId,
      skillCategory: input.challenge.skillCategory,
      gameMode: input.gameMode,
      difficulty: input.challenge.difficulty,
      promptText: input.challenge.prompt,
      expectedAnswer: input.challenge.expectedAnswer,
      userAnswer: input.userAnswer,
      isCorrect: input.isCorrect,
      responseTimeMs: input.responseTimeMs,
      hintsUsed: input.hintsUsed,
      xpEarned: adapted.xpEarned,
      mistakeType: input.mistakeType ?? null,
      explanationText: input.challenge.explanation,
      reviewed: false,
      createdAt: new Date().toISOString(),
    };

    const nextCampaign =
      input.isCorrect &&
      input.challenge.metadata.campaignLevel &&
      input.challenge.metadata.campaignLevel >= guest.campaignLevel
        ? Math.min(120, input.challenge.metadata.campaignLevel + 1)
        : guest.campaignLevel;

    setGuest((prev) => ({
      ...prev,
      xp: prev.xp + adapted.xpEarned + achBonus,
      coins: prev.coins + adapted.coinsEarned,
      currentStreak: newStreak,
      bestStreak: Math.max(prev.bestStreak, newStreak),
      lastActiveDate: today,
      campaignLevel: nextCampaign,
      totalCompleted: prev.totalCompleted + 1,
      totalCorrect: prev.totalCorrect + (input.isCorrect ? 1 : 0),
      totalTimeMs: prev.totalTimeMs + input.responseTimeMs,
      skills: nextSkills,
      recentAttempts: [attemptRecord, ...prev.recentAttempts].slice(0, 60),
      achievements: Array.from(owned),
    }));

    return {
      xpEarned: adapted.xpEarned + achBonus,
      coinsEarned: adapted.coinsEarned,
      tierChanged: adapted.tierChanged,
      newlyUnlocked,
    };
  };

  const markErrorReviewed = async (attemptId: number) => {
    if (auth.currentUser) {
      await authFetch(`/api/errors/${attemptId}/review`, { method: 'POST' });
      await refreshCloudState();
      return;
    }
    setGuest((prev) => ({
      ...prev,
      recentAttempts: prev.recentAttempts.map((a) =>
        a.id === attemptId ? { ...a, reviewed: true } : a,
      ),
    }));
  };

  const recordDailyResult = async (score: number, accuracy: number, timeMs: number) => {
    if (auth.currentUser) {
      await authFetch('/api/daily/submit', {
        method: 'POST',
        body: JSON.stringify({ score, accuracy, timeMs }),
      });
      await refreshCloudState();
      return;
    }
    const today = getTodayUtcDateString();
    const owned = new Set(guest.achievements);
    owned.add('daily_champion');
    setGuest((prev) => ({
      ...prev,
      xp: prev.xp + 150,
      coins: prev.coins + 40,
      dailyCompletedDate: today,
      dailyScore: score,
      achievements: Array.from(owned),
    }));
  };

  const activeXp = cloudState ? cloudState.user.xp : guest.xp;
  const levelInfo = calculateLevelFromXp(activeXp);
  const recentAttempts = cloudState ? cloudState.recentAttempts : guest.recentAttempts;
  const todayStr = getTodayUtcDateString();
  const todayCompletedCount = recentAttempts.filter((a) =>
    a.createdAt.startsWith(todayStr),
  ).length;

  const dailyCompletedToday = cloudState
    ? cloudState.dailyCompleted
    : guest.dailyCompletedDate === todayStr && guest.dailyScore !== null
      ? { score: guest.dailyScore, accuracy: 100, timeMs: 60000 }
      : null;

  const fmtNum = useCallback(
    (val: number | string, isEquation = false) =>
      formatLocalizedNumber(val, language, arabicNumerals, isEquation),
    [language, arabicNumerals],
  );

  return (
    <AppContext.Provider
      value={{
        t: TRANSLATIONS[language],
        language,
        setLanguage,
        theme,
        toggleTheme,
        arabicNumerals,
        setArabicNumerals,
        soundEnabled,
        setSoundEnabled,
        fmtNum,
        activeTab,
        setActiveTab,
        activeSession,
        launchGame,
        exitGame,
        coachContextChallenge,
        askCoachWithContext,
        clearCoachContext,
        firebaseUser,
        authLoading,
        syncError,
        signIn,
        signOutUser,
        displayName: cloudState
          ? cloudState.user.displayName
          : firebaseUser?.displayName ?? TRANSLATIONS[language].auth.guestMode,
        xp: activeXp,
        level: levelInfo.level,
        levelProgress: {
          currentLevelXp: levelInfo.currentLevelXp,
          nextLevelXp: levelInfo.nextLevelXp,
        },
        coins: cloudState ? cloudState.user.coins : guest.coins,
        currentStreak: cloudState ? cloudState.user.currentStreak : guest.currentStreak,
        bestStreak: cloudState ? cloudState.user.bestStreak : guest.bestStreak,
        campaignLevel: cloudState ? cloudState.progress.campaignLevel : guest.campaignLevel,
        totalCompleted: cloudState ? cloudState.progress.totalCompleted : guest.totalCompleted,
        totalCorrect: cloudState ? cloudState.progress.totalCorrect : guest.totalCorrect,
        totalTimeMs: cloudState ? cloudState.progress.totalTimeMs : guest.totalTimeMs,
        dailyGoal,
        todayCompletedCount,
        subscriptionTier:
          (cloudState ? cloudState.user.subscriptionTier : guest.subscriptionTier) === 'pro'
            ? 'pro'
            : 'free',
        toggleSubscriptionPreview,
        aiMessagesUsedToday,
        setAiMessagesUsedToday,
        skills: cloudState ? cloudState.skills : guest.skills,
        recentAttempts,
        achievements: cloudState ? cloudState.achievements : guest.achievements,
        dailyCompletedToday,
        recordAttempt,
        markErrorReviewed,
        recordDailyResult,
        refreshCloudState,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
