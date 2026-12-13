import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { playTactileTone } from '../../engine/adaptive.ts';
import { validateMatchstickTokens } from '../../engine/validator.ts';

type MatchToken = { type: 'digit' | 'op' | 'eq'; segments: boolean[] };

// 7-segment coordinate geometries in a 56x92 viewBox
const DIGIT_SEG_RECTS = [
  { x: 10, y: 4, w: 36, h: 8, rx: 4 },   // a (top)
  { x: 44, y: 12, w: 8, h: 32, rx: 4 },  // b (top-right)
  { x: 44, y: 48, w: 8, h: 32, rx: 4 },  // c (bottom-right)
  { x: 10, y: 80, w: 36, h: 8, rx: 4 },  // d (bottom)
  { x: 4, y: 48, w: 8, h: 32, rx: 4 },   // e (bottom-left)
  { x: 4, y: 12, w: 8, h: 32, rx: 4 },   // f (top-left)
  { x: 10, y: 42, w: 36, h: 8, rx: 4 },  // g (middle)
];

const OP_SEG_RECTS = [
  { x: 8, y: 42, w: 32, h: 8, rx: 4 },  // horizontal
  { x: 20, y: 30, w: 8, h: 32, rx: 4 }, // vertical
];

export function MatchstickBoard({
  initialTokens,
  disabled,
  onSubmit,
}: {
  initialTokens: MatchToken[];
  disabled: boolean;
  onSubmit: (payloadJson: string) => void;
}) {
  const { t, soundEnabled } = useApp();
  const [tokens, setTokens] = useState<MatchToken[]>(() =>
    initialTokens.map((tk) => ({ type: tk.type, segments: [...tk.segments] })),
  );
  const [holdingFrom, setHoldingFrom] = useState<{ tokIdx: number; segIdx: number } | null>(null);
  const [movesCount, setMovesCount] = useState(0);

  useEffect(() => {
    setTokens(initialTokens.map((tk) => ({ type: tk.type, segments: [...tk.segments] })));
    setHoldingFrom(null);
    setMovesCount(0);
  }, [initialTokens]);

  const resetBoard = () => {
    if (disabled) return;
    playTactileTone('tap', soundEnabled);
    setTokens(initialTokens.map((tk) => ({ type: tk.type, segments: [...tk.segments] })));
    setHoldingFrom(null);
    setMovesCount(0);
  };

  const handleSegmentClick = (tokIdx: number, segIdx: number) => {
    if (disabled) return;
    const isLit = tokens[tokIdx]?.segments[segIdx];

    if (!holdingFrom) {
      // Pick up an active stick (only if we haven't already used our 1 move)
      if (!isLit || movesCount >= 1) return;
      playTactileTone('tap', soundEnabled);
      setTokens((prev) =>
        prev.map((tk, ti) =>
          ti === tokIdx
            ? { ...tk, segments: tk.segments.map((s, si) => (si === segIdx ? false : s)) }
            : tk,
        ),
      );
      setHoldingFrom({ tokIdx, segIdx });
    } else {
      // Place stick into an empty slot
      if (isLit) return;
      playTactileTone('tap', soundEnabled);
      const isSameSpot = holdingFrom.tokIdx === tokIdx && holdingFrom.segIdx === segIdx;
      setTokens((prev) =>
        prev.map((tk, ti) =>
          ti === tokIdx
            ? { ...tk, segments: tk.segments.map((s, si) => (si === segIdx ? true : s)) }
            : tk,
        ),
      );
      setHoldingFrom(null);
      if (!isSameSpot) {
        setMovesCount((m) => m + 1);
      }
    }
  };

  const preview = validateMatchstickTokens(tokens);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
        <span>
          {holdingFrom
            ? 'Tap any dashed empty slot to place the matchstick'
            : movesCount === 1
              ? `Moved 1 matchstick · ${preview.decodedEquation}`
              : `Moves used: ${movesCount} / 1`}
        </span>
        <button
          type="button"
          onClick={resetBoard}
          disabled={disabled}
          className="inline-flex items-center gap-1 font-medium text-purple-600 hover:underline dark:text-purple-400"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t.common.restart}
        </button>
      </div>

      <div
        dir="ltr"
        className="flex items-center justify-center gap-2 sm:gap-4 rounded-2xl border border-slate-200 bg-slate-900 p-5 sm:p-7 overflow-x-auto"
      >
        {tokens.map((tok, tokIdx) => {
          if (tok.type === 'eq') {
            return (
              <svg key={tokIdx} width="32" height="92" viewBox="0 0 32 92" className="shrink-0">
                <rect x="4" y="34" width="24" height="7" rx="3.5" fill="#94A3B8" />
                <rect x="4" y="51" width="24" height="7" rx="3.5" fill="#94A3B8" />
              </svg>
            );
          }

          const rects = tok.type === 'digit' ? DIGIT_SEG_RECTS : OP_SEG_RECTS;
          const vbW = tok.type === 'digit' ? 56 : 48;

          return (
            <svg
              key={tokIdx}
              width={vbW}
              height="92"
              viewBox={`0 0 ${vbW} 92`}
              className="shrink-0"
            >
              {rects.map((rect, segIdx) => {
                const active = Boolean(tok.segments[segIdx]);
                const canClick =
                  !disabled &&
                  ((!holdingFrom && active && movesCount === 0) || (holdingFrom !== null && !active));

                return (
                  <g
                    key={segIdx}
                    onClick={() => handleSegmentClick(tokIdx, segIdx)}
                    className={canClick ? 'cursor-pointer' : 'cursor-default'}
                  >
                    {/* Expanded invisible hit target for easy touch */}
                    <rect
                      x={rect.x - 4}
                      y={rect.y - 4}
                      width={rect.w + 8}
                      height={rect.h + 8}
                      fill="transparent"
                    />
                    <rect
                      x={rect.x}
                      y={rect.y}
                      width={rect.w}
                      height={rect.h}
                      rx={rect.rx}
                      fill={
                        active
                          ? '#F59E0B'
                          : holdingFrom
                            ? 'rgba(148, 163, 184, 0.25)'
                            : 'rgba(148, 163, 184, 0.08)'
                      }
                      stroke={
                        !active && holdingFrom
                          ? '#A78BFA'
                          : active
                            ? '#FDE68A'
                            : 'transparent'
                      }
                      strokeDasharray={!active && holdingFrom ? '3 3' : undefined}
                      strokeWidth={active ? 1 : 1.5}
                      className="transition-all duration-150"
                    />
                  </g>
                );
              })}
            </svg>
          );
        })}
      </div>

      <button
        type="button"
        disabled={disabled || holdingFrom !== null || movesCount !== 1}
        onClick={() => onSubmit(JSON.stringify({ tokens, movesCount }))}
        className="w-full min-h-[48px] rounded-xl bg-purple-600 px-5 py-3 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40 transition-colors"
      >
        {t.common.submit}
      </button>
    </div>
  );
}
