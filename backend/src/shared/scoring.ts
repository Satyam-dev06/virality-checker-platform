/**
 * Bridge to the shared scoring engine.
 *
 * The scoring algorithm lives in a SINGLE place — the frontend module at
 * `frontend/src/lib/scoring.ts` — and is re-exported here so the API and the
 * UI are guaranteed to produce identical results. Do not copy or fork the
 * algorithm into this directory; change it upstream and both consumers get
 * the update.
 */

export * from '../../../frontend/src/lib/scoring';
export type {
  AnalysisResult,
  ContentPlatform,
  ScoreFactors,
  ScoringInput,
  ScoringWeights,
} from '../../../frontend/src/types';
