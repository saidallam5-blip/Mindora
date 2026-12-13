import { Delete, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { playTactileTone } from '../../engine/adaptive.ts';
import { evaluateArithmeticExpression } from '../../engine/validator.ts';

interface Token {
  id: string;
  label: string;
  value: string;
  tileIndex?: number;
}

export function TargetNumberBoard({
  numbers,
  target,
  disabled,
  onSubmit,
}: {
  numbers: number[];
  target: number;
  disabled: boolean;
  onSubmit: (expression: string) => void;
}) {
  const { t, soundEnabled, fmtNum } = useApp();
  const [tokens, setTokens] = useState<Token[]>([]);

  const usedIndices = useMemo(
    () => new Set(tokens.filter((tk) => tk.tileIndex !== undefined).map((tk) => tk.tileIndex!)),
    [tokens],
  );

  const exprString = tokens.map((tk) => tk.value).join(' ');

  const liveEval = useMemo(() => {
    if (!exprString.trim()) return null;
    const res = evaluateArithmeticExpression(exprString);
    return res.ok ? Math.round(res.value * 1000) / 1000 : null;
  }, [exprString]);

  const addNumber = (num: number, idx: number) => {
    if (disabled || usedIndices.has(idx)) return;
    // Prevent placing two numbers consecutively without an operator
    const last = tokens[tokens.length - 1];
    if (last && (last.tileIndex !== undefined || last.value === ')')) return;
    playTactileTone('tap', soundEnabled);
    setTokens((prev) => [
      ...prev,
      { id: `n-${idx}-${prev.length}`, label: String(num), value: String(num), tileIndex: idx },
    ]);
  };

  const addOperator = (op: string) => {
    if (disabled) return;
    playTactileTone('tap', soundEnabled);
    setTokens((prev) => [...prev, { id: `op-${prev.length}-${op}`, label: op, value: op }]);
  };

  const backspace = () => {
    if (disabled || tokens.length === 0) return;
    playTactileTone('tap', soundEnabled);
    setTokens((prev) => prev.slice(0, -1));
  };

  const clearAll = () => {
    if (disabled) return;
    playTactileTone('tap', soundEnabled);
    setTokens([]);
  };

  const ops = ['+', '-', '×', '÷', '(', ')'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/70">
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Target
          </span>
          <div className="math-ltr text-3xl font-bold tracking-tight text-blue-600 tabular-nums dark:text-blue-400">
            {fmtNum(target, true)}
          </div>
        </div>
        <div className="text-end">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Current value
          </span>
          <div
            className={`math-ltr text-2xl font-semibold tabular-nums ${
              liveEval === target
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-800 dark:text-slate-200'
            }`}
          >
            {liveEval !== null ? `= ${liveEval}` : '—'}
          </div>
        </div>
      </div>

      {/* Expression display bar */}
      <div
        dir="ltr"
        className="min-h-[56px] w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-mono text-lg text-slate-900 tabular-nums dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 flex items-center justify-between gap-2"
      >
        <span className={exprString ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 text-sm font-sans'}>
          {exprString || t.games.targetNumber.instruction}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={backspace}
            disabled={disabled || tokens.length === 0}
            aria-label="Backspace"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
          >
            <Delete className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={clearAll}
            disabled={disabled || tokens.length === 0}
            aria-label={t.common.clear}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Number tiles */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5" dir="ltr">
        {numbers.map((num, idx) => {
          const isUsed = usedIndices.has(idx);
          return (
            <button
              key={`${num}-${idx}`}
              type="button"
              onClick={() => addNumber(num, idx)}
              disabled={disabled || isUsed}
              className={`min-h-[52px] rounded-xl font-mono text-xl font-semibold tabular-nums transition-transform active:scale-95 ${
                isUsed
                  ? 'border border-dashed border-slate-200 bg-slate-100 text-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-700'
                  : 'border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/50'
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>

      {/* Operator pad */}
      <div className="grid grid-cols-6 gap-2" dir="ltr">
        {ops.map((op) => (
          <button
            key={op}
            type="button"
            onClick={() => addOperator(op)}
            disabled={disabled}
            className="min-h-[46px] rounded-xl border border-slate-200 bg-white font-mono text-lg font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition-transform dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {op}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onSubmit(exprString)}
        disabled={disabled || tokens.length === 0}
        className="w-full min-h-[48px] rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 active:scale-[0.99] transition-all"
      >
        {t.common.submit}
      </button>
    </div>
  );
}
