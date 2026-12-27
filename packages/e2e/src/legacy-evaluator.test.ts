import { describe, expect, it, vi } from 'vitest';

import { createLegacyEvaluatorSetup, loadTournament } from './legacy-evaluator.js';
import type { LegacyEvaluatorRegistry } from './legacy-evaluator.js';

describe('legacy expression evaluator set-up', () => {
  it("loads Tournament from n8n-workflow's own dependency", () => {
    expect(typeof loadTournament()).toBe('function');
  });

  it('registers the loaded class once, however often it runs', () => {
    const tournament = class {};
    const registry = { registerLegacyEvaluator: vi.fn() };
    const load = vi.fn(() => tournament);
    const setup = createLegacyEvaluatorSetup(registry, load);

    setup();
    setup();

    expect(load).toHaveBeenCalledTimes(1);
    expect(registry.registerLegacyEvaluator).toHaveBeenCalledTimes(1);
    expect(registry.registerLegacyEvaluator).toHaveBeenCalledWith(tournament);
  });

  it('does nothing on n8n-workflow versions without the hook', () => {
    const registry: LegacyEvaluatorRegistry = {};
    const load = vi.fn();

    createLegacyEvaluatorSetup(registry, load)();

    expect(load).not.toHaveBeenCalled();
  });
});
