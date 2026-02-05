import 'dotenv/config';
import { startDiscordBot } from './discord/bot.js';
import { createLogger } from './logger.js';

const log = createLogger('discord-main');

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  console.error('Missing DISCORD_BOT_TOKEN environment variable');
  process.exit(1);
}

const config = {
  token,
  claudeModel: process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514',
  claudeTimeoutMs: parseInt(process.env.CLAUDE_TIMEOUT_MS || '120000', 10),
  deepgramApiKey: process.env.DEEPGRAM_API_KEY,
};

log.info('Starting Discord bot...', { model: config.claudeModel });

startDiscordBot(config)
  .then((client) => {
    log.info('Discord bot started successfully', { username: client.user?.username });

    // Graceful shutdown
    process.on('SIGINT', () => {
      log.info('Shutting down Discord bot...');
      client.destroy();
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      log.info('Shutting down Discord bot...');
      client.destroy();
      process.exit(0);
    });
  })
  .catch((err) => {
    log.error('Failed to start Discord bot', { error: String(err) });
    process.exit(1);
  });
