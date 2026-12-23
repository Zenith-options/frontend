# Vault Architecture Overview

This document is the versioned reference for the Phase 2 vault stack. It describes the
components, the lifecycle data flow, and the trust boundaries between them. It is
reviewed as part of any PR that changes the vault interface.

> Status: the Soroban contract suite is not yet deployed to mainnet. Vaults are
> flag-gated in the frontend and SDK; see [What is not yet shipped](#what-is-not-yet-shipped)
> before integrating. For release history see [`RELEASING.md`](../../RELEASING.md); for
> local setup see [`README.md`](../../README.md) and [`CONTRIBUTING.md`](../../CONTRIBUTING.md).

## Components

```
                 ┌──────────────────────────────────────────────┐
                 │              Soroban contracts               │
                 │  vault · strategy plugin · settlement        │
                 └───────────────┬──────────────────────────────┘
                                 │ events / ledger state
                                 ▼
                 ┌──────────────────────────────────────────────┐
                 │           Indexer / backend                  │
                 │  (https://github.com/Zenith-options/backend) │
                 └───────────────┬──────────────────────────────┘
                                 │ persisted read models
                                 ▼
                 ┌──────────────────────────────────────────────┐
                 │                REST API                      │
                 │  /api/v1/vaults  (see docs/api/vaults-v1.   │
                 │                   openapi.yaml)              │
                 └───────────────┬──────────────────────────────┘
                                 │
                                 ▼
                 ┌──────────────────────────────────────────────┐
                 │          BFF proxy  (Next.js)                │
                 │  /api/bff/api/v1/vaults                      │
                 │  Attaches session bearer server-side;        │
                 │  see src/lib/bff/allowlist.ts                │
                 └───────────┬──────────────────────────────────┘
                             │
               ┌─────────────┴──────────────┐
               ▼                            ▼
  ┌────────────────────────┐   ┌────────────────────────┐
  │   Frontend (browser)   │   │  vault-sdk             │
  │  src/lib/api/vaults.ts │   │  packages/vault-sdk    │
  │  calls BFF via         │   │  external teams;       │
  │  bffFetch()            │   │  points baseUrl at BFF │
  └────────────────────────┘   └────────────────────────┘
```

- **Contracts** — the Soroban suite that holds vault state, runs strategies, and
  settles epochs. Authoritative source of truth for balances and events.
- **Indexer / backend** — consumes contract events and ledger state, builds read
  models, and exposes them over the REST API. Never authoritative for balances.
- **REST API** — read and write surface for the BFF and vault SDK. See the
  integrator guide for auth, pagination, and error taxonomy.
- **BFF proxy** — the Next.js backend-for-frontend that all browser requests
  pass through. It attaches the session bearer token server-side so the token
  never reaches the browser. Vault reads and writes both go via the BFF.
- **Frontend** — `src/lib/api/vaults.ts` calls the BFF using `bffFetch()` and
  maps REST responses into UI models.
- **vault-sdk** — `packages/vault-sdk` is a typed client for external teams.
  Browser apps point its `baseUrl` at the BFF prefix so the same session-cookie
  auth applies; server-side callers supply a bearer token through `getToken`.

## Data flow: deposit → epoch → settlement → withdrawal

1. **Deposit** — the browser calls `src/lib/api/vaults.ts` → `bffFetch()` → BFF
   proxy. The BFF builds an unsigned deposit transaction (amounts and NAV are
   computed server-side), returns the XDR to the client, and the client signs
   and submits it to the network. The contract mints shares and emits a deposit
   event; the indexer records the deposit against the current open epoch.
2. **Epoch** — an operator calls `advance_epoch` on the vault contract, which
   snapshots the deposit set and the strategy allocation. Deposits made after
   the advance belong to the next epoch.
3. **Settlement** — the operator closes the epoch; the strategy plugin reports its
   result, the contract computes the settlement, and emits settlement events. The
   indexer updates read models with the settled share price.
4. **Withdrawal** — the client requests a withdrawal through the BFF. If an epoch
   is active the request is queued; queued withdrawals are processed by a keeper
   at the next epoch boundary. The indexer reflects the settled withdrawal in the
   REST read models.

Each step is observable through contract events; the REST API and SDK surface the
indexed result, not the raw ledger.

## Trust boundaries

- **Contracts ↔ indexer** — the indexer trusts only on-chain events and ledger
  state. If the indexer is stale or down, balances on chain remain correct; the
  REST API may lag.
- **Indexer ↔ REST API** — the REST API is a projection of the indexer's read
  models. It is read-only for data; writes (deposit, withdraw) are routed through
  the BFF to the contract and must never be treated as a source of truth for
  balances until the corresponding event is indexed.
- **REST API ↔ BFF** — the BFF is the only component that holds the session
  bearer token. It forwards requests to the REST API after attaching the token
  server-side. The browser and vault-sdk never see the bearer; they rely on the
  httpOnly session cookie.
- **BFF ↔ frontend / vault-sdk** — clients trust the BFF response for display
  and reads only. Any state-changing action (deposit, withdraw) results in a
  signed Soroban transaction submitted to the network; the BFF builds the
  unsigned XDR. Clients must not assume the API reflects an action until the
  corresponding event is indexed.
- **Operators** — epoch advance, strategy roll, parameter changes, and emergency
  pause are privileged contract calls. See the operator guide for preconditions
  and expected observable effects.

## What is not yet shipped

- Mainnet deployment of the contract suite.
- Flag-gated vaults in the frontend and SDK — these are behind feature flags and
  must not be assumed available to integrators.

For the contract interface reference (entry points, arguments, return types, error
codes, events, storage entries, authorization, and upgrade mechanism), see the
contract reference generated from the checked-in contract spec. For security
invariants see [`docs/security/invariants.md`](../security/invariants.md).
