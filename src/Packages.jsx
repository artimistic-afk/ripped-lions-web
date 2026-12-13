import { useEffect, useState } from "react";
import { apiFetch } from "./api";

const pkr = (n) => "PKR " + Math.round(n ?? 0).toLocaleString("en-PK");

// ---------- Add-package form ----------
function AddPackageForm({ onAdded, onCancel }) {
  const [name, setName] = useState("");
  const [days, setDays] = useState(30);
  const [fee, setFee] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const pkg = await apiFetch("/packages", {
        method: "POST",
        json: { name, days: Number(days), default_fee: Number(fee) },
      });
      onAdded(pkg);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <h3>New package</h3>
      <label>
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Standard Monthly"
          required
          autoFocus
        />
      </label>
      <label>
        Days
        <select value={days} onChange={(e) => setDays(e.target.value)}>
          <option value={30}>30 (Monthly)</option>
          <option value={90}>90 (Quarterly)</option>
          <option value={180}>180 (Bi-Annual)</option>
          <option value={365}>365 (Yearly)</option>
        </select>
      </label>
      <label>
        Fee (PKR)
        <input
          type="number"
          min="1"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" disabled={busy}>
          {busy ? "Saving..." : "Save package"}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------- One row: view, edit the fee, or switch on/off ----------
function PackageRow({ pkg, onChanged, onError }) {
  const [editing, setEditing] = useState(false);
  const [fee, setFee] = useState(pkg.default_fee);

  async function save(changes) {
    try {
      const updated = await apiFetch(`/packages/${pkg.id}`, {
        method: "PUT",
        json: changes,
      });
      onChanged(updated);
      setEditing(false);
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <tr>
      <td>{pkg.name}</td>
      <td className="money">{pkg.days}</td>
      <td className="money">
        {editing ? (
          <input
            className="small-input"
            type="number"
            min="1"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        ) : (
          pkr(pkg.default_fee)
        )}
      </td>
      <td>
        <span className={`badge ${pkg.is_active ? "green" : "grey"}`}>
          {pkg.is_active ? "Offered" : "Retired"}
        </span>
      </td>
      <td className="actions">
        {editing ? (
          <>
            <button onClick={() => save({ default_fee: Number(fee) })}>
              Save
            </button>
            <button className="secondary" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button className="secondary" onClick={() => setEditing(true)}>
              Edit fee
            </button>
            <button
              className="secondary"
              onClick={() => save({ is_active: !pkg.is_active })}
            >
              {pkg.is_active ? "Retire" : "Offer again"}
            </button>
          </>
        )}
      </td>
    </tr>
  );
}

// ---------- The Packages page ----------
export default function Packages() {
  const [packages, setPackages] = useState([]);
  const [adding, setAdding] = useState(false);
  const [showRetired, setShowRetired] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/packages")
      .then(setPackages)
      .catch((err) => setError(err.message));
  }, []);

  function replace(updated) {
    setPackages(packages.map((p) => (p.id === updated.id ? updated : p)));
    setError("");
    setMessage(`${updated.name} saved`);
  }

  const shown = packages.filter((p) => showRetired || p.is_active);
  const retired = packages.length - packages.filter((p) => p.is_active).length;

  return (
    <>
      <div className="page-head">
        <h2>Packages</h2>
        {!adding && (
          <button onClick={() => setAdding(true)}>+ Add package</button>
        )}
      </div>

      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}

      {adding && (
        <AddPackageForm
          onAdded={(pkg) => {
            setPackages([...packages, pkg]);
            setAdding(false);
            setMessage(`${pkg.name} added`);
          }}
          onCancel={() => setAdding(false)}
        />
      )}

      <div className="card">
        <label className="check">
          <input
            type="checkbox"
            checked={showRetired}
            onChange={(e) => setShowRetired(e.target.checked)}
          />
          Show retired packages ({retired})
        </label>
        {shown.length === 0 ? (
          <p className="muted">
            No packages offered yet. Click <b>+ Add package</b> to add one.
          </p>
        ) : (
          <div className="table-wrap spaced">
            <table>
              <thead>
                <tr>
                  <th>Package</th>
                  <th className="money">Days</th>
                  <th className="money">Fee</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <PackageRow
                    key={p.id}
                    pkg={p}
                    onChanged={replace}
                    onError={setError}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}