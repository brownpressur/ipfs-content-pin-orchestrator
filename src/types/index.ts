/**
 * Core Type Definitions for ipfs-content-pin-orchestrator
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet, 2369 for Kite Mainnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export const EXECUTION_STATUSES = ["PENDING", "VERIFIED", "FAILED"] as const;

export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

export function isExecutionStatus(value: unknown): value is ExecutionStatus {
  return (
    typeof value === "string" &&
    (EXECUTION_STATUSES as readonly string[]).includes(value)
  );
}

export function isTerminalStatus(status: ExecutionStatus): boolean {
  return status === "VERIFIED" || status === "FAILED";
}

export interface ExecutionRecord {
  id: string;
  status: ExecutionStatus;
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

const KITE_TESTNET_CHAIN_ID = 2368;
const KITE_MAINNET_CHAIN_ID = 2369;

/**
 * Validates that a chain ID corresponds to a supported Kite network.
 */
export function isValidChainId(chainId: unknown): chainId is number {
  return (
    typeof chainId === "number" &&
    Number.isInteger(chainId) &&
    (chainId === KITE_TESTNET_CHAIN_ID || chainId === KITE_MAINNET_CHAIN_ID)
  );
}

/**
 * Validates that a timeout value is a positive, finite number of milliseconds.
 */
export function isValidTimeout(timeoutMs: unknown): timeoutMs is number {
  return (
    typeof timeoutMs === "number" &&
    Number.isFinite(timeoutMs) &&
    timeoutMs > 0
  );
}

/**
 * Validates that a settlement threshold is a positive bigint.
 */
export function isValidSettlementThreshold(
  threshold: unknown,
): threshold is bigint {
  return typeof threshold === "bigint" && threshold > BigInt(0);
}

/**
 * Boundary check for an x402 payment requirement before it is acted upon.
 * Rejects malformed addresses, empty nonces, non-positive amounts, and
 * already-expired requirements.
 */
export function isValidX402Requirement(
  requirement: unknown,
  now: number = Date.now(),
): requirement is X402PaymentRequirement {
  if (typeof requirement !== "object" || requirement === null) {
    return false;
  }

  const candidate = requirement as Partial<X402PaymentRequirement>;

  if (candidate.scheme !== "x402") {
    return false;
  }

  if (!isValidChainId(candidate.chainId)) {
    return false;
  }

  if (
    typeof candidate.payee !== "string" ||
    candidate.payee.trim().length === 0
  ) {
    return false;
  }

  if (
    typeof candidate.tokenAddress !== "string" ||
    candidate.tokenAddress.trim().length === 0
  ) {
    return false;
  }

  if (
    typeof candidate.nonce !== "string" ||
    candidate.nonce.trim().length === 0
  ) {
    return false;
  }

  if (typeof candidate.amount !== "bigint" || candidate.amount <= BigInt(0)) {
    return false;
  }

  if (
    typeof candidate.expiry !== "number" ||
    !Number.isFinite(candidate.expiry) ||
    candidate.expiry <= now
  ) {
    return false;
  }

  return true;
}
