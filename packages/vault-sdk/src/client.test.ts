import { describe, expect, it, vi } from 'vitest';
import { createVaultClient } from './client';
import { VaultSdkError } from './errors';

describe('vault client write retries', () => {
  it('sends a POST once when the backend responds with 503', async () => {
    const transport = vi.fn().mockResolvedValue({ status: 503, body: { message: 'Unavailable' } });
    const client = createVaultClient({ baseUrl: 'https://vault.test', transport });
    await expect(client.deposit('vault-1', 1)).rejects.toBeInstanceOf(VaultSdkError);
    expect(transport).toHaveBeenCalledTimes(1);
  });
});
