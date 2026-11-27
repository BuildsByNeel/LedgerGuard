import { Schema, type Connection } from "mongoose";

export interface Invoice {
  number: string;
  description: string;
  amountPaise: number; // money is stored as whole numbers to avoid rounding errors
  status: "paid" | "pending";
  createdAt: Date;
}

const invoiceSchema = new Schema<Invoice>({
  number: { type: String, required: true, unique: true },
  description: { type: String, required: true },
  amountPaise: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["paid", "pending"], default: "pending" },
  createdAt: { type: Date, default: Date.now },
});

export function tenantModels(conn: Connection) {
  return { Invoice: conn.model<Invoice>("Invoice", invoiceSchema) };
}
export type TenantModels = ReturnType<typeof tenantModels>;
