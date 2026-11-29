import { Schema, type Connection } from "mongoose";

export const RESOURCES = ["API calls", "Storage", "Compute"] as const;
export type Resource = (typeof RESOURCES)[number];

export interface Invoice {
  resource: Resource;
  number: string;
  description: string;
  amountPaise: number; // money is stored as whole numbers to avoid rounding errors
  status: "paid" | "pending";
  createdAt: Date;
}

const invoiceSchema = new Schema<Invoice>({
  resource: { type: String, enum: RESOURCES, default: "API calls" },
  number: { type: String, required: true, unique: true },
  description: { type: String, required: true },
  amountPaise: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["paid", "pending"], default: "pending" },
  createdAt: { type: Date, default: Date.now, index: true },
});

export interface LedgerEntry {
  eventId: string; // sent by the client; the same click always has the same id
  invoiceNumber: string;
  amountPaise: number;
  createdAt: Date;
}

// The unique indexes are the final protection against double charging.
const ledgerSchema = new Schema<LedgerEntry>({
  eventId: { type: String, required: true, unique: true },
  invoiceNumber: { type: String, required: true, unique: true },
  amountPaise: { type: Number, required: true, min: 0 },
  createdAt: { type: Date, default: Date.now },
});

export function tenantModels(conn: Connection) {
  return {
    Invoice: conn.model<Invoice>("Invoice", invoiceSchema),
    LedgerEntry: conn.model<LedgerEntry>("LedgerEntry", ledgerSchema),
  };
}
export type TenantModels = ReturnType<typeof tenantModels>;
