import { useEffect, useState } from "react";
import { apiFetch, logout } from "./api";
import Dashboard from "./Dashboard";
import Login from "./Login";
import "./App.css";


export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  // Ask the API who is logged in (if we have a token)
  async function loadUser() {
    if (!localStorage.getItem("token")) {
      setChecking(false);
      return;
    }
    try {
      setUser(await apiFetch("/auth/me"));
    } catch {
      logout();
    }
    setChecking(false);
  }

  useEffect(() => {
    loadUser();
  }, []);

  function handleLogout() {
    logout();
    setUser(null);
  }

  if (checking) return <p className="center muted">Loading...</p>;
  if (!user) return <Login onLoggedIn={loadUser} />;

  return (
    <div className="layout">
      <header className="topbar">
        <strong>Ripped Lions Admin</strong>
        <span>
          {user.full_name} ({user.role})
          <button className="link" onClick={handleLogout}>
            Log out
          </button>
        </span>
      </header>
      <main className="content">
        <Dashboard />
      </main>
    </div>
  );
}