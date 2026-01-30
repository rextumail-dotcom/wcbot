import path from 'node:path';
import fs from 'node:fs';
import type { ModeDispatchParams } from './types.js';
import { getSession, updateSessionClaude } from '../db/sessions.js';
import { getActivePlan, getFinalizedPlans, updatePlanStatus } from '../db/plans.js';
import { createDevLog } from '../db/dev-logs.js';
import { runClaude } from '../claude/subprocess.js';
import { matchAutoReply } from '../claude/auto-reply.js';
import { parseClaudeOutputType } from '../claude/output-parser.js';
import { sendText, showLoadingAnimation } from '../line/send.js';
import { createLogger } from '../logger.js';

const log = createLogger('modes/dev');

export async function handleStartDev(params: ModeDispatchParams): Promise<void> {
  const { userId, replyToken, config } = params;

  // Find plan to work on
  let plan = getActivePlan(userId);
  if (!plan) {
    const plans = getFinalizedPlans(userId);
    if (plans.length === 0) {
      await sendText(userId, '沒有已完成的計畫。請先使用 /plan 建立計畫。', replyToken);
      return;
    }
    plan = plans[0]!;
  }

  updatePlanStatus(plan.id, 'in_progress');

  // Ensure project directory exists
  const projectDir = path.join(config.projectsDir, plan.id);
  if (!fs.existsSync(projectDir)) {
    fs.mkdirSync(projectDir, { recursive: true });
  }

  await showLoadingAnimation(userId);

  // Build initial prompt from plan
  const prompt = `Please implement the following development plan:\n\n${plan.plan_document ?? plan.title}\n\nStart by setting up the project structure and implementing the first test case.`;

  try {
    const result = await runClaude({
      prompt,
      projectDir,
      sessionId: getSession(userId)?.claude_session_id ?? undefined,
      timeoutMs: config.claude.timeoutMs,
      model: config.claude.model,
    });

    // Save session ID for resume
    if (result.sessionId) {
      updateSessionClaude(userId, result.sessionId);
    }

    createDevLog({
      planId: plan.id,
      sessionId: userId,
      entryType: 'claude_output',
      content: result.output,
      direction: 'outbound',
    });

    const parsed = parseClaudeOutputType(result.output);

    if (parsed.type === 'question') {
      const autoReply = matchAutoReply(parsed.content);
      if (autoReply.matched) {
        log.info('Auto-replying to Claude', { pattern: autoReply.pattern });
        createDevLog({
          planId: plan.id,
          sessionId: userId,
          entryType: 'auto_reply',
          content: autoReply.reply!,
          direction: 'inbound',
        });
        // Send auto-reply back to Claude
        await handleDevMessage({
          ...params,
          text: autoReply.reply!,
        });
        return;
      }
    }

    await sendText(userId, result.output, replyToken);
  } catch (err) {
    log.error('Claude execution failed', { error: String(err) });
    createDevLog({
      planId: plan.id,
      sessionId: userId,
      entryType: 'error',
      content: String(err),
      direction: 'system',
    });
    await sendText(userId, `開發執行失敗：${String(err)}`, replyToken);
  }
}

export async function handleDevMessage(params: ModeDispatchParams): Promise<void> {
  const { userId, replyToken, text, config } = params;

  const session = getSession(userId);
  const plan = getActivePlan(userId);

  if (!plan) {
    await sendText(userId, '沒有進行中的專案。', replyToken);
    return;
  }

  const projectDir = path.join(config.projectsDir, plan.id);

  createDevLog({
    planId: plan.id,
    sessionId: userId,
    entryType: 'user_input',
    content: text,
    direction: 'inbound',
  });

  await showLoadingAnimation(userId);

  try {
    const result = await runClaude({
      prompt: text,
      projectDir,
      sessionId: session?.claude_session_id ?? undefined,
      timeoutMs: config.claude.timeoutMs,
      model: config.claude.model,
    });

    if (result.sessionId) {
      updateSessionClaude(userId, result.sessionId);
    }

    createDevLog({
      planId: plan.id,
      sessionId: userId,
      entryType: 'claude_output',
      content: result.output,
      direction: 'outbound',
    });

    const parsed = parseClaudeOutputType(result.output);

    if (parsed.type === 'question') {
      const autoReply = matchAutoReply(parsed.content);
      if (autoReply.matched) {
        log.info('Auto-replying to Claude', { pattern: autoReply.pattern });
        createDevLog({
          planId: plan.id,
          sessionId: userId,
          entryType: 'auto_reply',
          content: autoReply.reply!,
          direction: 'inbound',
        });
        await handleDevMessage({
          ...params,
          text: autoReply.reply!,
        });
        return;
      }
    }

    await sendText(userId, result.output, replyToken);
  } catch (err) {
    log.error('Claude execution failed', { error: String(err) });
    createDevLog({
      planId: plan.id,
      sessionId: userId,
      entryType: 'error',
      content: String(err),
      direction: 'system',
    });
    await sendText(userId, `開發執行失敗：${String(err)}`, replyToken);
  }
}
