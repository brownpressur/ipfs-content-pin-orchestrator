import assert from "assert";
import { IpfsContentPinOrchestrator } from "../src/core/engine";
import { X402PaymentHandler } from "../src/x402/client";
import { X402PaymentRequirement } from "../src/types";

/**
 * Executes the end-to-end test suite for the IPFS content pin orchestrator.
 *
 * The suite covers three phases:
 * 1. Operation processing without payment, asserting the operation is created
 *    in a `PENDING` state with a generated `op_` identifier.
 * 2. x402 receipt generation and verification, asserting the receipt is bound
 *    to the configured payer account and validates against its requirement.
 * 3. Verified operation processing, asserting a paid operation transitions to
 *    `VERIFIED` and is reflected in the engine statistics.
 */
function runTests() {
  console.log("Running test suite for ipfs-content-pin-orchestrator...");

  const config = {
    agentId: "test-agent-001",
    accountAddress: "0x1111111111111111111111111111111111111111",
    rpcEndpoint: "https://rpc-testnet.gokite.ai",
    settlementThreshold: 1000000n,
    timeoutMs: 5000,
  };

  const engine = new IpfsContentPinOrchestrator(config, "mock-private-key-12345");
  engine.initialize();

  // Test 1: Operation processing (unpaid operations start as PENDING)
  const op = engine.processOperation({ action: "test_inference", query: "kite-protocol" });
  assert.strictEqual(op.status, "PENDING");
  assert.ok(op.id.startsWith("op_"));

  // Test 2: x402 receipt generation & verification
  const handler = new X402PaymentHandler("test-key", config.accountAddress);
  const requirement: X402PaymentRequirement = {
    scheme: "x402",
    network: "kite-testnet",
    chainId: 2368,
    payee: "0x2222222222222222222222222222222222222222",
    amount: 500000n,
    tokenAddress: "0x0000000000000000000000000000000000000000",
    nonce: "nonce-9988",
    expiry: Date.now() + 60000,
  };

  const receipt = handler.generateReceipt(requirement);
  assert.strictEqual(receipt.payer, config.accountAddress);
  assert.ok(handler.verifyReceipt(receipt, requirement));

  // Test 3: Verified operation processing (a valid receipt promotes the operation to VERIFIED)
  const verifiedOp = engine.processOperation({ action: "paid_execution" }, receipt);
  assert.strictEqual(verifiedOp.status, "VERIFIED");

  // Statistics should account for both processed operations, one of which is verified.
  const stats = engine.getStats();
  assert.strictEqual(stats.totalRecords, 2);
  assert.strictEqual(stats.verifiedCount, 1);

  console.log("✅ All ipfs-content-pin-orchestrator test assertions passed successfully!");
}

runTests();
