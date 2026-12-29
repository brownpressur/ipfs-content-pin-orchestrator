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
