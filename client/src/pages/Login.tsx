import { useState, type FormEvent } from "react";
import { login, type Session } from "../api";

const FEATURES = [
  ["Private by design", "Every company has its own database."],
  ["No double charging", "Repeated payment requests are blocked."],
  ["Clear spending", "See this month and this year at a glance."],
] as const;

export function Login({ onLogin }: { onLogin: (s: Session) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await login(email, password));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
      setBusy(false);
    }
  }

  function useDemo(address: string) {
    setEmail(address);
    setPassword("Demo@1234");
  }

  return (
    <div className="container-fluid">
      <div className="row min-vh-100">
        <section className="col-lg-7 hero d-flex flex-column justify-content-center p-4 p-lg-5 text-white">
          <div className="brand mb-4"><span className="logo">LG</span> LedgerGuard</div>
          <h1 className="display-5 fw-bold mb-3">Billing you can trust,<br />for every company.</h1>
          <p className="lead opacity-75 mb-4">Track usage, pay invoices and watch your spending in one secure place.</p>
          <div className="row g-3">
            {FEATURES.map(([title, text]) => (
              <div className="col-md-4" key={title}>
                <div className="glass h-100 p-3">
                  <h2 className="h6 fw-bold">{title}</h2>
                  <p className="small mb-0 opacity-75">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <main className="col-lg-5 d-flex align-items-center justify-content-center p-4">
          <form className="login-form w-100" onSubmit={submit}>
            <h2 className="fw-bold mb-1">Welcome back</h2>
            <p className="text-secondary mb-4">Sign in with your work account</p>
            <div className="form-floating mb-3">
              <input id="email" type="email" className="form-control" placeholder="name@company.com" autoComplete="username"
                value={email} onChange={(e) => setEmail(e.target.value)} required />
              <label htmlFor="email">Work email</label>
            </div>
            <div className="form-floating mb-2">
              <input id="password" type={show ? "text" : "password"} className="form-control" placeholder="Password"
                autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <label htmlFor="password">Password</label>
            </div>
            <div className="form-check mb-3">
              <input id="show" type="checkbox" className="form-check-input" checked={show} onChange={(e) => setShow(e.target.checked)} />
              <label htmlFor="show" className="form-check-label">Show password</label>
            </div>
            {error && <div role="alert" className="alert alert-danger py-2">{error}</div>}
            <button className="btn btn-brand btn-lg w-100" disabled={busy}>
              {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
              {busy ? "Signing in…" : "Sign in"}
            </button>
            {import.meta.env.DEV && (
              <div className="d-flex gap-2 mt-3">
                <button type="button" className="btn btn-outline-secondary btn-sm flex-fill" onClick={() => useDemo("admin@companya.test")}>Demo: Company A</button>
                <button type="button" className="btn btn-outline-secondary btn-sm flex-fill" onClick={() => useDemo("admin@companyb.test")}>Demo: Company B</button>
              </div>
            )}
          </form>
        </main>
      </div>
    </div>
  );
}
