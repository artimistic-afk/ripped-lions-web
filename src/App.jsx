import { useEffect, useState } from "react";
import { apiFetch, logout } from "./api";
import AskAI from "./AskAI";
import Dashboard from "./Dashboard";
import Login from "./Login";
import Members from "./Members";
import Packages from "./Packages";
import Stats from "./Stats";
import Supplements from "./Supplements";
import "./App.css";

// The menu: [page key, icon, label]
const PAGES = [
  ["dashboard", "📊", "Dashboard"],
  ["members", "👥", "Members"],
  ["packages", "📦", "Packages"],
  ["supplements", "🥤", "Supplements"],
  ["stats", "📈", "Stats"],
];

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [page, setPage] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false); // small screens only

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

  function openPage(key) {
    setPage(key);
    setMenuOpen(false);
  }

  if (checking) return <p className="center muted">Loading...</p>;
  if (!user) return <Login onLoggedIn={loadUser} />;

  return (
    <div className="layout">
      <header className="topbar">
        <div className="brand">
          <button
            className="menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Menu"
          >
            ☰
          </button>
          <div className="logo">RL</div>
          <strong>Ripped Lions Admin</strong>
        </div>
        <div className="user-box">
          <span className="user-name">
            {user.full_name} <span className="role">{user.role}</span>
          </span>
          <button className="link" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </header>

      <div className="body">
        <nav className={`sidebar ${menuOpen ? "open" : ""}`}>
          {PAGES.map(([key, icon, label]) => (
            <button
              key={key}
              className={page === key ? "active" : ""}
              onClick={() => openPage(key)}
            >
              <span className="icon">{icon}</span>
              {label}
            </button>
          ))}
        </nav>

        <main className="content" key={page}>
          {page === "dashboard" && <Dashboard />}
          {page === "members" && <Members />}
          {page === "packages" && <Packages />}
          {page === "supplements" && <Supplements />}
          {page === "stats" && <Stats />}
        </main>
      </div>

      <AskAI />
    </div>
  );
}