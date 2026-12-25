// Eval scenarios for the local "Dóru AI" model gate (see eval-ai.test.ts).
// Each scenario drives the agent against a seeded tree through the real tool
// set (`doruTools` / `AgentToolBackend`), then checks the expected tool calls
// and the final tree state. Prompts mix English and Russian on purpose: the
// shipped model must handle both.
import type { RecordRepository } from '@doru/store/internal';

/** A tool call that must appear, in order, as a subsequence of the run. */
interface ExpectedCall {
  name: string;
  /** Returns a failure message, or null when the arguments are as expected. */
  check?: (args: Record<string, unknown>) => string | null;
}

export interface EvalScenario {
  id: string;
  /** The user message that starts the conversation. */
  prompt: string;
  /**
   * Optional follow-up user messages. Each one starts a new agent run with
   * the previous user/assistant text as the transcript — the same way the app
   * replays a chat session (tool calls and results are not replayed across
   * turns).
   */
  followUps?: string[];
  /** Which seed tree to use. Seeds match the prompt's language so that
   *  search results are real — the repository search does no transliteration,
   *  and a Latin query against a Cyrillic tree would push the model toward
   *  guessing ids instead of reading them from tool results. */
  seed: 'ru' | 'en' | 'empty' | 'fix' | 'rich_ru' | 'rich_en';
  /** Expected tool calls (subsequence; extra calls are allowed). */
  mustCall: ExpectedCall[];
  /** Reject any tool call outside query/get reads. */
  readOnly?: boolean;
  /** Hard gate: assertions on the tree after the run. Returns failure messages. */
  checkState: (repo: RecordRepository) => string[];
  /** Soft metric: final text should contain at least one of these (case-insensitive). */
  mentions?: string[];
  /** Soft metric: final text should contain all of these (case-insensitive). */
  mentionsAll?: string[];
}
