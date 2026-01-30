export type Mode = 'idle' | 'idea' | 'plan' | 'dev' | 'qa';

export type StateEvent =
  | { type: 'COMMAND_NEW' }
  | { type: 'COMMAND_PLAN' }
  | { type: 'COMMAND_DEV' }
  | { type: 'COMMAND_QA' }
  | { type: 'COMMAND_STOP' }
  | { type: 'COMMAND_STATUS' }
  | { type: 'MESSAGE'; text: string }
  | { type: 'PLAN_FINALIZED' }
  | { type: 'QA_ALL_PASS' }
  | { type: 'QA_FAILURE'; retriesLeft: boolean };

export interface StateContext {
  mode: Mode;
  hasActivePlan: boolean;
  hasFinalizedPlan: boolean;
}

export interface TransitionResult {
  nextMode: Mode;
  action?: string;
  error?: string;
}
