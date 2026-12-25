import { useCallback, useEffect, useRef, useState } from "react";
import type { ChainRow, Quote } from "./types";

interface RawQuote {
  bid?: number | null;
  ask?: number | null;
  premium?: number | null;
  iv?: number | null;
}

interface RawRow {
  strike: number;
  call: RawQuote;
  put: RawQuote;
  itmCall?: boolean;
  itmPut?: boolean;
}

function normalizeQuote(q: RawQuote | undefined): Quote {
  const bid = q?.bid;
  const ask = q?.ask;
  const premium = q?.premium;
  return {
    bid: typeof bid === "number" && Number.isFinite(bid) ? bid : null,
    ask: typeof ask === "number" && Number.isFinite(ask) ? ask : null,
    premium:
      typeof premium === "number" && Number.isFinite(premium)
        ? premium
        : typeof bid === "number" && typeof ask === "number"
          ? (bid + ask) / 2
          : 0,
    iv: typeof q?.iv === "number" && Number.isFinite(q.iv) ? q.iv : 0,
  };
}

const DEFAULT_INTERVAL_MS = 30_000;

function normalizeRow(r: RawRow): ChainRow {
  return {
    strike: r.strike,
    call: normalizeQuote(r.call),
    put: normalizeQuote(r.put),
    itmCall: Boolean(r.itmCall),
    itmPut: Boolean(r.itmPut),
  };
}

/**
 * Fetches option chain data and polls for updates.
 *
 * Polling is paused while the browser tab is hidden and resumes with an
 * immediate refresh when the tab becomes visible again.
 */
export function useOptionChain<T = OptionChainData>(
  fetcher: (signal?: AbortSignal) => Promise<T>,
  { intervalMs = DEFAULT_INTERVAL_MS, enabled = true }: UseOptionChainOptions = {},
): UseOptionChainResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

// Structural-sharing merge: unchanged strikes keep their object identity so
// memoized rows in ChainTable do not re-render on every poll.
function mergeChain(prev: ChainRow[], next: ChainRow[]): ChainRow[] {
  const prevByStrike = new Map(prev.map((r) => [r.strike, r]));
  return next.map((row) => {
    const old = prevByStrike.get(row.strike);
    if (
      old &&
      old.itmCall === row.itmCall &&
      old.itmPut === row.itmPut &&
      sameQuote(old.call, row.call) &&
      sameQuote(old.put, row.put)
    ) {
      return old;
    }
    return row;
  });
}

function sameQuote(a: Quote, b: Quote): boolean {
  return (
    a.bid === b.bid &&
    a.ask === b.ask &&
    a.premium === b.premium &&
    a.iv === b.iv
  );
}

export function useOptionChain(market: string | undefined) {
  const [chain, setChain] = useState<ChainRow[]>([]);
  const [chainLoading, setChainLoading] = useState(false);
  const chainRef = useRef<ChainRow[]>([]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

  const load = useCallback(async () => {
    if (!market) return;
    setChainLoading(true);
    try {
const result = await fetcherRef.current(controller.signal);
      if (mountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (mountedRef.current && !controller.signal.aborted) {
        setError(err instanceof Error ? err : new Error(String(err)));
      }
      const res = await fetch(`/api/options/chain?market=${encodeURIComponent(market)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { rows?: RawRow[] };
      const rows = (data.rows ?? []).map(normalizeRow);
      const merged = mergeChain(chainRef.current, rows);
      chainRef.current = merged;
      setChain(merged);
    } finally {
inFlightRef.current = false;
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      if (mountedRef.current) {
        setLoading(false);
      }
      setChainLoading(false);
    }
  }, [market]);

  useEffect(() => {
mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, [enabled, intervalMs, fetchData]);

  return { data, loading, error, refetch: fetchData, chain, chainLoading, reload: load };
}
