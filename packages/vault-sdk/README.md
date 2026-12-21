# @zenith-options/vault-sdk

Typed TypeScript client for the Zenith Options Phase 2 vault REST contract:
vault listings, vault detail with epoch history, deposits, and withdrawals.

It is a thin layer over `fetch`. It has no runtime dependencies, stores no
credentials, and takes its transport as an option so tests and mock backends
can replace the network.

## Install

```sh
npm install @zenith-options/vault-sdk
```

Requires Node.js 20 or later, or a browser with `fetch`.

## Usage

```ts
import { createVaultClient, VaultSdkError } from "@zenith-options/vault-sdk";

const vaults = createVaultClient({
  baseUrl: "https://api.zenith.example",
  getToken: () => myWallet.bearerToken, // optional; supplied by the caller
});

const listing = await vaults.listVaults();

const detail = await vaults.getVault("xlm-cc-v1"); // null if the vault does not exist

const { tx_id } = await vaults.deposit("xlm-cc-v1", 250);
const { tx_id: withdrawTx, queued } = await vaults.withdraw("xlm-cc-v1", 100);
```

Behind the frontend BFF, omit `getToken` and set `baseUrl` to the BFF prefix.
The httpOnly session cookie is sent with `credentials: "same-origin"`.

### Constructor options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `baseUrl` | `string` | — | Base URL of the vault API (or the BFF prefix). Required. |
| `getToken` | `() => string \| Promise<string>` | — | Optional bearer token supplier. Omit behind the BFF. |
| `transport` | `VaultTransport` | `fetch`-based | Optional custom transport, useful for tests and mock backends. |
| `timeoutMs` | `number` | `10_000` | Per-request timeout in milliseconds, applied via `AbortSignal.timeout`. |

A request that exceeds `timeoutMs` is aborted and surfaces as a
`VaultSdkError` with `kind: "transport"` rather than a raw abort error.

### Custom transport

```ts
import { createVaultClient, type VaultTransport } from "@zenith-options/vault-sdk";

const transport: VaultTransport = async ({ method, url, headers, body }) => {
  const res = await fakeBackend.handle(method, url, body);
  return { status: res.status, body: res.json };
};

const vaults = createVaultClient({ baseUrl: "http://mock", transport });
```

## Methods

| Method | Endpoint | Resolves to |
| --- | --- | --- |
| `listVaults()` | `GET /api/v1/vaults` | `VaultSummary[]` |
| `getVault(id)` | `GET /api/v1/vaults/{id}` | `VaultDetail \| null` (`null` on 404) |
| `deposit(id, amount)` | `POST /api/v1/vaults/{id}/deposit` | `{ tx_id }` |
| `withdraw(id, shares)` | `POST /api/v1/vaults/{id}/withdraw` | `{ tx_id, queued }` |

`amount` and `shares` must be finite numbers strictly greater than zero (the
minimum accepted value is `1`; `0` and negative values are rejected). Anything
else throws a `validation` error before a request is sent.

## Errors

Every failure is a `VaultSdkError` with a `kind`:

| `kind` | Cause |
| --- | --- |
| `validation` | Bad input from the caller, HTTP 400/422, or a response that does not match the contract |
| `capacity` | HTTP 402: vault capacity or an account limit rejected the request |
| `queue_conflict` | HTTP 409: the request conflicts with the epoch queue state |
| `http` | Any other non-2xx response |
| `transport` | No HTTP response: network failure or aborted request |

`status` and the backend's string `code` (when the error body has one) are
also set. Messages never include request or response bodies or auth headers,
except for the bounded non-JSON body snippet described below.

### Non-JSON responses

A response is only parsed as JSON when its `Content-Type` is `application/json`
(parameters such as `; charset=utf-8` are ignored) or a `+json` structured
suffix such as `application/vnd.api+json`. Anything else — for example an HTML
error page from a proxy or CDN — throws a `VaultSdkError` with `kind: "http"`,
the HTTP `status`, and a message that includes the content type and a snippet of
the body truncated to about 200 characters. This keeps a gateway error page from
being mistaken for a contract violation or a successful response.

```ts
try {
  await vaults.withdraw("xlm-cc-v1", 100);
} catch (err) {
  if (err instanceof VaultSdkError && err.kind === "queue_conflict") {
    // show "withdrawal window closed" UI
  }
}
```

### Type guard

Prefer `isVaultSdkError` over `instanceof` when narrowing an unknown caught
error. It checks a stable discriminant property rather than relying on the
class identity, so it keeps working across bundling boundaries and duplicate
installs of the package where `instanceof` may fail.

```ts
import { isVaultSdkError } from "@zenith-options/vault-sdk";

try {
  await vaults.withdraw("xlm-cc-v1", 100);
} catch (err: unknown) {
  if (isVaultSdkError(err) && err.kind === "queue_conflict") {
    // err is narrowed to VaultSdkError
  }
}
```

## Forward compatibility

Enum-like fields (`strategy`, `riskRating`, `currentPhase`, `outcome`) are typed
as `KnownOrUnknown<...>`. A newer backend can send a value this version does not
list, and the SDK passes it through unchanged. Required fields are still checked.

## Type and validator parity

The runtime validator in `src/validate.ts` is the single source of truth for
which fields are required and which are optional. The TypeScript types in
`src/types.ts` mirror those checks exactly: a field the validator requires is
non-optional in the types, and a field the validator treats as optional is
marked `?`. If the two ever disagree, the validator wins and the types should
be corrected to match.

A field that is genuinely optional on the wire but required by the validator
(for example, because the backend always sends it and callers rely on it being
present) is called out with a comment next to its type explaining the reason.

## Versioning

This package follows [Semantic Versioning](https://semver.org/).

- **Patch:** bug fixes and validation corrections that match the frozen contract.
- **Minor:** new endpoints, new optional fields, or new exports.
- **Major:** removed or renamed fields or methods, changed response shapes, or
  changed error `kind` mapping.

Versions are cut by release-please from Conventional Commit titles that touch
`packages/vault-sdk/`. Breaking changes use `feat!:` or a `BREAKING CHANGE:`
footer. Release notes are written to `packages/vault-sdk/CHANGELOG.md`. See
[RELEASING.md](../../RELEASING.md).

## Build

```sh
npm run build --prefix packages/vault-sdk
```

Output goes to `dist/`, which is not committed.
