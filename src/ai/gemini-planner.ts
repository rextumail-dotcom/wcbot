import { callGemini } from './gemini.js';
import type { GeminiMessage, GeminiConfig, GeminiResponse } from './types.js';
import { TDD_PLANNER_SYSTEM_PROMPT, buildInitialPlanPrompt } from './prompts.js';
import { createLogger } from '../logger.js';

const log = createLogger('ai/planner');

const PLAN_FINALIZED_PREFIX = 'PLAN_FINALIZED:';

export async function startPlanConversation(params: {
  config: GeminiConfig;
  ideas: string[];
  existingMessages?: GeminiMessage[];
}): Promise<{ response: GeminiResponse; messages: GeminiMessage[] }> {
  const { config, ideas, existingMessages } = params;

  const messages: GeminiMessage[] = existingMessages ?? [
    {
      role: 'user',
      parts: [{ text: buildInitialPlanPrompt(ideas) }],
    },
  ];

  const responseText = await callGemini({
    config,
    systemPrompt: TDD_PLANNER_SYSTEM_PROMPT,
    messages,
  });

  messages.push({
    role: 'model',
    parts: [{ text: responseText }],
  });

  const response = parseGeminiResponse(responseText);

  return { response, messages };
}

export async function continuePlanConversation(params: {
  config: GeminiConfig;
  messages: GeminiMessage[];
  userMessage: string;
}): Promise<{ response: GeminiResponse; messages: GeminiMessage[] }> {
  const { config, messages, userMessage } = params;

  messages.push({
    role: 'user',
    parts: [{ text: userMessage }],
  });

  const responseText = await callGemini({
    config,
    systemPrompt: TDD_PLANNER_SYSTEM_PROMPT,
    messages,
  });

  messages.push({
    role: 'model',
    parts: [{ text: responseText }],
  });

  const response = parseGeminiResponse(responseText);

  return { response, messages };
}

function parseGeminiResponse(text: string): GeminiResponse {
  const isFinalized = text.includes(PLAN_FINALIZED_PREFIX);

  if (!isFinalized) {
    return { text, isFinalized: false };
  }

  const planStart = text.indexOf(PLAN_FINALIZED_PREFIX);
  const planDocument = text.slice(planStart + PLAN_FINALIZED_PREFIX.length).trim();

  // Extract test criteria and expected results from plan
  const { testCriteria, expectedResults } = extractTestInfo(planDocument);

  log.info('Plan finalized', { documentLength: planDocument.length });

  return {
    text,
    isFinalized: true,
    planDocument,
    testCriteria,
    expectedResults,
  };
}

function extractTestInfo(planDocument: string): { testCriteria: string[]; expectedResults: string[] } {
  const testCriteria: string[] = [];
  const expectedResults: string[] = [];

  const lines = planDocument.split('\n');
  let inTestCriteria = false;
  let inExpectedResults = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.toLowerCase().includes('## test criteria')) {
      inTestCriteria = true;
      inExpectedResults = false;
      continue;
    }
    if (trimmed.toLowerCase().includes('## expected results')) {
      inTestCriteria = false;
      inExpectedResults = true;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      inTestCriteria = false;
      inExpectedResults = false;
      continue;
    }

    if (inTestCriteria && trimmed.startsWith('- ')) {
      testCriteria.push(trimmed.slice(2));
    }
    if (inExpectedResults && trimmed.startsWith('- ')) {
      expectedResults.push(trimmed.slice(2));
    }
  }

  return { testCriteria, expectedResults };
}
