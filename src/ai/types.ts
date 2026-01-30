export interface GeminiMessage {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export interface GeminiResponse {
  text: string;
  isFinalized: boolean;
  planDocument?: string;
  testCriteria?: unknown;
  expectedResults?: unknown;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
}
