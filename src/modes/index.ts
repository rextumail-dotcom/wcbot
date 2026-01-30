import type { ModeDispatchParams } from './types.js';
import { transition } from '../state/machine.js';
import type { StateContext, StateEvent, Mode } from '../state/types.js';
import { getOrCreateSession, updateSessionMode } from '../db/sessions.js';
import { getFinalizedPlans, getActivePlan } from '../db/plans.js';
import { handleIdeaMode } from './idea.js';
import { handleStartPlan, handlePlanMessage } from './plan.js';
import { handleStartDev, handleDevMessage } from './dev.js';
import { handleStartQa } from './qa.js';
import { sendText } from '../line/send.js';
import { HELP_TEXT } from '../line/commands.js';
import { enqueue } from '../utils/async-queue.js';
import { createLogger } from '../logger.js';

const log = createLogger('modes');

export async function dispatchMode(params: ModeDispatchParams): Promise<void> {
  // Queue per user to prevent concurrent processing
  await enqueue(params.userId, () => processMode(params));
}

async function processMode(params: ModeDispatchParams): Promise<void> {
  const { userId, replyToken, text, command, config } = params;

  const session = getOrCreateSession(userId);
  const currentMode = session.current_mode as Mode;

  // Determine the event
  let event: StateEvent;
  if (command) {
    event = command.event;
  } else if (params.messageType === 'audio' || text) {
    event = { type: 'MESSAGE', text };
  } else {
    return;
  }

  // Build context for state machine
  const hasFinalizedPlan = getFinalizedPlans(userId).length > 0 || !!getActivePlan(userId);
  const ctx: StateContext = {
    mode: currentMode,
    hasActivePlan: !!session.active_project_id,
    hasFinalizedPlan,
  };

  // Compute transition
  const result = transition(ctx, event);

  if (result.error) {
    await sendText(userId, result.error, replyToken);
    return;
  }

  // Update mode if changed
  if (result.nextMode !== currentMode) {
    updateSessionMode(userId, result.nextMode);
  }

  // Execute action
  switch (result.action) {
    case 'show_status': {
      const plan = getActivePlan(userId);
      const status = [
        `模式：${currentMode}`,
        plan ? `專案：${plan.title} (${plan.status})` : '無進行中專案',
      ].join('\n');
      await sendText(userId, status, replyToken);
      break;
    }

    case 'start_idea':
      await sendText(userId, '進入想法模式。請輸入您的想法（文字或語音）。\n輸入 /stop 結束，/plan 進入計畫模式。', replyToken);
      break;

    case 'record_idea':
      await handleIdeaMode(params);
      break;

    case 'start_plan':
      await handleStartPlan(params);
      break;

    case 'send_to_gemini':
      await handlePlanMessage(params);
      break;

    case 'plan_finalized':
      await sendText(userId, '計畫已完成！使用 /dev 開始開發。', replyToken);
      break;

    case 'start_dev':
      await handleStartDev(params);
      break;

    case 'send_to_claude':
      await handleDevMessage(params);
      break;

    case 'start_qa':
      await handleStartQa(params);
      break;

    case 'qa_complete':
      await sendText(userId, '所有測試通過！專案已完成。', replyToken);
      break;

    case 'qa_fix':
      await sendText(userId, '測試失敗，自動回到開發模式修復...', replyToken);
      break;

    case 'stop':
    case 'stop_claude':
      await sendText(userId, '已停止。回到待機模式。', replyToken);
      break;

    default:
      if (command?.command === '/help') {
        await sendText(userId, HELP_TEXT, replyToken);
      }
      break;
  }
}
