export interface Session {
  token: string;
  organisation: string;
}

export interface Invoice {
  number: string;
  description: string;
  amountPaise: number;
  status: "paid" | "pending";
  resource?: string;
}

export interface LedgerEntry {
  eventId: string;
  invoiceNumber: string;
  amountPaise: number;
  createdAt: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init);
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data as { error?: string } | null)?.error ?? "Server is not reachable");
  return data as T;
}

export const login = (email: string, password: string) =>
  request<Session>("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

export const getInvoices = (token: string) =>
  request<Invoice[]>("/invoices", { headers: { Authorization: `Bearer ${token}` } });

export const getLedger = (token: string) =>
  request<LedgerEntry[]>("/ledger", { headers: { Authorization: `Bearer ${token}` } });

export const payInvoice = (token: string, number: string, eventId: string, simulateFailure: boolean) =>
  request<{ replayed: boolean }>(`/invoices/${encodeURIComponent(number)}/pay`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Idempotency-Key": eventId,
    },
    body: JSON.stringify({ simulateFailure }),
  });

export interface Analytics {
  year: number;
  month: number;
  monthlyLimitPaise: number;
  monthTotalPaise: number;
  yearTotalPaise: number;
  months: { month: number; paidPaise: number; pendingPaise: number }[];
  days: { day: number; totalPaise: number }[];
  resources: { resource: string; totalPaise: number }[];
}

export const getAnalytics = (token: string) =>
  request<Analytics>("/analytics", { headers: { Authorization: `Bearer ${token}` } });
