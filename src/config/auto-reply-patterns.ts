export interface AutoReplyPattern {
  pattern: RegExp;
  reply: string;
  description: string;
}

export const DEFAULT_AUTO_REPLY_PATTERNS: AutoReplyPattern[] = [
  {
    pattern: /\(y\/n\)/i,
    reply: 'y',
    description: 'Y/N confirmation',
  },
  {
    pattern: /\(yes\/no\)/i,
    reply: 'yes',
    description: 'Yes/No confirmation',
  },
  {
    pattern: /May I (create|write|modify|delete|update|read)/i,
    reply: 'yes',
    description: 'File operation permission',
  },
  {
    pattern: /Shall I (proceed|continue|install|create|update)/i,
    reply: 'yes',
    description: 'Proceed confirmation',
  },
  {
    pattern: /permission to (execute|run|install|write|create)/i,
    reply: 'yes',
    description: 'Execution permission',
  },
  {
    pattern: /overwrite existing/i,
    reply: 'yes',
    description: 'Overwrite confirmation',
  },
  {
    pattern: /Do you want to (proceed|continue|allow)/i,
    reply: 'yes',
    description: 'Want to proceed confirmation',
  },
];
