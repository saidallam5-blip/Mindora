import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Crown,
  Globe,
  LogIn,
  LogOut,
  Moon,
  Play,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { ACHIEVEMENTS, ALL_SKILLS } from '../../engine/adaptive.ts';
import type { GameId, SkillCategory } from '../../engine/types.ts';
import { DIFFICULTY_LABELS, type Language } from '../../i18n/translations.ts';

export function ProfileScreen() {
  const {
    t,
    language,
    setLanguage,
    theme,
    toggleTheme,
    arabicNumerals,
    setArabicNumerals,
    soundEnabled,
    setSoundEnabled,
    firebaseUser,
    signIn,
    signOutUser,
    syncError,
    displayName,
    level,
    xp,
    coins,
    currentStreak,
    bestStreak,
    skills,
    recentAttempts,
    achievements,
    markErrorReviewed,
    launchGame,
    subscriptionTier,
    toggleSubscriptionPreview,
    fmtNum,
  } = useApp();

  const getSkillLabel = (cat: SkillCategory) => {
    switch (cat) {
      case 'mental-math':
        return t.categories.mentalMath;
      case 'puzzles-logic':
        return t.categories.puzzlesLogic;
      case 'word-problems':
        return t.categories.wordProblems;
      case 'spatial-reasoning':
        return t.categories.spatialReasoning;
      case 'sequences':
        return t.categories.sequences;
    }
  };

  const unreviewedErrors = recentAttempts.filter((a) => !a.isCorrect && !a.reviewed);
  const ownedAchievements = new Set(achievements);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Account Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {displayName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              {t.common.level} {fmtNum(level)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {fmtNum(xp)} {t.common.xp}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {fmtNum(coins)} {t.common.coins}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.common.streak}: {fmtNum(currentStreak)} / {fmtNum(bestStreak)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {firebaseUser ? t.auth.syncedAccount : t.auth.guestMode}
            </span>
          </div>
          {syncError && (
            <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{syncError}</p>
          )}
        </div>

        <div>
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
              {t.auth.signOut}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signIn()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <LogIn className="h-4 w-4" />
              {t.auth.signIn}
            </button>
          )}
        </div>
      </div>

      {/* Preferences + Skill Matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t.profile.preferences}
          </h2>

          {/* Language */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <span className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <Globe className="h-4 w-4 text-slate-400" />
              {t.profile.languageLabel}
            </span>
            <div className="flex gap-1 rounded-xl border border-slate-200 p-1 dark:border-slate-700">
              {(['en', 'fr', 'ar'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold uppercase ${
                    language === lang
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-500'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <span className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              {theme === 'light' ? (
                <Sun className="h-4 w-4 text-amber-500" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-400" />
              )}
              {t.profile.themeLabel}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[36px] rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {theme === 'light' ? t.profile.light : t.profile.dark}
            </button>
          </div>

          {/* Arabic Numerals */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <span className="text-sm text-slate-700 dark:text-slate-300">
              {t.profile.numeralsLabel}
            </span>
            <div className="flex gap-1 rounded-xl border border-slate-200 p-1 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setArabicNumerals('western')}
                className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold ${
                  arabicNumerals === 'western'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                0–9
              </button>
              <button
                type="button"
                onClick={() => setArabicNumerals('eastern')}
                className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold ${
                  arabicNumerals === 'eastern'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                ٠–٩
              </button>
            </div>
          </div>

          {/* Sound */}
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-blue-500" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" />
              )}
              {t.profile.soundLabel}
            </span>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`min-h-[36px] rounded-xl px-4 text-xs font-semibold ${
                soundEnabled
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Adaptive Skill Matrix */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-slate-100">
            {t.profile.skillRadar}
          </h2>
          <div className="space-y-4">
            {ALL_SKILLS.map((cat) => {
              const s = skills[cat];
              const acc =
                s.attemptsCount > 0 ? Math.round((s.correctCount / s.attemptsCount) * 100) : 0;
              const pct = Math.min(100, Math.round(((s.rating - 600) / 1400) * 100));
              const tierLabel = DIFFICULTY_LABELS[language][s.difficultyTier - 1];
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {getSkillLabel(cat)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {tierLabel} · {fmtNum(s.rating)} · {fmtNum(acc)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${Math.max(8, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error Review Center */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              <AlertCircle className="h-5 w-5 text-rose-500" />
              {t.profile.errorCenter}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.profile.errorCenterDesc}
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
            {fmtNum(unreviewedErrors.length)}
          </span>
        </div>

        {unreviewedErrors.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
            {t.profile.noErrors}
          </div>
        ) : (
          <div className="space-y-3">
            {unreviewedErrors.slice(0, 8).map((err) => (
              <div
                key={err.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{err.gameId}</span>
                    {err.mistakeType && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-rose-600 dark:text-rose-400">{err.mistakeType}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {err.promptText}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Your answer: <span className="math-ltr font-mono">{err.userAnswer}</span> · Expected:{' '}
                    <span className="math-ltr font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {err.expectedAnswer}
                    </span>
                  </p>
                  {err.explanationText && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {err.explanationText}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => launchGame(err.gameId as GameId, 'zen')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {t.profile.practiceSimilar}
                  </button>
                  <button
                    type="button"
                    onClick={() => void markErrorReviewed(err.id)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t.profile.markReviewed}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Achievements & Subscription Tiers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
            <Award className="h-4 w-4 text-amber-500" />
            {t.profile.achievements}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = ownedAchievements.has(ach.key);
              return (
                <div
                  key={ach.key}
                  className={`rounded-2xl border p-4 ${
                    unlocked
                      ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                      : 'border-slate-200 bg-slate-50/50 opacity-60 dark:border-slate-800 dark:bg-slate-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {ach.title[language]}
                    </span>
                    {unlocked && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {ach.desc[language]}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Crown className="h-4 w-4 text-indigo-500" />
              {t.profile.subscriptionTitle}
            </h2>
            <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
              {subscriptionTier === 'pro' ? t.common.pro : t.common.free}
            </span>
          </div>

          <div className="mt-4 space-y-4 text-xs">
            <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="font-bold text-slate-900 dark:text-slate-100">{t.common.free}</div>
              <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                {t.profile.freeFeatures.map((f, i) => (
                  <li key={i}>· {f}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
              <div className="font-bold text-indigo-900 dark:text-indigo-200">{t.common.pro}</div>
              <ul className="mt-2 space-y-1 text-indigo-800 dark:text-indigo-300">
                {t.profile.proFeatures.map((f, i) => (
                  <li key={i}>· {f}</li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={toggleSubscriptionPreview}
              className="w-full min-h-[44px] rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              {subscriptionTier === 'pro' ? t.common.free : t.common.upgradePro}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
