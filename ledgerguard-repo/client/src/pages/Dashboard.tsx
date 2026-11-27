import { useEffect, useState } from "react";
import { getInvoices, type Invoice, type Session } from "../api";

const rupees = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);

export function Dashboard({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getInvoices(session.token)
      .then(setInvoices)
      .catch((err: Error) => setError(err.message));
  }, [session.token]);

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
          <table className="card">
            <thead>
              <tr><th>Invoice</th><th>Description</th><th>Amount</th><th>Status</th></tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.number}>
                  <td>{i.number}</td><td>{i.description}</td><td>{rupees(i.amountPaise)}</td><td>{i.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
