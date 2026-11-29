import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import type { Redis } from "ioredis";
import type { MasterModels } from "./db/master.js";
import type { TenantPool } from "./db/tenantPool.js";
import { gateway } from "./middleware/gateway.js";
import { analyticsRoutes } from "./routes/analytics.js";
import { authRoutes } from "./routes/auth.js";
import { invoiceRoutes } from "./routes/invoices.js";
import { ledgerRoutes } from "./routes/ledger.js";

interface Deps {
  privateKey: string;
  publicKey: string;
  clientOrigin: string;
  master: MasterModels;
  pool: TenantPool;
  redis: Redis;
  allowFailureSimulation: boolean;
}

export function createApp({ privateKey, publicKey, clientOrigin, master, pool, redis, allowFailureSimulation }: Deps) {
  const app = express();
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/auth", authRoutes(privateKey, master));
  const guard = gateway(publicKey, master, pool);
  app.use("/api/invoices", guard, invoiceRoutes(redis, allowFailureSimulation));
  app.use("/api/ledger", guard, ledgerRoutes);
  app.use("/api/analytics", guard, analyticsRoutes);

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  };
  app.use(onError);
  return app;
}
