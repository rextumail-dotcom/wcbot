export interface TranscriptionResult {
  text: string;
  model: string;
}

export interface TranscriptionRequest {
  buffer: Buffer;
  mime?: string;
  language?: string;
  apiKey: string;
  model?: string;
}
