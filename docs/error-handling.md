# Error handling guide

- Classify with `classifyError(err)` (`src/lib/errors.ts`): kinds are `network`, `auth`, `validation`, `insufficient_funds`, `rate_limited`, `server`, `wallet_rejected`, `contract`, `unknown`. Each has a user-facing message and recommended action.
- Errors from the BFF proxy (`src/app/api/bff/[...path]/route.ts`, which delegates to `src/lib/bff/handlers.ts`) return the JSON envelope `{ "error": "<human-readable string>" }` with `Content-Type: application/json` and the status codes listed below. Upstream responses are streamed through verbatim and are not wrapped, so clients must handle both shapes.
- Components render inline error states instead of relying on toasts: `src/app/[locale]/options/_components/StatusBar.tsx` and `src/app/[locale]/options/_components/TradeTicket.tsx` display their own error state in place.
- Client-side Sentry capture is configured in `sentry.client.config.ts`: `Sentry.init` with `NEXT_PUBLIC_SENTRY_DSN`, release/environment from env, `tracesSampleRate` 0.2 in production and 1.0 otherwise, session replay disabled, tunnel `"/api/sentry-tunnel"`, and `beforeSend`/`beforeSendTransaction` running `scrubEvent` from `src/lib/scrubber.ts`.
- Never write an empty `catch`. Either surface the error or leave a comment explaining the deliberate fallback.
- Wrap independent page regions (chain, positions, charts) in `<RegionErrorBoundary region="...">`.

## BFF proxy error shape

Every error response from `src/app/api/bff/[...path]/route.ts` (and the
session endpoints in `src/lib/bff/handlers.ts`) has the same JSON body:

```json
{ "error": "<human-readable string>" }
```

The `Content-Type` is always `application/json`. There are no nested objects,
no `code` field, and no `details` array — just the single `error` string.

Status codes returned by the BFF layer itself (before the upstream is
reached):

| Status | Condition |
|--------|-----------|
| 400 | Malformed JSON body or missing required fields (session endpoints only) |
| 401 | Request requires authentication but no valid session cookie is present |
| 403 | CSRF check failed |
| 404 | Path not on the allowlist |
| 405 | Method not allowed for this path |
| 413 | Request body exceeds 1 MB |
| 502 | Upstream backend unreachable or returned an unexpected response |

When the upstream is reachable, its status code is forwarded verbatim and its
response body is streamed straight through — the BFF does not wrap upstream
errors in `{ "error": "..." }`. Clients must therefore handle both the BFF
error shape above and whatever error shape the upstream returns.
