export interface SessionRow {
  id: string;
  current_mode: string;
  active_project_id: string | null;
  gemini_conversation_id: string | null;
  claude_session_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface IdeaRow {
  id: number;
  session_id: string;
  content: string;
  source_type: string;
  audio_message_id: string | null;
  created_at: string;
}

export interface PlanRow {
  id: string;
  session_id: string;
  title: string;
  status: string;
  plan_document: string | null;
  test_criteria: string | null;
  expected_results: string | null;
  source_ideas: string | null;
  gemini_messages: string | null;
  created_at: string;
  updated_at: string;
}

export interface DevLogRow {
  id: number;
  plan_id: string;
  session_id: string;
  entry_type: string;
  content: string;
  direction: string;
  created_at: string;
}

export interface TestResultRow {
  id: number;
  plan_id: string;
  session_id: string;
  run_number: number;
  test_name: string;
  expected_result: string | null;
  actual_result: string | null;
  passed: number;
  error_output: string | null;
  created_at: string;
}
