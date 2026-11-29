import bcrypt from "bcryptjs";
import type { MasterModels } from "./master.js";
import { RESOURCES, type TenantModels } from "./tenantModels.js";
import type { TenantPool } from "./tenantPool.js";

const companies = [
  { slug: "company-a", name: "Company A", dbName: "lg_company_a", email: "admin@companya.test", prefix: "A", amounts: [50000, 125000, 75000], monthlyLimitPaise: 400000 },
  { slug: "company-b", name: "Company B", dbName: "lg_company_b", email: "admin@companyb.test", prefix: "B", amounts: [99000, 20000], monthlyLimitPaise: 200000 },
];

export const DEMO_PASSWORD = "Demo@1234"; // demo accounts only

const resourceAt = (i: number) => RESOURCES[i % RESOURCES.length] ?? "API calls";

/** Sample paid invoices for the earlier months of this year, so the charts have data. */
async function seedHistory({ Invoice, LedgerEntry }: TenantModels, prefix: string): Promise<void> {
  const now = new Date();
  for (let month = 0; month < now.getMonth(); month++) {
    for (let i = 0; i < 2; i++) {
      const number = `${prefix}-H${month + 1}-${i + 1}`;
      const amountPaise = 40000 + ((month * 3 + i * 5 + prefix.charCodeAt(0)) % 9) * 15000;
      const createdAt = new Date(Date.UTC(now.getFullYear(), month, 8 + i * 12, 6));
      await Invoice.updateOne(
        { number },
        { number, description: "Sample past usage", amountPaise, status: "paid", resource: resourceAt(month + i), createdAt },
        { upsert: true },
      );
      await LedgerEntry.create({ eventId: `seed-${number}`, invoiceNumber: number, amountPaise, createdAt });
    }
  }
}

export async function seed(master: MasterModels, pool: TenantPool): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const { slug, name, dbName, email, prefix, amounts, monthlyLimitPaise } of companies) {
    await master.Tenant.updateOne({ slug }, { slug, name, dbName, monthlyLimitPaise }, { upsert: true });
    await master.User.updateOne({ email }, { email, passwordHash, tenantSlug: slug }, { upsert: true });
    const { Invoice, LedgerEntry } = await pool.get(dbName);
    await LedgerEntry.deleteMany({}); // seeding resets the demo
    for (const [i, amountPaise] of amounts.entries()) {
      const number = `${prefix}-00${i + 1}`;
      await Invoice.updateOne(
        { number },
        { number, description: `API usage, batch ${i + 1}`, amountPaise, status: i === 0 ? "paid" : "pending", resource: resourceAt(i), createdAt: new Date() },
        { upsert: true },
      );
    }
    await LedgerEntry.create({ eventId: `seed-${prefix}-001`, invoiceNumber: `${prefix}-001`, amountPaise: amounts[0] });
    await seedHistory({ Invoice, LedgerEntry }, prefix);
  }
}
