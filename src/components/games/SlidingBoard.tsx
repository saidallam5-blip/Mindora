import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { playTactileTone } from '../../engine/adaptive.ts';

export function SlidingBoard({
  size,
  initialBoard,
  disabled,
  onSolved,
}: {
  size: 3 | 4;
  initialBoard: number[];
  disabled: boolean;
  onSolved: (moves: number) => void;
}) {
  const { t, soundEnabled } = useApp();
  const [board, setBoard] = useState<number[]>(initialBoard);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    setBoard(initialBoard);
    setMoves(0);
  }, [initialBoard]);

  const total = size * size;
  const isSolved = (arr: number[]) => arr.every((v, idx) => v === (idx + 1) % total);

  const canMove = (idx: number, emptyIdx: number) => {
    const r1 = Math.floor(idx / size);
    const c1 = idx % size;
    const r2 = Math.floor(emptyIdx / size);
    const c2 = emptyIdx % size;
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  };

  const handleTileClick = (idx: number) => {
    if (disabled) return;
    const emptyIdx = board.indexOf(0);
    if (!canMove(idx, emptyIdx)) return;

    playTactileTone('tap', soundEnabled);
    const next = [...board];
    [next[idx], next[emptyIdx]] = [next[emptyIdx]!, next[idx]!];
    const nextMoves = moves + 1;
    setBoard(next);
    setMoves(nextMoves);

    if (isSolved(next)) {
      onSolved(nextMoves);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
        <span>
          {t.common.moves}: <strong className="tabular-nums text-slate-900 dark:text-slate-100">{moves}</strong>
        </span>
        <button
          type="button"
          disabled={disabled || moves === 0}
          onClick={() => {
            setBoard(initialBoard);
            setMoves(0);
          }}
          className="text-xs font-medium text-purple-600 hover:underline disabled:opacity-40 dark:text-purple-400"
        >
          {t.common.restart}
        </button>
      </div>

      <div
        dir="ltr"
        className="mx-auto grid gap-2.5 rounded-2xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-900"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          maxWidth: size === 3 ? '300px' : '340px',
        }}
      >
        {board.map((val, idx) => {
          if (val === 0) {
            return (
              <div
                key="empty"
                className="aspect-square rounded-xl border border-dashed border-slate-300 bg-slate-200/50 dark:border-slate-700 dark:bg-slate-950/40"
              />
            );
          }
          const inCorrectSpot = val === idx + 1;
          return (
            <button
              key={val}
              type="button"
              onClick={() => handleTileClick(idx)}
              disabled={disabled}
              className={`aspect-square min-h-[48px] rounded-xl font-mono text-xl font-bold tabular-nums transition-transform active:scale-95 ${
                inCorrectSpot
                  ? 'border border-purple-300 bg-purple-600 text-white shadow-sm dark:border-purple-500'
                  : 'border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {val}
            </button>
          );
        })}
      </div>
    </div>
  );
}
