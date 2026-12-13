import {
  ArrowRight,
  Brain,
  Calendar,
  Coins,
  Flame,
  Globe,
  Moon,
  Play,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { ALL_SKILLS } from '../../engine/adaptive.ts';
import { GAME_CATALOG, type GameId, type SkillCategory } from '../../engine/types.ts';
import { DIFFICULTY_LABELS, type Language } from '../../i18n/translations.ts';

function getSkillLabel(cat: SkillCategory, t: ReturnType<typeof useApp>['t']): string {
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
}

export function HomeScreen() {
  const {
    t,
    language,
    setLanguage,
    theme,
    toggleTheme,
    displayName,
    level,
    xp,
    levelProgress,
    coins,
    currentStreak,
    totalCompleted,
    totalCorrect,
    totalTimeMs,
    dailyGoal,
    todayCompletedCount,
    skills,
    launchGame,
    setActiveTab,
    dailyCompletedToday,
    fmtNum,
  } = useApp();

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t.home.greetingMorning : hour < 18 ? t.home.greetingAfternoon : t.home.greetingEvening;

  const accuracy = totalCompleted > 0 ? Math.round((totalCorrect / totalCompleted) * 100) : 0;
  const avgSec = totalCompleted > 0 ? (totalTimeMs / totalCompleted / 1000).toFixed(1) : '0.0';

  // Find weakest or least-practiced skill to recommend
  const sortedSkills = [...ALL_SKILLS].sort(
    (a, b) => skills[a].rating - skills[b].rating,
  );
  const targetSkill = sortedSkills[0]!;
  const recommendedGames = GAME_CATALOG.filter((g) => g.skillCategory === targetSkill).slice(0, 2);
  const secondaryRec = GAME_CATALOG.find((g) => g.skillCategory !== targetSkill)!;
  const recommendations = [...recommendedGames, secondaryRec].slice(0, 3);

  const highestTier = Math.max(...ALL_SKILLS.map((s) => skills[s].difficultyTier));
  const highestTierLabel = DIFFICULTY_LABELS[language][highestTier - 1] ?? 'Easy';
  const goalPct = Math.min(100, Math.round((todayCompletedCount / Math.max(1, dailyGoal)) * 100));

  const getGameMetaText = (id: GameId) => {
    const map: Record<GameId, { title: string; desc: string }> = {
      'target-number': t.games.targetNumber,
      'rapid-calc': t.games.rapidCalc,
      'math-chains': t.games.mathChains,
      'number-master': t.games.numberMaster,
      'sliding-puzzle': t.games.slidingPuzzle,
      'latin-sudoku': t.games.latinSudoku,
      'matchstick-eq': t.games.matchstickEq,
      'spatial-rotation': t.games.spatialRotation,
      'sequence-logic': t.games.sequenceLogic,
      'balance-scale': t.games.balanceScale,
      'deduction-grid': t.games.deductionGrid,
      'word-problems': t.games.wordProblems,
    };
    return map[id];
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Workspace localization & theme control bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {greeting}, {displayName}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {t.common.level} {fmtNum(level)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {fmtNum(xp)} {t.common.xp}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" />
              {fmtNum(currentStreak)}d {t.common.streak}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Coins className="h-3.5 w-3.5 text-amber-500" />
              {fmtNum(coins)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
            role="group"
            aria-label={t.profile.languageLabel}
          >
            <Globe className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
            {(['en', 'fr', 'ar'] as Language[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold uppercase transition-colors whitespace-nowrap shrink-0 ${
                  language === lang
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.profile.themeLabel}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Hero Split Banner */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div>
            <h1 className="max-w-xl text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {t.home.heroTitle}
            </h1>
            <p className="mt-3 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
              {t.home.heroSubtitle}
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {/* Level & Daily Goal progress bars */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>{t.home.dailyGoal}</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {fmtNum(todayCompletedCount)} / {fmtNum(dailyGoal)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    {t.common.level} {fmtNum(level)}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {fmtNum(levelProgress.currentLevelXp)} / {fmtNum(levelProgress.nextLevelXp)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (levelProgress.currentLevelXp / Math.max(1, levelProgress.nextLevelXp)) *
                            100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => launchGame(recommendations[0]!.id, 'zen')}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" />
                {t.home.continuePlaying}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('games')}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                {t.games.arenaTitle}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </div>

        <div className="relative min-h-[220px] overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <img
            src="/src/assets/images/hero_brain_studio_1797120735788.jpg"
            alt="Precision mathematical instruments and polyhedra"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex flex-col justify-end p-6 text-white">
            <p className="text-xs font-medium text-slate-200">
              {t.home.brainSummary}
            </p>
            <p className="mt-1 text-lg font-bold">
              {highestTierLabel} · {fmtNum(accuracy)}% {t.common.accuracy}
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Summary Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {t.home.completedChallenges}
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {fmtNum(totalCompleted)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.accuracy}</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {fmtNum(accuracy)}%
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.home.avgResponse}</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {fmtNum(avgSec)}s
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.home.adaptiveRank}</div>
          <div className="mt-1.5 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {highestTierLabel}
          </div>
        </div>
      </section>

      {/* Daily Challenge & AI Brain Coach Two-Column Feature Row */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <Calendar className="h-4 w-4" />
                <span>{t.modes.daily}</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
                {t.home.dailyCardTitle}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {t.home.dailyCardDesc}
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {dailyCompletedToday
                ? `${t.common.score}: ${fmtNum(dailyCompletedToday.score)}`
                : '5 rounds · UTC seed'}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className="min-h-[42px] rounded-xl bg-amber-500 px-4 text-xs font-semibold text-white hover:bg-amber-600 transition-colors whitespace-nowrap shrink-0"
            >
              {dailyCompletedToday ? t.daily.leaderboardTitle : t.daily.startDaily}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-4">
            <img
              src="/src/assets/images/coach_astrolabe_emblem_1797120738787.jpg"
              alt="Cortexa AI Brain Coach emblem"
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <Brain className="h-4 w-4" />
                <span>{t.nav.coach}</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                {t.home.coachShortcutTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {t.home.coachShortcutDesc}
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.coach.verifiedBadge}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('coach')}
              className="min-h-[42px] rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              {t.common.askCoach}
            </button>
          </div>
        </div>
      </section>

      {/* Recommended Challenges */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {t.home.recommended}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {getSkillLabel(targetSkill, t)} · {t.common.level} {fmtNum(skills[targetSkill].difficultyTier)}/6
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('games')}
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            {t.games.arenaTitle}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {recommendations.map((g) => {
            const meta = getGameMetaText(g.id);
            const tier = skills[g.skillCategory].difficultyTier;
            return (
              <div
                key={g.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>{getSkillLabel(g.skillCategory, t)}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
                      {DIFFICULTY_LABELS[language][tier - 1]}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100">
                    {meta.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{meta.desc}</p>
                </div>
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => launchGame(g.id, 'zen')}
                    className="flex-1 min-h-[40px] rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                  >
                    {t.modes.zen}
                  </button>
                  <button
                    type="button"
                    onClick={() => launchGame(g.id, 'arcade')}
                    className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {t.modes.arcade}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
