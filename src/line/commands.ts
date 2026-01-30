import type { StateEvent } from '../state/types.js';

export interface ParsedCommand {
  command: string;
  args: string;
  event: StateEvent;
}

const COMMAND_MAP: Record<string, () => StateEvent> = {
  '/new': () => ({ type: 'COMMAND_NEW' }),
  '/plan': () => ({ type: 'COMMAND_PLAN' }),
  '/dev': () => ({ type: 'COMMAND_DEV' }),
  '/qa': () => ({ type: 'COMMAND_QA' }),
  '/stop': () => ({ type: 'COMMAND_STOP' }),
  '/status': () => ({ type: 'COMMAND_STATUS' }),
  '/help': () => ({ type: 'COMMAND_STATUS' }), // alias
};

export function parseCommand(text: string): ParsedCommand | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith('/')) return null;

  const spaceIdx = trimmed.indexOf(' ');
  const command = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
  const args = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  const eventFactory = COMMAND_MAP[command];
  if (!eventFactory) return null;

  return {
    command,
    args,
    event: eventFactory(),
  };
}

export function isCommand(text: string): boolean {
  return parseCommand(text) !== null;
}

export const HELP_TEXT = `wcbot 指令說明：

/new - 開始記錄新想法
/plan - 進入計畫模式（使用 Gemini 產生 TDD 計畫）
/dev - 進入開發模式（使用 Claude Code 開發）
/qa - 執行測試驗證
/stop - 停止目前模式，回到待機
/status - 查看目前狀態
/help - 顯示此說明`;
