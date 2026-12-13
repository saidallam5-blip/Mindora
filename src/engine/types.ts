import type { Language } from '../i18n/translations.ts';

export type SkillCategory =
  | 'mental-math'
  | 'puzzles-logic'
  | 'word-problems'
  | 'spatial-reasoning'
  | 'sequences';

export type GameMode = 'zen' | 'arcade' | 'campaign' | 'daily';

export type GameId =
  | 'target-number'
  | 'rapid-calc'
  | 'math-chains'
  | 'number-master'
  | 'sliding-puzzle'
  | 'latin-sudoku'
  | 'matchstick-eq'
  | 'spatial-rotation'
  | 'sequence-logic'
  | 'balance-scale'
  | 'deduction-grid'
  | 'word-problems';

export type DifficultyTier = 1 | 2 | 3 | 4 | 5 | 6;

export interface MatchstickDigitState {
  char: string;
  // 7-segment booleans [a(top), b(top-right), c(bottom-right), d(bottom), e(bottom-left), f(top-left), g(middle)]
  segments: boolean[];
}

export interface MatchstickOperatorState {
  char: '+' | '-';
  // For operator: [horizontal, vertical]
  segments: boolean[];
}

export interface SpatialCell {
  shape: 'triangle' | 'arrow' | 'arc' | 'l-block' | 'chevron' | 'crescent';
  rotation: number; // 0, 90, 180, 270
  color: 'blue' | 'purple' | 'emerald' | 'amber';
  dots?: number;
}

export interface BalanceEquation {
  left: Array<{ shape: 'circle' | 'square' | 'triangle' | 'diamond'; count: number }>;
  rightWeight?: number;
  rightShapes?: Array<{ shape: 'circle' | 'square' | 'triangle' | 'diamond'; count: number }>;
}

export type ChallengePayload =
  | {
      kind: 'target-number';
      numbers: number[];
      target: number;
      sampleSolution: string;
    }
  | {
      kind: 'numeric-input';
      expression?: string;
      story?: string;
      chainSteps?: string[];
      unit?: string;
      choices?: string[];
    }
  | {
      kind: 'sliding-puzzle';
      size: 3 | 4;
      initialBoard: number[]; // 0 represents empty tile
    }
  | {
      kind: 'latin-sudoku';
      size: 4 | 6;
      puzzle: number[]; // 0 represents empty cell
      solution: number[];
    }
  | {
      kind: 'matchstick-eq';
      // Format: left1, op, left2, '=', right
      initialTokens: Array<{
        type: 'digit' | 'op' | 'eq';
        segments: boolean[];
      }>;
      sampleFixedDisplay: string;
    }
  | {
      kind: 'spatial-rotation';
      matrix: Array<SpatialCell | null>; // 9 cells in 3x3, last is null
      options: SpatialCell[];
      correctIndex: number;
    }
  | {
      kind: 'balance-scale';
      equations: BalanceEquation[];
      askShape: 'circle' | 'square' | 'triangle' | 'diamond';
    }
  | {
      kind: 'deduction-grid';
      premises: string[];
      question: string;
      options: string[];
      correctIndex: number;
    };

export interface Challenge {
  id: string;
  fingerprint: string;
  seed: string;
  gameId: GameId;
  skillCategory: SkillCategory;
  difficulty: DifficultyTier;
  estimatedTimeSec: number;
  prompt: string;
  expectedAnswer: string;
  alternativeAnswers?: string[];
  hints: string[];
  explanation: string;
  payload: ChallengePayload;
  metadata: {
    language: Language;
    subType: string;
    campaignLevel?: number;
  };
}

export interface ValidationResult {
  isCorrect: boolean;
  normalizedUserAnswer: string;
  mistakeType?: string;
  feedbackDetail?: string;
}

export interface GameMetadata {
  id: GameId;
  skillCategory: SkillCategory;
  accentColor: string;
  minCampaignLevel: number;
}

export const GAME_CATALOG: GameMetadata[] = [
  { id: 'target-number', skillCategory: 'mental-math', accentColor: '#3B82F6', minCampaignLevel: 1 },
  { id: 'rapid-calc', skillCategory: 'mental-math', accentColor: '#3B82F6', minCampaignLevel: 1 },
  { id: 'math-chains', skillCategory: 'mental-math', accentColor: '#3B82F6', minCampaignLevel: 3 },
  { id: 'number-master', skillCategory: 'mental-math', accentColor: '#3B82F6', minCampaignLevel: 5 },
  { id: 'sliding-puzzle', skillCategory: 'spatial-reasoning', accentColor: '#8B5CF6', minCampaignLevel: 2 },
  { id: 'latin-sudoku', skillCategory: 'puzzles-logic', accentColor: '#8B5CF6', minCampaignLevel: 4 },
  { id: 'matchstick-eq', skillCategory: 'puzzles-logic', accentColor: '#8B5CF6', minCampaignLevel: 6 },
  { id: 'spatial-rotation', skillCategory: 'spatial-reasoning', accentColor: '#8B5CF6', minCampaignLevel: 8 },
  { id: 'sequence-logic', skillCategory: 'sequences', accentColor: '#8B5CF6', minCampaignLevel: 2 },
  { id: 'balance-scale', skillCategory: 'puzzles-logic', accentColor: '#8B5CF6', minCampaignLevel: 7 },
  { id: 'deduction-grid', skillCategory: 'sequences', accentColor: '#8B5CF6', minCampaignLevel: 9 },
  { id: 'word-problems', skillCategory: 'word-problems', accentColor: '#10B981', minCampaignLevel: 1 },
];
