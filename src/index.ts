import { loadConfig } from './config/index.js';
import { initDb } from './db/index.js';
import { initLineClient } from './line/send.js';
import { createApp } from './server.js';
import { createLogger } from './logger.js';

const log = createLogger('main');

async function main(): Promise<void> {
  try {
    const config = loadConfig();

    // Initialize database
    initDb(config.database.path);

    // Initialize LINE client
    initLineClient(config.line.channelAccessToken);

    // Create and start server
    const app = createApp(config);

    app.listen(config.port, () => {
      log.info(`wcbot server started on port ${config.port}`);
    });
  } catch (err) {
    log.error('Failed to start server', { error: String(err) });
    process.exit(1);
  }
}

main();
