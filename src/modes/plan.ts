import { v4 as uuidv4 } from 'uuid';
import type { ModeDispatchParams } from './types.js';
import { getIdeasBySession } from '../db/ideas.js';
import { createPlan, updatePlanDocument, updatePlanGeminiMessages, finalizePlan, getPlanById } from '../db/plans.js';
import { getSession, updateSessionProject, updateSessionMode } from '../db/sessions.js';
import { startPlanConversation, continuePlanConversation } from '../ai/gemini-planner.js';
import type { GeminiMessage } from '../ai/types.js';
import { sendText, showLoadingAnimation } from '../line/send.js';
import { createLogger } from '../logger.js';

const log = createLogger('modes/plan');

export async function handleStartPlan(params: ModeDispatchParams): Promise<void> {
  const { userId, replyToken, config } = params;

  if (!config.gemini.apiKey) {
    await sendText(userId, 'Gemini API 未設定。', replyToken);
    return;
  }

  const ideas = getIdeasBySession(userId);
  if (ideas.length === 0) {
    await sendText(userId, '沒有已記錄的想法。請先使用 /new 記錄想法。', replyToken);
    return;
  }

  await showLoadingAnimation(userId);

  const planId = uuidv4();
  const plan = createPlan({
    id: planId,
    sessionId: userId,
    title: `Plan ${new Date().toISOString().slice(0, 10)}`,
    sourceIdeas: ideas.map((i) => i.id),
  });

  updateSessionProject(userId, planId);

  try {
    const { response, messages } = await startPlanConversation({
      config: config.gemini,
      ideas: ideas.map((i) => i.content),
    });

    updatePlanGeminiMessages(planId, messages);

    if (response.isFinalized) {
      finalizePlan(planId, response.planDocument!, response.testCriteria, response.expectedResults);
      await sendText(userId, `計畫已完成！\n\n${response.planDocument!.slice(0, 4000)}\n\n使用 /dev 開始開發。`, replyToken);
      return;
    }

    await sendText(userId, response.text, replyToken);
  } catch (err) {
    log.error('Plan conversation failed', { error: String(err) });
    await sendText(userId, `計畫產生失敗：${String(err)}`, replyToken);
  }
}

export async function handlePlanMessage(params: ModeDispatchParams): Promise<void> {
  const { userId, replyToken, text, config } = params;

  const session = getSession(userId);
  if (!session?.active_project_id) {
    await sendText(userId, '沒有進行中的計畫。', replyToken);
    return;
  }

  const plan = getPlanById(session.active_project_id);
  if (!plan) {
    await sendText(userId, '找不到計畫。', replyToken);
    return;
  }

  const existingMessages: GeminiMessage[] = plan.gemini_messages ? JSON.parse(plan.gemini_messages) : [];

  await showLoadingAnimation(userId);

  try {
    const { response, messages } = await continuePlanConversation({
      config: config.gemini,
      messages: existingMessages,
      userMessage: text,
    });

    updatePlanGeminiMessages(plan.id, messages);

    if (response.isFinalized) {
      finalizePlan(plan.id, response.planDocument!, response.testCriteria, response.expectedResults);
      await sendText(userId, `計畫已完成！\n\n${response.planDocument!.slice(0, 4000)}\n\n使用 /dev 開始開發。`);
      return;
    }

    await sendText(userId, response.text, replyToken);
  } catch (err) {
    log.error('Plan conversation failed', { error: String(err) });
    await sendText(userId, `Gemini 回應失敗：${String(err)}`, replyToken);
  }
}
