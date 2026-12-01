import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAnalytics, getInvoices, getLedger, payInvoice,
  type Analytics, type Invoice, type LedgerEntry, type Session,
} from "../api";
import { DailyChart, ResourceChart, YearChart } from "../components/Charts";
import { MONTHS, rupees } from "../format";

export function Dashboard({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState("");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [view, setView] = useState<"month" | "year">("month");
  const [tab, setTab] = useState<"invoices" | "ledger">("invoices");

  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);
  // One payment id per invoice, reused on retry until the payment succeeds.
  const eventIds = useRef(new Map<string, string>());

  const load = useCallback(async () => {
    try {
      const [inv, entries, stats] = await Promise.all([
        getInvoices(session.token),
        getLedger(session.token),
        getAnalytics(session.token),
      ]);
      setAnalytics(stats);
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

  const pending = (invoices ?? []).filter((i) => i.status === "pending");
  const pendingTotal = pending.reduce((sum, i) => sum + i.amountPaise, 0);
  // Pending invoices first, so the Pay buttons are easy to find.
  const rows = [...(invoices ?? [])].sort((a, b) => Number(a.status === "paid") - Number(b.status === "paid"));
  const used = analytics && analytics.monthlyLimitPaise > 0
    ? Math.round((analytics.monthTotalPaise / analytics.monthlyLimitPaise) * 100)
    : 0;
  const monthName = analytics ? `${MONTHS[analytics.month - 1]} ${analytics.year}` : "";

  return (
    <>
      <nav className="navbar topbar navbar-dark">
        <div className="container">
          <span className="navbar-brand brand"><span className="logo">LG</span> LedgerGuard</span>
          <div className="d-flex align-items-center gap-3">
            <span className="text-white">{session.organisation}</span>
            <button className="btn btn-outline-light btn-sm" onClick={onLogout}>Sign out</button>
          </div>
        </div>
      </nav>

      <main className="container py-4">
        {error && <div role="alert" className="alert alert-danger">{error}</div>}
        {!analytics && !error && <div className="text-center py-5"><div className="spinner-border text-primary" role="status" /></div>}
        {analytics && (
          <>
            <div className="row g-3 mb-4">
              <div className="col-sm-6 col-lg-3">
                <div className="panel kpi indigo h-100"><span>Billed in {monthName}</span><strong>{rupees(analytics.monthTotalPaise)}</strong></div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="panel kpi cyan h-100"><span>Billed in {analytics.year}</span><strong>{rupees(analytics.yearTotalPaise)}</strong></div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="panel kpi amber h-100"><span>Pending ({pending.length})</span><strong>{rupees(pendingTotal)}</strong></div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="panel h-100">
                  <span className="text-secondary">Monthly limit {rupees(analytics.monthlyLimitPaise)}</span>
                  <div className="fs-4 fw-bold">{used}% used</div>
                  <div className="progress" role="progressbar" aria-label="Monthly limit used" aria-valuenow={used} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`progress-bar ${used >= 90 ? "bg-danger" : used >= 70 ? "bg-warning" : "bg-success"}`} style={{ width: `${Math.min(used, 100)}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="btn-group mb-3" role="group" aria-label="Chart period">
              <button className={`btn ${view === "month" ? "btn-brand" : "btn-outline-secondary"}`} onClick={() => setView("month")}>This month</button>
              <button className={`btn ${view === "year" ? "btn-brand" : "btn-outline-secondary"}`} onClick={() => setView("year")}>This year</button>
            </div>

            <div className="row g-3 mb-4">
              {view === "month" ? (
                <>
                  <div className="col-lg-8">
                    <div className="panel h-100"><h2 className="h6 fw-bold">Daily billing, {monthName}</h2><DailyChart data={analytics} /></div>
                  </div>
                  <div className="col-lg-4">
                    <div className="panel h-100"><h2 className="h6 fw-bold">By resource, {monthName}</h2><ResourceChart data={analytics} /></div>
                  </div>
                </>
              ) : (
                <div className="col-12">
                  <div className="panel"><h2 className="h6 fw-bold">Month by month, {analytics.year}</h2><YearChart data={analytics} /></div>
                </div>
              )}
            </div>

            {notice && <div role="status" className={`alert ${notice.ok ? "alert-success" : "alert-danger"}`}>{notice.text}</div>}

            <div className="panel">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <ul className="nav nav-pills">
                  <li className="nav-item"><button className={`nav-link ${tab === "invoices" ? "active" : ""}`} onClick={() => setTab("invoices")}>Invoices</button></li>
                  <li className="nav-item"><button className={`nav-link ${tab === "ledger" ? "active" : ""}`} onClick={() => setTab("ledger")}>Ledger</button></li>
                </ul>
                {tab === "invoices" && (
                  <div className="form-check form-switch mb-0">
                    <input id="fail" className="form-check-input" type="checkbox" checked={simulateFailure} onChange={(e) => setSimulateFailure(e.target.checked)} />
                    <label htmlFor="fail" className="form-check-label">Simulate a payment failure (demo)</label>
                  </div>
                )}
              </div>

              <div className="table-responsive scroll">
                {tab === "invoices" ? (
                  <table className="table table-hover align-middle mb-0">
                    <thead><tr><th>Invoice</th><th>Description</th><th>Resource</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                      {rows.map((i) => (
                        <tr key={i.number}>
                          <td className="fw-semibold">{i.number}</td><td>{i.description}</td><td>{i.resource}</td><td>{rupees(i.amountPaise)}</td>
                          <td><span className={`badge ${i.status === "paid" ? "text-bg-success" : "text-bg-warning"}`}>{i.status}</span></td>
                          <td>
                            {i.status === "pending" && (
                              <button className="btn btn-brand btn-sm" disabled={paying !== null} onClick={() => void pay(i.number)}>
                                {paying === i.number ? "Paying…" : "Pay"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="table table-hover mb-0">
                    <thead><tr><th>Invoice</th><th>Amount</th><th>Paid on</th><th>Payment ID</th></tr></thead>
                    <tbody>
                      {ledger.map((e) => (
                        <tr key={e.eventId}>
                          <td className="fw-semibold">{e.invoiceNumber}</td><td>{rupees(e.amountPaise)}</td>
                          <td>{new Date(e.createdAt).toLocaleString("en-IN")}</td><td><code>{e.eventId.slice(0, 13)}</code></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
