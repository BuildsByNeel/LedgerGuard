import { Router } from "express";

export const invoiceRoutes = Router();

invoiceRoutes.get("/", async (_req, res) => {
  const invoices = await res.locals.models.Invoice.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json(invoices);
});
