const LINE_MAX_TEXT_LENGTH = 5000;
const TRUNCATION_SUFFIX = '\n...(已截斷)';

export function truncateText(text: string, maxLength: number = LINE_MAX_TEXT_LENGTH): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - TRUNCATION_SUFFIX.length) + TRUNCATION_SUFFIX;
}
