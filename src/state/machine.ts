import type { StateContext, StateEvent, TransitionResult } from './types.js';
import { findTransition } from './transitions.js';

export function transition(ctx: StateContext, event: StateEvent): TransitionResult {
  // Status command is always allowed regardless of state
  if (event.type === 'COMMAND_STATUS') {
    return { nextMode: ctx.mode, action: 'show_status' };
  }

  const rule = findTransition(ctx, event);

  if (!rule) {
    // Check if guard failed for better error messages
    if (event.type === 'COMMAND_DEV' && !ctx.hasFinalizedPlan) {
      return { nextMode: ctx.mode, error: '尚未有已完成的計畫。請先使用 /plan 建立計畫。' };
    }
    if (event.type === 'COMMAND_QA' && !ctx.hasFinalizedPlan) {
      return { nextMode: ctx.mode, error: '尚未有已完成的計畫。請先使用 /plan 建立計畫。' };
    }
    if (event.type === 'MESSAGE' && ctx.mode === 'idle') {
      return { nextMode: ctx.mode, error: '請先使用指令開始操作：/new、/plan、/dev、/qa' };
    }
    return { nextMode: ctx.mode, error: `目前在 ${ctx.mode} 模式下無法執行此操作。` };
  }

  return {
    nextMode: rule.to,
    action: rule.action,
  };
}

export type { Mode, StateEvent, StateContext, TransitionResult } from './types.js';
