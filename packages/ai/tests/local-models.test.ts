import { describe, expect, it } from 'vitest';
import { DORU_AI_MODEL, doruAiDownloadUrl } from '../src/local-models';

describe('local model registry', () => {
  it('ships the pinned Dóru AI model entry', () => {
    expect(DORU_AI_MODEL.id).toBe('doru-ai');
    expect(DORU_AI_MODEL.description).toBe('Qwen3.5-9B instruct, Q4_K_M GGUF, non-thinking mode');
    expect(DORU_AI_MODEL.file).toBe('Qwen_Qwen3.5-9B-Q4_K_M.gguf');
    expect(DORU_AI_MODEL.sha256).toBe('d784ce9eda1a5a7b51e8f705a9e6310844bf4f173654d115823c775fdea56d43');
    expect(DORU_AI_MODEL.sizeBytes).toBe(6169341984);
    expect(DORU_AI_MODEL.minRamGb).toBe(16);
  });

  it('builds the Hugging Face download URL', () => {
    expect(doruAiDownloadUrl(DORU_AI_MODEL)).toBe(
      `https://huggingface.co/${DORU_AI_MODEL.repo}/resolve/main/${DORU_AI_MODEL.file}`,
    );
  });
});
