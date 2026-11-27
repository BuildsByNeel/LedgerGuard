import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import type { MasterModels } from "./db/master.js";
import type { TenantPool } from "./db/tenantPool.js";
import { gateway } from "./middleware/gateway.js";
import { authRoutes } from "./routes/auth.js";
import { invoiceRoutes } from "./routes/invoices.js";

interface Deps {
  privateKey: string;
  publicKey: string;
  clientOrigin: string;
  master: MasterModels;
  pool: TenantPool;
}

export function createApp({ privateKey, publicKey, clientOrigin, master, pool }: Deps) {
  const app = express();
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/auth", authRoutes(privateKey, master));
  app.use("/api/invoices", gateway(publicKey, master, pool), invoiceRoutes);

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  };
  app.use(onError);
  return app;
}
