// Eval scenarios for the local "Dóru AI" model gate (see eval-ai.test.ts).
import { CORE_SCENARIOS } from './eval-ai-scenarios-core';
import { RICH_SCENARIOS } from './eval-ai-scenarios-rich';
import type { EvalScenario } from './eval-ai-types';

export type { EvalScenario } from './eval-ai-types';

export const EVAL_SCENARIOS: EvalScenario[] = [...CORE_SCENARIOS, ...RICH_SCENARIOS];
