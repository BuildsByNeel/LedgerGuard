export interface Session {
  token: string;
  organisation: string;
}

export interface Invoice {
  number: string;
  description: string;
  amountPaise: number;
  status: "paid" | "pending";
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
