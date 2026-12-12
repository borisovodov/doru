import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listProviderModels } from '../src/models';
import { findProvider, type AiProvider } from '../src/providers';

const anthropic = vi.hoisted(() => ({
  construct: vi.fn(),
  list: vi.fn(),
}));

vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    models = { list: anthropic.list };

    constructor(options: unknown) {
      anthropic.construct(options);
    }
  },
}));

const anthropicProvider: AiProvider = {
  id: 'anthropic',
  label: 'Anthropic',
  kind: 'cloud',
  defaultBaseUrl: 'https://api.anthropic.com/v1',
  defaultModels: [],
  requiresKey: true,
  catalog: { id: 'anthropic', name: 'Anthropic', npm: '@ai-sdk/anthropic', models: [] },
};

beforeEach(() => {
  anthropic.construct.mockReset();
  anthropic.list.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('listProviderModels', () => {
  it('lists Anthropic models through the SDK', async () => {
    anthropic.list.mockResolvedValue({ data: [{ id: 'claude-a' }, { id: 'claude-b' }] });

    await expect(
      listProviderModels(anthropicProvider, {
        baseUrl: 'https://api.anthropic.com/v1/',
        apiKey: 'secret',
      }),
    ).resolves.toEqual(['claude-a', 'claude-b']);

    expect(anthropic.construct).toHaveBeenCalledWith({
      apiKey: 'secret',
      baseURL: 'https://api.anthropic.com',
    });
    expect(anthropic.list).toHaveBeenCalledWith({ limit: 200 });
  });

  it('lists OpenAI-compatible models with a bearer token', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [{ id: 'model-a' }] })));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      listProviderModels(findProvider('custom'), {
        baseUrl: 'http://localhost:8080/v1/',
        apiKey: 'secret',
      }),
    ).resolves.toEqual(['model-a']);

    expect(fetchMock).toHaveBeenCalledWith('http://localhost:8080/v1/models', {
      headers: { authorization: 'Bearer secret' },
    });
  });

  it('omits the authorization header for a keyless endpoint', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [] })));
    vi.stubGlobal('fetch', fetchMock);

    await listProviderModels(findProvider('ollama'), {
      baseUrl: 'http://localhost:11434/v1',
      apiKey: '',
    });

    expect(fetchMock).toHaveBeenCalledWith('http://localhost:11434/v1/models', { headers: {} });
  });

  it('returns an empty list when the endpoint has no data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({}))),
    );

    await expect(
      listProviderModels(findProvider('custom'), {
        baseUrl: 'https://example.test/v1',
        apiKey: '',
      }),
    ).resolves.toEqual([]);
  });

  it('surfaces HTTP failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 502 })),
    );

    await expect(
      listProviderModels(findProvider('custom'), {
        baseUrl: 'https://example.test/v1',
        apiKey: '',
      }),
    ).rejects.toThrow('HTTP 502');
  });

  it('rejects ACP providers before any request', async () => {
    await expect(listProviderModels(findProvider('acp'), { baseUrl: '', apiKey: '' })).rejects.toThrow(/ACP/);
  });
});
