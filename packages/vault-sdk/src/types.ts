/**
 * Wire models for the Phase 2 vault REST contract.
 *
 * Mirrors the interfaces in `src/lib/api/vaults.ts`, which is the only
 * written description of the contract in this repository. Enum-like fields
 * accept any string so a newer backend that adds a strategy, phase, or
 * outcome does not break existing integrators.
 */

/** Known values plus any string a newer backend may send. */
export type KnownOrUnknown<T extends string> = T | (string & Record<never, never>);

export type VaultStrategy = KnownOrUnknown<"covered_call" | "cash_secured_put" | "iron_condor" | "wheel">;
export type RiskRating = KnownOrUnknown<"low" | "medium" | "high">;
export type EpochPhase = KnownOrUnknown<"deposit" | "active" | "settlement">;
export type EpochOutcome = KnownOrUnknown<"expired_worthless" | "exercised" | "active">;

/**
 * Summary shown on the vault listing.
 *
 * Optionality below mirrors the runtime checks in `validate.ts`, which is the
 * source of truth: every field here is required by the validator, so none is
 * marked optional even where the backend may omit it on the wire.
 */
export interface VaultSummary {
  readonly id: string;
  readonly name: string;
  readonly underlying: string;
  readonly strategy: VaultStrategy;
  /** Trailing 12-month APY estimate (0–1, e.g. 0.18 = 18%). */
  readonly apy: number;
  readonly apyMethodology: string;
  /** Total value locked in USD. */
  readonly tvl: number;
  /** Maximum TVL before the vault is full. */
  readonly capacity: number;
  readonly currentStrike: number;
  /** ISO date. */
  readonly currentExpiry: string;
  readonly riskRating: RiskRating;
  readonly description: string;
}

/** One historical epoch record. All fields are required by the validator. */
export interface EpochRecord {
  readonly epochNumber: number;
  /** ISO timestamp. */
  readonly depositStart: string;
  /** ISO timestamp. */
  readonly activeStart: string;
  /** ISO timestamp. */
  readonly settlementDate: string;
  readonly strike: number;
  readonly expiryDays: number;
  /** Per share, in USD. */
  readonly premiumCollected: number;
  readonly outcome: EpochOutcome;
  /** Epoch return; positive means profit for depositors. */
  readonly pnlPct: number;
}

/** The caller's position in a vault. All fields are required by the validator. */
export interface UserVaultPosition {
  readonly shares: number;
  /** Current USD value per share. */
  readonly shareValue: number;
  readonly totalValue: number;
  readonly accruedPremium: number;
  /** Shares queued for withdrawal at epoch end. */
  readonly pendingWithdrawal: number;
}

export interface FeeStructure {
  readonly managementPct: number;
  readonly performancePct: number;
}

/** Full detail for a single vault. All fields are required by the validator. */
export interface VaultDetail extends VaultSummary {
  readonly currentEpoch: number;
  readonly currentPhase: EpochPhase;
  /** ISO timestamp when the current phase ends. */
  readonly phaseEndsAt: string;
  /** Current NAV per share in USD. */
  readonly sharePrice: number;
  readonly totalShares: number;
  readonly feeStructure: FeeStructure;
  readonly payoffExplanation: string;
  readonly historicalEpochs: readonly EpochRecord[];
  readonly userPosition: UserVaultPosition | null;
}

/** Response to `POST /api/v1/vaults/{id}/deposit`. */
export interface DepositResult {
  readonly tx_id: string;
}

/** Response to `POST /api/v1/vaults/{id}/withdraw`. */
export interface WithdrawResult {
  readonly tx_id: string;
  /** True when the shares are queued for the next epoch end. */
  readonly queued: boolean;
}

/** Options accepted by the vault SDK client constructor. */
export interface VaultClientOptions {
  /**
   * Per-request timeout in milliseconds. Each request is aborted via
   * `AbortSignal.timeout` once this elapses, and the abort is surfaced as a
   * `VaultSdkError`. Defaults to `DEFAULT_VAULT_TIMEOUT_MS` (10_000 ms).
   */
  timeoutMs?: number;
}
