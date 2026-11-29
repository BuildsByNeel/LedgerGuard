import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { Redis } from "ioredis";
import jwt from "jsonwebtoken";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose, { type Connection } from "mongoose";
import { createApp } from "../src/app.js";
import { masterModels } from "../src/db/master.js";
import { DEMO_PASSWORD, seed } from "../src/db/seedData.js";
import { TenantPool } from "../src/db/tenantPool.js";

const keys = () =>
  generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

let mongo: MongoMemoryReplSet;
let conn: Connection;
let pool: TenantPool;
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;
let base: string;
let redis: Redis;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = mongo.getUri();
  conn = await mongoose.createConnection(uri, { dbName: "lg_master" }).asPromise();
  const master = masterModels(conn);
  pool = new TenantPool(uri);
  await seed(master, pool);
  redis = new Redis({ lazyConnect: true }); // these tests make no payments
  server = createApp({ ...keys(), clientOrigin: "*", master, pool, redis, allowFailureSimulation: false }).listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  server?.close();
  redis?.disconnect();
  await pool?.closeAll();
  await conn?.close();
  await mongo?.stop();
});

async function invoiceNumbers(email: string): Promise<string[]> {
  const login = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  const { token } = (await login.json()) as { token: string };
  const res = await fetch(`${base}/invoices`, { headers: { Authorization: `Bearer ${token}` } });
  return ((await res.json()) as { number: string }[]).map((i) => i.number).sort();
}

test("each company sees only its own invoices, even at the same time", async () => {
  const [a, b] = await Promise.all([invoiceNumbers("admin@companya.test"), invoiceNumbers("admin@companyb.test")]);
  const current = (list: string[]) => list.filter((n) => !n.includes("-H"));
  assert.deepEqual(current(a), ["A-001", "A-002", "A-003"]);
  assert.deepEqual(current(b), ["B-001", "B-002"]);
  assert.ok(a.every((n) => n.startsWith("A-")));
  assert.ok(b.every((n) => n.startsWith("B-")));
});

test("a token signed with another key is rejected", async () => {
  const forged = jwt.sign({ tenant: "company-a" }, keys().privateKey, { algorithm: "RS256", issuer: "ledgerguard" });
  const res = await fetch(`${base}/invoices`, { headers: { Authorization: `Bearer ${forged}` } });
  assert.equal(res.status, 401);
});

test("query injection in login is rejected", async () => {
  const res = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: { $ne: null }, password: "x" }),
  });
  assert.equal(res.status, 400);
});
