import { Router } from "express";
import type { Redis } from "ioredis";
import { PaymentError, payInvoice } from "../services/payment.js";

export function invoiceRoutes(redis: Redis, allowFailureSimulation: boolean): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const invoices = await res.locals.models.Invoice.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json(invoices);
  });

  router.post("/:number/pay", async (req, res) => {
    const eventId = req.get("Idempotency-Key") ?? "";
    if (!/^[A-Za-z0-9-]{8,100}$/.test(eventId)) {
      res.status(400).json({ error: "A valid Idempotency-Key header is required" });
      return;
    }
    const body = req.body as { simulateFailure?: unknown } | undefined;
    try {
      const result = await payInvoice({
        models: res.locals.models,
        redis,
        tenant: res.locals.tenantSlug,
        invoiceNumber: String(req.params.number),
        eventId,
        simulateFailure: allowFailureSimulation && body?.simulateFailure === true,
      });
      res.json(result);
    } catch (err) {
      if (!(err instanceof PaymentError)) throw err;
      res.status(err.status).json({ error: err.message });
    }
  });

  return router;
}
