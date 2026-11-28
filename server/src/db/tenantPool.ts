import mongoose, { type Connection } from "mongoose";
import { tenantModels, type TenantModels } from "./tenantModels.js";

interface Entry {
  ready: Promise<{ conn: Connection; models: TenantModels }>;
  lastUsed: number;
}

/** Opens one connection per company on demand and closes idle ones. */
export class TenantPool {
  private entries = new Map<string, Entry>();
  private timer: NodeJS.Timeout;

  constructor(private uri: string, private idleMs = 5 * 60_000) {
    this.timer = setInterval(() => void this.closeIdle(), 60_000);
    this.timer.unref();
  }

  async get(dbName: string): Promise<TenantModels> {
    let entry = this.entries.get(dbName);
    if (!entry) {
      // Cache the promise so two requests at the same time share one connection.
      const ready = mongoose
        .createConnection(this.uri, { dbName, maxPoolSize: 5 })
        .asPromise()
        .then(async (conn) => {
          const models = tenantModels(conn);
          // Wait for the unique indexes before accepting any payment.
          await Promise.all([models.Invoice.init(), models.LedgerEntry.init()]);
          return { conn, models };
        });
      entry = { ready, lastUsed: Date.now() };
      this.entries.set(dbName, entry);
      ready.catch(() => this.entries.delete(dbName));
    }
    entry.lastUsed = Date.now();
    return (await entry.ready).models;
  }

  private async closeIdle(): Promise<void> {
    for (const [name, entry] of this.entries) {
      if (Date.now() - entry.lastUsed < this.idleMs) continue;
      this.entries.delete(name);
      await (await entry.ready).conn.close();
    }
  }

  async closeAll(): Promise<void> {
    clearInterval(this.timer);
    const all = [...this.entries.values()];
    this.entries.clear();
    await Promise.all(all.map(async (e) => (await e.ready).conn.close()));
  }
}
