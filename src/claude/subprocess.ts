import { spawn } from 'node:child_process';
import type { ClaudeResult, ClaudeRunParams, ClaudeJsonOutput } from './types.js';
import { createLogger } from '../logger.js';

const log = createLogger('claude/subprocess');

export interface StreamCallbacks {
  onChunk?: (text: string) => void | Promise<void>;
  onToolUse?: (toolName: string) => void | Promise<void>;
}

export async function runClaude(
  params: ClaudeRunParams,
  _callbacks?: StreamCallbacks
): Promise<ClaudeResult> {
  const { prompt, projectDir, timeoutMs = 300_000, model, systemPrompt, imagePath } = params;

  // Build the full prompt
  let fullPrompt = prompt;
  if (systemPrompt) {
    fullPrompt = `${systemPrompt}\n\n---\n${prompt}`;
  }
  if (imagePath) {
    fullPrompt = `${fullPrompt}\n\n請分析這張圖片：${imagePath}`;
  }

  // Build command args
  const args = ['--print', '--output-format', 'json', '--permission-mode', 'acceptEdits'];
  if (model) args.push('--model', model);

  // Build spawn args
  args.push('-p', fullPrompt);

  log.info('Running Claude CLI', { projectDir, model, promptLength: fullPrompt.length });

  return new Promise((resolve, reject) => {
    const proc = spawn('/root/.local/bin/claude', args, {
      cwd: projectDir,
      stdio: ['ignore', 'pipe', 'pipe'], // Important: ignore stdin to prevent hanging
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    let killed = false;

    // Set timeout
    const timer = setTimeout(() => {
      killed = true;
      proc.kill('SIGTERM');
    }, timeoutMs);

    proc.stdout.on('data', (data: Buffer) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data: Buffer) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      clearTimeout(timer);

      if (killed) {
        log.error('Claude CLI timeout', { timeoutMs });
        reject(new Error(`Claude timed out after ${timeoutMs}ms`));
        return;
      }

      if (stderr) {
        log.warn('Claude stderr', { stderr: stderr.slice(0, 500) });
      }

      if (code !== 0) {
        log.error('Claude CLI error', { code, stderr: stderr.slice(0, 500), stdout: stdout.slice(0, 500) });
        const details = stderr || stdout || `Exit code ${code}`;
        reject(new Error(`Claude failed: ${details.slice(0, 500)}`));
        return;
      }

      if (!stdout) {
        reject(new Error('Claude returned no output'));
        return;
      }

      const result = parseClaudeOutput(stdout);
      log.info('Claude completed', {
        sessionId: result.sessionId,
        outputLength: result.output.length,
      });

      resolve(result);
    });

    proc.on('error', (err) => {
      clearTimeout(timer);
      log.error('Claude spawn error', { error: err.message });
      reject(new Error(`Claude spawn failed: ${err.message}`));
    });
  });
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
