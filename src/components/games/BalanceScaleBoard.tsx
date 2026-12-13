import { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import type { BalanceEquation } from '../../engine/types.ts';

function ShapeToken({ shape }: { shape: 'circle' | 'square' | 'triangle' | 'diamond' }) {
  if (shape === 'circle') {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-500 shadow-xs" />
    );
  }
  if (shape === 'square') {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-purple-500 shadow-xs" />
    );
  }
  if (shape === 'triangle') {
    return (
      <svg viewBox="0 0 28 28" className="h-7 w-7">
        <polygon points="14,3 26,25 2,25" fill="#10B981" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="h-7 w-7">
      <polygon points="14,2 26,14 14,26 2,14" fill="#F59E0B" />
    </svg>
  );
}

export function BalanceScaleBoard({
  equations,
  askShape,
  disabled,
  onSubmit,
}: {
  equations: BalanceEquation[];
  askShape: 'circle' | 'square' | 'triangle' | 'diamond';
  disabled: boolean;
  onSubmit: (value: string) => void;
}) {
  const { t } = useApp();
  const [answer, setAnswer] = useState('');

  return (
    <div className="space-y-5">
      <div className="space-y-3" dir="ltr">
        {equations.map((eq, idx) => (
          <div
            key={idx}
            className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div className="flex w-full items-center justify-between gap-4">
              <div className="flex flex-1 flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {eq.left.map((item, li) =>
                  Array.from({ length: item.count }, (_, ci) => (
                    <ShapeToken key={`${li}-${ci}`} shape={item.shape} />
                  )),
                )}
              </div>
              <span className="font-mono text-lg font-bold text-slate-400">=</span>
              <div className="flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-lg font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                {eq.rightWeight !== undefined ? `${eq.rightWeight} g` : null}
              </div>
            </div>
            {/* Fulcrum bar */}
            <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="h-0 w-0 border-x-8 border-b-[10px] border-x-transparent border-b-slate-400 dark:border-b-slate-600" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-3 rounded-xl border border-purple-200 bg-purple-50/70 px-4 py-3 dark:border-purple-900/50 dark:bg-purple-950/30">
        <ShapeToken shape={askShape} />
        <span className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">= ? g</span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (answer.trim()) onSubmit(answer);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          inputMode="decimal"
          dir="ltr"
          value={answer}
          disabled={disabled}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="0"
          className="flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 font-mono text-lg font-semibold text-slate-900 tabular-nums focus:border-purple-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={disabled || !answer.trim()}
          className="min-h-[48px] rounded-xl bg-purple-600 px-6 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40 transition-colors"
        >
          {t.common.submit}
        </button>
      </form>
    </div>
  );
}
