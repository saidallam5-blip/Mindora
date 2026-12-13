import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Flame,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Timer,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { generateChallenge, generateDailyGauntlet } from '../../engine/generators.ts';
import { createDailySeed, getTodayUtcDateString } from '../../engine/prng.ts';
import type { Challenge, DifficultyTier, GameId } from '../../engine/types.ts';
import { GAME_CATALOG } from '../../engine/types.ts';
import { validateChallengeAnswer } from '../../engine/validator.ts';
import { DIFFICULTY_LABELS } from '../../i18n/translations.ts';
import { BalanceScaleBoard } from './BalanceScaleBoard.tsx';
import { LatinSudokuBoard } from './LatinSudokuBoard.tsx';
import { MatchstickBoard } from './MatchstickBoard.tsx';
import { SlidingBoard } from './SlidingBoard.tsx';
import { SpatialMatrixBoard } from './SpatialMatrixBoard.tsx';
import { TargetNumberBoard } from './TargetNumberBoard.tsx';

function getGameTitleAndInstruction(
  gameId: GameId,
  t: ReturnType<typeof useApp>['t'],
): { title: string; instruction: string } {
  const map: Record<GameId, { title: string; instruction: string }> = {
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
  return map[gameId];
}

export function GamePlayerArena() {
  const {
    t,
    language,
    activeSession,
    exitGame,
    skills,
    recordAttempt,
    recordDailyResult,
    askCoachWithContext,
    fmtNum,
  } = useApp();

  const session = activeSession!;
  const isDaily = session.mode === 'daily';
  const isArcade = session.mode === 'arcade';
  const hasCustomDrills = Boolean(session.customDrills && session.customDrills.length > 0);

  const dailyQueue = useMemo(() => {
    if (!isDaily) return [];
    const seed = createDailySeed(getTodayUtcDateString());
    return generateDailyGauntlet(seed, language);
  }, [isDaily, language]);

  const queue = hasCustomDrills ? session.customDrills! : isDaily ? dailyQueue : null;

  const getCurrentDifficulty = useCallback(
    (gameId: GameId): DifficultyTier => {
      if (session.campaignLevel) {
        return Math.min(6, Math.max(1, Math.ceil(session.campaignLevel / 20))) as DifficultyTier;
      }
      const meta = GAME_CATALOG.find((g) => g.id === gameId);
      const skill = meta ? skills[meta.skillCategory] : undefined;
      return skill ? skill.difficultyTier : 2;
    },
    [session.campaignLevel, skills],
  );

  const [roundIndex, setRoundIndex] = useState(0);
  const [challenge, setChallenge] = useState<Challenge>(() => {
    if (queue && queue[0]) return queue[0];
    return generateChallenge(
      session.gameId,
      getCurrentDifficulty(session.gameId),
      language,
      undefined,
      session.campaignLevel,
    );
  });

  const [numericAnswer, setNumericAnswer] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [revealedHints, setRevealedHints] = useState(0);
  const [paused, setPaused] = useState(false);

  // Arcade & Daily stats
  const [arcadeTimeLeft, setArcadeTimeLeft] = useState(90);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [combo, setCombo] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    userAnswer: string;
    xpEarned: number;
    coinsEarned: number;
    tierChanged: -1 | 0 | 1;
    newlyUnlocked: string[];
  } | null>(null);

  const roundStartRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  // Timer tick
  useEffect(() => {
    if (paused || sessionFinished) return;
    const interval = setInterval(() => {
      if (isArcade) {
        setArcadeTimeLeft((prev) => {
          if (prev <= 1) {
            setSessionFinished(true);
            return 0;
          }
          return prev - 1;
        });
      } else {
        setElapsedMs(Date.now() - sessionStartRef.current);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isArcade, paused, sessionFinished]);

  const loadNextChallenge = useCallback(
    (nextIdx: number) => {
      if (queue) {
        if (nextIdx >= queue.length) {
          setSessionFinished(true);
          if (isDaily) {
            const totalTime = Date.now() - sessionStartRef.current;
            const acc = Math.round((correctCount / queue.length) * 100);
            void recordDailyResult(sessionScore, acc, totalTime);
          }
          return;
        }
        setChallenge(queue[nextIdx]!);
      } else {
        const nextCampaignLvl =
          session.campaignLevel !== undefined ? session.campaignLevel + nextIdx : undefined;
        setChallenge(
          generateChallenge(
            session.gameId,
            getCurrentDifficulty(session.gameId),
            language,
            undefined,
            nextCampaignLvl,
          ),
        );
      }
      setRoundIndex(nextIdx);
      setNumericAnswer('');
      setSelectedChoice(null);
      setRevealedHints(0);
      setFeedback(null);
      roundStartRef.current = Date.now();
    },
    [
      queue,
      isDaily,
      correctCount,
      sessionScore,
      recordDailyResult,
      session.campaignLevel,
      session.gameId,
      getCurrentDifficulty,
      language,
    ],
  );

  const handleRestartSession = () => {
    setRoundIndex(0);
    setCombo(0);
    setSessionScore(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setArcadeTimeLeft(90);
    setElapsedMs(0);
    setSessionFinished(false);
    setPaused(false);
    setFeedback(null);
    setNumericAnswer('');
    setSelectedChoice(null);
    setRevealedHints(0);
    sessionStartRef.current = Date.now();
    roundStartRef.current = Date.now();
    if (queue && queue[0]) {
      setChallenge(queue[0]);
    } else {
      setChallenge(
        generateChallenge(
          session.gameId,
          getCurrentDifficulty(session.gameId),
          language,
          undefined,
          session.campaignLevel,
        ),
      );
    }
  };

  const handleSubmitAnswer = async (rawAnswer: string) => {
    if (feedback || paused || sessionFinished) return;
    const responseTimeMs = Math.max(400, Date.now() - roundStartRef.current);
    const valRes = validateChallengeAnswer(challenge, rawAnswer);

    const nextCombo = valRes.isCorrect ? combo + 1 : 0;
    const multiplier = nextCombo >= 5 ? 3 : nextCombo >= 3 ? 2 : nextCombo >= 2 ? 1.5 : 1;
    const roundPts = valRes.isCorrect
      ? Math.round((100 + challenge.difficulty * 30 - revealedHints * 20) * multiplier)
      : 0;

    setCombo(nextCombo);
    setSessionScore((s) => s + roundPts);
    setAnsweredCount((c) => c + 1);
    if (valRes.isCorrect) setCorrectCount((c) => c + 1);

    const reward = await recordAttempt({
      challenge,
      gameMode: session.mode,
      userAnswer: valRes.normalizedUserAnswer || rawAnswer,
      isCorrect: valRes.isCorrect,
      responseTimeMs,
      hintsUsed: revealedHints,
      mistakeType: valRes.mistakeType,
    });

    if (isArcade) {
      // In Arcade Rush, advance swiftly after brief flash
      setFeedback({
        isCorrect: valRes.isCorrect,
        userAnswer: valRes.normalizedUserAnswer || rawAnswer,
        ...reward,
      });
      setTimeout(() => {
        if (!sessionFinished) {
          loadNextChallenge(roundIndex + 1);
        }
      }, 950);
    } else {
      setFeedback({
        isCorrect: valRes.isCorrect,
        userAnswer: valRes.normalizedUserAnswer || rawAnswer,
        ...reward,
      });
    }
  };

  const info = getGameTitleAndInstruction(challenge.gameId, t);
  const diffLabel = DIFFICULTY_LABELS[language][challenge.difficulty - 1] ?? 'Easy';
  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;

  if (sessionFinished) {
    const acc = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    const shareText = `Cortexa ${isDaily ? 'Daily Brain Challenge' : info.title}: ${sessionScore} pts · ${acc}% accuracy`;
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isDaily ? t.daily.completedBanner : info.title}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {t.common.score}: <span className="tabular-nums text-blue-600 dark:text-blue-400">{fmtNum(sessionScore)}</span>
              </h2>
            </div>
            <CheckCircle2 className="h-10 w-10 text-emerald-500 shrink-0" />
          </div>

          <div className="my-6 grid grid-cols-3 gap-4 text-center">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.accuracy}</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {fmtNum(acc)}%
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.home.completedChallenges}</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {fmtNum(correctCount)} / {fmtNum(answeredCount)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.time}</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {fmtNum(Math.round((Date.now() - sessionStartRef.current) / 1000))}s
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {isDaily && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareText);
                    setCopiedShare(true);
                    setTimeout(() => setCopiedShare(false), 2000);
                  } catch {
                    // ignore clipboard failure
                  }
                }}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Share2 className="h-4 w-4" />
                {copiedShare ? t.common.copied : t.common.shareResult}
              </button>
            )}
            {!isDaily && (
              <button
                type="button"
                onClick={handleRestartSession}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <RotateCcw className="h-4 w-4" />
                {t.common.restart}
              </button>
            )}
            <button
              type="button"
              onClick={exitGame}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900"
            >
              {t.common.back}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 sm:py-6">
      {/* Top HUD */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exitGame}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={t.common.back}
          >
            <BackIcon className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">{info.title}</h1>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{diffLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {queue
                  ? `${t.daily.roundLabel} ${fmtNum(roundIndex + 1)} / ${fmtNum(queue.length)}`
                  : session.campaignLevel
                    ? `${t.common.level} ${fmtNum(session.campaignLevel + roundIndex)}`
                    : t.modes[session.mode]}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
            <Flame className="h-4 w-4 text-amber-500" />
            <span>{fmtNum(combo)}×</span>
          </div>
          <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            <span>{fmtNum(sessionScore)}</span>
            <span className="text-xs font-normal text-slate-500">{t.daily.pts}</span>
          </div>
          <div
            className={`flex items-center gap-1.5 text-sm font-mono font-semibold tabular-nums ${
              isArcade && arcadeTimeLeft <= 15
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <Timer className="h-4 w-4" />
            <span>
              {isArcade
                ? `${fmtNum(arcadeTimeLeft)}s`
                : `${fmtNum(Math.floor(elapsedMs / 1000))}s`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t.common.resume : t.common.pause}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Progress strip for queue modes */}
      {queue && (
        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-amber-500 transition-all duration-300"
            style={{ width: `${((roundIndex + (feedback ? 1 : 0)) / queue.length) * 100}%` }}
          />
        </div>
      )}

      {/* Main Game Card */}
      <div className="relative rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {paused && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 rounded-3xl bg-white/95 backdrop-blur-sm dark:bg-slate-900/95">
            <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.common.pause}</p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="min-h-[44px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {t.common.resume}
              </button>
              <button
                type="button"
                onClick={handleRestartSession}
                className="min-h-[44px] rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                {t.common.restart}
              </button>
            </div>
          </div>
        )}

        <p className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-400">
          {info.instruction}
        </p>

        {/* Prompt */}
        <h2 className="mb-6 text-lg sm:text-xl font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
          {challenge.prompt}
        </h2>

        {/* Interactive Board Routing */}
        {challenge.payload.kind === 'target-number' && (
          <TargetNumberBoard
            numbers={challenge.payload.numbers}
            target={challenge.payload.target}
            disabled={Boolean(feedback)}
            onSubmit={handleSubmitAnswer}
          />
        )}

        {challenge.payload.kind === 'sliding-puzzle' && (
          <SlidingBoard
            size={challenge.payload.size}
            initialBoard={challenge.payload.initialBoard}
            disabled={Boolean(feedback)}
            onSolved={() => void handleSubmitAnswer('SOLVED')}
          />
        )}

        {challenge.payload.kind === 'latin-sudoku' && (
          <LatinSudokuBoard
            size={challenge.payload.size}
            puzzle={challenge.payload.puzzle}
            disabled={Boolean(feedback)}
            onSubmit={handleSubmitAnswer}
          />
        )}

        {challenge.payload.kind === 'matchstick-eq' && (
          <MatchstickBoard
            initialTokens={challenge.payload.initialTokens}
            disabled={Boolean(feedback)}
            onSubmit={handleSubmitAnswer}
          />
        )}

        {challenge.payload.kind === 'spatial-rotation' && (
          <SpatialMatrixBoard
            matrix={challenge.payload.matrix}
            options={challenge.payload.options}
            disabled={Boolean(feedback)}
            onSubmit={handleSubmitAnswer}
          />
        )}

        {challenge.payload.kind === 'balance-scale' && (
          <BalanceScaleBoard
            equations={challenge.payload.equations}
            askShape={challenge.payload.askShape}
            disabled={Boolean(feedback)}
            onSubmit={handleSubmitAnswer}
          />
        )}

        {challenge.payload.kind === 'deduction-grid' && (
          <div className="space-y-5">
            <ul className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
              {challenge.payload.premises.map((p, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-mono text-xs font-semibold text-purple-600 dark:text-purple-400">
                    {i + 1}.
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {challenge.payload.question}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {challenge.payload.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => setSelectedChoice(idx)}
                  className={`min-h-[48px] rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                    selectedChoice === idx
                      ? 'border-purple-600 bg-purple-50 text-purple-800 ring-2 ring-purple-500/30 dark:border-purple-400 dark:bg-purple-950/50 dark:text-purple-200'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={Boolean(feedback) || selectedChoice === null}
              onClick={() => {
                if (selectedChoice !== null) void handleSubmitAnswer(String(selectedChoice));
              }}
              className="w-full min-h-[48px] rounded-xl bg-purple-600 px-5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
            >
              {t.common.submit}
            </button>
          </div>
        )}

        {challenge.payload.kind === 'numeric-input' && (() => {
          const numericPayload = challenge.payload;
          return (
          <div className="space-y-5">
            {numericPayload.chainSteps && (
              <div
                dir="ltr"
                className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50"
              >
                {numericPayload.chainSteps.map((step, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-lg font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                      {step}
                    </span>
                    {i < numericPayload.chainSteps!.length - 1 && (
                      <span className="text-slate-400">→</span>
                    )}
                  </div>
                ))}
                <span className="text-slate-400">=</span>
                <span className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 font-mono text-lg font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                  ?
                </span>
              </div>
            )}

            {numericPayload.expression && !numericPayload.chainSteps && (
              <div
                dir="ltr"
                className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-6 text-center font-mono text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-100"
              >
                {numericPayload.expression}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (numericAnswer.trim()) void handleSubmitAnswer(numericAnswer);
              }}
              className="flex gap-2.5"
            >
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                autoFocus
                value={numericAnswer}
                disabled={Boolean(feedback)}
                onChange={(e) => setNumericAnswer(e.target.value)}
                placeholder="?"
                className="flex-1 min-h-[52px] rounded-xl border border-slate-300 bg-white px-4 font-mono text-xl font-semibold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={Boolean(feedback) || !numericAnswer.trim()}
                className="min-h-[52px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
              >
                {t.common.submit}
              </button>
            </form>
          </div>
          );
        })()}

        {/* Progressive Hints */}
        {!feedback && !isArcade && challenge.hints.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={revealedHints >= challenge.hints.length}
                onClick={() => setRevealedHints((h) => Math.min(challenge.hints.length, h + 1))}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Lightbulb className="h-4 w-4 text-amber-500" />
                {t.common.hint} ({fmtNum(revealedHints)}/{fmtNum(challenge.hints.length)})
              </button>

              <button
                type="button"
                onClick={() => askCoachWithContext(challenge, numericAnswer || undefined)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
              >
                <Brain className="h-4 w-4" />
                {t.common.askCoach}
              </button>
            </div>

            {revealedHints > 0 && (
              <div className="mt-3 space-y-2">
                {challenge.hints.slice(0, revealedHints).map((hint, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    {hint}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Result & Step-by-Step Explanation */}
        {feedback && (
          <div className="mt-6 space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
                feedback.isCorrect
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                  : 'border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-3">
                {feedback.isCorrect ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="h-6 w-6 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
                <div>
                  <div className="font-bold">
                    {feedback.isCorrect ? t.common.correct : t.common.incorrect}
                  </div>
                  {!feedback.isCorrect && (
                    <div className="text-xs opacity-90">
                      Expected: <span className="math-ltr font-mono font-semibold">{challenge.expectedAnswer}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
                <span>+{fmtNum(feedback.xpEarned)} {t.common.xp}</span>
                {feedback.coinsEarned > 0 && (
                  <span>+{fmtNum(feedback.coinsEarned)} {t.common.coins}</span>
                )}
                {feedback.tierChanged !== 0 && (
                  <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {feedback.tierChanged > 0 ? 'Tier ↑' : 'Tier ↓'}
                  </span>
                )}
              </div>
            </div>

            {!isArcade && (
              <>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                  <div className="mb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {t.common.explanation}
                  </div>
                  <p className="leading-relaxed">{challenge.explanation}</p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => askCoachWithContext(challenge, feedback.userAnswer)}
                    className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
                  >
                    <Brain className="h-4 w-4" />
                    {t.common.askCoach}
                  </button>
                  <button
                    type="button"
                    onClick={() => loadNextChallenge(roundIndex + 1)}
                    className="min-h-[48px] flex-1 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                  >
                    {t.common.next}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
