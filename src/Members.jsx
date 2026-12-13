import { useEffect, useState } from "react";
import { apiFetch } from "./api";

const STATUS_COLORS = {
  Active: "green",
  "Fees Pending": "orange",
  "Not Active": "grey",
  "No payments yet": "grey",
};

const pkr = (n) => "PKR " + Math.round(n ?? 0).toLocaleString("en-PK");

const today = () => new Date().toLocaleDateString("en-CA"); // "2026-12-13"

// The date a package ends: start + its number of days (the API does the same)
function endDate(start, days) {
  const d = new Date(start + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

// ---------- Payment fields (used for a new member AND for a renewal) ----------
function PaymentFields({ packages, payment, setPayment, newMember }) {
  const offered = packages.filter((p) => p.is_active);
  const chosen = offered.find((p) => p.id === Number(payment.package_id));
  const set = (field) => (e) =>
    setPayment({
      ...payment,
      [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    });

  function choosePackage(e) {
    const pkg = offered.find((p) => p.id === Number(e.target.value));
    setPayment({
      ...payment,
      package_id: e.target.value,
      fee: pkg?.default_fee ?? "",
    });
  }

  return (
    <>
      <label>
        Package
        <select value={payment.package_id} onChange={choosePackage} required>
          <option value="">Choose a package...</option>
          {offered.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.days} days · {pkr(p.default_fee)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Fee paid (PKR)
        <input
          type="number"
          min="1"
          value={payment.fee}
          onChange={set("fee")}
          required
        />
      </label>
      <label>
        Start date
        <input
          type="date"
          value={payment.start_date}
          onChange={set("start_date")}
          required
        />
      </label>
      <label>
        Receipt no.
        <input
          type="number"
          min="1"
          value={payment.receipt_no}
          onChange={set("receipt_no")}
          required
        />
      </label>
      <label>
        Paid by
        <select value={payment.mode} onChange={set("mode")}>
          <option>Cash</option>
          <option>Online</option>
        </select>
      </label>
      <label>
        Status
        <select value={payment.status} onChange={set("status")}>
          <option>Paid</option>
          <option>Unpaid</option>
          <option>Pending</option>
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={payment.reg_fee_paid}
          onChange={set("reg_fee_paid")}
        />
        Registration fee paid (PKR 2,000)
        {newMember && " — new members usually pay it"}
      </label>
      {chosen && payment.start_date && (
        <p className="muted small summary">
          {chosen.name}: {payment.start_date} → ends{" "}
          <b>{endDate(payment.start_date, chosen.days)}</b>
        </p>
      )}
    </>
  );
}

// Empty payment fields, with a suggested receipt number from the API
async function newPayment(newMember, startDate = today()) {
  const { receipt_no } = await apiFetch("/payments/next-receipt");
  return {
    package_id: "",
    fee: "",
    start_date: startDate,
    receipt_no,
    mode: "Cash",
    status: "Paid",
    reg_fee_paid: newMember,
  };
}

// Send the payment to the API (numbers as numbers)
function savePayment(memberId, payment) {
  return apiFetch("/payments", {
    method: "POST",
    json: {
      ...payment,
      member_id: memberId,
      package_id: Number(payment.package_id),
      fee: Number(payment.fee),
      receipt_no: Number(payment.receipt_no),
    },
  });
}

// ---------- Record a payment for an existing member (renewal) ----------
function RecordPayment({ member, packages, paidUntil, onSaved, onCancel }) {
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // A renewal continues from the day the current membership ends (if later)
    const start = paidUntil && paidUntil > today() ? paidUntil : today();
    newPayment(false, start)
      .then(setPayment)
      .catch((err) => setError(err.message));
  }, [paidUntil]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await savePayment(member.id, payment);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  if (!payment) return <p className="muted">{error || "Loading..."}</p>;
  return (
    <form className="form-grid pay-form" onSubmit={handleSubmit}>
      <h3>Record a payment for {member.name}</h3>
      <PaymentFields
        packages={packages}
        payment={payment}
        setPayment={setPayment}
      />
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" disabled={busy}>
          {busy ? "Saving..." : "Save payment"}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------- Add-member form ----------
function AddMemberForm({ packages, onAdded, onCancel }) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState("Male");
  const [phone, setPhone] = useState("");
  const [payNow, setPayNow] = useState(true);
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    newPayment(true)
      .then(setPayment)
      .catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    let member;
    try {
      member = await apiFetch("/members", {
        method: "POST",
        json: { name, gender, phone: phone || null },
      });
    } catch (err) {
      setError(err.message); // the member was not saved
      setBusy(false);
      return;
    }
    let paymentError = "";
    if (payNow) {
      try {
        await savePayment(member.id, payment);
      } catch (err) {
        paymentError = err.message; // member saved, payment not
      }
    }
    setBusy(false);
    onAdded(member, payNow && !paymentError, paymentError);
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <h3>New member</h3>
      <label>
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
      </label>
      <label>
        Gender
        <select value={gender} onChange={(e) => setGender(e.target.value)}>
          <option>Male</option>
          <option>Female</option>
        </select>
      </label>
      <label>
        Phone (optional)
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0300-1234567"
        />
      </label>

      <label className="check wide">
        <input
          type="checkbox"
          checked={payNow}
          onChange={(e) => setPayNow(e.target.checked)}
        />
        Record the first payment now
      </label>
      {payNow && payment && (
        <PaymentFields
          packages={packages}
          payment={payment}
          setPayment={setPayment}
          newMember
        />
      )}

      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" disabled={busy || (payNow && !payment)}>
          {busy
            ? "Saving..."
            : payNow
              ? "Save member and payment"
              : "Save member"}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------- One member: status + payment history ----------
function MemberDetails({ member, packages, onClose }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [reload, setReload] = useState(0); // +1 = load the details again

  useEffect(() => {
    setInfo(null);
    setError("");
    apiFetch(`/payments/status/${member.id}`)
      .then(setInfo)
      .catch((err) => setError(err.message));
  }, [member.id, reload]);

  useEffect(() => setPaying(false), [member.id]);

  const names = Object.fromEntries(packages.map((p) => [p.id, p.name]));
  const packageName = (id) => (names[id] ?? "?").replace(" (estimated)", "");

  return (
    <div className="card details">
      <div className="details-head">
        <div>
          <h3>{member.name}</h3>
          <p className="muted">
            {member.id} · {member.gender} · joined {member.joined_on}
            {member.phone && ` · ${member.phone}`}
          </p>
        </div>
        <div className="row">
          {!paying && (
            <button onClick={() => setPaying(true)}>+ Record payment</button>
          )}
          <button className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      {paying && (
        <RecordPayment
          member={member}
          packages={packages}
          paidUntil={info?.current_period_ends}
          onCancel={() => setPaying(false)}
          onSaved={() => {
            setPaying(false);
            setReload(reload + 1);
          }}
        />
      )}

      {error && <p className="error">{error}</p>}
      {!info && !error && <p className="muted">Loading...</p>}

      {info && (
        <>
          <p className="status-line">
            <span className={`badge ${STATUS_COLORS[info.status] ?? "grey"}`}>
              {info.status}
            </span>
            {info.current_period_ends && (
              <span className="muted">
                {" "}
                · paid until {info.current_period_ends}
              </span>
            )}
          </p>

          {info.payments.length === 0 ? (
            <p className="muted">No payments yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Package</th>
                    <th className="money">Fee</th>
                    <th>Mode</th>
                  </tr>
                </thead>
                <tbody>
                  {info.payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.receipt_no}</td>
                      <td>{p.start_date}</td>
                      <td>{p.end_date}</td>
                      <td>{packageName(p.package_id)}</td>
                      <td className="money">{pkr(p.fee)}</td>
                      <td>{p.mode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------- The Members page ----------
export default function Members() {
  const [members, setMembers] = useState([]);
  const [packages, setPackages] = useState([]);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiFetch("/members"), apiFetch("/packages")])
      .then(([memberList, packageList]) => {
        setMembers(memberList);
        setPackages(packageList);
      })
      .catch((err) => setError(err.message));
  }, []);

  function handleAdded(member, paid, paymentError) {
    setMembers([...members, member]);
    setAdding(false);
    setSelected(member);
    setError(
      paymentError
        ? `Member saved, but the payment was not: ${paymentError}`
        : "",
    );
    setMessage(
      `${member.name} added as ${member.id}${paid ? " with a payment" : ""}`,
    );
  }

  // "M-616", "m616" and "616" all find M-616
  const simple = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const term = simple(search);
  const found = members
    .filter((m) => simple(m.name).includes(term) || simple(m.id).includes(term))
    .reverse(); // newest first
  const shown = found.slice(0, 50);

  return (
    <>
      <div className="page-head">
        <h2>Members</h2>
        {!adding && (
          <button onClick={() => setAdding(true)}>+ Add member</button>
        )}
      </div>

      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}

      {adding && (
        <AddMemberForm
          packages={packages}
          onAdded={handleAdded}
          onCancel={() => setAdding(false)}
        />
      )}

      {selected && (
        <MemberDetails
          member={selected}
          packages={packages}
          onClose={() => setSelected(null)}
        />
      )}

      <div className="card">
        <input
          className="search"
          placeholder="Search by name or ID, e.g. Hamza or M-105"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <p className="muted small count">
          Showing {shown.length} of {found.length} members
        </p>
        <div className="table-wrap">
          <table className="clickable">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Gender</th>
                <th>Joined</th>
                <th>Account</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => setSelected(m)}
                  className={selected?.id === m.id ? "selected" : ""}
                >
                  <td>{m.id}</td>
                  <td>{m.name}</td>
                  <td>{m.gender}</td>
                  <td>{m.joined_on}</td>
                  <td>
                    <span className={`badge ${m.is_active ? "green" : "grey"}`}>
                      {m.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}