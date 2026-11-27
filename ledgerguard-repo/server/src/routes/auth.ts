import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import type { MasterModels } from "../db/master.js";

export function authRoutes(privateKey: string, master: MasterModels): Router {
  const router = Router();

  router.post("/login", async (req, res) => {
    const body: unknown = req.body;
    const { email, password } = (body ?? {}) as { email?: unknown; password?: unknown };
    // Type checks also block query injection such as {"$ne": null}.
    if (typeof email !== "string" || typeof password !== "string") {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }
    const user = await master.User.findOne({ email: email.toLowerCase() }).lean();
    const tenant = user && (await master.Tenant.findOne({ slug: user.tenantSlug }).lean());
    if (!user || !tenant || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: "Wrong email or password" });
      return;
    }
    const token = jwt.sign({ tenant: tenant.slug }, privateKey, {
      algorithm: "RS256",
      expiresIn: "1h",
      issuer: "ledgerguard",
      subject: user.email,
    });
    res.json({ token, organisation: tenant.name });
  });

  return router;
}
