import mongoose from "mongoose";
import { env } from "../config/env.js";
import { masterModels } from "../db/master.js";
import { DEMO_PASSWORD, seed } from "../db/seedData.js";
import { TenantPool } from "../db/tenantPool.js";

const conn = await mongoose.createConnection(env.mongoUri, { dbName: "lg_master" }).asPromise();
const pool = new TenantPool(env.mongoUri);
await seed(masterModels(conn), pool);
await pool.closeAll();
await conn.close();
console.log(`Seeded. Log in as admin@companya.test or admin@companyb.test, password ${DEMO_PASSWORD}`);
