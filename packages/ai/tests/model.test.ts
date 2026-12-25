import { describe, expect, it } from 'vitest';
import { buildLanguageModel, DORU_CHAT_PROVIDER_OPTIONS } from '../src/model';

describe('DORU_CHAT_PROVIDER_OPTIONS', () => {
  it('pins the Dóru AI non-thinking preset and model-card sampling parameters', () => {
    expect(DORU_CHAT_PROVIDER_OPTIONS.doru).toEqual({
      chat_template_kwargs: { enable_thinking: false },
      temperature: 0.3,
      top_p: 0.8,
      top_k: 20,
      min_p: 0,
      presence_penalty: 1.5,
    });
  });
});

describe('buildLanguageModel', () => {
  it('builds an OpenAI-compatible model for the local presets', () => {
    // The anthropic wire branch has no preset while CLOUD_PRESETS is empty;
    // it gets coverage again when a cloud preset with the Anthropic SDK
    // package is added back.
    for (const providerId of ['ollama', 'lmstudio', 'custom']) {
      const model = buildLanguageModel({
        providerId,
        baseUrl: 'http://localhost:11434/v1',
        apiKey: '',
        model: 'some-model',
      });
      if (typeof model === 'string') {
        throw new Error('expected a provider-backed language model');
      }
      expect(model.provider).toBe('doru.chat');
      expect(model.modelId).toBe('some-model');
    }
  });

  it('rejects ACP providers, which have no language model', () => {
    expect(() => buildLanguageModel({ providerId: 'acp', baseUrl: '', apiKey: '', model: '' })).toThrow(/ACP agent/);
  });
});
