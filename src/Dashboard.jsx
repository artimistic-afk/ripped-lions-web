import { useEffect, useState } from "react";
import { apiFetch } from "./api";

const pkr = (n) => "PKR " + Math.round(n ?? 0).toLocaleString("en-PK");

// The month before this one, like "2026-11"
function lastMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// "2026-11" -> "Nov 2026"
export function monthName(month) {
  const [year, mon] = month.split("-").map(Number);
  return new Date(year, mon - 1, 1).toLocaleString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function StatCard({ label, value, note }) {
  return (
    <div className="card stat">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
      {note && <small className="muted">{note}</small>}
    </div>
  );
}

export default function Dashboard() {
  const [dash, setDash] = useState(null);
  const [year, setYear] = useState(null);
  const [error, setError] = useState("");

  const [month, setMonth] = useState(lastMonth());
  const [insights, setInsights] = useState("");
  const [thinking, setThinking] = useState(false);

  useEffect(() => {
    const thisYear = new Date().getFullYear();
    Promise.all([
      apiFetch("/reports/dashboard"),
      apiFetch(`/reports/yearly?year=${thisYear}`),
    ])
      .then(([d, y]) => {
        setDash(d);
        setYear(y);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function askInsights() {
    setThinking(true);
    setInsights("");
    try {
      const data = await apiFetch(`/ai/insights?month=${month}`);
      setInsights(data.insights);
    } catch (err) {
      setInsights("Error: " + err.message);
    }
    setThinking(false);
  }

  if (error) return <p className="error">{error}</p>;
  if (!dash) return <p className="muted">Loading dashboard...</p>;

  const m = dash.this_month;
  const months = (year?.months ?? []).filter((row) => (row.income ?? 0) > 0);
  const biggest = Math.max(1, ...months.map((row) => row.income ?? 0));

  return (
    <>
      <h2>Dashboard</h2>

      <div className="grid">
        <StatCard label="Members" value={dash.members_total} />
        <StatCard label="Active" value={dash.active} />
        <StatCard label="Fees pending" value={dash.fees_pending} />
        <StatCard label="Due in last 7 days" value={dash.due_last_7_days} />
      </div>

      <h3>This month</h3>
      <div className="grid">
        <StatCard label="Income" value={pkr(m.income)} />
        <StatCard
          label="Cash"
          value={pkr(m.cash)}
          note={`Online: ${pkr(m.online)}`}
        />
        <StatCard label="Expenses" value={pkr(m.expenses)} />
        <StatCard label="Profit" value={pkr(m.profit)} />
      </div>

      {months.length > 0 && (
        <div className="card">
          <h3>Income by month ({year.year})</h3>
          {months.map((row) => (
            <div className="bar-row" key={row.month}>
              <span className="bar-label">{monthName(row.month)}</span>
              <div
                className="bar"
                style={{ width: `${(row.income / biggest) * 100}%` }}
              />
              <span className="bar-value">{pkr(row.income)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h3>✨ AI insights</h3>
        <div className="row">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <button onClick={askInsights} disabled={thinking}>
            {thinking ? "Thinking..." : "Explain this month"}
          </button>
        </div>
        {insights && (
          <pre className="ai-text">{insights.replaceAll("**", "")}</pre>
        )}
      </div>
    </>
  );
}