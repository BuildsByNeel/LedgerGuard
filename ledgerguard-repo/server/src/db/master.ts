import { Schema, type Connection } from "mongoose";

export interface Tenant {
  slug: string;
  name: string;
  dbName: string;
}

export interface User {
  email: string;
  passwordHash: string;
  tenantSlug: string;
}

const tenantSchema = new Schema<Tenant>({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  dbName: { type: String, required: true, unique: true },
});

const userSchema = new Schema<User>({
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  tenantSlug: { type: String, required: true },
});

// The master database only knows who the users and companies are.
export function masterModels(conn: Connection) {
  return {
    Tenant: conn.model<Tenant>("Tenant", tenantSchema),
    User: conn.model<User>("User", userSchema),
  };
}
export type MasterModels = ReturnType<typeof masterModels>;
