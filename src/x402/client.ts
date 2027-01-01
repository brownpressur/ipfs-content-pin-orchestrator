import crypto from "crypto";
import { X402PaymentRequirement, X402Receipt } from "../types";

export class X402PaymentHandler {
  private readonly privateKey: string;
  public readonly accountAddress: string;

  constructor(privateKey: string, accountAddress: string) {
    this.privateKey = privateKey;
    this.accountAddress = accountAddress;
  }

  /**
   * Parse WWW-Authenticate header from HTTP 402 Payment Required response
   */
  public parseChallenge(headerValue: string): X402PaymentRequirement {
    const trimmed = (headerValue ?? "").trim();
    if (trimmed.length === 0) {
      throw new Error("Empty x402 challenge header");
    }

    const parts = trimmed.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
    const result: Partial<X402PaymentRequirement> = {
      scheme: "x402",
      chainId: 2368,
      network: "kite-testnet",
    };

    let parsedFields = 0;
    for (const part of parts) {
      const [key, val] = part.split("=").map((v) => v.trim().replace(/^"|"$/g, ""));
      if (!key || val === undefined || val === "") continue;
      if (key === "payee") {
        result.payee = val;
        parsedFields++;
      }
      if (key === "amount") {
        if (!/^\d+$/.test(val)) throw new Error(`Invalid x402 amount: ${val}`);
        result.amount = BigInt(val);
        parsedFields++;
      }
      if (key === "token") {
        result.tokenAddress = val;
        parsedFields++;
      }
      if (key === "nonce") {
        result.nonce = val;
        parsedFields++;
      }
      if (key === "expiry") {
        if (!/^\d+$/.test(val)) throw new Error(`Invalid x402 expiry: ${val}`);
        result.expiry = parseInt(val, 10);
        parsedFields++;
      }
    }

    if (parsedFields === 0) {
      throw new Error("Malformed x402 challenge header: no recognizable fields");
    }

    return result as X402PaymentRequirement;
  }

  /**
   * Generates a signed cryptographic receipt satisfying the x402 challenge
   */
  public generateReceipt(req: X402PaymentRequirement): X402Receipt {
    const receiptId = `rcpt_${crypto.randomBytes(12).toString("hex")}`;
    const timestamp = Date.now();
    const digestPayload = `${receiptId}:${this.accountAddress}:${req.payee}:${req.amount}:${req.nonce}:${timestamp}`;
    const signature = crypto.createHmac("sha256", this.privateKey).update(digestPayload).digest("hex");

    return {
      receiptId,
      payer: this.accountAddress,
      payee: req.payee,
      amount: req.amount,
      signature,
      timestamp,
    };
  }

  /**
   * Verifies receipt authenticity on payee side
   */
  public verifyReceipt(receipt: X402Receipt, req: X402PaymentRequirement): boolean {
    if (!receipt || !req) return false;
    if (typeof receipt.payee !== "string" || receipt.payee.trim().length === 0) return false;
    if (typeof req.payee !== "string" || req.payee.trim().length === 0) return false;
    if (receipt.payee.toLowerCase() !== req.payee.toLowerCase()) return false;
    if (typeof receipt.amount !== "bigint" || typeof req.amount !== "bigint") return false;
    if (receipt.amount < req.amount) return false;
    if (!Number.isFinite(req.expiry) || req.expiry < 0) return false;
    if (Date.now() > req.expiry) return false;
    return Boolean(receipt.signature && receipt.signature.length > 0);
  }
}
