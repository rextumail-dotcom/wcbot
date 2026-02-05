import { Client, GatewayIntentBits, Message, TextChannel, VoiceChannel, GuildMember } from 'discord.js';
import { runClaude } from '../claude/subprocess.js';
import { joinVoice, leaveVoice, isInVoice } from './voice.js';
import { createLogger } from '../logger.js';

const log = createLogger('discord/bot');

export interface DiscordBotConfig {
  token: string;
  claudeModel?: string;
  claudeTimeoutMs?: number;
  deepgramApiKey?: string;
}

export function createDiscordBot(config: DiscordBotConfig): Client {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.GuildVoiceStates,  // For voice support
    ],
  });

  client.once('ready', () => {
    log.info('Discord bot ready', { username: client.user?.username });
  });

  client.on('messageCreate', async (message: Message) => {
    // Ignore bot messages
    if (message.author.bot) return;

    // Respond to mentions or DMs
    const isMentioned = message.mentions.has(client.user!);
    const isDM = !message.guild;

    if (!isMentioned && !isDM) return;

    // Remove all mentions from message (user, role, channel)
    let content = message.content;
    content = content.replace(/<@[!&]?\d+>/g, '').trim();

    if (!content) {
      await message.reply('請輸入訊息');
      return;
    }

    // Handle commands
    if (content === '/reset' || content === '/clear') {
      await message.reply('對話已重置');
      return;
    }

    if (content === '/help') {
      const helpText = `**指令說明**
• @ 我 + 訊息：與 Claude 對話
• /join：加入語音頻道，開始語音輸入
• /leave：離開語音頻道
• /reset：重置對話`;
      await message.reply(helpText);
      return;
    }

    // Voice commands
    if (content === '/join') {
      await handleJoinVoice(message, config);
      return;
    }

    if (content === '/leave') {
      await handleLeaveVoice(message);
      return;
    }

    // Process text message with Claude
    await processWithClaude(message, content, config);
  });

  return client;
}

async function handleJoinVoice(message: Message, config: DiscordBotConfig): Promise<void> {
  if (!config.deepgramApiKey) {
    await message.reply('語音功能未設定（缺少 DEEPGRAM_API_KEY）');
    return;
  }

  const member = message.member as GuildMember | null;
  if (!member?.voice.channel) {
    await message.reply('請先加入語音頻道');
    return;
  }

  const voiceChannel = member.voice.channel as VoiceChannel;

  try {
    await joinVoice(
      voiceChannel,
      message.author.id,
      {
        deepgramApiKey: config.deepgramApiKey,
        silenceThresholdMs: 1500,
      },
      async (transcript: string) => {
        // When voice is transcribed, process it
        log.info('Voice transcript received', { text: transcript.slice(0, 100) });

        // Send transcript as confirmation
        const textChannel = message.channel as TextChannel;
        await textChannel.send(`🎤 **${message.author.username}**: ${transcript}`);

        // Process with Claude
        await textChannel.sendTyping();

        try {
          const result = await runClaude({
            prompt: transcript,
            projectDir: '/tmp',
            timeoutMs: config.claudeTimeoutMs ?? 120_000,
            model: config.claudeModel,
          });

          // Send response
          const output = result.output;
          if (output.length <= 2000) {
            await textChannel.send(output);
          } else {
            const chunks = splitMessage(output, 2000);
            for (const chunk of chunks) {
              await textChannel.send(chunk);
            }
          }
        } catch (err) {
          log.error('Claude failed on voice input', { error: String(err) });
          await textChannel.send(`錯誤：${String(err).slice(0, 500)}`);
        }
      }
    );

    await message.reply(`✅ 已加入語音頻道 **${voiceChannel.name}**\n說話後會自動轉文字並送給 Claude`);
  } catch (err) {
    log.error('Failed to join voice', { error: String(err) });
    await message.reply(`加入語音頻道失敗：${String(err)}`);
  }
}

async function handleLeaveVoice(message: Message): Promise<void> {
  if (leaveVoice(message.author.id)) {
    await message.reply('✅ 已離開語音頻道');
  } else {
    await message.reply('目前不在語音頻道中');
  }
}

async function processWithClaude(message: Message, content: string, config: DiscordBotConfig): Promise<void> {
  // Show typing indicator
  const channel = message.channel;
  if (channel instanceof TextChannel || 'sendTyping' in channel) {
    await (channel as TextChannel).sendTyping();
  }

  const startTime = Date.now();
  log.info('Processing Discord message', {
    userId: message.author.id,
    contentLength: content.length
  });

  try {
    const result = await runClaude({
      prompt: content,
      projectDir: '/tmp',
      timeoutMs: config.claudeTimeoutMs ?? 120_000,
      model: config.claudeModel,
    });

    const elapsed = Date.now() - startTime;
    log.info('Claude response ready', {
      userId: message.author.id,
      elapsed,
      outputLength: result.output.length
    });

    // Discord message limit is 2000 characters
    const output = result.output;
    if (output.length <= 2000) {
      await message.reply(output);
    } else {
      // Split into chunks
      const chunks = splitMessage(output, 2000);
      for (const chunk of chunks) {
        await message.reply(chunk);
      }
    }
  } catch (err) {
    log.error('Claude failed', { error: String(err), userId: message.author.id });
    await message.reply(`錯誤：${String(err).slice(0, 500)}`);
  }
}

function splitMessage(text: string, maxLength: number): string[] {
  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    // Find a good break point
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

export async function startDiscordBot(config: DiscordBotConfig): Promise<Client> {
  const client = createDiscordBot(config);
  await client.login(config.token);
  return client;
}
