import type { Mode, StateEvent, StateContext, TransitionResult } from './types.js';

interface TransitionRule {
  from: Mode | Mode[];
  event: StateEvent['type'];
  guard?: (ctx: StateContext) => boolean;
  to: Mode;
  action?: string;
}

const rules: TransitionRule[] = [
  // From idle
  { from: 'idle', event: 'COMMAND_NEW', to: 'idea', action: 'start_idea' },
  { from: 'idle', event: 'COMMAND_PLAN', to: 'plan', action: 'start_plan' },
  { from: 'idle', event: 'COMMAND_DEV', guard: (ctx) => ctx.hasFinalizedPlan, to: 'dev', action: 'start_dev' },
  { from: 'idle', event: 'COMMAND_QA', guard: (ctx) => ctx.hasFinalizedPlan, to: 'qa', action: 'start_qa' },

  // From idea
  { from: 'idea', event: 'MESSAGE', to: 'idea', action: 'record_idea' },
  { from: 'idea', event: 'COMMAND_PLAN', to: 'plan', action: 'start_plan' },
  { from: 'idea', event: 'COMMAND_STOP', to: 'idle', action: 'stop' },

  // From plan
  { from: 'plan', event: 'MESSAGE', to: 'plan', action: 'send_to_gemini' },
  { from: 'plan', event: 'PLAN_FINALIZED', to: 'plan', action: 'plan_finalized' },
  { from: 'plan', event: 'COMMAND_DEV', guard: (ctx) => ctx.hasFinalizedPlan, to: 'dev', action: 'start_dev' },
  { from: 'plan', event: 'COMMAND_STOP', to: 'idle', action: 'stop' },

  // From dev
  { from: 'dev', event: 'MESSAGE', to: 'dev', action: 'send_to_claude' },
  { from: 'dev', event: 'COMMAND_QA', to: 'qa', action: 'start_qa' },
  { from: 'dev', event: 'COMMAND_STOP', to: 'idle', action: 'stop_claude' },

  // From qa
  { from: 'qa', event: 'QA_ALL_PASS', to: 'idle', action: 'qa_complete' },
  { from: 'qa', event: 'QA_FAILURE', guard: (ctx) => true, to: 'dev', action: 'qa_fix' },
  { from: 'qa', event: 'COMMAND_STOP', to: 'idle', action: 'stop' },
];

export function findTransition(ctx: StateContext, event: StateEvent): TransitionRule | undefined {
  return rules.find((rule) => {
    const fromMatch = Array.isArray(rule.from) ? rule.from.includes(ctx.mode) : rule.from === ctx.mode;
    if (!fromMatch) return false;
    if (rule.event !== event.type) return false;
    if (rule.guard && !rule.guard(ctx)) return false;
    return true;
  });
}

export { rules as transitionRules };
