import { useCallback, useEffect, useRef, useState } from "react";
import { getInvoices, getLedger, payInvoice, type Invoice, type LedgerEntry, type Session } from "../api";

const rupees = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);

export function Dashboard({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState("");

  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);
  // One payment id per invoice, reused on retry until the payment succeeds.
  const eventIds = useRef(new Map<string, string>());

  const load = useCallback(async () => {
    try {
      const [inv, entries] = await Promise.all([getInvoices(session.token), getLedger(session.token)]);
      setInvoices(inv);
      setLedger(entries);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load data");
    }
  }, [session.token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function pay(number: string) {
    const eventId = eventIds.current.get(number) ?? crypto.randomUUID();
    eventIds.current.set(number, eventId);
    setPaying(number);
    setNotice(null);
    try {
      const { replayed } = await payInvoice(session.token, number, eventId, simulateFailure);
      eventIds.current.delete(number);
      setNotice({ ok: true, text: replayed ? `${number} was already processed. Not charged again.` : `${number} paid successfully.` });
    } catch (err) {
      setNotice({ ok: false, text: `${number}: ${err instanceof Error ? err.message : "Payment failed"}` });
    }
    await load(); // always show what the database really holds
    setPaying(null);
  }

  const total = (status: Invoice["status"]) =>
    (invoices ?? []).filter((i) => i.status === status).reduce((sum, i) => sum + i.amountPaise, 0);

  return (
    <main>
      <header>
        <h1>{session.organisation}</h1>
        <button onClick={onLogout}>Sign out</button>
      </header>
      {error && <p role="alert" className="error">{error}</p>}
      {!invoices && !error && <p>Loading…</p>}
      {invoices && (
        <>
          <section className="stats">
            <div className="card">Paid<strong>{rupees(total("paid"))}</strong></div>
            <div className="card">Pending<strong>{rupees(total("pending"))}</strong></div>
            <div className="card">Invoices<strong>{invoices.length}</strong></div>
          </section>
          {notice && (
            <p role="status" className={notice.ok ? "notice ok" : "notice fail"}>{notice.text}</p>
          )}
          <label className="check">
            <input type="checkbox" checked={simulateFailure} onChange={(e) => setSimulateFailure(e.target.checked)} />
            Simulate a payment failure (demo)
          </label>
          <table className="card">
            <thead>
              <tr><th>Invoice</th><th>Description</th><th>Amount</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.number}>
                  <td>{i.number}</td><td>{i.description}</td><td>{rupees(i.amountPaise)}</td><td>{i.status}</td>
                  <td>
                    {i.status === "pending" && (
                      <button disabled={paying !== null} onClick={() => void pay(i.number)}>
                        {paying === i.number ? "Paying…" : "Pay"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Ledger</h2>
          <table className="card">
            <thead>
              <tr><th>Invoice</th><th>Amount</th><th>Paid on</th><th>Payment ID</th></tr>
            </thead>
            <tbody>
              {ledger.map((e) => (
                <tr key={e.eventId}>
                  <td>{e.invoiceNumber}</td><td>{rupees(e.amountPaise)}</td>
                  <td>{new Date(e.createdAt).toLocaleString("en-IN")}</td><td>{e.eventId.slice(0, 13)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
