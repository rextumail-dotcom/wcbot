/**
 * wcbot Discord Bot - Standalone Version
 * 獨立版本，可直接部署到任何主機
 */

import 'dotenv/config';
import { Client, GatewayIntentBits, Message, TextChannel } from 'discord.js';
import { spawn } from 'node:child_process';

// ============ Logger ============
function createLogger(name: string) {
  const prefix = `[${name}]`;
  const timestamp = () => new Date().toISOString();
  return {
    info: (msg: string, data?: object) =>
      console.log(`${timestamp()} [INFO] ${prefix} ${msg}`, data ? JSON.stringify(data) : ''),
    warn: (msg: string, data?: object) =>
      console.warn(`${timestamp()} [WARN] ${prefix} ${msg}`, data ? JSON.stringify(data) : ''),
    error: (msg: string, data?: object) =>
      console.error(`${timestamp()} [ERROR] ${prefix} ${msg}`, data ? JSON.stringify(data) : ''),
  };
}

const log = createLogger('wcbot');

// ============ Claude CLI ============
interface ClaudeResult {
  output: string;
  sessionId: string;
}

async function runClaude(
  prompt: string,
  model: string,
  claudePath: string,
  timeoutMs = 120000
): Promise<ClaudeResult> {
  const args = [
    '--print',
    '--output-format', 'json',
    '--permission-mode', 'acceptEdits',
    '--model', model,
    '-p', prompt,
  ];

  log.info('Running Claude CLI', { model, promptLength: prompt.length });

  return new Promise((resolve, reject) => {
    const proc = spawn(claudePath, args, {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    let killed = false;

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

      if (code !== 0) {
        log.error('Claude CLI error', { code, stderr: stderr.slice(0, 500) });
        reject(new Error(`Claude failed: ${stderr || stdout || `Exit code ${code}`}`.slice(0, 500)));
        return;
      }

      if (!stdout) {
        reject(new Error('Claude returned no output'));
        return;
      }

      try {
        const parsed = JSON.parse(stdout.trim());
        const output = parsed.result || parsed.content || stdout.trim();
        log.info('Claude completed', { outputLength: output.length });
        resolve({
          output,
          sessionId: parsed.session_id || '',
        });
      } catch {
        resolve({
          output: stdout.trim(),
          sessionId: '',
        });
      }
    });

    proc.on('error', (err) => {
      clearTimeout(timer);
      log.error('Claude spawn error', { error: err.message });
      reject(new Error(`Claude spawn failed: ${err.message}`));
    });
  });
}

// ============ Message Splitter ============
function splitMessage(text: string, maxLength = 2000): string[] {
  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    let breakPoint = remaining.lastIndexOf('\n', maxLength);
    if (breakPoint === -1 || breakPoint < maxLength / 2) {
      breakPoint = remaining.lastIndexOf(' ', maxLength);
    }
    if (breakPoint === -1 || breakPoint < maxLength / 2) {
      breakPoint = maxLength;
    }

    chunks.push(remaining.slice(0, breakPoint));
    remaining = remaining.slice(breakPoint).trim();
  }

  return chunks;
}

// ============ Main ============
async function main() {
  // 讀取設定
  const token = process.env.DISCORD_BOT_TOKEN;
  const model = process.env.CLAUDE_MODEL || 'sonnet';
  const claudePath = process.env.CLAUDE_PATH || 'claude';
  const timeoutMs = parseInt(process.env.CLAUDE_TIMEOUT_MS || '120000', 10);

  if (!token) {
    log.error('Missing DISCORD_BOT_TOKEN environment variable');
    process.exit(1);
  }

  log.info('Starting wcbot Discord Bot...', { model, claudePath });

  // 建立 Discord Client
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
  });

  client.once('ready', () => {
    log.info('Discord bot ready', { username: client.user?.username, model });
  });

  client.on('messageCreate', async (message: Message) => {
    // 忽略 bot 訊息
    if (message.author.bot) return;

    // 只回應 @ 或 DM
    const isMentioned = message.mentions.has(client.user!);
    const isDM = !message.guild;
    if (!isMentioned && !isDM) return;

    // 移除 mention
    let content = message.content.replace(/<@[!&]?\d+>/g, '').trim();

    if (!content) {
      await message.reply('請輸入訊息');
      return;
    }

    // 指令處理
    if (content === '/help') {
      const helpText = `**wcbot 指令說明**
• @ 我 + 訊息：與 Claude 對話
• /help：顯示此說明
• /model：顯示目前使用的模型

**目前模型**: ${model}`;
      await message.reply(helpText);
      return;
    }

    if (content === '/model') {
      await message.reply(`目前使用模型: **${model}**`);
      return;
    }

    // 顯示輸入中
    const channel = message.channel;
    if ('sendTyping' in channel) {
      await (channel as TextChannel).sendTyping();
    }

    const startTime = Date.now();
    log.info('Processing message', {
      userId: message.author.id,
      contentLength: content.length,
    });

    try {
      const result = await runClaude(content, model, claudePath, timeoutMs);
      const elapsed = Date.now() - startTime;

      log.info('Response ready', {
        userId: message.author.id,
        elapsed,
        outputLength: result.output.length,
      });

      // 回覆訊息 (處理超過 2000 字元)
      const output = result.output;
      if (output.length <= 2000) {
        await message.reply(output);
      } else {
        const chunks = splitMessage(output, 2000);
        for (const chunk of chunks) {
          await message.reply(chunk);
        }
      }
    } catch (err) {
      const elapsed = Date.now() - startTime;
      log.error('Claude failed', {
        error: String(err),
        userId: message.author.id,
        elapsed,
      });
      await message.reply(`錯誤：${String(err).slice(0, 500)}`);
    }
  });

  // Graceful shutdown
  const shutdown = () => {
    log.info('Shutting down...');
    client.destroy();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // 登入
  await client.login(token);
  log.info('Bot started successfully', { username: client.user?.username });
}

main().catch((err) => {
  log.error('Failed to start', { error: String(err) });
  process.exit(1);
});
