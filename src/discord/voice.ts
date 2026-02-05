import {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  VoiceConnectionStatus,
  entersState,
  EndBehaviorType,
  VoiceConnection,
  AudioReceiveStream,
} from '@discordjs/voice';
import { VoiceChannel, GuildMember } from 'discord.js';
import opus from '@discordjs/opus';
const { OpusEncoder } = opus;
import { Transform, pipeline } from 'node:stream';
import { transcribeWithDeepgram } from '../audio/deepgram.js';
import { createLogger } from '../logger.js';

const log = createLogger('discord/voice');

// Store active voice sessions
const activeSessions = new Map<string, VoiceSession>();

interface VoiceSession {
  connection: VoiceConnection;
  userId: string;
  guildId: string;
  audioChunks: Buffer[];
  isRecording: boolean;
  silenceTimeout?: NodeJS.Timeout;
  onTranscript: (text: string) => Promise<void>;
}

export interface VoiceConfig {
  deepgramApiKey: string;
  silenceThresholdMs?: number;  // How long to wait after silence before processing
  maxRecordingMs?: number;      // Max recording duration
}

export async function joinVoice(
  channel: VoiceChannel,
  userId: string,
  config: VoiceConfig,
  onTranscript: (text: string) => Promise<void>
): Promise<VoiceConnection> {
  const guildId = channel.guild.id;

  // Check if already in a session
  if (activeSessions.has(userId)) {
    const existing = activeSessions.get(userId)!;
    existing.connection.destroy();
    activeSessions.delete(userId);
  }

  log.info('Joining voice channel', { channelId: channel.id, userId });

  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: false,
    selfMute: true,
  });

  // Wait for connection to be ready
  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
  } catch {
    connection.destroy();
    throw new Error('Failed to join voice channel');
  }

  const session: VoiceSession = {
    connection,
    userId,
    guildId,
    audioChunks: [],
    isRecording: false,
    onTranscript,
  };

  activeSessions.set(userId, session);

  // Listen for user's audio
  const receiver = connection.receiver;

  receiver.speaking.on('start', (speakingUserId) => {
    if (speakingUserId !== userId) return;

    log.info('User started speaking', { userId });
    session.isRecording = true;
    session.audioChunks = [];

    // Clear any pending silence timeout
    if (session.silenceTimeout) {
      clearTimeout(session.silenceTimeout);
      session.silenceTimeout = undefined;
    }

    // Subscribe to audio stream
    const audioStream = receiver.subscribe(userId, {
      end: {
        behavior: EndBehaviorType.AfterSilence,
        duration: config.silenceThresholdMs ?? 1000,
      },
    });

    // Collect audio data
    audioStream.on('data', (chunk: Buffer) => {
      if (session.isRecording) {
        session.audioChunks.push(chunk);
      }
    });

    audioStream.on('end', async () => {
      if (!session.isRecording) return;
      session.isRecording = false;

      log.info('User stopped speaking', { userId, chunks: session.audioChunks.length });

      if (session.audioChunks.length === 0) return;

      try {
        // Convert Opus to PCM for Deepgram
        const pcmBuffer = await decodeOpusToPcm(session.audioChunks);

        // Transcribe
        const result = await transcribeWithDeepgram({
          buffer: pcmBuffer,
          mime: 'audio/raw',
          apiKey: config.deepgramApiKey,
          language: 'zh-TW',
        });

        if (result.text) {
          log.info('Transcription result', { text: result.text.slice(0, 100) });
          await session.onTranscript(result.text);
        }
      } catch (err) {
        log.error('Transcription failed', { error: String(err) });
      }
    });
  });

  // Handle disconnection
  connection.on(VoiceConnectionStatus.Disconnected, () => {
    log.info('Voice disconnected', { userId });
    activeSessions.delete(userId);
  });

  connection.on(VoiceConnectionStatus.Destroyed, () => {
    log.info('Voice connection destroyed', { userId });
    activeSessions.delete(userId);
  });

  return connection;
}

export function leaveVoice(userId: string): boolean {
  const session = activeSessions.get(userId);
  if (!session) return false;

  session.connection.destroy();
  activeSessions.delete(userId);
  log.info('Left voice channel', { userId });
  return true;
}

export function isInVoice(userId: string): boolean {
  return activeSessions.has(userId);
}

// Decode Opus packets to PCM
async function decodeOpusToPcm(opusPackets: Buffer[]): Promise<Buffer> {
  const encoder = new OpusEncoder(48000, 2);
  const pcmChunks: Buffer[] = [];

  for (const packet of opusPackets) {
    try {
      const decoded = encoder.decode(packet);
      pcmChunks.push(decoded);
    } catch {
      // Skip invalid packets
    }
  }

  return Buffer.concat(pcmChunks);
}
