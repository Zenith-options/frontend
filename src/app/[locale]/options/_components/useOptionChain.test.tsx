// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { useOptionChain } from '../../../options/_components/useOptionChain';

vi.mock('../../../../lib/api/market', () => ({ getChain: vi.fn().mockRejectedValue(new Error('offline')), getExpiryCalendar: vi.fn() }));
vi.mock('../../../../lib/integrity/integrityStore', () => ({ useIntegrityStore: (selector: (state: { recordReject: () => void }) => unknown) => selector({ recordReject: vi.fn() }) }));
vi.mock('../../../../lib/monitoring', () => ({ captureMessage: vi.fn() }));

describe('useOptionChain failed fetch', () => {
  it('does not start another request from an error rerender', async () => {
    const { getChain } = await import('../../../../lib/api/market');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result, rerender } = renderHook(() => useOptionChain('BTC', 30, 50000, 0.5), { wrapper });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    act(() => rerender());
    expect(getChain).toHaveBeenCalledTimes(1);
  });
});
