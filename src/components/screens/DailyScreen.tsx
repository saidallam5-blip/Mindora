import { Calendar, CheckCircle2, Clock, Play, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { createDailySeed, getTodayUtcDateString } from '../../engine/prng.ts';
import { apiUrl } from '../../lib/api.ts';

interface LeaderboardData {
  topXp: Array<{ displayName: string; level: number; xp: number; currentStreak: number }>;
  topDaily: Array<{
    displayName: string;
    level: number;
    score: number;
    accuracy: number;
    timeMs: number;
  }>;
}

function getTimeUntilUtcMidnight(): string {
  const now = new Date();
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0),
  );
  const diffSec = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function DailyScreen() {
  const { t, dailyCompletedToday, launchGame, fmtNum } = useApp();
  const [countdown, setCountdown] = useState(getTimeUntilUtcMidnight);
  const [leaderboard, setLeaderboard] = useState<LeaderboardData | null>(null);
  const [loadingLb, setLoadingLb] = useState(true);
  const [lbError, setLbError] = useState<string | null>(null);

  const dateStr = getTodayUtcDateString();
  const seed = createDailySeed(dateStr);

  useEffect(() => {
    const timer = setInterval(() => setCountdown(getTimeUntilUtcMidnight()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch(apiUrl('/api/leaderboard'));
        if (!res.ok) throw new Error('Failed to load standings');
        const data = (await res.json()) as LeaderboardData;
        if (mounted) {
          setLeaderboard(data);
          setLbError(null);
        }
      } catch (err) {
        if (mounted) {
          setLbError(err instanceof Error ? err.message : 'Unable to load leaderboard');
        }
      } finally {
        if (mounted) setLoadingLb(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [dailyCompletedToday]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Hero Daily Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Calendar className="h-4 w-4" />
              <span>{dateStr}</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {t.daily.title}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              {t.daily.subtitle}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-end dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-end gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              <span>{t.daily.nextRefresh}</span>
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {countdown}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.daily.seedLabel}</div>
            <div className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">
              {seed}
            </div>
          </div>

          {dailyCompletedToday ? (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div className="text-sm font-semibold tabular-nums">
                {t.daily.completedBanner} · {fmtNum(dailyCompletedToday.score)} {t.daily.pts}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => launchGame('rapid-calc', 'daily')}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-white hover:bg-amber-600 active:scale-[0.99] transition-all"
            >
              <Play className="h-4 w-4" />
              {t.daily.startDaily}
            </button>
          )}
        </div>
      </div>

      {/* Global Leaderboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Trophy className="h-4 w-4 text-amber-500" />
              {t.daily.leaderboardTitle} ({dateStr})
            </h2>
          </div>

          {loadingLb ? (
            <p className="py-6 text-center text-sm text-slate-500">{t.common.loading}</p>
          ) : lbError ? (
            <p className="py-6 text-center text-sm text-rose-600 dark:text-rose-400">{lbError}</p>
          ) : (leaderboard?.topDaily ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Be the first to post a score today.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {leaderboard!.topDaily.map((entry, idx) => (
                <div key={idx} className="flex items-center justify-between py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-xs font-bold tabular-nums text-slate-400">
                      #{fmtNum(idx + 1)}
                    </span>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {entry.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {t.common.level} {fmtNum(entry.level)} · {fmtNum(entry.accuracy)}%
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {fmtNum(entry.score)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
            <Trophy className="h-4 w-4 text-blue-500" />
            {t.profile.leaderboard} ({t.common.xp})
          </h2>

          {loadingLb ? (
            <p className="py-6 text-center text-sm text-slate-500">{t.common.loading}</p>
          ) : lbError ? (
            <p className="py-6 text-center text-sm text-rose-600 dark:text-rose-400">{lbError}</p>
          ) : (leaderboard?.topXp ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Sign in and solve challenges to join the global standings.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {leaderboard!.topXp.map((entry, idx) => (
                <div key={idx} className="flex items-center justify-between py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-xs font-bold tabular-nums text-slate-400">
                      #{fmtNum(idx + 1)}
                    </span>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {entry.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {t.common.level} {fmtNum(entry.level)} · {fmtNum(entry.currentStreak)}d {t.common.streak}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    {fmtNum(entry.xp)} {t.common.xp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
