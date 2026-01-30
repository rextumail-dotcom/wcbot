import { describe, it, expect } from 'vitest';
import { parseCommand, isCommand } from '../../src/line/commands.js';

describe('Command Parser', () => {
  it('parses /new command', () => {
    const result = parseCommand('/new');
    expect(result).not.toBeNull();
    expect(result!.command).toBe('/new');
    expect(result!.event.type).toBe('COMMAND_NEW');
  });

  it('parses /plan command', () => {
    const result = parseCommand('/plan');
    expect(result).not.toBeNull();
    expect(result!.event.type).toBe('COMMAND_PLAN');
  });

  it('parses /dev command', () => {
    const result = parseCommand('/dev');
    expect(result).not.toBeNull();
    expect(result!.event.type).toBe('COMMAND_DEV');
  });

  it('parses /qa command', () => {
    const result = parseCommand('/qa');
    expect(result).not.toBeNull();
    expect(result!.event.type).toBe('COMMAND_QA');
  });

  it('parses /stop command', () => {
    const result = parseCommand('/stop');
    expect(result).not.toBeNull();
    expect(result!.event.type).toBe('COMMAND_STOP');
  });

  it('parses /status command', () => {
    const result = parseCommand('/status');
    expect(result).not.toBeNull();
    expect(result!.event.type).toBe('COMMAND_STATUS');
  });

  it('parses /help as status alias', () => {
    const result = parseCommand('/help');
    expect(result).not.toBeNull();
    expect(result!.event.type).toBe('COMMAND_STATUS');
  });

  it('handles command with arguments', () => {
    const result = parseCommand('/new my idea');
    expect(result).not.toBeNull();
    expect(result!.command).toBe('/new');
    expect(result!.args).toBe('my idea');
  });

  it('is case insensitive', () => {
    const result = parseCommand('/NEW');
    expect(result).not.toBeNull();
    expect(result!.event.type).toBe('COMMAND_NEW');
  });

  it('returns null for non-commands', () => {
    expect(parseCommand('hello')).toBeNull();
    expect(parseCommand('')).toBeNull();
    expect(parseCommand('not a /command')).toBeNull();
  });

  it('returns null for unknown commands', () => {
    expect(parseCommand('/unknown')).toBeNull();
  });

  it('trims whitespace', () => {
    const result = parseCommand('  /new  ');
    expect(result).not.toBeNull();
    expect(result!.command).toBe('/new');
  });

  describe('isCommand', () => {
    it('returns true for valid commands', () => {
      expect(isCommand('/new')).toBe(true);
      expect(isCommand('/plan')).toBe(true);
    });

    it('returns false for non-commands', () => {
      expect(isCommand('hello')).toBe(false);
      expect(isCommand('/unknown')).toBe(false);
    });
  });
});
