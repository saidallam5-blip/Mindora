import type { Language } from '../i18n/translations.ts';
import {
  createRandomSeed,
  hasSeenFingerprint,
  registerFingerprint,
  SeededRNG,
} from './prng.ts';
import type {
  Challenge,
  DifficultyTier,
  GameId,
  SpatialCell,
} from './types.ts';
import {
  DIGIT_SEGMENTS,
  OP_SEGMENTS,
  validateMatchstickTokens,
} from './validator.ts';

function pickText(lang: Language, texts: { en: string; fr: string; ar: string }): string {
  return texts[lang];
}

function generateTargetNumber(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const count = difficulty <= 2 ? 4 : difficulty <= 4 ? 5 : 6;
  const smallPool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const largePool = [12, 15, 20, 25, 50, 75, 100];

  const numbers: number[] = [];
  const largeCount = difficulty <= 2 ? 1 : difficulty <= 4 ? 2 : 2;
  for (let i = 0; i < largeCount; i++) {
    numbers.push(rng.pick(largePool));
  }
  while (numbers.length < count) {
    numbers.push(rng.pick(smallPool));
  }
  const shuffled = rng.shuffle(numbers);

  // Construct a guaranteed solvable target using 2 to 4 operations on chosen tiles
  const opsCount = Math.min(shuffled.length - 1, difficulty <= 2 ? 2 : difficulty <= 4 ? 3 : 4);
  let acc = shuffled[0]!;
  let expr = `${acc}`;
  const usedSteps: string[] = [];

  for (let i = 1; i <= opsCount; i++) {
    const nextNum = shuffled[i]!;
    const allowedOps: Array<'+' | '-' | '*' | '/'> = ['+', '-', '*'];
    if (nextNum !== 0 && acc % nextNum === 0 && acc / nextNum >= 2) {
      allowedOps.push('/');
    }
    const op = rng.pick(allowedOps);
    const prev = acc;
    if (op === '+') {
      acc = prev + nextNum;
      expr = `(${expr} + ${nextNum})`;
      usedSteps.push(`${prev} + ${nextNum} = ${acc}`);
    } else if (op === '-') {
      if (prev - nextNum > 0) {
        acc = prev - nextNum;
        expr = `(${expr} - ${nextNum})`;
        usedSteps.push(`${prev} - ${nextNum} = ${acc}`);
      } else {
        acc = prev + nextNum;
        expr = `(${expr} + ${nextNum})`;
        usedSteps.push(`${prev} + ${nextNum} = ${acc}`);
      }
    } else if (op === '*') {
      if (prev * nextNum <= (difficulty <= 2 ? 180 : 999)) {
        acc = prev * nextNum;
        expr = `(${expr} × ${nextNum})`;
        usedSteps.push(`${prev} × ${nextNum} = ${acc}`);
      } else {
        acc = prev + nextNum;
        expr = `(${expr} + ${nextNum})`;
        usedSteps.push(`${prev} + ${nextNum} = ${acc}`);
      }
    } else {
      acc = prev / nextNum;
      expr = `(${expr} ÷ ${nextNum})`;
      usedSteps.push(`${prev} ÷ ${nextNum} = ${acc}`);
    }
  }

  const cleanExpr = expr.startsWith('(') && expr.endsWith(')') ? expr.slice(1, -1) : expr;
  const target = acc;
  const fp = `target:${shuffled.slice().sort((a, b) => a - b).join(',')}=${target}`;

  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'target-number',
    skillCategory: 'mental-math',
    difficulty,
    estimatedTimeSec: 25 + difficulty * 10,
    prompt: pickText(lang, {
      en: `Reach the target ${target} using the available numbers.`,
      fr: `Atteignez la cible ${target} avec les nombres disponibles.`,
      ar: `كوّن عبارة حسابية تساوي الهدف ${target} باستخدام الأرقام المتاحة.`,
    }),
    expectedAnswer: cleanExpr,
    hints: [
      pickText(lang, {
        en: `Start by pairing ${shuffled[0]} and ${shuffled[1]}.`,
        fr: `Commencez par associer ${shuffled[0]} et ${shuffled[1]}.`,
        ar: `ابدأ بالربط بين ${shuffled[0]} و ${shuffled[1]}.`,
      }),
      pickText(lang, {
        en: `An intermediate milestone is ${usedSteps[0] ?? cleanExpr}.`,
        fr: `Une étape intermédiaire utile est : ${usedSteps[0] ?? cleanExpr}.`,
        ar: `خطوة وسطية مفيدة: ${usedSteps[0] ?? cleanExpr}.`,
      }),
      pickText(lang, {
        en: `One valid expression is ${cleanExpr}.`,
        fr: `Une expression valide est : ${cleanExpr}.`,
        ar: `أحد الحلول الصحيحة هو: ${cleanExpr}.`,
      }),
    ],
    explanation: pickText(lang, {
      en: `Valid path: ${usedSteps.join(' → ')}. Result = ${target}.`,
      fr: `Chemin valide : ${usedSteps.join(' → ')}. Résultat = ${target}.`,
      ar: `مسار الحل: ${usedSteps.join(' ← ')}. الناتج = ${target}.`,
    }),
    payload: {
      kind: 'target-number',
      numbers: shuffled,
      target,
      sampleSolution: cleanExpr,
    },
    metadata: { language: lang, subType: 'target-expression' },
  };
}

function generateRapidCalc(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const modeRoll = rng.int(1, 100);
  let expression = '';
  let answer = 0;
  let subType = 'arithmetic';
  let explanation = '';
  let hint1 = '';

  if (difficulty >= 2 && modeRoll > 70) {
    // Percentage calculation
    subType = 'percentage';
    const pctOptions = difficulty <= 3 ? [10, 20, 25, 50] : [5, 12, 15, 18, 35, 45, 75];
    const pct = rng.pick(pctOptions);
    const base = rng.int(2, 18) * (pct % 10 === 0 ? 10 : 20);
    expression = `${pct}% × ${base}`;
    answer = (pct * base) / 100;
    hint1 = pickText(lang, {
      en: `Find 10% of ${base} (${base / 10}) and scale from there.`,
      fr: `Calculez 10 % de ${base} (${base / 10}) puis ajustez.`,
      ar: `احسب 10% من ${base} (${base / 10}) ثم ضاعف أو قسّم وفقاً للنسبة.`,
    });
    explanation = pickText(lang, {
      en: `${pct}% of ${base} = (${pct} ÷ 100) × ${base} = ${answer}.`,
      fr: `${pct} % de ${base} = (${pct} ÷ 100) × ${base} = ${answer}.`,
      ar: `${pct}% من ${base} = (${pct} ÷ 100) × ${base} = ${answer}.`,
    });
  } else if (difficulty >= 3 && modeRoll > 48 && modeRoll <= 70) {
    // Decimal / fraction operation
    subType = 'fraction';
    const denom = rng.pick([2, 4, 5, 8, 10]);
    const n1 = rng.int(1, denom - 1);
    const n2 = rng.int(1, denom * 2);
    const useAdd = rng.next() > 0.4;
    const raw = useAdd ? (n1 + n2) / denom : (n1 + denom - (n2 % denom)) / denom;
    if (useAdd) {
      expression = `(${n1}/${denom}) + (${n2}/${denom})`;
      answer = Number(((n1 + n2) / denom).toFixed(4));
      explanation = `${n1}/${denom} + ${n2}/${denom} = ${n1 + n2}/${denom} = ${answer}`;
    } else {
      const top = Math.max(n1, n2);
      const bot = Math.min(n1, n2);
      expression = `(${top}/${denom}) - (${bot}/${denom})`;
      answer = Number(((top - bot) / denom).toFixed(4));
      explanation = `${top}/${denom} - ${bot}/${denom} = ${top - bot}/${denom} = ${answer}`;
    }
    hint1 = pickText(lang, {
      en: `Since the denominators match (${denom}), combine the numerators directly and divide by ${denom}.`,
      fr: `Les dénominateurs sont identiques (${denom}) : combinez les numérateurs puis divisez par ${denom}.`,
      ar: `بما أن المقام موحّد (${denom})، اجمع أو اطرح البسطين مباشرة ثم اقسم على ${denom}.`,
    });
    void raw;
  } else {
    // Fast arithmetic scaled by difficulty
    const maxA = difficulty === 1 ? 25 : difficulty === 2 ? 60 : difficulty === 3 ? 140 : difficulty === 4 ? 320 : 850;
    const op = rng.pick(difficulty === 1 ? ['+', '-'] : ['+', '-', '×', '÷']);
    if (op === '÷') {
      const b = rng.int(3, difficulty <= 3 ? 12 : 24);
      const q = rng.int(4, difficulty <= 3 ? 18 : 45);
      const a = b * q;
      expression = `${a} ÷ ${b}`;
      answer = q;
      hint1 = pickText(lang, {
        en: `Estimate: ${b} × 10 = ${b * 10}. How many groups of ${b} fit in ${a}?`,
        fr: `Estimez : ${b} × 10 = ${b * 10}. Combien de fois ${b} tient-il dans ${a} ?`,
        ar: `قدّر: ${b} × 10 = ${b * 10}. كم مرة يتكرر ${b} داخل ${a}؟`,
      });
      explanation = `${a} ÷ ${b} = ${q} (${b} × ${q} = ${a}).`;
    } else if (op === '×') {
      const a = rng.int(4, difficulty <= 2 ? 12 : difficulty <= 4 ? 29 : 65);
      const b = rng.int(3, difficulty <= 2 ? 12 : difficulty <= 4 ? 19 : 35);
      expression = `${a} × ${b}`;
      answer = a * b;
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      hint1 = pickText(lang, {
        en: `Split ${a} into ${tens} + ${ones}: compute (${tens} × ${b}) + (${ones} × ${b}).`,
        fr: `Décomposez ${a} en ${tens} + ${ones} : (${tens} × ${b}) + (${ones} × ${b}).`,
        ar: `جزّئ ${a} إلى ${tens} + ${ones}: احسب (${tens} × ${b}) + (${ones} × ${b}).`,
      });
      explanation = `${a} × ${b} = (${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b} = ${answer}.`;
    } else if (op === '+') {
      const a = rng.int(12, maxA);
      const b = rng.int(11, maxA);
      expression = `${a} + ${b}`;
      answer = a + b;
      hint1 = pickText(lang, {
        en: `Add the tens/hundreds first, then the ones.`,
        fr: `Additionnez d’abord les dizaines/centaines, puis les unités.`,
        ar: `اجمع العشرات والمئات أولاً ثم أضف الآحاد.`,
      });
      explanation = `${a} + ${b} = ${answer}.`;
    } else {
      const b = rng.int(9, Math.floor(maxA * 0.7));
      const a = b + rng.int(8, maxA);
      expression = `${a} - ${b}`;
      answer = a - b;
      hint1 = pickText(lang, {
        en: `Count up from ${b} to the nearest round ten, then to ${a}.`,
        fr: `Complétez de ${b} jusqu’à la dizaine supérieure, puis jusqu’à ${a}.`,
        ar: `أكمل من ${b} إلى أقرب عشرة، ثم أحسب الفرق حتى ${a}.`,
      });
      explanation = `${a} - ${b} = ${answer}.`;
    }
  }

  const fp = `rapid:${expression}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'rapid-calc',
    skillCategory: 'mental-math',
    difficulty,
    estimatedTimeSec: 15 + difficulty * 3,
    prompt: pickText(lang, {
      en: `Compute mentally: ${expression}`,
      fr: `Calculez mentalement : ${expression}`,
      ar: `احسب ذهنياً: ${expression}`,
    }),
    expectedAnswer: String(answer),
    hints: [
      hint1,
      pickText(lang, {
        en: `The result lies between ${Math.floor(answer - Math.max(4, Math.abs(answer) * 0.15))} and ${Math.ceil(answer + Math.max(4, Math.abs(answer) * 0.15))}.`,
        fr: `Le résultat se situe entre ${Math.floor(answer - Math.max(4, Math.abs(answer) * 0.15))} et ${Math.ceil(answer + Math.max(4, Math.abs(answer) * 0.15))}.`,
        ar: `الناتج يقع بين ${Math.floor(answer - Math.max(4, Math.abs(answer) * 0.15))} و ${Math.ceil(answer + Math.max(4, Math.abs(answer) * 0.15))}.`,
      }),
    ],
    explanation,
    payload: {
      kind: 'numeric-input',
      expression,
    },
    metadata: { language: lang, subType },
  };
}

function generateMathChains(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const stepsCount = difficulty <= 2 ? 3 : difficulty <= 4 ? 4 : 5;
  let current = rng.int(6, 15 + difficulty * 6);
  const startVal = current;
  const steps: string[] = [String(startVal)];
  const trace: string[] = [];

  for (let i = 0; i < stepsCount; i++) {
    const ops: Array<'+' | '-' | '×' | '÷'> = ['+', '-', '×'];
    const divisors = [2, 3, 4, 5, 6].filter((d) => current > d && current % d === 0);
    if (divisors.length > 0) ops.push('÷');

    const op = rng.pick(ops);
    const prev = current;
    if (op === '+') {
      const v = rng.int(3, 12 + difficulty * 4);
      current += v;
      steps.push(`+ ${v}`);
      trace.push(`${prev} + ${v} = ${current}`);
    } else if (op === '-') {
      const maxSub = Math.max(2, Math.min(prev - 1, 15 + difficulty * 3));
      const v = rng.int(2, maxSub);
      current -= v;
      steps.push(`- ${v}`);
      trace.push(`${prev} - ${v} = ${current}`);
    } else if (op === '×') {
      if (prev <= 28) {
        const v = rng.int(2, difficulty <= 3 ? 4 : 6);
        current *= v;
        steps.push(`× ${v}`);
        trace.push(`${prev} × ${v} = ${current}`);
      } else {
        const v = rng.int(4, 18);
        current += v;
        steps.push(`+ ${v}`);
        trace.push(`${prev} + ${v} = ${current}`);
      }
    } else {
      const d = rng.pick(divisors);
      current = current / d;
      steps.push(`÷ ${d}`);
      trace.push(`${prev} ÷ ${d} = ${current}`);
    }
  }

  const fp = `chain:${steps.join('|')}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'math-chains',
    skillCategory: 'mental-math',
    difficulty,
    estimatedTimeSec: 20 + stepsCount * 5,
    prompt: pickText(lang, {
      en: `Follow the chain left to right: ${steps.join(' → ')}`,
      fr: `Suivez la chaîne de gauche à droite : ${steps.join(' → ')}`,
      ar: `تابع السلسلة بالترتيب: ${steps.join(' → ')}`,
    }),
    expectedAnswer: String(current),
    hints: [
      pickText(lang, {
        en: `After the first operation: ${trace[0]}.`,
        fr: `Après la première opération : ${trace[0]}.`,
        ar: `بعد العملية الأولى: ${trace[0]}.`,
      }),
      pickText(lang, {
        en: `Halfway value: ${trace[Math.floor(trace.length / 2)]}.`,
        fr: `Valeur à mi-parcours : ${trace[Math.floor(trace.length / 2)]}.`,
        ar: `القيمة في منتصف السلسلة: ${trace[Math.floor(trace.length / 2)]}.`,
      }),
    ],
    explanation: trace.join(' → '),
    payload: {
      kind: 'numeric-input',
      chainSteps: steps,
    },
    metadata: { language: lang, subType: 'sequential-chain' },
  };
}

function generateNumberMaster(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const x = rng.int(3, 8 + difficulty * 6);
  const a = rng.int(2, 4 + difficulty * 2);
  const b = rng.int(4, 15 + difficulty * 5);
  const pattern = rng.int(1, 3);
  let equation = '';
  let explanation = '';

  if (pattern === 1) {
    const rhs = a * x + b;
    equation = `? × ${a} + ${b} = ${rhs}`;
    explanation = pickText(lang, {
      en: `Subtract ${b} from ${rhs} to get ${rhs - b}, then divide by ${a}: ${rhs - b} ÷ ${a} = ${x}.`,
      fr: `Soustrayez ${b} de ${rhs} (${rhs - b}), puis divisez par ${a} : ${rhs - b} ÷ ${a} = ${x}.`,
      ar: `اطرح ${b} من ${rhs} لتحصل على ${rhs - b}، ثم اقسم على ${a}: ${rhs - b} ÷ ${a} = ${x}.`,
    });
  } else if (pattern === 2) {
    const rhs = a * x - b;
    equation = `${a} × ? - ${b} = ${rhs}`;
    explanation = pickText(lang, {
      en: `Add ${b} to ${rhs} to get ${rhs + b}, then divide by ${a}: ${rhs + b} ÷ ${a} = ${x}.`,
      fr: `Ajoutez ${b} à ${rhs} (${rhs + b}), puis divisez par ${a} : ${rhs + b} ÷ ${a} = ${x}.`,
      ar: `أضف ${b} إلى ${rhs} لتحصل على ${rhs + b}، ثم اقسم على ${a}: ${rhs + b} ÷ ${a} = ${x}.`,
    });
  } else {
    const c = rng.int(2, 6);
    const rhs = (x + b) * c;
    equation = `(? + ${b}) × ${c} = ${rhs}`;
    explanation = pickText(lang, {
      en: `Divide ${rhs} by ${c} to get ${x + b}, then subtract ${b}: ${x + b} - ${b} = ${x}.`,
      fr: `Divisez ${rhs} par ${c} (${x + b}), puis soustrayez ${b} : ${x + b} - ${b} = ${x}.`,
      ar: `اقسم ${rhs} على ${c} لتحصل على ${x + b}، ثم اطرح ${b}: ${x + b} - ${b} = ${x}.`,
    });
  }

  const fp = `nmaster:${equation}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'number-master',
    skillCategory: 'mental-math',
    difficulty,
    estimatedTimeSec: 20 + difficulty * 4,
    prompt: pickText(lang, {
      en: `Find the missing value (?): ${equation}`,
      fr: `Trouvez la valeur manquante (?) : ${equation}`,
      ar: `أوجد القيمة المفقودة (?): ${equation}`,
    }),
    expectedAnswer: String(x),
    hints: [
      pickText(lang, {
        en: `Work backward by reversing the outer operation first.`,
        fr: `Remontez à rebours en inversant d’abord l’opération extérieure.`,
        ar: `اعمل عكسياً بعكس العملية الخارجية أولاً.`,
      }),
      pickText(lang, {
        en: `The missing number is ${x % 2 === 0 ? 'even' : 'odd'} and between ${Math.max(1, x - 4)} and ${x + 4}.`,
        fr: `Le nombre manquant est ${x % 2 === 0 ? 'pair' : 'impair'}, compris entre ${Math.max(1, x - 4)} et ${x + 4}.`,
        ar: `العدد المفقود ${x % 2 === 0 ? 'زوجي' : 'فردي'} ويقع بين ${Math.max(1, x - 4)} و ${x + 4}.`,
      }),
    ],
    explanation,
    payload: {
      kind: 'numeric-input',
      expression: equation,
    },
    metadata: { language: lang, subType: 'inverse-algebra' },
  };
}

function generateSlidingPuzzle(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const size: 3 | 4 = difficulty >= 4 ? 4 : 3;
  const total = size * size;
  const board = Array.from({ length: total }, (_, i) => (i + 1) % total);
  let emptyIdx = total - 1;
  let prevIdx = -1;
  const shuffleSteps = size === 3 ? 14 + difficulty * 8 : 26 + difficulty * 10;

  for (let s = 0; s < shuffleSteps; s++) {
    const r = Math.floor(emptyIdx / size);
    const c = emptyIdx % size;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push((r - 1) * size + c);
    if (r < size - 1) neighbors.push((r + 1) * size + c);
    if (c > 0) neighbors.push(r * size + (c - 1));
    if (c < size - 1) neighbors.push(r * size + (c + 1));

    const valid = neighbors.filter((n) => n !== prevIdx);
    const pick = rng.pick(valid.length > 0 ? valid : neighbors);
    [board[emptyIdx], board[pick]] = [board[pick]!, board[emptyIdx]!];
    prevIdx = emptyIdx;
    emptyIdx = pick;
  }

  // Ensure it's not already solved
  if (board.every((v, i) => v === (i + 1) % total)) {
    const swapIdx = emptyIdx === total - 1 ? total - 2 : total - 1;
    [board[emptyIdx], board[swapIdx]] = [board[swapIdx]!, board[emptyIdx]!];
  }

  const fp = `slide:${size}:${board.join(',')}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'sliding-puzzle',
    skillCategory: 'spatial-reasoning',
    difficulty,
    estimatedTimeSec: size === 3 ? 45 : 90,
    prompt: pickText(lang, {
      en: `Arrange the ${size}×${size} grid from 1 to ${total - 1}.`,
      fr: `Ordonnez la grille ${size}×${size} de 1 à ${total - 1}.`,
      ar: `رتّب شبكة ${size}×${size} تصاعدياً من 1 إلى ${total - 1}.`,
    }),
    expectedAnswer: 'SOLVED',
    hints: [
      pickText(lang, {
        en: `Solve the top row completely first before locking the left column.`,
        fr: `Complétez d’abord toute la première ligne avant la colonne de gauche.`,
        ar: `أكمل الصف العلوي أولاً قبل تثبيت العمود الأيسر.`,
      }),
      pickText(lang, {
        en: `Keep tiles 1 and 2 together as you rotate 3 and 4 into place.`,
        fr: `Gardez 1 et 2 côte à côte pour placer le dernier élément de la ligne.`,
        ar: `حافظ على تجاور الرقمين الأولين أثناء تدوير الرقم الأخير إلى زاويته.`,
      }),
    ],
    explanation: pickText(lang, {
      en: `Every generated ${size}×${size} board is parity-verified solvable by solving row-by-row from top-left.`,
      fr: `Chaque plateau ${size}×${size} est garanti solvable en résolvant ligne par ligne depuis le haut à gauche.`,
      ar: `تم توليد اللوحة بطريقة تضمن قابليتها للحل؛ ابدأ بتثبيت الصف العلوي ثم الانتقال للأسفل.`,
    }),
    payload: {
      kind: 'sliding-puzzle',
      size,
      initialBoard: board,
    },
    metadata: { language: lang, subType: `grid-${size}x${size}` },
  };
}

function generateLatinSudoku(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const size: 4 | 6 = difficulty >= 5 ? 6 : 4;
  // Base valid Latin / Mini-Sudoku template
  const base4 = [
    [1, 2, 3, 4],
    [3, 4, 1, 2],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
  ];
  const base6 = [
    [1, 2, 3, 4, 5, 6],
    [4, 5, 6, 1, 2, 3],
    [2, 3, 1, 5, 6, 4],
    [5, 6, 4, 2, 3, 1],
    [3, 1, 2, 6, 4, 5],
    [6, 4, 5, 3, 1, 2],
  ];

  const grid = (size === 4 ? base4 : base6).map((row) => [...row]);
  const symbolMap = rng.shuffle(Array.from({ length: size }, (_, i) => i + 1));

  // Permute rows within bands and columns within stacks
  const boxH = 2;
  const boxW = size === 4 ? 2 : 3;
  const rowOrder: number[] = [];
  for (let band = 0; band < size / boxH; band++) {
    const indices = Array.from({ length: boxH }, (_, i) => band * boxH + i);
    rowOrder.push(...rng.shuffle(indices));
  }
  const colOrder: number[] = [];
  for (let stack = 0; stack < size / boxW; stack++) {
    const indices = Array.from({ length: boxW }, (_, i) => stack * boxW + i);
    colOrder.push(...rng.shuffle(indices));
  }

  const solution: number[] = [];
  for (const r of rowOrder) {
    for (const c of colOrder) {
      solution.push(symbolMap[grid[r]![c]! - 1]!);
    }
  }

  const totalCells = size * size;
  const removeCount =
    size === 4
      ? Math.min(11, 5 + difficulty * 2)
      : Math.min(22, 14 + difficulty * 2);
  const puzzle = [...solution];
  const indices = rng.shuffle(Array.from({ length: totalCells }, (_, i) => i));
  for (let i = 0; i < removeCount; i++) {
    puzzle[indices[i]!] = 0;
  }

  const fp = `sudoku:${size}:${puzzle.join(',')}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'latin-sudoku',
    skillCategory: 'puzzles-logic',
    difficulty,
    estimatedTimeSec: size === 4 ? 45 : 95,
    prompt: pickText(lang, {
      en: `Complete the ${size}×${size} Mini Sudoku: digits 1–${size} once per row, column, and box.`,
      fr: `Complétez le Mini Sudoku ${size}×${size} : chiffres 1–${size} uniques par ligne, colonne et bloc.`,
      ar: `أكمل شبكة السودوكو ${size}×${size}: الأرقام 1–${size} دون تكرار في أي صف أو عمود أو مربع.`,
    }),
    expectedAnswer: solution.join(','),
    hints: [
      pickText(lang, {
        en: `Look for the row or column with the fewest blank cells first.`,
        fr: `Commencez par la ligne ou colonne contenant le moins de cases vides.`,
        ar: `ابحث أولاً عن الصف أو العمود الذي يحتوي على أقل عدد من الخانات الفارغة.`,
      }),
      pickText(lang, {
        en: `Check which digit is already present in adjacent boxes to eliminate candidates.`,
        fr: `Éliminez les chiffres déjà présents dans les blocs voisins.`,
        ar: `استبعد الأرقام الموجودة في المربعات المجاورة لتحديد الخانة الوحيدة الممكنة.`,
      }),
    ],
    explanation: pickText(lang, {
      en: `Every row, column, and ${boxH}×${boxW} sub-grid uniquely contains 1 through ${size}.`,
      fr: `Chaque ligne, colonne et sous-bloc ${boxH}×${boxW} contient exactement une fois 1 à ${size}.`,
      ar: `كل صف وعمود ومربع فرعي ${boxH}×${boxW} يحتوي على الأرقام من 1 إلى ${size} مرة واحدة فقط.`,
    }),
    payload: {
      kind: 'latin-sudoku',
      size,
      puzzle,
      solution,
    },
    metadata: { language: lang, subType: `sudoku-${size}x${size}` },
  };
}

function generateMatchstickEq(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  // Build valid single-digit equation A op B = C, then mutate exactly 1 matchstick to make it false
  const validEquations: Array<{ a: number; op: '+' | '-'; b: number; c: number }> = [];
  for (let a = 0; a <= 9; a++) {
    for (let b = 0; b <= 9; b++) {
      if (a + b <= 9) validEquations.push({ a, op: '+', b, c: a + b });
      if (a - b >= 0) validEquations.push({ a, op: '-', b, c: a - b });
    }
  }

  const chosen = rng.pick(validEquations);
  const targetTokens: Array<{ type: 'digit' | 'op' | 'eq'; segments: boolean[] }> = [
    { type: 'digit', segments: [...DIGIT_SEGMENTS[String(chosen.a)]!] },
    { type: 'op', segments: [...OP_SEGMENTS[chosen.op]] },
    { type: 'digit', segments: [...DIGIT_SEGMENTS[String(chosen.b)]!] },
    { type: 'eq', segments: [] },
    { type: 'digit', segments: [...DIGIT_SEGMENTS[String(chosen.c)]!] },
  ];

  // Find all valid single-stick inverse perturbations (making a false valid-looking display)
  const candidates: Array<{ tokens: typeof targetTokens; brokenDisplay: string; fixedDisplay: string }> = [];
  const fixedDisplay = `${chosen.a} ${chosen.op} ${chosen.b} = ${chosen.c}`;

  for (let srcTok = 0; srcTok < targetTokens.length; srcTok++) {
    if (targetTokens[srcTok]!.type === 'eq') continue;
    for (let srcSeg = 0; srcSeg < targetTokens[srcTok]!.segments.length; srcSeg++) {
      if (!targetTokens[srcTok]!.segments[srcSeg]) continue; // must remove an existing stick
      for (let dstTok = 0; dstTok < targetTokens.length; dstTok++) {
        if (targetTokens[dstTok]!.type === 'eq') continue;
        for (let dstSeg = 0; dstSeg < targetTokens[dstTok]!.segments.length; dstSeg++) {
          if (srcTok === dstTok && srcSeg === dstSeg) continue;
          if (targetTokens[dstTok]!.segments[dstSeg]) continue; // must add to empty slot

          const mutated = targetTokens.map((t) => ({ type: t.type, segments: [...t.segments] }));
          mutated[srcTok]!.segments[srcSeg] = false;
          mutated[dstTok]!.segments[dstSeg] = true;

          const check = validateMatchstickTokens(mutated);
          if (!check.isCorrect && !check.decodedEquation.includes('Invalid') && check.decodedEquation !== `${chosen.a}${chosen.op}${chosen.b}=${chosen.c}`) {
            candidates.push({
              tokens: mutated,
              brokenDisplay: check.decodedEquation,
              fixedDisplay,
            });
          }
        }
      }
    }
  }

  const picked = candidates.length > 0
    ? rng.pick(candidates)
    : {
        // Guaranteed fallback: 8 + 3 = 5 -> move 1 stick in 8->6 or 9? Better: 6 + 4 = 4 (move from 8->6)
        tokens: [
          { type: 'digit' as const, segments: [...DIGIT_SEGMENTS['8']!] },
          { type: 'op' as const, segments: [...OP_SEGMENTS['-']] },
          { type: 'digit' as const, segments: [...DIGIT_SEGMENTS['3']!] },
          { type: 'eq' as const, segments: [] },
          { type: 'digit' as const, segments: [...DIGIT_SEGMENTS['3']!] },
        ],
        brokenDisplay: '8-3=3',
        fixedDisplay: '6 - 3 = 3',
      };

  const fp = `match:${picked.brokenDisplay}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'matchstick-eq',
    skillCategory: 'puzzles-logic',
    difficulty,
    estimatedTimeSec: 35 + difficulty * 5,
    prompt: pickText(lang, {
      en: `Move exactly ONE matchstick to make this equation true.`,
      fr: `Déplacez une SEULE allumette pour rendre cette égalité vraie.`,
      ar: `حرّك عود ثقاب واحداً فقط لجعل هذه المعادلة صحيحة.`,
    }),
    expectedAnswer: picked.fixedDisplay,
    hints: [
      pickText(lang, {
        en: `You can reshape a digit (for example 8 ↔ 6 ↔ 9) or convert + ↔ -.`,
        fr: `Vous pouvez transformer un chiffre (ex. 8 ↔ 6 ↔ 9) ou changer + ↔ -.`,
        ar: `يمكنك تغيير شكل أحد الأرقام (مثل 8 ↔ 6 ↔ 9) أو تحويل + ↔ -.`,
      }),
      pickText(lang, {
        en: `Try targeting a valid result around ${picked.fixedDisplay.split('=')[1]?.trim() ?? ''}.`,
        fr: `Visez le résultat final : ${picked.fixedDisplay}.`,
        ar: `حاول الوصول إلى الناتج الصحيح: ${picked.fixedDisplay}.`,
      }),
    ],
    explanation: pickText(lang, {
      en: `Moving 1 matchstick transforms the equation into ${picked.fixedDisplay}.`,
      fr: `En déplaçant 1 allumette, l’égalité devient : ${picked.fixedDisplay}.`,
      ar: `بنقل عود ثقاب واحد تصبح المعادلة الصحيحة: ${picked.fixedDisplay}.`,
    }),
    payload: {
      kind: 'matchstick-eq',
      initialTokens: picked.tokens,
      sampleFixedDisplay: picked.fixedDisplay,
    },
    metadata: { language: lang, subType: 'matchstick-7seg' },
  };
}

function generateSpatialRotation(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const shapes: SpatialCell['shape'][] = ['triangle', 'arrow', 'arc', 'l-block', 'chevron', 'crescent'];
  const colors: SpatialCell['color'][] = ['blue', 'purple', 'emerald', 'amber'];
  const rotStep = difficulty <= 2 ? 90 : rng.pick([90, 180, 270]);
  const baseRot = rng.pick([0, 90, 180, 270]);

  const rowShapes = rng.shuffle(shapes).slice(0, 3);
  const rowColors = rng.shuffle(colors).slice(0, 3);

  const matrix: Array<SpatialCell | null> = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r === 2 && c === 2) {
        matrix.push(null);
      } else {
        const rotation = (baseRot + r * 90 + c * rotStep) % 360;
        const dots = difficulty >= 4 ? ((c + r) % 3) + 1 : 0;
        matrix.push({
          shape: rowShapes[r]!,
          rotation,
          color: rowColors[c]!,
          dots,
        });
      }
    }
  }

  const answerCell: SpatialCell = {
    shape: rowShapes[2]!,
    rotation: (baseRot + 2 * 90 + 2 * rotStep) % 360,
    color: rowColors[2]!,
    dots: difficulty >= 4 ? ((2 + 2) % 3) + 1 : 0,
  };

  const distractors: SpatialCell[] = [
    { ...answerCell, rotation: (answerCell.rotation + 90) % 360 },
    { ...answerCell, rotation: (answerCell.rotation + 180) % 360 },
    { ...answerCell, color: rowColors[0]! },
  ];

  const optionsIndexed = rng.shuffle([
    { cell: answerCell, isCorrect: true },
    ...distractors.map((cell) => ({ cell, isCorrect: false })),
  ]);
  const correctIndex = optionsIndexed.findIndex((o) => o.isCorrect);

  const fp = `spatial:${rowShapes.join(',')}:${rotStep}:${answerCell.rotation}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'spatial-rotation',
    skillCategory: 'spatial-reasoning',
    difficulty,
    estimatedTimeSec: 25 + difficulty * 4,
    prompt: pickText(lang, {
      en: `Which tile completes the 3×3 spatial transformation matrix?`,
      fr: `Quelle tuile complète la matrice de transformation spatiale 3×3 ?`,
      ar: `أي شكل يكمل مصفوفة التحويل المكاني 3×3؟`,
    }),
    expectedAnswer: String(correctIndex),
    hints: [
      pickText(lang, {
        en: `Check how the shape stays constant per row while color matches each column.`,
        fr: `Observez la forme constante par ligne et la couleur par colonne.`,
        ar: `لاحظ أن الشكل ثابت في كل صف واللون يتطابق مع كل عمود.`,
      }),
      pickText(lang, {
        en: `From column to column, each tile rotates by ${rotStep}° clockwise.`,
        fr: `D’une colonne à l’autre, la figure pivote de ${rotStep}° dans le sens horaire.`,
        ar: `من عمود لآخر، يدور الشكل بمقدار ${rotStep}° مع عقارب الساعة.`,
      }),
    ],
    explanation: pickText(lang, {
      en: `Row 3 uses the ${rowShapes[2]} shape, column 3 uses ${rowColors[2]} accent, and rotation advances by ${rotStep}° per step (${answerCell.rotation}°).`,
      fr: `La ligne 3 utilise la même forme, la colonne 3 la même couleur, avec une rotation finale de ${answerCell.rotation}°.`,
      ar: `الصف الثالث يحافظ على نفس الشكل، والعمود الثالث على نفس اللون، مع دوران نهائي بمقدار ${answerCell.rotation}°.`,
    }),
    payload: {
      kind: 'spatial-rotation',
      matrix,
      options: optionsIndexed.map((o) => o.cell),
      correctIndex,
    },
    metadata: { language: lang, subType: 'matrix-rotation' },
  };
}

function generateSequenceLogic(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const kind = rng.int(1, difficulty <= 2 ? 2 : 5);
  let seq: number[] = [];
  let nextVal = 0;
  let ruleDesc = { en: '', fr: '', ar: '' };

  if (kind === 1) {
    // Arithmetic progression
    const start = rng.int(2, 24);
    const step = rng.int(3, 8 + difficulty * 3);
    seq = Array.from({ length: 5 }, (_, i) => start + i * step);
    nextVal = start + 5 * step;
    ruleDesc = {
      en: `Add ${step} at each step`,
      fr: `Ajoutez ${step} à chaque terme`,
      ar: `أضف ${step} في كل خطوة`,
    };
  } else if (kind === 2) {
    // Increasing differences: +d, +2d, +3d...
    const start = rng.int(2, 12);
    const baseStep = rng.int(2, 4 + difficulty);
    let cur = start;
    seq = [cur];
    for (let i = 1; i <= 4; i++) {
      cur += i * baseStep;
      seq.push(cur);
    }
    nextVal = cur + 5 * baseStep;
    ruleDesc = {
      en: `Differences grow by +${baseStep} each step (+${baseStep}, +${2 * baseStep}, ...)`,
      fr: `Les écarts augmentent de +${baseStep} à chaque étape`,
      ar: `الفروق تزداد بمقدار +${baseStep} في كل خطوة`,
    };
  } else if (kind === 3) {
    // Geometric / alternating multiply + add
    const start = rng.int(2, 6);
    const mult = rng.int(2, 3);
    const add = rng.int(1, 5);
    let cur = start;
    seq = [cur];
    for (let i = 0; i < 4; i++) {
      cur = cur * mult + add;
      seq.push(cur);
    }
    nextVal = cur * mult + add;
    ruleDesc = {
      en: `Multiply by ${mult} and add ${add}`,
      fr: `Multipliez par ${mult} puis ajoutez ${add}`,
      ar: `اضرب في ${mult} ثم أضف ${add}`,
    };
  } else if (kind === 4) {
    // Fibonacci-style sum of previous two + offset
    const a = rng.int(2, 7);
    const b = rng.int(3, 11);
    const offset = difficulty >= 5 ? rng.int(1, 3) : 0;
    seq = [a, b];
    for (let i = 2; i < 6; i++) {
      seq.push(seq[i - 1]! + seq[i - 2]! + offset);
    }
    nextVal = seq[5]! + seq[4]! + offset;
    ruleDesc = {
      en: offset === 0 ? `Each term is the sum of the two previous terms` : `Sum of previous two terms + ${offset}`,
      fr: offset === 0 ? `Chaque terme vaut la somme des deux précédents` : `Somme des deux termes précédents + ${offset}`,
      ar: offset === 0 ? `كل حد يساوي مجموع الحدين السابقين` : `مجموع الحدين السابقين + ${offset}`,
    };
  } else {
    // Squares + constant
    const shift = rng.int(1, 6);
    const c = rng.int(-2, 5);
    seq = Array.from({ length: 5 }, (_, i) => (i + shift) ** 2 + c);
    nextVal = (5 + shift) ** 2 + c;
    ruleDesc = {
      en: `Perfect squares (n²) shifted by ${c >= 0 ? `+${c}` : c}`,
      fr: `Carrés parfaits (n²) décalés de ${c >= 0 ? `+${c}` : c}`,
      ar: `مربعات الأعداد المتتالية (n²) مضافاً إليها ${c}`,
    };
  }

  const fp = `seq:${seq.join(',')}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'sequence-logic',
    skillCategory: 'sequences',
    difficulty,
    estimatedTimeSec: 25 + difficulty * 5,
    prompt: pickText(lang, {
      en: `Find the next number in the sequence: ${seq.join(', ')}, ?`,
      fr: `Trouvez le nombre suivant : ${seq.join(', ')}, ?`,
      ar: `أوجد العدد التالي في المتتالية: ${seq.join('، ')}، ؟`,
    }),
    expectedAnswer: String(nextVal),
    hints: [
      pickText(lang, {
        en: `Compute the differences between consecutive terms: ${seq.slice(1).map((v, i) => v - seq[i]!).join(', ')}.`,
        fr: `Calculez les écarts entre termes consécutifs : ${seq.slice(1).map((v, i) => v - seq[i]!).join(', ')}.`,
        ar: `احسب الفروق بين كل حدين متتاليين: ${seq.slice(1).map((v, i) => v - seq[i]!).join('، ')}.`,
      }),
      pickText(lang, ruleDesc),
    ],
    explanation: `${pickText(lang, ruleDesc)} → ${nextVal}.`,
    payload: {
      kind: 'numeric-input',
      expression: `${seq.join(' · ')} · ?`,
    },
    metadata: { language: lang, subType: 'numerical-sequence' },
  };
}

function generateBalanceScale(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const cW = rng.int(2, 6 + difficulty * 2);
  let sW = rng.int(3, 9 + difficulty * 2);
  if (sW === cW) sW += 2;
  let tW = rng.int(4, 12 + difficulty * 3);
  if (tW === cW || tW === sW) tW += 3;

  const eq1Count = rng.int(2, 3);
  const eq1Weight = eq1Count * cW;
  const eq2Weight = cW + sW * (difficulty >= 4 ? 2 : 1);
  const sMult = difficulty >= 4 ? 2 : 1;

  const equations = [
    {
      left: [{ shape: 'circle' as const, count: eq1Count }],
      rightWeight: eq1Weight,
    },
    {
      left: [
        { shape: 'circle' as const, count: 1 },
        { shape: 'square' as const, count: sMult },
      ],
      rightWeight: eq2Weight,
    },
    {
      left: [
        { shape: 'square' as const, count: 1 },
        { shape: 'triangle' as const, count: 1 },
      ],
      rightWeight: sW + tW,
    },
  ];

  const askShape = difficulty <= 2 ? 'square' : 'triangle';
  const answer = askShape === 'square' ? sW : tW;

  const fp = `scale:${cW}:${sW}:${tW}:${askShape}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'balance-scale',
    skillCategory: 'puzzles-logic',
    difficulty,
    estimatedTimeSec: 30 + difficulty * 5,
    prompt: pickText(lang, {
      en: `All scales are balanced. Find the exact weight of the ${askShape === 'square' ? 'Square' : 'Triangle'}.`,
      fr: `Toutes les balances sont à l’équilibre. Trouvez le poids exact du ${askShape === 'square' ? 'Carré' : 'Triangle'}.`,
      ar: `جميع الموازين متزنة. أوجد الوزن الدقيق للشكل (${askShape === 'square' ? 'المربع' : 'المثلث'}).`,
    }),
    expectedAnswer: String(answer),
    hints: [
      pickText(lang, {
        en: `From the top scale, 1 Circle weighs ${eq1Weight} ÷ ${eq1Count} = ${cW}.`,
        fr: `D’après la première balance, 1 Cercle pèse ${eq1Weight} ÷ ${eq1Count} = ${cW}.`,
        ar: `من الميزان الأول، وزن الدائرة الواحدة = ${eq1Weight} ÷ ${eq1Count} = ${cW}.`,
      }),
      pickText(lang, {
        en: `Substitute Circle = ${cW} into the second scale to find Square = ${sW}.`,
        fr: `Remplacez Cercle = ${cW} dans la deuxième balance pour trouver Carré = ${sW}.`,
        ar: `عوّض قيمة الدائرة (${cW}) في الميزان الثاني لإيجاد المربع = ${sW}.`,
      }),
    ],
    explanation: `Circle = ${cW}; Square = (${eq2Weight} - ${cW})${sMult > 1 ? ` ÷ ${sMult}` : ''} = ${sW}${askShape === 'triangle' ? `; Triangle = ${sW + tW} - ${sW} = ${tW}` : ''}.`,
    payload: {
      kind: 'balance-scale',
      equations,
      askShape,
    },
    metadata: { language: lang, subType: 'simultaneous-scales' },
  };
}

function generateDeductionGrid(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const namesPool = {
    en: ['Maya', 'Liam', 'Nadia', 'Omar', 'Sofia', 'Noah'],
    fr: ['Camille', 'Lucas', 'Inès', 'Mehdi', 'Chloé', 'Théo'],
    ar: ['ليلى', 'كريم', 'سارة', 'يوسف', 'نور', 'طارق'],
  };
  const names = rng.shuffle(namesPool[lang]).slice(0, 4);
  const [n1, n2, n3, n4] = names as [string, string, string, string];
  // True order from 1st (fastest/highest) to 4th: n1, n2, n3, n4
  const askPos = rng.pick([0, 1, 2, 3]);
  const ordinal = {
    en: ['1st (highest)', '2nd', '3rd', '4th (lowest)'],
    fr: ['1er (le plus haut)', '2e', '3e', '4e (le plus bas)'],
    ar: ['الأول (الأعلى)', 'الثاني', 'الثالث', 'الرابع (الأدنى)'],
  };

  const premises = [
    pickText(lang, {
      en: `${n1} finished strictly ahead of ${n2}.`,
      fr: `${n1} a terminé strictement devant ${n2}.`,
      ar: `أنهى ${n1} السباق قبل ${n2} مباشرة أو قبله عموماً.`,
    }),
    pickText(lang, {
      en: `${n3} finished behind ${n2}, but ahead of ${n4}.`,
      fr: `${n3} a terminé derrière ${n2}, mais devant ${n4}.`,
      ar: `جاء ${n3} خلف ${n2}، ولكنه سبق ${n4}.`,
    }),
    pickText(lang, {
      en: `No two participants tied; ${n4} was not in 3rd place.`,
      fr: `Il n’y a aucun ex-æquo ; ${n4} n’est pas 3e.`,
      ar: `لا يوجد تعادل، و${n4} لم يحصل على المركز الثالث.`,
    }),
  ];

  const options = rng.shuffle([n1, n2, n3, n4]);
  const correctName = [n1, n2, n3, n4][askPos]!;
  const correctIndex = options.indexOf(correctName);

  const fp = `deduct:${names.join(',')}:${askPos}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'deduction-grid',
    skillCategory: 'sequences',
    difficulty,
    estimatedTimeSec: 30 + difficulty * 4,
    prompt: pickText(lang, {
      en: `Read the clues carefully and determine the exact ranking.`,
      fr: `Lisez attentivement les indices pour déterminer le classement exact.`,
      ar: `اقرأ المعطيات بعناية لاستنتاج الترتيب الصحيح.`,
    }),
    expectedAnswer: String(correctIndex),
    hints: [
      pickText(lang, {
        en: `Chain the strict inequalities: ${n1} > ${n2} > ${n3}.`,
        fr: `Enchaînez les relations d’ordre : ${n1} > ${n2} > ${n3}.`,
        ar: `اربط العلاقات المتتالية: ${n1} > ${n2} > ${n3}.`,
      }),
      pickText(lang, {
        en: `Since ${n3} is ahead of ${n4}, the complete chain has only one valid order.`,
        fr: `Comme ${n3} précède ${n4}, l’ordre complet est unique.`,
        ar: `بما أن ${n3} يسبق ${n4}، فإن الترتيب الكامل يصبح وحيداً.`,
      }),
    ],
    explanation: `${n1} > ${n2} > ${n3} > ${n4}. ${ordinal[lang][askPos]} → ${correctName}.`,
    payload: {
      kind: 'deduction-grid',
      premises,
      question: pickText(lang, {
        en: `Who finished in ${ordinal.en[askPos]} place?`,
        fr: `Qui a terminé à la ${ordinal.fr[askPos]} place ?`,
        ar: `من حصل على المركز ${ordinal.ar[askPos]}؟`,
      }),
      options,
      correctIndex,
    },
    metadata: { language: lang, subType: 'order-deduction' },
  };
}

function generateWordProblem(rng: SeededRNG, difficulty: DifficultyTier, lang: Language, seed: string): Challenge {
  const namesPool = {
    en: ['Elena', 'Marcus', 'Zara', 'David', 'Lina'],
    fr: ['Claire', 'Antoine', 'Salma', 'Hugo', 'Léa'],
    ar: ['أميرة', 'طارق', 'سلمى', 'زياد', 'مريم'],
  };
  const actor = rng.pick(namesPool[lang]);
  const scenario = rng.int(1, 6);

  let story = '';
  let answer = 0;
  let hint1 = '';
  let explanation = '';
  let subType = 'shopping';

  if (scenario === 1) {
    // Shopping & discount
    subType = 'discount';
    const price = rng.int(4, 15 + difficulty * 5) * 10;
    const discountPct = rng.pick([10, 15, 20, 25, 30, 40]);
    const qty = difficulty >= 3 ? rng.int(2, 4) : 1;
    const totalBefore = price * qty;
    const saved = (totalBefore * discountPct) / 100;
    answer = totalBefore - saved;
    story = pickText(lang, {
      en: `${actor} buys ${qty} item${qty > 1 ? 's' : ''} priced at $${price} each during a ${discountPct}% off sale. How much does ${actor} pay in total?`,
      fr: `${actor} achète ${qty} article${qty > 1 ? 's' : ''} à ${price} € l’unité avec une remise de ${discountPct} %. Combien ${actor} paie-t-il au total ?`,
      ar: `اشترى ${actor} عدد ${qty} من سلعة سعر الواحدة ${price} وحدة نقدية مع خصم ${discountPct}%. ما المبلغ النهائي الذي سيدفعه ${actor}؟`,
    });
    hint1 = pickText(lang, {
      en: `Total before discount is ${qty} × ${price} = ${totalBefore}. Now subtract ${discountPct}% of ${totalBefore}.`,
      fr: `Total avant remise : ${qty} × ${price} = ${totalBefore}. Retirez ensuite ${discountPct} % de ${totalBefore}.`,
      ar: `الإجمالي قبل الخصم هو ${qty} × ${price} = ${totalBefore}. اطرح الآن ${discountPct}% من ${totalBefore}.`,
    });
    explanation = `${totalBefore} - (${discountPct}% × ${totalBefore} = ${saved}) = ${answer}.`;
  } else if (scenario === 2) {
    // Travel & distance
    subType = 'travel';
    const speed = rng.int(4, 11) * 10;
    const hours = rng.int(2, 4 + Math.floor(difficulty / 2));
    const bonusKm = difficulty >= 3 ? rng.int(15, 45) : 0;
    answer = speed * hours + bonusKm;
    story = pickText(lang, {
      en: `${actor} drives at ${speed} km/h for ${hours} hours${bonusKm > 0 ? `, then travels an extra ${bonusKm} km in city traffic` : ''}. What is the total distance in km?`,
      fr: `${actor} roule à ${speed} km/h pendant ${hours} heures${bonusKm > 0 ? `, puis parcourt encore ${bonusKm} km en ville` : ''}. Quelle distance totale en km est parcourue ?`,
      ar: `قاد ${actor} سيارته بسرعة ${speed} كم/ساعة لمدة ${hours} ساعات${bonusKm > 0 ? `، ثم قطع ${bonusKm} كم إضافية داخل المدينة` : ''}. ما إجمالي المسافة بالكيلومتر؟`,
    });
    hint1 = pickText(lang, {
      en: `Distance = Speed × Time. Start with ${speed} × ${hours}.`,
      fr: `Distance = Vitesse × Temps. Calculez d’abord ${speed} × ${hours}.`,
      ar: `المسافة = السرعة × الزمن. ابدأ بحساب ${speed} × ${hours}.`,
    });
    explanation = `${speed} × ${hours}${bonusKm > 0 ? ` + ${bonusKm}` : ''} = ${answer} km.`;
  } else if (scenario === 3) {
    // Budgeting & savings
    subType = 'budget';
    const weeklySave = rng.int(15, 40 + difficulty * 10);
    const weeks = rng.int(4, 9);
    const initial = rng.int(20, 100);
    answer = initial + weeklySave * weeks;
    story = pickText(lang, {
      en: `${actor} starts with $${initial} in savings and adds $${weeklySave} every week for ${weeks} weeks. How much money does ${actor} have after ${weeks} weeks?`,
      fr: `${actor} dispose déjà de ${initial} € d’économies et ajoute ${weeklySave} € chaque semaine pendant ${weeks} semaines. Quel est le montant total ?`,
      ar: `بدأ ${actor} بمدخرات قدرها ${initial} وأضاف ${weeklySave} كل أسبوع لمدة ${weeks} أسابيع. كم يصبح إجمالي ما لديه؟`,
    });
    hint1 = pickText(lang, {
      en: `Calculate total added over ${weeks} weeks (${weeklySave} × ${weeks}) then add ${initial}.`,
      fr: `Calculez la somme ajoutée sur ${weeks} semaines (${weeklySave} × ${weeks}) puis ajoutez ${initial}.`,
      ar: `احسب إجمالي المبلغ المضاف خلال ${weeks} أسابيع (${weeklySave} × ${weeks}) ثم أضف ${initial}.`,
    });
    explanation = `${initial} + (${weeklySave} × ${weeks}) = ${initial} + ${weeklySave * weeks} = ${answer}.`;
  } else if (scenario === 4) {
    // Age calculation
    subType = 'age';
    const childAge = rng.int(6, 14);
    const mult = rng.int(2, 4);
    const yearsAhead = rng.int(3, 8);
    const parentAge = childAge * mult;
    answer = parentAge + yearsAhead;
    story = pickText(lang, {
      en: `${actor} is currently ${childAge} years old, and ${actor}'s mentor is ${mult} times as old. How old will the mentor be in ${yearsAhead} years?`,
      fr: `${actor} a aujourd’hui ${childAge} ans, et son mentor est ${mult} fois plus âgé. Quel âge aura le mentor dans ${yearsAhead} ans ?`,
      ar: `عمر ${actor} حالياً ${childAge} سنة، وعمر معلمه يساوي ${mult} أضعاف عمره. كم سيكون عمر المعلم بعد ${yearsAhead} سنوات؟`,
    });
    hint1 = pickText(lang, {
      en: `First find the mentor's current age (${childAge} × ${mult}).`,
      fr: `Trouvez d’abord l’âge actuel du mentor (${childAge} × ${mult}).`,
      ar: `أوجد أولاً عمر المعلم الحالي (${childAge} × ${mult}).`,
    });
    explanation = `${childAge} × ${mult} = ${parentAge}; ${parentAge} + ${yearsAhead} = ${answer}.`;
  } else if (scenario === 5) {
    // Business & profit
    subType = 'profit';
    const costPerUnit = rng.int(6, 18);
    const sellPerUnit = costPerUnit + rng.int(4, 12);
    const units = rng.int(8, 25);
    answer = (sellPerUnit - costPerUnit) * units;
    story = pickText(lang, {
      en: `${actor} crafts ${units} notebooks at a cost of $${costPerUnit} each and sells all of them for $${sellPerUnit} each. What is the net profit?`,
      fr: `${actor} fabrique ${units} carnets au coût unitaire de ${costPerUnit} € et les vend tous à ${sellPerUnit} € pièce. Quel est le bénéfice net ?`,
      ar: `أنتج ${actor} عدد ${units} دفتراً بتكلفة ${costPerUnit} للواحد وباعها جميعاً بسعر ${sellPerUnit} للواحد. ما صافي الربح؟`,
    });
    hint1 = pickText(lang, {
      en: `Profit per notebook is $${sellPerUnit} - $${costPerUnit} = $${sellPerUnit - costPerUnit}.`,
      fr: `Le gain par carnet est de ${sellPerUnit} - ${costPerUnit} = ${sellPerUnit - costPerUnit} €.`,
      ar: `الربح في الدفتر الواحد = ${sellPerUnit} - ${costPerUnit} = ${sellPerUnit - costPerUnit}.`,
    });
    explanation = `(${sellPerUnit} - ${costPerUnit}) × ${units} = ${sellPerUnit - costPerUnit} × ${units} = ${answer}.`;
  } else {
    // Geometry & area
    subType = 'geometry';
    const w = rng.int(5, 16);
    const h = rng.int(4, 14);
    const askPerimeter = rng.next() > 0.5;
    answer = askPerimeter ? 2 * (w + h) : w * h;
    story = pickText(lang, {
      en: `${actor} designs a rectangular garden measuring ${w} m wide and ${h} m long. What is its ${askPerimeter ? 'perimeter in meters' : 'area in square meters'}?`,
      fr: `${actor} conçoit un jardin rectangulaire de ${w} m de large sur ${h} m de long. Quel est son ${askPerimeter ? 'périmètre en mètres' : 'aire en m²'} ?`,
      ar: `صمّم ${actor} حديقة مستطيلة عرضها ${w} أمتار وطولها ${h} أمتار. ما ${askPerimeter ? 'محيطها بالأمتار' : 'مساحتها بالمتر المربع'}؟`,
    });
    hint1 = pickText(lang, {
      en: askPerimeter ? `Perimeter of a rectangle = 2 × (width + length).` : `Area of a rectangle = width × length.`,
      fr: askPerimeter ? `Périmètre = 2 × (largeur + longueur).` : `Aire = largeur × longueur.`,
      ar: askPerimeter ? `محيط المستطيل = 2 × (الطول + العرض).` : `مساحة المستطيل = الطول × العرض.`,
    });
    explanation = askPerimeter ? `2 × (${w} + ${h}) = ${answer}.` : `${w} × ${h} = ${answer}.`;
  }

  const fp = `word:${subType}:${story.slice(0, 32)}:${answer}`;
  return {
    id: `ch-${seed}-${fp}`,
    fingerprint: fp,
    seed,
    gameId: 'word-problems',
    skillCategory: 'word-problems',
    difficulty,
    estimatedTimeSec: 30 + difficulty * 6,
    prompt: story,
    expectedAnswer: String(answer),
    hints: [
      hint1,
      pickText(lang, {
        en: `Double-check your units and ensure all conditions in the sentence are included.`,
        fr: `Vérifiez bien toutes les conditions de l’énoncé avant de valider.`,
        ar: `راجع جميع المعطيات والأرقام في القصة قبل تأكيد الناتج.`,
      }),
    ],
    explanation,
    payload: {
      kind: 'numeric-input',
      story,
    },
    metadata: { language: lang, subType },
  };
}

export function generateChallenge(
  gameId: GameId,
  difficulty: DifficultyTier,
  lang: Language,
  customSeed?: string,
  campaignLevel?: number,
): Challenge {
  let attempt = 0;
  let challenge: Challenge | null = null;
  const baseSeed = customSeed ?? createRandomSeed();

  // Try up to 6 times to avoid repeating a recently seen challenge fingerprint
  while (attempt < 6) {
    const seed = attempt === 0 ? baseSeed : `${baseSeed}-${attempt}`;
    const rng = new SeededRNG(seed);

    switch (gameId) {
      case 'target-number':
        challenge = generateTargetNumber(rng, difficulty, lang, seed);
        break;
      case 'rapid-calc':
        challenge = generateRapidCalc(rng, difficulty, lang, seed);
        break;
      case 'math-chains':
        challenge = generateMathChains(rng, difficulty, lang, seed);
        break;
      case 'number-master':
        challenge = generateNumberMaster(rng, difficulty, lang, seed);
        break;
      case 'sliding-puzzle':
        challenge = generateSlidingPuzzle(rng, difficulty, lang, seed);
        break;
      case 'latin-sudoku':
        challenge = generateLatinSudoku(rng, difficulty, lang, seed);
        break;
      case 'matchstick-eq':
        challenge = generateMatchstickEq(rng, difficulty, lang, seed);
        break;
      case 'spatial-rotation':
        challenge = generateSpatialRotation(rng, difficulty, lang, seed);
        break;
      case 'sequence-logic':
        challenge = generateSequenceLogic(rng, difficulty, lang, seed);
        break;
      case 'balance-scale':
        challenge = generateBalanceScale(rng, difficulty, lang, seed);
        break;
      case 'deduction-grid':
        challenge = generateDeductionGrid(rng, difficulty, lang, seed);
        break;
      case 'word-problems':
        challenge = generateWordProblem(rng, difficulty, lang, seed);
        break;
    }

    if (customSeed || !hasSeenFingerprint(challenge.fingerprint)) {
      break;
    }
    attempt++;
  }

  registerFingerprint(challenge!.fingerprint);
  if (campaignLevel !== undefined) {
    challenge!.metadata.campaignLevel = campaignLevel;
  }
  return challenge!;
}

export function generateDailyGauntlet(dailySeed: string, lang: Language): Challenge[] {
  const dailyOrder: Array<{ gameId: GameId; difficulty: DifficultyTier }> = [
    { gameId: 'rapid-calc', difficulty: 2 },
    { gameId: 'sequence-logic', difficulty: 3 },
    { gameId: 'target-number', difficulty: 3 },
    { gameId: 'balance-scale', difficulty: 3 },
    { gameId: 'word-problems', difficulty: 4 },
  ];

  return dailyOrder.map((item, idx) =>
    generateChallenge(item.gameId, item.difficulty, lang, `${dailySeed}-round-${idx + 1}`),
  );
}
