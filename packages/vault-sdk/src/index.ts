export { createVaultClient, VaultClient, DEFAULT_VAULT_TIMEOUT_MS } from "./client";
export type { VaultClientOptions, VaultTransport, VaultTransportRequest, VaultTransportResponse } from "./client";
export { VaultSdkError, isVaultSdkError, timeoutError } from "./errors";
export { assertAmountPrecision } from "./validate";
export type { VaultErrorKind, VaultErrorOptions } from "./errors";
export type {
  DepositResult,
  EpochOutcome,
  EpochPhase,
  EpochRecord,
  FeeStructure,
  KnownOrUnknown,
  RiskRating,
  UserVaultPosition,
  VaultDetail,
  VaultStrategy,
  VaultSummary,
  WithdrawResult,
} from "./types";