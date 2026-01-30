import { describe, it, expect } from 'vitest';
import { transition } from '../../src/state/machine.js';
import type { StateContext, StateEvent } from '../../src/state/types.js';

function ctx(mode: string, opts: Partial<StateContext> = {}): StateContext {
  return {
    mode: mode as StateContext['mode'],
    hasActivePlan: false,
    hasFinalizedPlan: false,
    ...opts,
  };
}

describe('State Machine', () => {
  describe('idle state', () => {
    it('transitions to idea on COMMAND_NEW', () => {
      const result = transition(ctx('idle'), { type: 'COMMAND_NEW' });
      expect(result.nextMode).toBe('idea');
      expect(result.action).toBe('start_idea');
    });

    it('transitions to plan on COMMAND_PLAN', () => {
      const result = transition(ctx('idle'), { type: 'COMMAND_PLAN' });
      expect(result.nextMode).toBe('plan');
      expect(result.action).toBe('start_plan');
    });

    it('transitions to dev on COMMAND_DEV when finalized plan exists', () => {
      const result = transition(ctx('idle', { hasFinalizedPlan: true }), { type: 'COMMAND_DEV' });
      expect(result.nextMode).toBe('dev');
      expect(result.action).toBe('start_dev');
    });

    it('returns error on COMMAND_DEV without finalized plan', () => {
      const result = transition(ctx('idle'), { type: 'COMMAND_DEV' });
      expect(result.nextMode).toBe('idle');
      expect(result.error).toBeTruthy();
    });

    it('transitions to qa on COMMAND_QA when finalized plan exists', () => {
      const result = transition(ctx('idle', { hasFinalizedPlan: true }), { type: 'COMMAND_QA' });
      expect(result.nextMode).toBe('qa');
      expect(result.action).toBe('start_qa');
    });

    it('returns error on COMMAND_QA without finalized plan', () => {
      const result = transition(ctx('idle'), { type: 'COMMAND_QA' });
      expect(result.nextMode).toBe('idle');
      expect(result.error).toBeTruthy();
    });

    it('returns error on MESSAGE in idle mode', () => {
      const result = transition(ctx('idle'), { type: 'MESSAGE', text: 'hello' });
      expect(result.nextMode).toBe('idle');
      expect(result.error).toBeTruthy();
    });
  });

  describe('idea state', () => {
    it('stays in idea on MESSAGE', () => {
      const result = transition(ctx('idea'), { type: 'MESSAGE', text: 'an idea' });
      expect(result.nextMode).toBe('idea');
      expect(result.action).toBe('record_idea');
    });

    it('transitions to plan on COMMAND_PLAN', () => {
      const result = transition(ctx('idea'), { type: 'COMMAND_PLAN' });
      expect(result.nextMode).toBe('plan');
      expect(result.action).toBe('start_plan');
    });

    it('transitions to idle on COMMAND_STOP', () => {
      const result = transition(ctx('idea'), { type: 'COMMAND_STOP' });
      expect(result.nextMode).toBe('idle');
      expect(result.action).toBe('stop');
    });
  });

  describe('plan state', () => {
    it('stays in plan on MESSAGE', () => {
      const result = transition(ctx('plan'), { type: 'MESSAGE', text: 'answer' });
      expect(result.nextMode).toBe('plan');
      expect(result.action).toBe('send_to_gemini');
    });

    it('transitions to dev on COMMAND_DEV when plan is finalized', () => {
      const result = transition(ctx('plan', { hasFinalizedPlan: true }), { type: 'COMMAND_DEV' });
      expect(result.nextMode).toBe('dev');
      expect(result.action).toBe('start_dev');
    });

    it('transitions to idle on COMMAND_STOP', () => {
      const result = transition(ctx('plan'), { type: 'COMMAND_STOP' });
      expect(result.nextMode).toBe('idle');
    });
  });

  describe('dev state', () => {
    it('stays in dev on MESSAGE', () => {
      const result = transition(ctx('dev'), { type: 'MESSAGE', text: 'fix this' });
      expect(result.nextMode).toBe('dev');
      expect(result.action).toBe('send_to_claude');
    });

    it('transitions to qa on COMMAND_QA', () => {
      const result = transition(ctx('dev'), { type: 'COMMAND_QA' });
      expect(result.nextMode).toBe('qa');
      expect(result.action).toBe('start_qa');
    });

    it('transitions to idle on COMMAND_STOP', () => {
      const result = transition(ctx('dev'), { type: 'COMMAND_STOP' });
      expect(result.nextMode).toBe('idle');
      expect(result.action).toBe('stop_claude');
    });
  });

  describe('qa state', () => {
    it('transitions to idle on QA_ALL_PASS', () => {
      const result = transition(ctx('qa'), { type: 'QA_ALL_PASS' });
      expect(result.nextMode).toBe('idle');
      expect(result.action).toBe('qa_complete');
    });

    it('transitions to dev on QA_FAILURE', () => {
      const result = transition(ctx('qa'), { type: 'QA_FAILURE', retriesLeft: true });
      expect(result.nextMode).toBe('dev');
      expect(result.action).toBe('qa_fix');
    });

    it('transitions to idle on COMMAND_STOP', () => {
      const result = transition(ctx('qa'), { type: 'COMMAND_STOP' });
      expect(result.nextMode).toBe('idle');
    });
  });

  describe('status command', () => {
    it('works from any state', () => {
      for (const mode of ['idle', 'idea', 'plan', 'dev', 'qa'] as const) {
        const result = transition(ctx(mode), { type: 'COMMAND_STATUS' });
        expect(result.nextMode).toBe(mode);
        expect(result.action).toBe('show_status');
      }
    });
  });
});
