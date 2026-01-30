import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { ClaudeResult, ClaudeRunParams, ClaudeJsonOutput } from './types.js';
import { createLogger } from '../logger.js';

const log = createLogger('claude/subprocess');
const execFileAsync = promisify(execFile);

export async function runClaude(params: ClaudeRunParams): Promise<ClaudeResult> {
  const { prompt, projectDir, sessionId, timeoutMs = 300_000, model } = params;

  const args = ['--print', '--output-format', 'json'];

  if (model) {
    args.push('--model', model);
  }

  if (sessionId) {
    args.push('--session-id', sessionId, '--resume');
  }

  args.push('-p', prompt);

  log.info('Running Claude CLI', { projectDir, hasSession: !!sessionId });

  try {
    const { stdout, stderr } = await execFileAsync('claude', args, {
      cwd: projectDir,
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
      env: {
        ...process.env,
        CLAUDE_CODE_ENTRYPOINT: 'wcbot',
      },
    });

    if (stderr) {
      log.warn('Claude stderr', { stderr: stderr.slice(0, 500) });
    }

    const result = parseClaudeOutput(stdout);
    log.info('Claude completed', {
      sessionId: result.sessionId,
      outputLength: result.output.length,
    });

    return result;
  } catch (err: unknown) {
    const error = err as { code?: number; stdout?: string; stderr?: string; killed?: boolean };

    if (error.killed) {
      throw new Error('Claude Code timed out');
    }

    // If there's stdout even on error, try to parse it
    if (error.stdout) {
      try {
        return parseClaudeOutput(error.stdout);
      } catch {
        // Fall through to error
      }
    }

    throw new Error(`Claude Code failed: ${error.stderr || String(err)}`);
  }
}

function parseClaudeOutput(stdout: string): ClaudeResult {
  const trimmed = stdout.trim();

  // Try to parse as JSON (single object)
  try {
    const parsed = JSON.parse(trimmed) as ClaudeJsonOutput;
    return {
      sessionId: parsed.session_id ?? '',
      output: parsed.result ?? parsed.content ?? trimmed,
      isQuestion: false,
      exitCode: 0,
    };
  } catch {
    // Not single JSON
  }

  // Try to parse as JSONL (multiple lines)
  const lines = trimmed.split('\n').filter(Boolean);
  let sessionId = '';
  const outputParts: string[] = [];

  for (const line of lines) {
    try {
      const parsed = JSON.parse(line) as ClaudeJsonOutput;
      if (parsed.session_id) sessionId = parsed.session_id;

      if (parsed.type === 'result') {
        outputParts.push(parsed.result ?? '');
      } else if (parsed.type === 'assistant' && parsed.content) {
        outputParts.push(parsed.content);
      }
    } catch {
      outputParts.push(line);
    }
  }

  const output = outputParts.join('\n').trim() || trimmed;

  return {
    sessionId,
    output,
    isQuestion: false,
    exitCode: 0,
  };
}
