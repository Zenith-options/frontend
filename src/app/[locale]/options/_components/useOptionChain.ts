'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface OptionChainData {
  [key: string]: unknown;
}

export interface UseOptionChainOptions {
  /** Polling interval in milliseconds. */
  intervalMs?: number;
  /** Whether polling is enabled. */
  enabled?: boolean;
}

export interface UseOptionChainResult<T = OptionChainData> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

const DEFAULT_INTERVAL_MS = 30_000;

/**
 * Fetches option chain data and polls for updates.
 *
 * Polling is paused while the browser tab is hidden and resumes with an
 * immediate refresh when the tab becomes visible again.
 */
export function useOptionChain<T = OptionChainData>(
  fetcher: () => Promise<T>,
  { intervalMs = DEFAULT_INTERVAL_MS, enabled = true }: UseOptionChainOptions = {},
): UseOptionChainResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setLoading(true);

    try {
      const result = await fetcherRef.current();
      if (mountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    // Initial fetch.
    void fetchData();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'hidden') {
        return;
      }
      void fetchData();
    }, intervalMs);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchData();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, intervalMs, fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export default useOptionChain;