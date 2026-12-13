import { useEffect, useState } from "react";
import { apiFetch } from "./api";
import { monthName } from "./Dashboard";
import "./Stats.css";

const pkr = (n) => "PKR " + Math.round(n ?? 0).toLocaleString("en-PK");
const num = (n) => Math.round(n ?? 0).toLocaleString("en-PK");
const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

// Two series always keep the same colours: blue = first, orange = second
function Legend({ items }) {
  return (
    <div className="legend">
      {items.map(([label, colorClass]) => (
        <span key={label}>
          <i className={`swatch ${colorClass}`} /> {label}
        </span>
      ))}
    </div>
  );
}

// One horizontal bar per row: label | bar | value. One series, so no legend.
function BarList({ rows, max }) {
  const biggest = max ?? Math.max(1, ...rows.map((r) => r.value));
  return rows.map((r) => (
    <div className="bar-row" key={r.label} data-tip={r.tip ?? r.text}>
      <span className="bar-label">{r.label}</span>
      <div className="bar-track">
        <div
          className={`bar ${r.colorClass ?? ""}`}
          style={{ width: `${(r.value / biggest) * 100}%` }}
        />
      </div>
      <span className="bar-value">{r.text}</span>
    </div>
  ));
}

// Two values per row (e.g. income and expenses), drawn as two thin bars
function PairRows({ rows, first, second, format }) {
  const biggest = Math.max(1, ...rows.flatMap((r) => [r[first], r[second]]));
  return rows.map((r) => (
    <div
      className="pair-row"
      key={r.month}
      data-tip={`${monthName(r.month)}: ${format(r[first])} / ${format(r[second])}`}
    >
      <span className="bar-label">{monthName(r.month)}</span>
      <div className="pair-bars">
        <div
          className="bar s1"
          style={{ width: `${(r[first] / biggest) * 100}%` }}
        />
        <div
          className="bar s2"
          style={{ width: `${(r[second] / biggest) * 100}%` }}
        />
      </div>
      <span className="bar-value">
        {format(r[first])}
        <br />
        <span className="muted">{format(r[second])}</span>
      </span>
    </div>
  ));
}

// A bar split in two parts (e.g. cash | online) with both labelled
function SplitBar({ left, right }) {
  const total = left.value + right.value;
  const leftPct = percent(left.value, total);
  return (
    <>
      <div className="split-bar">
        <div className="s1" style={{ width: `${leftPct}%` }} />
        <div className="s2" style={{ width: `${100 - leftPct}%` }} />
      </div>
      <div className="split-labels">
        <span>
          <i className="swatch s1" /> {left.label}: <b>{left.text}</b> (
          {leftPct}%)
        </span>
        <span>
          <i className="swatch s2" /> {right.label}: <b>{right.text}</b> (
          {100 - leftPct}%)
        </span>
      </div>
    </>
  );
}

export default function Stats() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setData(null);
    setError("");
    apiFetch(`/reports/stats?year=${year}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [year]);

  const yearPicker = (
    <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
      {[thisYear, thisYear - 1].map((y) => (
        <option key={y}>{y}</option>
      ))}
    </select>
  );

  if (error) return <p className="error">{error}</p>;
  if (!data)
    return (
      <>
        <div className="page-head">
          <h2>Stats</h2>
          {yearPicker}
        </div>
        <p className="muted">Loading stats...</p>
      </>
    );

  const { money, members, packages, supplements, top } = data;
  const moneyMonths = money.months.filter((m) => m.income || m.expenses);
  const memberMonths = members.per_month.filter(
    (m) => m.paying_male + m.paying_female + m.new_male + m.new_female > 0,
  );
  const male = members.gender_totals.Male;
  const female = members.gender_totals.Female;
  const malePct = percent(male, male + female);
  const statusTotal = Object.values(members.status).reduce((a, b) => a + b, 0);
  const statusColor = {
    Active: "good",
    "Fees Pending": "warn",
    "Not Active": "off",
  };

  return (
    <div className="stats">
      <div className="page-head">
        <h2>Stats</h2>
        {yearPicker}
      </div>

      {/* ---------- Money ---------- */}
      <h3 className="section">💰 Money in {year}</h3>
      <div className="grid">
        <div className="card stat">
          <span className="muted">Income</span>
          <strong>{pkr(money.total_income)}</strong>
        </div>
        <div className="card stat">
          <span className="muted">Expenses</span>
          <strong>{pkr(money.total_expenses)}</strong>
        </div>
        <div className="card stat">
          <span className="muted">Profit</span>
          <strong>{pkr(money.total_profit)}</strong>
          <small className="muted">
            {percent(money.total_profit, money.total_income)}% of income kept
          </small>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3>Income and expenses by month</h3>
          <Legend
            items={[
              ["Income", "s1"],
              ["Expenses", "s2"],
            ]}
          />
          <PairRows
            rows={moneyMonths}
            first="income"
            second="expenses"
            format={pkr}
          />
        </div>

        <div>
          <div className="card">
            <h3>Membership fees: cash vs online</h3>
            <SplitBar
              left={{ label: "Cash", value: money.cash, text: pkr(money.cash) }}
              right={{
                label: "Online",
                value: money.online,
                text: pkr(money.online),
              }}
            />
          </div>
          <div className="card">
            <h3>Expenses by category</h3>
            <BarList
              rows={Object.entries(money.expenses_by_category).map(
                ([cat, amount]) => ({
                  label: cat,
                  value: amount,
                  text: pkr(amount),
                }),
              )}
            />
          </div>
        </div>
      </div>

      {/* ---------- Members ---------- */}
      <h3 className="section">👥 Members</h3>
      <div className="two-col">
        <div className="card">
          <h3>Male and female (all members)</h3>
          <div className="donut-row">
            <div
              className="donut"
              style={{
                background: `conic-gradient(var(--s1) 0 ${malePct}%, var(--s2) ${malePct}% 100%)`,
              }}
            >
              <span>
                {num(male + female)}
                <small>members</small>
              </span>
            </div>
            <div className="donut-legend">
              <p>
                <i className="swatch s1" /> Male: <b>{num(male)}</b> ({malePct}
                %)
              </p>
              <p>
                <i className="swatch s2" /> Female: <b>{num(female)}</b> (
                {100 - malePct}%)
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <h3>Membership status (today)</h3>
          <BarList
            max={statusTotal}
            rows={Object.entries(members.status).map(([status, count]) => ({
              label: status,
              value: count,
              text: `${num(count)} (${percent(count, statusTotal)}%)`,
              colorClass: statusColor[status],
            }))}
          />
        </div>
      </div>

      <div className="card">
        <h3>Members per month: male and female</h3>
        <Legend
          items={[
            ["Male", "s1"],
            ["Female", "s2"],
          ]}
        />
        <p className="muted small">
          Paying = paid for that month. New = joined that month.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Paying members</th>
                <th className="money">Male</th>
                <th className="money">Female</th>
                <th className="money">New male</th>
                <th className="money">New female</th>
              </tr>
            </thead>
            <tbody>
              {memberMonths.map((m) => {
                const paying = m.paying_male + m.paying_female;
                const most = Math.max(
                  1,
                  ...memberMonths.map((x) => x.paying_male + x.paying_female),
                );
                return (
                  <tr key={m.month}>
                    <td>{monthName(m.month)}</td>
                    <td className="stack-cell">
                      <div
                        className="stack"
                        style={{ width: `${(paying / most) * 100}%` }}
                        data-tip={`${num(m.paying_male)} male, ${num(m.paying_female)} female`}
                      >
                        <div className="s1" style={{ flex: m.paying_male }} />
                        <div className="s2" style={{ flex: m.paying_female }} />
                      </div>
                    </td>
                    <td className="money">{num(m.paying_male)}</td>
                    <td className="money">{num(m.paying_female)}</td>
                    <td className="money">{num(m.new_male)}</td>
                    <td className="money">{num(m.new_female)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ---------- Packages ---------- */}
      <h3 className="section">📦 Packages in {year}</h3>
      <div className="card">
        <h3>Receipts per package</h3>
        <BarList
          rows={packages.map((p) => ({
            label: p.package,
            value: p.receipts,
            text: `${num(p.receipts)} · ${pkr(p.income)}`,
          }))}
        />
      </div>
      {/* ---------- Supplements ---------- */}
      <h3 className="section">🥤 Supplements in {year}</h3>
      <div className="card">
        <h3>
          {pkr(supplements.total_income)} from {num(supplements.total_scoops)}{" "}
          scoops
        </h3>
        {supplements.products.length === 0 ? (
          <p className="muted">No supplement sales this year yet.</p>
        ) : (
          <BarList
            rows={supplements.products.map((p) => ({
              label: p.product,
              value: p.income,
              text: `${pkr(p.income)} · ${num(p.scoops)} scoops`,
            }))}
          />
        )}
      </div>

      {/* ---------- Top lists ---------- */}
      <h3 className="section">🏆 Top lists</h3>
      <div className="two-col">
        <div className="card">
          <h3>Most regular members</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Member</th>
                  <th className="money">Payments</th>
                </tr>
              </thead>
              <tbody>
                {top.most_regular.map((m, i) => (
                  <tr key={m.id}>
                    <td>{i + 1}</td>
                    <td>
                      {m.name} <span className="muted">{m.id}</span>
                    </td>
                    <td className="money">{m.payments}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3>Stopped paying in the last 30 days</h3>
          {top.recently_lapsed.length === 0 ? (
            <p className="muted">Nobody. 🎉</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Ended</th>
                    <th className="money">Days overdue</th>
                  </tr>
                </thead>
                <tbody>
                  {top.recently_lapsed.map((m) => (
                    <tr key={m.id}>
                      <td>
                        {m.name} <span className="muted">{m.id}</span>
                      </td>
                      <td>{m.ended_on}</td>
                      <td className="money">{m.days_overdue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}