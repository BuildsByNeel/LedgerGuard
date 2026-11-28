import type { Redis } from "ioredis";
import type { TenantModels } from "../db/tenantModels.js";
import { acquireLock } from "./lock.js";

export class PaymentError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

interface PaymentRequest {
  models: TenantModels;
  redis: Redis;
  tenant: string;
  invoiceNumber: string;
  eventId: string;
  simulateFailure: boolean;
}

export async function payInvoice(req: PaymentRequest): Promise<{ replayed: boolean }> {
  const { models, redis, tenant, invoiceNumber, eventId, simulateFailure } = req;
  const { Invoice, LedgerEntry } = models;

  // 1. Lock this invoice so two requests cannot work on it together.
  const release = await acquireLock(redis, `lg:lock:${tenant}:${invoiceNumber}`);
  if (!release) throw new PaymentError(409, "This payment is already being processed");

  try {
    // 2. Same event id seen before: report success again without charging.
    const earlier = await LedgerEntry.findOne({ eventId }).lean();
    if (earlier) {
      if (earlier.invoiceNumber !== invoiceNumber) {
        throw new PaymentError(409, "This payment id was used for another invoice");
      }
      return { replayed: true };
    }

    // 3. Both writes succeed together, or neither is saved.
    const session = await Invoice.db.startSession();
    try {
      await session.withTransaction(async () => {
        const invoice = await Invoice.findOneAndUpdate(
          { number: invoiceNumber, status: "pending" },
          { status: "paid" },
          { session },
        ).lean();
        if (!invoice) {
          const exists = await Invoice.exists({ number: invoiceNumber }).session(session);
          throw exists
            ? new PaymentError(409, "This invoice is already paid")
            : new PaymentError(404, "Invoice not found");
        }
        await LedgerEntry.create([{ eventId, invoiceNumber, amountPaise: invoice.amountPaise }], { session });
        if (simulateFailure) {
          throw new PaymentError(502, "Payment failed (simulated). All changes were rolled back");
        }
      });
    } finally {
      await session.endSession();
    }
    return { replayed: false };
  } finally {
    // The lock expires by itself, so a failed release must not hide the result.
    await release().catch((err: Error) => console.error("Lock release failed:", err.message));
  }
}
