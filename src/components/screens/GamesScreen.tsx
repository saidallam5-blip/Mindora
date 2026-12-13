import { Award, Lock, Play, Timer, Zap } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { GAME_CATALOG, type GameId, type GameMode, type SkillCategory } from '../../engine/types.ts';
import { DIFFICULTY_LABELS } from '../../i18n/translations.ts';

type FilterCat = 'all' | SkillCategory;

export function GamesScreen() {
  const { t, language, skills, campaignLevel, launchGame, fmtNum } = useApp();
  const [viewMode, setViewMode] = useState<'arena' | 'campaign'>('arena');
  const [selectedPlayMode, setSelectedPlayMode] = useState<GameMode>('zen');
  const [filter, setFilter] = useState<FilterCat>('all');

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

  const filteredGames =
    filter === 'all' ? GAME_CATALOG : GAME_CATALOG.filter((g) => g.skillCategory === filter);

  const showcaseDisciplines = [
    {
      cat: 'mental-math' as SkillCategory,
      title: t.categories.mentalMath,
      img: '/src/assets/images/arena_mental_math_1797120736693.jpg',
      accent: 'text-blue-600 dark:text-blue-400',
    },
    {
      cat: 'puzzles-logic' as SkillCategory,
      title: t.categories.puzzlesLogic,
      img: '/src/assets/images/arena_logic_puzzles_1797120735853.jpg',
      accent: 'text-purple-600 dark:text-purple-400',
    },
    {
      cat: 'word-problems' as SkillCategory,
      title: t.categories.wordProblems,
      img: '/src/assets/images/arena_word_problems_1797120736752.jpg',
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
  ];

  // 10 chapters x 12 levels = 120 campaign levels
  const chapters = Array.from({ length: 10 }, (_, chIdx) => {
    const startLvl = chIdx * 12 + 1;
    return {
      chapterNumber: chIdx + 1,
      levels: Array.from({ length: 12 }, (_, lIdx) => {
        const levelNum = startLvl + lIdx;
        const game = GAME_CATALOG[(levelNum - 1) % GAME_CATALOG.length]!;
        return { levelNum, game };
      }),
    };
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {viewMode === 'arena' ? t.games.arenaTitle : t.games.campaignTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {viewMode === 'arena' ? t.games.arenaSubtitle : t.games.campaignSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewMode('arena')}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'arena'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {t.games.arenaTitle}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('campaign')}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'campaign'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {t.modes.campaign} ({fmtNum(campaignLevel)}/120)
          </button>
        </div>
      </div>

      {viewMode === 'arena' ? (
        <>
          {/* Discipline Showcase Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {showcaseDisciplines.map((d) => (
              <button
                key={d.cat}
                type="button"
                onClick={() => setFilter(d.cat)}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-start transition-transform active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={d.img}
                    alt={d.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between p-4">
                  <span className={`text-sm font-bold ${d.accent}`}>{d.title}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {DIFFICULTY_LABELS[language][skills[d.cat].difficultyTier - 1]}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Play Mode Selector + Category Filter */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-slate-200 py-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: t.categories.all },
                  { id: 'mental-math', label: t.categories.mentalMath },
                  { id: 'puzzles-logic', label: t.categories.puzzlesLogic },
                  { id: 'spatial-reasoning', label: t.categories.spatialReasoning },
                  { id: 'sequences', label: t.categories.sequences },
                  { id: 'word-problems', label: t.categories.wordProblems },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setSelectedPlayMode('zen')}
                className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  selectedPlayMode === 'zen'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                {t.modes.zen}
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlayMode('arcade')}
                className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  selectedPlayMode === 'arcade'
                    ? 'bg-amber-500 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                {t.modes.arcade}
              </button>
            </div>
          </div>

          {/* 12 Procedural Game Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGames.map((g) => {
              const meta = getGameMetaText(g.id);
              const skill = skills[g.skillCategory];
              const diffLabel = DIFFICULTY_LABELS[language][skill.difficultyTier - 1];
              return (
                <div
                  key={g.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{getSkillLabel(g.skillCategory)}</span>
                      <span className="tabular-nums">
                        {diffLabel} · {fmtNum(skill.rating)}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                      {meta.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {meta.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchGame(g.id, selectedPlayMode)}
                    className="mt-5 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {t.games.playNow} ({t.modes[selectedPlayMode]})
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* 120-Level Campaign Roadmap */
        <div className="space-y-6">
          {chapters.map((ch) => (
            <div
              key={ch.chapterNumber}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {t.modes.campaign} {fmtNum(ch.chapterNumber)}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {fmtNum((ch.chapterNumber - 1) * 12 + 1)}–{fmtNum(ch.chapterNumber * 12)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6 lg:grid-cols-12">
                {ch.levels.map(({ levelNum, game }) => {
                  const unlocked = levelNum <= campaignLevel;
                  const completed = levelNum < campaignLevel;
                  const isCurrent = levelNum === campaignLevel;
                  const title = getGameMetaText(game.id).title;

                  return (
                    <button
                      key={levelNum}
                      type="button"
                      disabled={!unlocked}
                      title={unlocked ? `${title}` : t.games.lockedLevel}
                      onClick={() => launchGame(game.id, 'campaign', levelNum)}
                      className={`min-h-[56px] flex flex-col items-center justify-center rounded-xl border p-2 text-xs font-bold tabular-nums transition-all ${
                        isCurrent
                          ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                          : completed
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : unlocked
                              ? 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                              : 'border-slate-100 bg-slate-50 text-slate-400 opacity-60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-600'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <span>{fmtNum(levelNum)}</span>
                          {completed && <Award className="mt-0.5 h-3 w-3" />}
                        </>
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
