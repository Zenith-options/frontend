# Vault Contract Reference

> **Status:** Phase 2 reference. This document is the authoritative interface
> description for the Soroban vault contract suite. It is generated from the
> checked-in contract spec where possible; narrative sections are hand-written.
> If this document and the exported contract spec disagree, the spec wins and
> this document is a bug — open a PR.
>
> Related docs: [Architecture overview](./architecture.md) ·
> [Operator guide](./operator-guide.md) · [Integrator guide](./integrator-guide.md)

## Scope and status

This reference covers the vault contracts that are **shipped** in Phase 2.
Features that are flag-gated or not yet deployed are called out explicitly in
[Not yet shipped](#not-yet-shipped) so integrators are not misled.

## Contracts

| Contract | Purpose |
| --- | --- |
| `vault` | Core vault: deposits, withdrawals, share accounting, epoch lifecycle. |
| `strategy` | Strategy plugin interface implemented by each strategy contract. |
| `registry` | Strategy registry and parameter storage. |

## Entry points

All entry points are Soroban contract functions defined in
`contracts/vault/src/lib.rs`. Argument and return types use the Soroban SDK
`Val`/`Udt` conventions; amounts are `i128` in the asset's smallest unit
unless stated otherwise.

### `vault` — state-changing

| Function | Arguments | Returns | Auth |
| --- | --- | --- | --- |
| `initialize` | `roles: Roles`, `info: VaultInfo`, `fees: FeeConfig` | `()` | `roles.admin` |
| `pause` | `caller: Address` | `()` | pauser or admin |
| `unpause` | `caller: Address` | `()` | admin only |
| `admin_transfer` | `caller: Address`, `new_admin: Address` | `()` | current admin + new admin |
| `upgrade` | `caller: Address`, `wasm_hash: BytesN<32>` | `()` | admin only |
| `advance_epoch` | `caller: Address` | `epoch_id: u32` | operator (blocked while paused) |

### `vault` — read-only views

| Function | Arguments | Returns |
| --- | --- | --- |
| `get_info` | — | `VaultInfo` |
| `get_roles` | — | `Roles` |
| `get_fees` | — | `FeeConfig` |
| `get_epoch` | — | `u32` |
| `get_nav` | — | `Nav` |
| `is_paused` | — | `bool` |

### Strategy plugin interface (`contracts/vault/core/src/lib.rs`)

The `Strategy` trait is the shared interface every strategy module implements.
It is not a deployed Soroban contract; it is a Rust trait used at compile time
to compose strategy modules into the epoch engine.

| Method | Signature | Description |
| --- | --- | --- |
| `id` | `() -> &'static str` | Stable registry identifier. |
| `collateral` | `(inputs: &EpochInputs) -> Collateral` | Declares which asset the module posts as collateral. |
| `preview` | `(inputs, params) -> Intent` | Returns next epoch's orders without side effects. |
| `open` | `(inputs, params) -> Intent` | Opens fresh positions; defaults to `preview`. |
| `roll` | `(inputs, params) -> Intent` | Rolls at an epoch boundary per `params.roll_policy`. |
| `handle_assignment` | `(inputs, params, position) -> Intent` | Reacts to an in-the-money expiry. |
| `wind_down` | `(inputs) -> Intent` | Closes all open positions. |

## Error codes

Errors are returned as `Result::Err(VaultError)` and defined in
`contracts/vault-common/src/lib.rs`.

| Code | Name | Meaning |
| --- | --- | --- |
| 1 | `AlreadyInitialized` | `initialize` called more than once. |
| 2 | `NotInitialized` | Contract has not been initialized. |
| 3 | `Unauthorized` | Caller failed the required authorization check. |
| 4 | `Paused` | Operation blocked because the vault is paused. |
| 5 | `NotPaused` | `unpause` called when the vault is not currently paused. |
| 6 | `InvalidFee` | Fee configuration exceeds the `MAX_BPS` ceiling (10 000 bp). |

## Events

Events are emitted with topics `(Symbol, actor_address)` and a data payload.
Defined in `contracts/vault-common/src/lib.rs` as `VaultEvent`.

| Event | Topics | Data |
| --- | --- | --- |
| `initialize` | `("initialize", admin)` | `VaultInfo` |
| `pause` | `("pause", by)` | `()` |
| `unpause` | `("unpause", by)` | `()` |
| `admin_transfer` | `("admin_transfer", old_admin)` | `new_admin: Address` |
| `upgrade` | `("upgrade", by)` | `wasm_hash: BytesN<32>` |

## Storage entries

Storage keys are defined in the `DataKey` enum in `contracts/vault-common/src/lib.rs`.
All entries use instance storage.

| Key | Type | Description |
| --- | --- | --- |
| `Initialized` | `bool` (presence flag) | Set on first `initialize`; checked by `is_initialized`. |
| `Info` | `VaultInfo` | Vault id, underlying asset, and strategy type. Set once at init. |
| `Roles` | `Roles` | Admin, operator, and pauser addresses. Updated by `admin_transfer`. |
| `Fees` | `FeeConfig` | Management and performance fee rates in basis points. Set at init. |
| `Epoch` | `u32` | Current epoch counter. Incremented by `advance_epoch`. |
| `Nav` | `Nav` | Total assets and total shares. Updated on mints, burns, and settlements. |
| `Paused` | `bool` | Emergency pause flag. Toggled by `pause` / `unpause`. |

## Authorization

- **Admin-only:** `initialize` (admin from `roles`), `unpause`, `admin_transfer`, and `upgrade`. The admin `Address` must authorize.
- **Operator:** `advance_epoch` requires the operator `Address` to authorize and is blocked while the vault is paused.
- **Pauser or admin:** `pause` can be called by either the designated pauser or the admin.
- **Dual-sign:** `admin_transfer` requires both the current admin and the incoming `new_admin` to authorize, so the role cannot be transferred to an uncontrolled address.

## Upgrade mechanism

The vault is upgradeable via `upgrade(caller, wasm_hash)`. The caller must be
the admin and must authorize the call. On success the contract emits an
`upgrade` event carrying the new WASM hash, and the new WASM takes effect for
subsequent invocations. Storage layout is preserved across upgrades; any
migration must be performed by the new WASM on first call. See the
[operator guide](./operator-guide.md#upgrades) for the runbook.

## Not yet shipped

- **Flag-gated vaults:** multiple concurrent vaults behind a feature flag are
  not deployed. Only the single Phase 2 vault is live.
- **Cross-vault rebalancing:** not implemented.
- **On-chain parameter governance:** parameters are set by the admin via
  `registry.set_param`; there is no on-chain voting yet.

Integrators should treat anything in this section as unavailable and not build
against it.
