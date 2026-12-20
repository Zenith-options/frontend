import { describe, it, expect, vi, afterEach } from 'vitest';
import { VaultClient } from './client';
import { VaultSdkError } from './errors';

describe('VaultClient request timeout', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('rejects with a transport VaultSdkError when the request times out', async () => {
    const neverResolvingFetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          if (signal) {
            signal.addEventListener('abort', () => {
              reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
            });
          }
        }),
    );

    vi.stubGlobal('fetch', neverResolvingFetch);

    const client = new VaultClient({
      baseUrl: 'https://vault.example.com',
      timeoutMs: 25,
    });

    const promise = client.request('/health');

    await expect(promise).rejects.toBeInstanceOf(VaultSdkError);

    try {
      await promise;
    } catch (error) {
      expect(error).toBeInstanceOf(VaultSdkError);
      expect((error as VaultSdkError).kind).toBe('transport');
    }

    expect(neverResolvingFetch).toHaveBeenCalledTimes(1);
  });
});