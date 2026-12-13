import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { playTactileTone } from '../../engine/adaptive.ts';

export function LatinSudokuBoard({
  size,
  puzzle,
  disabled,
  onSubmit,
}: {
  size: 4 | 6;
  puzzle: number[];
  disabled: boolean;
  onSubmit: (gridString: string) => void;
}) {
  const { t, soundEnabled } = useApp();
  const [cells, setCells] = useState<number[]>(puzzle);
  const [selected, setSelected] = useState<number | null>(() => puzzle.findIndex((v) => v === 0));

  useEffect(() => {
    setCells(puzzle);
    setSelected(puzzle.findIndex((v) => v === 0));
  }, [puzzle]);

  const boxH = 2;
  const boxW = size === 4 ? 2 : 3;

  const hasConflict = (idx: number): boolean => {
    const val = cells[idx];
    if (!val) return false;
    const r = Math.floor(idx / size);
    const c = idx % size;
    for (let i = 0; i < size * size; i++) {
      if (i === idx || cells[i] !== val) continue;
      const r2 = Math.floor(i / size);
      const c2 = i % size;
      if (r === r2 || c === c2) return true;
      if (
        Math.floor(r / boxH) === Math.floor(r2 / boxH) &&
        Math.floor(c / boxW) === Math.floor(c2 / boxW)
      ) {
        return true;
      }
    }
    return false;
  };

  const assignDigit = (digit: number) => {
    if (disabled || selected === null || puzzle[selected] !== 0) return;
    playTactileTone('tap', soundEnabled);
    setCells((prev) => {
      const next = [...prev];
      next[selected] = digit;
      return next;
    });
  };

  const allFilled = cells.every((v) => v > 0);

  return (
    <div className="space-y-5">
      <div
        dir="ltr"
        className="mx-auto grid gap-1 rounded-2xl border border-slate-300 bg-slate-300 p-2 dark:border-slate-700 dark:bg-slate-700"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          maxWidth: size === 4 ? '300px' : '360px',
        }}
      >
        {cells.map((val, idx) => {
          const isFixed = puzzle[idx] !== 0;
          const isSelected = selected === idx;
          const conflict = hasConflict(idx);
          const r = Math.floor(idx / size);
          const c = idx % size;
          const thickBottom = (r + 1) % boxH === 0 && r !== size - 1;
          const thickRight = (c + 1) % boxW === 0 && c !== size - 1;

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || isFixed}
              onClick={() => {
                playTactileTone('tap', soundEnabled);
                setSelected(idx);
              }}
              className={`aspect-square min-h-[44px] rounded-lg font-mono text-lg font-bold tabular-nums transition-colors ${
                thickBottom ? 'mb-1.5' : ''
              } ${thickRight ? 'me-1.5' : ''} ${
                isFixed
                  ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  : isSelected
                    ? 'bg-purple-100 text-purple-800 ring-2 ring-purple-600 dark:bg-purple-950 dark:text-purple-200'
                    : conflict
                      ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-white text-purple-700 hover:bg-slate-50 dark:bg-slate-900 dark:text-purple-300'
              }`}
            >
              {val === 0 ? '' : val}
            </button>
          );
        })}
      </div>

      {/* Digit pad */}
      <div className="flex flex-wrap items-center justify-center gap-2" dir="ltr">
        {Array.from({ length: size }, (_, i) => i + 1).map((d) => (
          <button
            key={d}
            type="button"
            disabled={disabled || selected === null || puzzle[selected] !== 0}
            onClick={() => assignDigit(d)}
            className="min-h-[46px] min-w-[46px] rounded-xl border border-slate-200 bg-white font-mono text-lg font-semibold text-slate-900 hover:bg-purple-50 active:scale-95 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled || selected === null || puzzle[selected] !== 0}
          onClick={() => assignDigit(0)}
          className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
        >
          {t.common.clear}
        </button>
      </div>

      <button
        type="button"
        disabled={disabled || !allFilled}
        onClick={() => onSubmit(cells.join(','))}
        className="w-full min-h-[48px] rounded-xl bg-purple-600 px-5 py-3 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40 transition-colors"
      >
        {t.common.submit}
      </button>
    </div>
  );
}
