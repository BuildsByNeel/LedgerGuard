import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import type { MasterModels } from "../db/master.js";
import type { TenantModels } from "../db/tenantModels.js";
import type { TenantPool } from "../db/tenantPool.js";

declare global {
  namespace Express {
    interface Locals {
      tenantSlug: string;
      models: TenantModels;
      monthlyLimitPaise: number;
    }
  }
}

/** Verifies the token, then attaches only that company's database to the request. */
export function gateway(publicKey: string, master: MasterModels, pool: TenantPool): RequestHandler {
  return async (req, res, next) => {
    const [scheme, token] = (req.headers.authorization ?? "").split(" ");
    if (scheme !== "Bearer" || !token) {
      res.status(401).json({ error: "Login required" });
      return;
    }

    let slug: string;
    try {
      const payload = jwt.verify(token, publicKey, { algorithms: ["RS256"], issuer: "ledgerguard" });
      if (typeof payload === "string" || typeof payload.tenant !== "string") throw new Error("bad payload");
      slug = payload.tenant;
    } catch {
      res.status(401).json({ error: "Invalid or expired token" });
      return;
    }

    // The company comes only from the signed token, never from the URL or body.
    const tenant = await master.Tenant.findOne({ slug }).lean();
    if (!tenant) {
      res.status(403).json({ error: "Unknown organisation" });
      return;
    }
    res.locals.tenantSlug = tenant.slug;
    res.locals.monthlyLimitPaise = tenant.monthlyLimitPaise ?? 0;
    res.locals.models = await pool.get(tenant.dbName);
    next();
  };
}
