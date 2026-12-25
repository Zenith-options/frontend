import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VaultClient } from './client';
import { VaultTimeoutError } from './errors';

describe('VaultClient request timeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('rejects a stalled request with VaultTimeoutError after the configured interval', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const client = new VaultClient({ baseUrl: 'https://vault.test', timeoutMs: 1000 });
    const promise = client.get('/slow');
    const assertion = expect(promise).rejects.toBeInstanceOf(VaultTimeoutError);

    await vi.advanceTimersByTimeAsync(1000);

    await assertion;
    await expect(promise).rejects.toMatchObject({ path: '/slow', timeoutMs: 1000 });
  });

  it('does not affect a fast request', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const client = new VaultClient({ baseUrl: 'https://vault.test', timeoutMs: 1000 });
    const result = await client.get<{ ok: boolean }>('/fast');

    expect(result).toEqual({ ok: true });
  });
});
