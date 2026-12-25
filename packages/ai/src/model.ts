// Builds AI SDK language models from provider settings. The wire dialect is
// derived from the provider registry (Anthropic's native API vs the OpenAI
// chat-completions format used by everything else); the wire formats
// themselves are the provider SDKs' job — no hand-rolled requests here.
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';
import { findProvider, wireDialect } from './providers';

export interface ModelConfig {
  /** Dóru provider id from the registry (AI_PROVIDERS). */
  providerId: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * Request-body extras for the Dóru AI preset. Qwen3.5 thinks by default; the
 * eval gate (scripts/eval-ai) showed thinking wins no scenario on the agent
 * toolset while costing ~2.5x latency, so the shipped preset pins
 * non-thinking mode. Sampling starts from the Qwen3.5 model card's
 * non-thinking preset: min_p 0 matters because llama-server defaults to 0.05,
 * and temperature 0.3 (lower than the card's 0.7) keeps tool dispatch
 * reliable — at 0.7 the 9B model intermittently skipped a required tool call,
 * duplicated a person, or put a patronymic into nameSuffix/nickname. The key
 * "doru" is the openai-compatible provider name from `createOpenAICompatible`
 * — unknown fields merge into the request body.
 */
export const DORU_CHAT_PROVIDER_OPTIONS = {
  doru: {
    chat_template_kwargs: { enable_thinking: false },
    temperature: 0.3,
    top_p: 0.8,
    top_k: 20,
    min_p: 0,
    presence_penalty: 1.5,
  },
};

export function buildLanguageModel(config: ModelConfig): LanguageModel {
  const provider = findProvider(config.providerId);
  const dialect = wireDialect(provider);
  if (dialect === 'acp') {
    throw new Error(`Provider "${config.providerId}" is an ACP agent and has no language model`);
  }
  if (dialect === 'anthropic') {
    return createAnthropic({
      baseURL: config.baseUrl,
      apiKey: config.apiKey,
    })(config.model);
  }
  return createOpenAICompatible({
    name: 'doru',
    baseURL: config.baseUrl,
    apiKey: config.apiKey,
  })(config.model);
}
