import { describe, it, expect } from 'vitest';
import { parseClaudeOutputType } from '../../src/claude/output-parser.js';

describe('Output Parser', () => {
  it('identifies questions ending with ?', () => {
    const result = parseClaudeOutputType('What file should I create?');
    expect(result.type).toBe('question');
  });

  it('identifies (y/n) prompts', () => {
    const result = parseClaudeOutputType('Do you want to continue? (y/n)');
    expect(result.type).toBe('question');
  });

  it('identifies (yes/no) prompts', () => {
    const result = parseClaudeOutputType('Proceed with changes? (yes/no)');
    expect(result.type).toBe('question');
  });

  it('identifies May I questions', () => {
    const result = parseClaudeOutputType('May I create the file src/index.ts?');
    expect(result.type).toBe('question');
  });

  it('identifies Shall I questions', () => {
    const result = parseClaudeOutputType('Shall I proceed with the implementation?');
    expect(result.type).toBe('question');
  });

  it('identifies error output', () => {
    const result = parseClaudeOutputType('Error: something went wrong');
    expect(result.type).toBe('error');
  });

  it('identifies normal output', () => {
    const result = parseClaudeOutputType('I have created the file successfully.');
    expect(result.type).toBe('output');
  });

  it('handles empty input', () => {
    const result = parseClaudeOutputType('');
    expect(result.type).toBe('output');
    expect(result.content).toBe('');
  });
});
