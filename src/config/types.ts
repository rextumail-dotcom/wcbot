export interface WcbotConfig {
  port: number;
  line: {
    channelAccessToken: string;
    channelSecret: string;
  };
  deepgram: {
    apiKey: string;
    model: string;
  };
  gemini: {
    apiKey: string;
    model: string;
  };
  claude: {
    apiKey: string;
    model: string;
    timeoutMs: number;
  };
  database: {
    path: string;
  };
  qa: {
    maxRetries: number;
  };
  projectsDir: string;
}
