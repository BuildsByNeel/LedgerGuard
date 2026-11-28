import { Redis } from "ioredis";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { masterModels } from "./db/master.js";
import { TenantPool } from "./db/tenantPool.js";

const conn = await mongoose.createConnection(env.mongoUri, { dbName: "lg_master" }).asPromise();
// If Redis is down, payments fail quickly instead of running without a lock.
const redis = new Redis(env.redisUrl, { maxRetriesPerRequest: 1 });
redis.on("error", (err) => console.error("Redis:", err.message));
const app = createApp({ ...env, master: masterModels(conn), pool: new TenantPool(env.mongoUri), redis });
app.listen(env.port, () => console.log(`API running on http://localhost:${env.port}`));
