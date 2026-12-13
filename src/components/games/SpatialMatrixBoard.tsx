import { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { playTactileTone } from '../../engine/adaptive.ts';
import type { SpatialCell } from '../../engine/types.ts';

const COLOR_MAP: Record<SpatialCell['color'], string> = {
  blue: '#3B82F6',
  purple: '#8B5CF6',
  emerald: '#10B981',
  amber: '#F59E0B',
};

function SpatialGlyph({ cell }: { cell: SpatialCell }) {
  const fill = COLOR_MAP[cell.color];
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12">
      <g transform={`rotate(${cell.rotation} 32 32)`}>
        {cell.shape === 'triangle' && (
          <polygon points="32,10 54,50 10,50" fill={fill} />
        )}
        {cell.shape === 'arrow' && (
          <path d="M32 8 L52 30 H40 V54 H24 V30 H12 Z" fill={fill} />
        )}
        {cell.shape === 'arc' && (
          <path d="M14 48 A22 22 0 0 1 50 48 L39 48 A11 11 0 0 0 25 48 Z" fill={fill} />
        )}
        {cell.shape === 'l-block' && (
          <path d="M16 12 H30 V38 H50 V52 H16 Z" fill={fill} />
        )}
        {cell.shape === 'chevron' && (
          <path d="M12 44 L32 18 L52 44 L42 50 L32 34 L22 50 Z" fill={fill} />
        )}
        {cell.shape === 'crescent' && (
          <path d="M38 12 A20 20 0 1 0 38 52 A14 14 0 1 1 38 12 Z" fill={fill} />
        )}
      </g>
      {cell.dots && cell.dots > 0 ? (
        <g>
          {Array.from({ length: cell.dots }, (_, i) => (
            <circle key={i} cx={12 + i * 8} cy={56} r={2.5} fill="#0F172A" />
          ))}
        </g>
      ) : null}
    </svg>
  );
}

export function SpatialMatrixBoard({
  matrix,
  options,
  disabled,
  onSubmit,
}: {
  matrix: Array<SpatialCell | null>;
  options: SpatialCell[];
  disabled: boolean;
  onSubmit: (optionIndex: string) => void;
}) {
  const { t, soundEnabled } = useApp();
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <div className="space-y-5">
      <div
        dir="ltr"
        className="mx-auto grid max-w-[280px] grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-900"
      >
        {matrix.map((cell, idx) => (
          <div
            key={idx}
            className="flex aspect-square items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
          >
            {cell ? (
              <SpatialGlyph cell={cell} />
            ) : (
              <span className="font-mono text-2xl font-bold text-purple-600 dark:text-purple-400">
                ?
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2.5" dir="ltr">
        {options.map((opt, idx) => (
          <button
            key={idx}
            type="button"
            disabled={disabled}
            onClick={() => {
              playTactileTone('tap', soundEnabled);
              setSelected(idx);
            }}
            className={`flex aspect-square min-h-[64px] items-center justify-center rounded-xl border transition-all active:scale-95 ${
              selected === idx
                ? 'border-purple-600 bg-purple-50 ring-2 ring-purple-500/40 dark:border-purple-400 dark:bg-purple-950/60'
                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800'
            }`}
          >
            <SpatialGlyph cell={opt} />
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={disabled || selected === null}
        onClick={() => {
          if (selected !== null) onSubmit(String(selected));
        }}
        className="w-full min-h-[48px] rounded-xl bg-purple-600 px-5 py-3 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40 transition-colors"
      >
        {t.common.submit}
      </button>
    </div>
  );
}
