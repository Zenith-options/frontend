// Address validation for the Vault SDK.
// The backend expects a 56-character G… address (Stellar ed25519 public key).
// An empty string or any non-conforming value is rejected here so callers
// never reach the network with an unusable recipient.

import { InvalidAddressError } from "./errors";

/** Stellar base32 alphabet used in StrKey encoding (SEP-23). */
const STELLAR_ADDRESS_RE = /^G[A-Z2-7]{55}$/;

const str: Check<string> = (v, p) => {
  if (typeof v === "string") return v;
  throw fail(p, "a string");
};

const nonEmptyStr: Check<string> = (v, p) => {
  const s = str(v, p);
  if (s.length === 0) throw fail(p, "a non-empty string");
  return s;
};

const num: Check<number> = (v, p) => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  throw fail(p, "a finite number");
};

const bool: Check<boolean> = (v, p) => {
  if (typeof v === "boolean") return v;
  throw fail(p, "a boolean");
};

function arr<T>(item: Check<T>): Check<T[]> {
  return (v, p) => {
    if (!Array.isArray(v)) throw fail(p, "an array");
    return v.map((entry, i) => item(entry, `${p}[${i}]`));
  };
}

/**
 * Throws {@link InvalidAddressError} when `address` is empty or is not a
 * well-formed 56-character G… Stellar address.
 *
 * The error type is intentionally kept stable so existing callers do not need
 * to change their `catch` branches.
 */
export function validateAddress(address: string): void {
  if (typeof address !== "string" || address.trim().length === 0) {
    throw new InvalidAddressError("");
  }

  const trimmed = address.trim();

  if (!STELLAR_ADDRESS_RE.test(trimmed)) {
    throw new InvalidAddressError(trimmed);
  }
}
const parseVaultSummaryShape = {
  id: str,
  name: str,
  underlying: str,
  strategy: str,
  apy: num,
  apyMethodology: str,
  tvl: num,
  capacity: num,
  currentStrike: num,
  currentExpiry: str,
  riskRating: str,
  description: str,
};

export const parseVaultSummary = obj<VaultSummary>(parseVaultSummaryShape);

const parseEpochRecord = obj<EpochRecord>({
  epochNumber: num,
  depositStart: str,
  activeStart: str,
  settlementDate: str,
  strike: num,
  expiryDays: num,
  premiumCollected: num,
  outcome: str,
  pnlPct: num,
});

const parseUserVaultPosition: Check<UserVaultPosition> = obj<UserVaultPosition>({
  shares: num,
  shareValue: num,
  totalValue: num,
  accruedPremium: num,
  pendingWithdrawal: num,
});

export const parseVaultDetail = obj<VaultDetail>({
  ...parseVaultSummaryShape,
  currentEpoch: num,
  currentPhase: str,
  phaseEndsAt: str,
  sharePrice: num,
  totalShares: num,
  feeStructure: obj<FeeStructure>({ managementPct: num, performancePct: num }),
  payoffExplanation: str,
  historicalEpochs: arr(parseEpochRecord),
  userPosition: nullable(parseUserVaultPosition),
});

export const parseVaultSummaries = arr(parseVaultSummary);

export const parseDepositResult = obj<DepositResult>({ tx_id: nonEmptyStr });

export const parseWithdrawResult = obj<WithdrawResult>({ tx_id: nonEmptyStr, queued: bool });
