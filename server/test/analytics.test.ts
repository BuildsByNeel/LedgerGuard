import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { Redis } from "ioredis";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose, { type Connection } from "mongoose";
import { createApp } from "../src/app.js";
import { masterModels } from "../src/db/master.js";
import { DEMO_PASSWORD, seed } from "../src/db/seedData.js";
import { TenantPool } from "../src/db/tenantPool.js";

interface Analytics {
  monthlyLimitPaise: number;
  monthTotalPaise: number;
  yearTotalPaise: number;
  months: { paidPaise: number; pendingPaise: number }[];
  resources: { totalPaise: number }[];
}

let mongo: MongoMemoryReplSet;
let conn: Connection;
let pool: TenantPool;
let redis: Redis;
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;
let base: string;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = mongo.getUri();
  conn = await mongoose.createConnection(uri, { dbName: "lg_master" }).asPromise();
  const master = masterModels(conn);
  pool = new TenantPool(uri);
  redis = new Redis({ lazyConnect: true }); // no payments here
  await seed(master, pool);
  const keys = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  server = createApp({ ...keys, clientOrigin: "*", master, pool, redis, allowFailureSimulation: false }).listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  server?.close();
  redis?.disconnect();
  await pool?.closeAll();
  await conn?.close();
  await mongo?.stop();
});

async function analytics(email: string): Promise<Analytics> {
  const login = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  const { token } = (await login.json()) as { token: string };
  const res = await fetch(`${base}/analytics`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  return (await res.json()) as Analytics;
}

test("analytics totals are correct and separate for each company", async () => {
  const a = await analytics("admin@companya.test");
  const b = await analytics("admin@companyb.test");
  assert.equal(a.monthTotalPaise, 250000);
  assert.equal(b.monthTotalPaise, 119000);
  assert.equal(a.monthlyLimitPaise, 400000);
  assert.equal(a.months.length, 12);
  assert.equal(a.months.reduce((s, m) => s + m.paidPaise + m.pendingPaise, 0), a.yearTotalPaise);
  assert.equal(a.resources.reduce((s, r) => s + r.totalPaise, 0), a.monthTotalPaise);
});

test("analytics needs a login", async () => {
  assert.equal((await fetch(`${base}/analytics`)).status, 401);
});
