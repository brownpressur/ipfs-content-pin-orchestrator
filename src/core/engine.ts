import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * IpfsContentPinOrchestrator
 * Decentralized Multi-Node IPFS Cluster Pinning & Integrity Verification
 *
 * Tracks submitted operations in memory, computing a SHA-256 digest of each
 * payload so that pinning results can later be verified against the original
 * content. Operations submitted with an `X402Receipt` are marked as
 * `VERIFIED`; otherwise they remain `PENDING` until a receipt is supplied.
 */
export class IpfsContentPinOrchestrator {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  /**
   * @param config - Agent configuration, including `agentId` and `accountAddress`.
   * @param privateKey - Private key used to construct the {@link X402PaymentHandler}.
   */
  constructor(config: AgentConfig, privateKey: string) {
    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  /**
   * Logs initialization details for this orchestrator instance on the Kite
   * Network (chainId: 2368). Safe to call multiple times.
   */
  public initialize(): void {
    console.log(`[IpfsContentPinOrchestrator] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

  /**
   * Registers a new operation, computes its SHA-256 payload digest, and stores
   * the resulting {@link ExecutionRecord}.
   *
   * @param payload - Non-null, non-array object describing the operation. It
   *   must be JSON-serializable.
   * @param receipt - Optional x402 receipt. When provided, the record is
   *   created with status `VERIFIED`; otherwise it starts as `PENDING`.
   * @returns The newly created execution record, including its generated id and
   *   payload digest.
   * @throws {TypeError} If `payload` is not a non-null plain object, or if it
   *   cannot be serialized to JSON.
   */
  public processOperation(payload: Record<string, unknown>, receipt?: X402Receipt): ExecutionRecord {
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
      throw new TypeError("processOperation: payload must be a non-null plain object");
    }

    const id = `op_${crypto.randomBytes(8).toString("hex")}`;
    const payloadStr = JSON.stringify(payload);
    if (payloadStr === undefined) {
      throw new TypeError("processOperation: payload could not be serialized");
    }
    const digest = crypto.createHash("sha256").update(payloadStr).digest("hex");

    const record: ExecutionRecord = {
      id,
      status: receipt ? "VERIFIED" : "PENDING",
      timestamp: Date.now(),
      payloadDigest: digest,
      receipt,
    };

    this.records.set(id, record);
    return record;
  }

  /**
   * Looks up a previously registered operation by its id.
   *
   * @param id - Operation identifier (e.g. `op_1a2b3c4d5e6f7a8b`).
   * @returns The matching record, or `undefined` if the id is invalid or unknown.
   */
  public getRecord(id: string): ExecutionRecord | undefined {
    if (typeof id !== "string" || id.length === 0) {
      return undefined;
    }
    return this.records.get(id);
  }

  /**
   * Aggregates counts across all tracked operations.
   *
   * @returns An object with `totalRecords` (all stored records) and
   *   `verifiedCount` (records whose status is `VERIFIED`).
   */
  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (rec.status === "VERIFIED") verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }
}
