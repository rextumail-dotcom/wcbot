export interface ParsedOutput {
  type: 'question' | 'output' | 'error';
  content: string;
}

const QUESTION_INDICATORS = [
  /\?\s*$/m,
  /\(y\/n\)/i,
  /\(yes\/no\)/i,
  /May I /i,
  /Shall I /i,
  /Would you like/i,
  /Do you want/i,
  /permission to/i,
  /Please (confirm|choose|select|specify)/i,
];

export function parseClaudeOutputType(text: string): ParsedOutput {
  const trimmed = text.trim();

  if (!trimmed) {
    return { type: 'output', content: '' };
  }

  // Check for error patterns
  if (trimmed.startsWith('Error:') || trimmed.startsWith('error:')) {
    return { type: 'error', content: trimmed };
  }

  // Check if output ends with a question
  for (const pattern of QUESTION_INDICATORS) {
    if (pattern.test(trimmed)) {
      return { type: 'question', content: trimmed };
    }
  }

  return { type: 'output', content: trimmed };
}
