import { Router } from "express";

export const ledgerRoutes = Router();

ledgerRoutes.get("/", async (_req, res) => {
  const entries = await res.locals.models.LedgerEntry.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json(entries);
});
