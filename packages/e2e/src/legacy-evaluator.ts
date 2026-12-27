import { createRequire } from 'node:module';

import { Expression } from 'n8n-workflow';

/** The static hook n8n-workflow 2.50.15+ and 3.7+ expose; absent before. */
export interface LegacyEvaluatorRegistry {
  registerLegacyEvaluator?: (tournamentClass: unknown) => void;
}

/**
 * The `Tournament` class from the `@n8n/tournament` copy n8n-workflow itself
 * depends on, so its version always matches the engine and the consumer needs
 * no extra install.
 */
export function loadTournament(): unknown {
  const n8nWorkflowEntry = createRequire(import.meta.url).resolve('n8n-workflow');
  const { Tournament } = createRequire(n8nWorkflowEntry)('@n8n/tournament') as {
    Tournament: unknown;
  };
  return Tournament;
}

/**
 * Builds a once-per-process set-up of n8n's legacy expression evaluator.
 *
 * Since n8n-workflow 2.50.15 / 3.7 the expression engine no longer builds its
 * evaluator itself: the host must call `Expression.registerLegacyEvaluator()`
 * with `@n8n/tournament` at startup, as the n8n server does, or every `={{ }}`
 * parameter fails with "The legacy expression evaluator is not registered".
 * The in-process runner is that host here. Older versions lack the hook and
 * keep their built-in evaluator, so the set-up does nothing there.
 */
export function createLegacyEvaluatorSetup(
  registry: LegacyEvaluatorRegistry,
  load: () => unknown,
): () => void {
  let done = false;
  return () => {
    if (done) return;
    if (typeof registry.registerLegacyEvaluator === 'function') {
      registry.registerLegacyEvaluator(load());
    }
    done = true;
  };
}

/** The set-up {@link runWorkflow} calls, bound to n8n-workflow's `Expression`. */
export const ensureLegacyEvaluator = createLegacyEvaluatorSetup(
  Expression as unknown as LegacyEvaluatorRegistry,
  loadTournament,
);
