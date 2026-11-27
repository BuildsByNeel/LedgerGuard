import mongoose from "mongoose";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { masterModels } from "./db/master.js";
import { TenantPool } from "./db/tenantPool.js";

const conn = await mongoose.createConnection(env.mongoUri, { dbName: "lg_master" }).asPromise();
const app = createApp({ ...env, master: masterModels(conn), pool: new TenantPool(env.mongoUri) });
app.listen(env.port, () => console.log(`API running on http://localhost:${env.port}`));
