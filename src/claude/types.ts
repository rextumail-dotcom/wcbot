export interface ClaudeResult {
  sessionId: string;
  output: string;
  isQuestion: boolean;
  exitCode: number;
}

export interface ClaudeRunParams {
  prompt: string;
  projectDir: string;
  sessionId?: string;
  timeoutMs?: number;
  model?: string;
}

export interface ClaudeJsonOutput {
  type: string;
  subtype?: string;
  content?: string;
  session_id?: string;
  // result message fields
  result?: string;
}
