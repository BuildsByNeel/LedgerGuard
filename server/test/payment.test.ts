import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { Redis } from "ioredis";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose, { type Connection } from "mongoose";
import { createApp } from "../src/app.js";
import { masterModels, type MasterModels } from "../src/db/master.js";
import { DEMO_PASSWORD, seed } from "../src/db/seedData.js";
import { TenantPool } from "../src/db/tenantPool.js";

let mongo: MongoMemoryReplSet;
let conn: Connection;
let master: MasterModels;
let pool: TenantPool;
let redis: Redis;
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;
let base: string;
let auth: string;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = mongo.getUri();
  conn = await mongoose.createConnection(uri, { dbName: "lg_master" }).asPromise();
  master = masterModels(conn);
  pool = new TenantPool(uri);
  redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: 1 });
  const keys = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  server = createApp({ ...keys, clientOrigin: "*", master, pool, redis, allowFailureSimulation: true }).listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});

beforeEach(async () => {
  await seed(master, pool);
  // Restore invoice states changed by the previous test.
  const { Invoice } = await pool.get("lg_company_a");
  await Invoice.updateMany({ number: { $in: ["A-002", "A-003"] } }, { status: "pending" });
  const login = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@companya.test", password: DEMO_PASSWORD }),
  });
  auth = `Bearer ${((await login.json()) as { token: string }).token}`;
});

after(async () => {
  server?.close();
  redis?.disconnect();
  await pool?.closeAll();
  await conn?.close();
  await mongo?.stop();
});

const pay = (invoice: string, eventId: string = randomUUID(), simulateFailure = false) =>
  fetch(`${base}/invoices/${invoice}/pay`, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json", "Idempotency-Key": eventId },
    body: JSON.stringify({ simulateFailure }),
  });

async function state(invoice: string) {
  const { Invoice, LedgerEntry } = await pool.get("lg_company_a");
  return {
    status: (await Invoice.findOne({ number: invoice }).lean())?.status,
    entries: await LedgerEntry.countDocuments({ invoiceNumber: invoice }),
  };
}

test("ten clicks at once charge only once", async () => {
  const eventId = randomUUID();
  const results = await Promise.all(Array.from({ length: 10 }, () => pay("A-002", eventId)));
  assert.ok(results.some((r) => r.status === 200));
  assert.ok(results.every((r) => r.status === 200 || r.status === 409));
  assert.deepEqual(await state("A-002"), { status: "paid", entries: 1 });
});

test("a failed payment is fully rolled back and can be retried", async () => {
  const eventId = randomUUID();
  assert.equal((await pay("A-003", eventId, true)).status, 502);
  assert.deepEqual(await state("A-003"), { status: "pending", entries: 0 });
  assert.equal((await pay("A-003", eventId)).status, 200);
  assert.deepEqual(await state("A-003"), { status: "paid", entries: 1 });
});

test("repeating a request does not charge again", async () => {
  const eventId = randomUUID();
  await pay("A-002", eventId);
  assert.deepEqual(await (await pay("A-002", eventId)).json(), { replayed: true });
  assert.equal((await pay("A-002")).status, 409);
  assert.equal((await state("A-002")).entries, 1);
});

test("a company cannot pay another company's invoice", async () => {
  assert.equal((await pay("B-002")).status, 404);
});
