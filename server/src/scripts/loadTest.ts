// Sends many requests that switch between two companies and checks for mixed data.
// Run the server and seed first.
import { DEMO_PASSWORD } from "../db/seedData.js";

const base = process.env.API_URL ?? "http://localhost:4000/api";
const TOTAL = 500;
const PARALLEL = 20;

async function token(email: string): Promise<string> {
  const res = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  if (!res.ok) throw new Error(`Login failed: ${res.status}`);
  return ((await res.json()) as { token: string }).token;
}

const tenants = [
  { prefix: "A-", token: await token("admin@companya.test") },
  { prefix: "B-", token: await token("admin@companyb.test") },
];

const times: number[] = [];
let errors = 0;
let mixed = 0;
let next = 0;

async function worker(): Promise<void> {
  while (next < TOTAL) {
    const tenant = tenants[next++ % 2];
    if (!tenant) continue;
    const start = performance.now();
    const res = await fetch(`${base}/invoices`, { headers: { Authorization: `Bearer ${tenant.token}` } });
    if (!res.ok) {
      errors++;
      continue;
    }
    const rows = (await res.json()) as { number: string }[];
    times.push(performance.now() - start);
    if (rows.some((r) => !r.number.startsWith(tenant.prefix))) mixed++;
  }
}

await Promise.all(Array.from({ length: PARALLEL }, worker));
times.sort((a, b) => a - b);
const at = (p: number) => `${(times[Math.floor((times.length - 1) * p)] ?? 0).toFixed(1)} ms`;
console.log({ requests: TOTAL, parallel: PARALLEL, errors, mixedData: mixed, median: at(0.5), p95: at(0.95) });
