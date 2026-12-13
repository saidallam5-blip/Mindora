import type { Challenge, ValidationResult } from './types.ts';

// Safe recursive-descent arithmetic parser (NO eval or Function)
export function evaluateArithmeticExpression(rawExpr: string): { ok: true; value: number } | { ok: false; error: string } {
  const normalized = rawExpr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');

  if (!normalized || normalized.length > 120) {
    return { ok: false, error: 'Empty or invalid expression length' };
  }
  if (!/^[0-9+\-*/().]+$/.test(normalized)) {
    return { ok: false, error: 'Unsupported characters in expression' };
  }

  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < normalized.length && (normalized[pos] === '+' || normalized[pos] === '-')) {
      const op = normalized[pos++]!;
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < normalized.length && (normalized[pos] === '*' || normalized[pos] === '/')) {
      const op = normalized[pos++]!;
      const right = parseFactor();
      if (op === '/') {
        if (Math.abs(right) < 1e-12) {
          throw new Error('Division by zero');
        }
        val = val / right;
      } else {
        val = val * right;
      }
    }
    return val;
  }

  function parseFactor(): number {
    if (pos < normalized.length && normalized[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (pos < normalized.length && normalized[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (pos < normalized.length && normalized[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (normalized[pos] !== ')') {
        throw new Error('Mismatched parentheses');
      }
      pos++;
      return val;
    }
    const start = pos;
    let dotCount = 0;
    while (pos < normalized.length && (/[0-9]/.test(normalized[pos]!) || normalized[pos] === '.')) {
      if (normalized[pos] === '.') dotCount++;
      pos++;
    }
    if (pos === start || dotCount > 1) {
      throw new Error('Invalid number literal');
    }
    const num = Number(normalized.slice(start, pos));
    if (!Number.isFinite(num)) {
      throw new Error('Non-finite number');
    }
    return num;
  }

  try {
    const result = parseExpression();
    if (pos !== normalized.length || !Number.isFinite(result)) {
      return { ok: false, error: 'Unexpected trailing tokens' };
    }
    return { ok: true, value: result };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Parse error' };
  }
}

export function extractNumbersFromExpression(rawExpr: string): number[] {
  const matches = rawExpr.replace(/,/g, '.').match(/\d+(\.\d+)?/g);
  return matches ? matches.map(Number) : [];
}

export function validateTargetNumberExpression(
  expr: string,
  availableNumbers: number[],
  target: number,
): ValidationResult {
  const evalRes = evaluateArithmeticExpression(expr);
  if (!evalRes.ok) {
    return {
      isCorrect: false,
      normalizedUserAnswer: expr.trim(),
      mistakeType: 'syntax_error',
      feedbackDetail: evalRes.error,
    };
  }

  const usedNumbers = extractNumbersFromExpression(expr);
  if (usedNumbers.length === 0) {
    return {
      isCorrect: false,
      normalizedUserAnswer: expr.trim(),
      mistakeType: 'incomplete_attempt',
    };
  }

  // Verify every used number comes from availableNumbers (multiset check)
  const pool = [...availableNumbers];
  for (const num of usedNumbers) {
    const idx = pool.findIndex((x) => Math.abs(x - num) < 1e-9);
    if (idx === -1) {
      return {
        isCorrect: false,
        normalizedUserAnswer: `${expr.trim()} (= ${Math.round(evalRes.value * 100) / 100})`,
        mistakeType: 'invalid_tile_usage',
        feedbackDetail: 'Used a number not in the available set or reused a tile.',
      };
    }
    pool.splice(idx, 1);
  }

  const isCorrect = Math.abs(evalRes.value - target) < 1e-6;
  return {
    isCorrect,
    normalizedUserAnswer: `${expr.trim()} = ${Math.round(evalRes.value * 1000) / 1000}`,
    mistakeType: isCorrect ? undefined : 'arithmetic_slip',
  };
}

// 7-segment matchstick map
export const DIGIT_SEGMENTS: Record<string, boolean[]> = {
  '0': [true, true, true, true, true, true, false],
  '1': [false, true, true, false, false, false, false],
  '2': [true, true, false, true, true, false, true],
  '3': [true, true, true, true, false, false, true],
  '4': [false, true, true, false, false, true, true],
  '5': [true, false, true, true, false, true, true],
  '6': [true, false, true, true, true, true, true],
  '7': [true, true, true, false, false, false, false],
  '8': [true, true, true, true, true, true, true],
  '9': [true, true, true, true, false, true, true],
};

export const OP_SEGMENTS: Record<'+' | '-', boolean[]> = {
  '+': [true, true], // horizontal, vertical
  '-': [true, false],
};

export function decodeDigitSegments(segs: boolean[]): string | null {
  for (const [digit, pattern] of Object.entries(DIGIT_SEGMENTS)) {
    if (pattern.length === segs.length && pattern.every((v, i) => v === segs[i])) {
      return digit;
    }
  }
  return null;
}

export function decodeOpSegments(segs: boolean[]): '+' | '-' | null {
  if (segs[0] && segs[1]) return '+';
  if (segs[0] && !segs[1]) return '-';
  return null;
}

export function validateMatchstickTokens(
  tokens: Array<{ type: 'digit' | 'op' | 'eq'; segments: boolean[] }>,
): { isCorrect: boolean; decodedEquation: string } {
  const parts: string[] = [];
  for (const tok of tokens) {
    if (tok.type === 'eq') {
      parts.push('=');
    } else if (tok.type === 'op') {
      const op = decodeOpSegments(tok.segments);
      if (!op) return { isCorrect: false, decodedEquation: 'Invalid operator' };
      parts.push(op);
    } else {
      const d = decodeDigitSegments(tok.segments);
      if (d === null) return { isCorrect: false, decodedEquation: 'Invalid digit' };
      parts.push(d);
    }
  }
  const eqStr = parts.join('');
  const [lhs, rhs] = eqStr.split('=');
  if (!lhs || !rhs) return { isCorrect: false, decodedEquation: eqStr };
  const lEval = evaluateArithmeticExpression(lhs);
  const rEval = evaluateArithmeticExpression(rhs);
  if (!lEval.ok || !rEval.ok) return { isCorrect: false, decodedEquation: eqStr };
  return {
    isCorrect: Math.abs(lEval.value - rEval.value) < 1e-6,
    decodedEquation: eqStr,
  };
}

export function normalizeNumericString(raw: string): string {
  // Normalize Eastern Arabic digits and Arabic decimal separator if user typed them
  const eastern = '٠١٢٣٤٥٦٧٨٩';
  let s = raw.trim();
  for (let i = 0; i < 10; i++) {
    s = s.replaceAll(eastern[i]!, String(i));
  }
  s = s.replace(/٫/g, '.').replace(/,/g, '.').replace(/\s+/g, '');
  return s;
}

export function validateChallengeAnswer(challenge: Challenge, userAnswer: string): ValidationResult {
  const clean = normalizeNumericString(userAnswer);
  if (!clean) {
    return {
      isCorrect: false,
      normalizedUserAnswer: '',
      mistakeType: 'incomplete_attempt',
    };
  }

  if (challenge.payload.kind === 'target-number') {
    return validateTargetNumberExpression(
      userAnswer,
      challenge.payload.numbers,
      challenge.payload.target,
    );
  }

  if (challenge.payload.kind === 'sliding-puzzle') {
    const solved = clean === 'SOLVED';
    return {
      isCorrect: solved,
      normalizedUserAnswer: solved ? 'Solved' : clean,
      mistakeType: solved ? undefined : 'spatial_order_error',
    };
  }

  if (challenge.payload.kind === 'latin-sudoku') {
    const expected = challenge.payload.solution.join(',');
    const submitted = userAnswer.replace(/\s+/g, '');
    const isCorrect = submitted === expected;
    return {
      isCorrect,
      normalizedUserAnswer: isCorrect ? 'Completed Grid' : 'Incomplete/Conflict',
      mistakeType: isCorrect ? undefined : 'logic_deduction_gap',
    };
  }

  if (challenge.payload.kind === 'matchstick-eq') {
    try {
      const parsed = JSON.parse(userAnswer) as {
        tokens: Array<{ type: 'digit' | 'op' | 'eq'; segments: boolean[] }>;
        movesCount: number;
      };
      const check = validateMatchstickTokens(parsed.tokens);
      const isCorrect = check.isCorrect && parsed.movesCount === 1;
      return {
        isCorrect,
        normalizedUserAnswer: check.decodedEquation,
        mistakeType: isCorrect ? undefined : 'logic_deduction_gap',
      };
    } catch {
      return {
        isCorrect: false,
        normalizedUserAnswer: clean,
        mistakeType: 'logic_deduction_gap',
      };
    }
  }

  if (challenge.payload.kind === 'spatial-rotation' || challenge.payload.kind === 'deduction-grid') {
    const isCorrect = clean === String(challenge.payload.correctIndex);
    return {
      isCorrect,
      normalizedUserAnswer: clean,
      mistakeType: isCorrect ? undefined : 'pattern_recognition_gap',
    };
  }

  // Numeric or fraction expression comparison
  const userEval = evaluateArithmeticExpression(clean);
  const expectedEval = evaluateArithmeticExpression(normalizeNumericString(challenge.expectedAnswer));

  if (userEval.ok && expectedEval.ok) {
    const isCorrect = Math.abs(userEval.value - expectedEval.value) < 1e-3;
    let mistakeType: string | undefined;
    if (!isCorrect) {
      if (challenge.skillCategory === 'word-problems') mistakeType = 'word_problem_modeling';
      else if (challenge.skillCategory === 'sequences') mistakeType = 'sequence_rule_miss';
      else if (challenge.metadata.subType === 'percentage') mistakeType = 'percentage_error';
      else if (challenge.metadata.subType === 'fraction') mistakeType = 'fraction_error';
      else if (challenge.gameId === 'math-chains') mistakeType = 'order_of_operations';
      else mistakeType = 'arithmetic_slip';
    }
    return {
      isCorrect,
      normalizedUserAnswer: String(Math.round(userEval.value * 1000) / 1000),
      mistakeType,
    };
  }

  const isExact = clean.toLowerCase() === normalizeNumericString(challenge.expectedAnswer).toLowerCase();
  return {
    isCorrect: isExact,
    normalizedUserAnswer: clean,
    mistakeType: isExact ? undefined : 'arithmetic_slip',
  };
}
