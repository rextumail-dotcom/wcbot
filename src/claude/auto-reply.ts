import { DEFAULT_AUTO_REPLY_PATTERNS } from '../config/auto-reply-patterns.js';
import type { AutoReplyPattern } from '../config/auto-reply-patterns.js';

export interface AutoReplyMatch {
  matched: boolean;
  reply?: string;
  pattern?: string;
}

export function matchAutoReply(
  text: string,
  patterns: AutoReplyPattern[] = DEFAULT_AUTO_REPLY_PATTERNS,
): AutoReplyMatch {
  for (const pattern of patterns) {
    if (pattern.pattern.test(text)) {
      return {
        matched: true,
        reply: pattern.reply,
        pattern: pattern.description,
      };
    }
  }

  return { matched: false };
}
