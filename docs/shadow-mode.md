# Shadow Mode

> **The `shadow_mode` configuration key has been removed.**
>
> Setting `shadow_mode` (or `shadowMode`) in your remote config JSON has no effect.
> The config loader does not read that key. Following older guidance that tells you to
> set it will leave shadow mode silently disabled with no error or warning.

## Background

Shadow mode was an early mechanism that let the backend process orders against a
parallel dataset without committing them to chain. It was controlled by a top-level key
in the remote flag config:

```jsonc
// ⛔ This key is no longer read — do not use it.
{
  "shadow_mode": true,  // ignored
  "flags": { ... }
}
```

The key was removed when the feature was superseded by the standard feature-flag system
described below.

## Current approach

Use the feature-flag system (`src/lib/flags/`) to gate any behaviour that was previously
controlled by shadow mode.

The config loader reads two top-level keys from the remote config JSON:

```jsonc
{
  "flags": {
    "soroban_execution": false   // set a flag on or off
  },
  "allowlists": {
    "soroban_execution": ["GABC...", "GDEF..."]   // per-wallet targeting
  }
}
```

Resolution order (highest to lowest priority):

1. Dev query override (`?flags=flag_name:1`) — disabled in production builds.
2. `NEXT_PUBLIC_FLAG_<NAME>` environment variable — baked in at build time.
3. Remote JSON config — fetched at runtime, revalidated every 60 s.
4. Registry default in `src/lib/flags/registry.ts`.

To replicate a "shadow" workflow (run a code path without exposing it to end users),
gate the new code behind a flag with `defaultValue: false` and enable it only for
allowlisted wallets or on a non-production network. See
[`feature-flag-rollout.md`](./feature-flag-rollout.md) for the full rollout procedure.

## Related

- [`feature-flag-rollout.md`](./feature-flag-rollout.md): rollout stages and kill switch
- [`src/lib/flags/registry.ts`](../src/lib/flags/registry.ts): all current flags
- [`src/lib/flags/fetchRemoteConfig.ts`](../src/lib/flags/fetchRemoteConfig.ts): config loader implementation
