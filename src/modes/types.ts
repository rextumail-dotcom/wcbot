import type { ParsedCommand } from '../line/commands.js';
import type { WcbotConfig } from '../config/types.js';

export interface ModeDispatchParams {
  userId: string;
  replyToken?: string;
  text: string;
  command?: ParsedCommand;
  messageType: 'text' | 'audio';
  audioMessageId?: string;
  config: WcbotConfig;
}

export interface ModeHandler {
  (params: ModeDispatchParams): Promise<void>;
}
