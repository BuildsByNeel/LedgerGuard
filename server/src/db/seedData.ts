import bcrypt from "bcryptjs";
import type { MasterModels } from "./master.js";
import type { TenantPool } from "./tenantPool.js";

const companies = [
  { slug: "company-a", name: "Company A", dbName: "lg_company_a", email: "admin@companya.test", prefix: "A", amounts: [50000, 125000, 75000] },
  { slug: "company-b", name: "Company B", dbName: "lg_company_b", email: "admin@companyb.test", prefix: "B", amounts: [99000, 20000] },
];

export const DEMO_PASSWORD = "Demo@1234"; // demo accounts only

export async function seed(master: MasterModels, pool: TenantPool): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const { slug, name, dbName, email, prefix, amounts } of companies) {
    await master.Tenant.updateOne({ slug }, { slug, name, dbName }, { upsert: true });
    await master.User.updateOne({ email }, { email, passwordHash, tenantSlug: slug }, { upsert: true });
    const { Invoice, LedgerEntry } = await pool.get(dbName);
    await LedgerEntry.deleteMany({}); // seeding resets the demo
    for (const [i, amountPaise] of amounts.entries()) {
      const number = `${prefix}-00${i + 1}`;
      await Invoice.updateOne(
        { number },
        { number, description: `API usage, batch ${i + 1}`, amountPaise, status: i === 0 ? "paid" : "pending" },
        { upsert: true },
      );
    }
    await LedgerEntry.create({ eventId: `seed-${prefix}-001`, invoiceNumber: `${prefix}-001`, amountPaise: amounts[0] });
  }
}
