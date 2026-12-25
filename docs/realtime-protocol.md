# Realtime Protocol

This document describes the realtime WebSocket client used by the app for live
market and vault data. The client is a per-`(channel, params)` ref-counted
client (`src/lib/realtime/client.ts`): each distinct subscription opens its own
WebSocket via a `ChannelAdapter`, and components consume typed hooks/selectors
rather than touching the raw socket.

## Connection

Each subscription opens one WebSocket. The URL is produced by the channel
adapter's `url(params)` function; if no URL can be produced, no connection is
opened. Subscriptions are lazy (created on first consumer, released on unmount)
and ref-counted, so multiple consumers of the same `(channel, params)` share a
single socket.

Client implementation: `src/lib/realtime/client.ts` and the channel adapters
(`ChannelAdapter` provides `url(params)`, `parse(raw)`, and `tickIntervalMs`).

## Message envelope

There is no shared envelope. The client does not inspect a `v` field and does
not require any particular top-level shape; whatever the server sends is
handed to the channel adapter's `parse(raw)` function, which is responsible for
interpreting the frame.

### Client → server

The client sends **no frames at all**: no subscribe, no unsubscribe, no
heartbeat, no ack. Subscriptions are expressed purely by opening and closing
the socket.

> **Removed:** the previously documented
> `{ "v": 1, "op": "subscribe" | "unsubscribe", "topic": "vault:0xabc" }`
> frames were removed from the client. Backend implementers should ignore
> them (and should not expect to receive them).

### Server → client

The client expects raw frames that its channel adapter can parse. For each
incoming message the client calls `parse(raw)`:

- If `parse(raw)` returns a value, it is delivered to subscribers.
- If `parse(raw)` throws, the frame is dropped and the socket is kept open.

There is no `v === 1` envelope check in the client; any versioning or shape
validation is the adapter's responsibility. Frames that fail to parse as JSON
are dropped by the adapter.

### `vault.tick` payload

Sent on topic `vault:<vaultId>`. The wire payload is typed as:

```jsonc
{
  "navPerShare": "1.0421",    // string, NAV per share (decimal)
  "epoch": 42,                // number, current epoch number
  "epochCloseAt": 1717175317000, // number, epoch close time (ms since epoch, server clock)
  "queueDepth": 125000        // number, redemption queue depth
}
```

The vault id is not in the payload; it is the `vault:<vaultId>` suffix of
`topic`. The client adds two local fields, neither of which is on the wire:

- `updatedAt`: the envelope `ts`.
- `clockSkewMs`: `ts - Date.now()` at receipt.

The epoch countdown is computed locally as
`max(0, floor((epochCloseAt - (Date.now() + clockSkewMs)) / 1000))`, so it
does not depend on per-second server pushes and is anchored to the server clock.

The payload is cast to its type without runtime validation.

## Subscription lifecycle

- Subscriptions are created lazily on first consumer and released when the
last consumer unmounts (ref-counted per `(channel, params)`).
- Data is marked stale if no frame arrives within
`tickIntervalMs * staleFactor`.
- On socket drop the client reconnects with jittered exponential backoff, and
also reconnects when the page becomes visible again or the browser comes back
online (`visibilitychange` / `online`).
- First paint uses server data (SSR/hydration safe), then hydrates to live
values without layout shift.

## Out of scope

Push notifications/alerts for epoch and redemption events, and the backend
indexer that produces the underlying data, are handled separately.
