// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTradeTicket } from './useTradeTicket';

const { open } = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../../../lib/context/BackendDataContext', () => ({ useBackendData: () => ({ account: { balance: 100000 }, open }) }));
vi.mock('../../../lib/store/wallet', () => ({ useWalletStore: (selector: (state: { token: string }) => unknown) => selector({ token: 'token' }) }));
vi.mock('../../../lib/integrity/integrityStore', () => ({ useIntegrityStore: (selector: (state: { isTradingBlocked: () => boolean }) => unknown) => selector({ isTradingBlocked: () => false }) }));

const trade = { side: 'call', mode: 'buy', row: { strike: 100, call: { premium: 1 }, put: { premium: 1 } } } as never;

describe('useTradeTicket submission errors', () => {
  beforeEach(() => open.mockReset().mockRejectedValue(new Error('backend failed')));
  it('exposes the error and clears submitting after rejection', async () => {
    const { result } = renderHook(() => useTradeTicket({ trade, sym: 'BTC', expiry: { label: '1d', days: 1 }, spot: 100, contracts: '1', onDone: vi.fn() }));
    await act(async () => { await result.current.execTrade(); });
    expect(result.current.submitting).toBe(false);
    expect(result.current.tradeError).toBe('tradeTicket.errors.backend_error');
  });
});
