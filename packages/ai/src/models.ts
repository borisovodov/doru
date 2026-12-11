// Lists the model ids a configured provider exposes. Anthropic goes through
// its own SDK (which appends /v1/<path> to the base URL); every other wire
// uses the OpenAI-compatible /models endpoint. The caller owns settings, keys
// and error presentation.
import Anthropic from '@anthropic-ai/sdk';
import { wireDialect, type AiProvider } from './providers';

export interface ProviderModelsConfig {
  baseUrl: string;
  apiKey: string;
}

export async function listProviderModels(provider: AiProvider, config: ProviderModelsConfig): Promise<string[]> {
  const dialect = wireDialect(provider);
  if (dialect === 'acp') {
    throw new Error('ACP providers do not expose a model list');
  }
  if (dialect === 'anthropic') {
    const client = new Anthropic({
      apiKey: config.apiKey,
      // The Anthropic SDK appends /v1/<path> to its base URL.
      baseURL: config.baseUrl.replace(/\/v1\/?$/, ''),
    });
    const page = await client.models.list({ limit: 200 });
    return page.data.map((model) => model.id);
  }
  const response = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/models`, {
    headers: config.apiKey !== '' ? { authorization: `Bearer ${config.apiKey}` } : {},
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = (await response.json()) as { data?: Array<{ id: string }> };
  return (data.data ?? []).map((model) => model.id);
}
