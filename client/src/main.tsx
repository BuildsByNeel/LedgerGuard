import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "./api";
import { Dashboard } from "./pages/Dashboard";
import { Login } from "./pages/Login";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles.css";

function App() {
  // The token stays in memory only, so refreshing the page signs the user out.
  const [session, setSession] = useState<Session | null>(null);
  return session ? (
    <Dashboard session={session} onLogout={() => setSession(null)} />
  ) : (
    <Login onLogin={setSession} />
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");
createRoot(root).render(<StrictMode><App /></StrictMode>);
