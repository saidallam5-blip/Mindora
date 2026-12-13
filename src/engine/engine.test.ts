import assert from 'node:assert/strict';
import { calculateLevelFromXp, createDefaultSkillProfiles, updateAdaptiveSkill } from './adaptive.ts';
import { generateChallenge, generateDailyGauntlet } from './generators.ts';
import { GAME_CATALOG } from './types.ts';
import {
  evaluateArithmeticExpression,
  validateChallengeAnswer,
  validateTargetNumberExpression,
} from './validator.ts';

function runTests() {
  // 1. Safe recursive arithmetic parser tests
  const e1 = evaluateArithmeticExpression('(12 + 8) × 3 ÷ 5');
  assert.equal(e1.ok, true);
  if (e1.ok) assert.equal(e1.value, 12);

  const e2 = evaluateArithmeticExpression('10 / 0');
  assert.equal(e2.ok, false);

  const e3 = evaluateArithmeticExpression('alert(1)');
  assert.equal(e3.ok, false);

  // 2. Target number validator (multiset tile check)
  const tOk = validateTargetNumberExpression('(25 + 5) * 2', [25, 5, 2, 8], 60);
  assert.equal(tOk.isCorrect, true);

  const tCheat = validateTargetNumberExpression('25 + 25 + 10', [25, 5, 2, 8], 60);
  assert.equal(tCheat.isCorrect, false);
  assert.equal(tCheat.mistakeType, 'invalid_tile_usage');

  // 3. Procedural generator coverage for all 12 games across EN / FR / AR
  for (const lang of ['en', 'fr', 'ar'] as const) {
    for (const meta of GAME_CATALOG) {
      const ch = generateChallenge(meta.id, 3, lang);
      assert.ok(ch.id.length > 0);
      assert.ok(ch.prompt.length > 0);
      assert.ok(ch.hints.length >= 1);
      assert.ok(ch.explanation.length > 0);

      // Verify deterministic self-check passes for expectedAnswer where applicable
      if (ch.payload.kind === 'numeric-input' || ch.payload.kind === 'balance-scale') {
        const res = validateChallengeAnswer(ch, ch.expectedAnswer);
        assert.equal(res.isCorrect, true, `Self-validation failed for ${meta.id} (${lang})`);
      }
      if (ch.payload.kind === 'target-number') {
        const res = validateChallengeAnswer(ch, ch.payload.sampleSolution);
        assert.equal(res.isCorrect, true, `Target sample failed for ${lang}`);
      }
      if (ch.payload.kind === 'spatial-rotation' || ch.payload.kind === 'deduction-grid') {
        const res = validateChallengeAnswer(ch, String(ch.payload.correctIndex));
        assert.equal(res.isCorrect, true, `Choice check failed for ${meta.id}`);
      }
      if (ch.payload.kind === 'latin-sudoku') {
        const res = validateChallengeAnswer(ch, ch.payload.solution.join(','));
        assert.equal(res.isCorrect, true, `Sudoku check failed`);
      }
    }
  }

  // 4. Daily gauntlet determinism
  const d1 = generateDailyGauntlet('cortexa-daily-2026-12-12', 'en');
  const d2 = generateDailyGauntlet('cortexa-daily-2026-12-12', 'en');
  assert.equal(d1.length, 5);
  assert.deepEqual(
    d1.map((c) => c.fingerprint),
    d2.map((c) => c.fingerprint),
  );

  // 5. Adaptive engine progression
  let skill = createDefaultSkillProfiles()['mental-math'];
  for (let i = 0; i < 3; i++) {
    skill = updateAdaptiveSkill(skill, true, 4000, 20, 0).next;
  }
  assert.equal(skill.difficultyTier, 3);
  const lvl = calculateLevelFromXp(1500);
  assert.ok(lvl.level >= 2);

  console.log('All procedural engine & validator tests passed.');
}

runTests();
