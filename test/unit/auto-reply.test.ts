import { describe, it, expect } from 'vitest';
import { matchAutoReply } from '../../src/claude/auto-reply.js';

describe('Auto Reply', () => {
  it('matches (y/n) pattern', () => {
    const result = matchAutoReply('Continue? (y/n)');
    expect(result.matched).toBe(true);
    expect(result.reply).toBe('y');
  });

  it('matches (yes/no) pattern', () => {
    const result = matchAutoReply('Proceed? (yes/no)');
    expect(result.matched).toBe(true);
    expect(result.reply).toBe('yes');
  });

  it('matches May I create pattern', () => {
    const result = matchAutoReply('May I create the file src/index.ts?');
    expect(result.matched).toBe(true);
    expect(result.reply).toBe('yes');
  });

  it('matches May I modify pattern', () => {
    const result = matchAutoReply('May I modify package.json?');
    expect(result.matched).toBe(true);
    expect(result.reply).toBe('yes');
  });

  it('matches Shall I proceed pattern', () => {
    const result = matchAutoReply('Shall I proceed with the changes?');
    expect(result.matched).toBe(true);
    expect(result.reply).toBe('yes');
  });

  it('matches permission to execute pattern', () => {
    const result = matchAutoReply('I need permission to execute the test suite.');
    expect(result.matched).toBe(true);
    expect(result.reply).toBe('yes');
  });

  it('matches overwrite existing pattern', () => {
    const result = matchAutoReply('This will overwrite existing files.');
    expect(result.matched).toBe(true);
    expect(result.reply).toBe('yes');
  });

  it('does not match unrecognized text', () => {
    const result = matchAutoReply('I have completed the implementation.');
    expect(result.matched).toBe(false);
    expect(result.reply).toBeUndefined();
  });

  it('does not match empty text', () => {
    const result = matchAutoReply('');
    expect(result.matched).toBe(false);
  });
});
