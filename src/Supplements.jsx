import { useEffect, useState } from "react";
import { apiFetch } from "./api";

const pkr = (n) => "PKR " + Math.round(n ?? 0).toLocaleString("en-PK");
const today = () => new Date().toLocaleDateString("en-CA");
const thisMonth = () => today().slice(0, 7);

// ---------- Record a sale ----------
function SaleForm({ products, onSold }) {
  const offered = products.filter((p) => p.is_active);
  const [productId, setProductId] = useState("");
  const [scoops, setScoops] = useState(1);
  const [day, setDay] = useState(today());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const product = offered.find((p) => p.id === Number(productId));

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const sale = await apiFetch("/supplements/sales", {
        method: "POST",
        json: {
          product_id: Number(productId),
          scoops: Number(scoops),
          sale_date: day,
        },
      });
      onSold(sale);
      setScoops(1);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <h3>Record a sale</h3>
      <label>
        Product
        <select
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
        >
          <option value="">Choose a product...</option>
          {offered.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {pkr(p.price_per_scoop)} a scoop
            </option>
          ))}
        </select>
      </label>
      <label>
        Scoops
        <input
          type="number"
          min="1"
          value={scoops}
          onChange={(e) => setScoops(e.target.value)}
          required
        />
      </label>
      <label>
        Date
        <input
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
          required
        />
      </label>
      {product && (
        <p className="muted small summary">
          {scoops} × {pkr(product.price_per_scoop)} ={" "}
          <b>{pkr(scoops * product.price_per_scoop)}</b>
        </p>
      )}
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" disabled={busy || offered.length === 0}>
          {busy ? "Saving..." : "Save sale"}
        </button>
      </div>
    </form>
  );
}

// ---------- Products: add, change price, stop selling ----------
function Products({ products, setProducts, onMessage, onError }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  async function add(event) {
    event.preventDefault();
    try {
      const product = await apiFetch("/supplements/products", {
        method: "POST",
        json: { name, price_per_scoop: Number(price) },
      });
      setProducts([...products, product]);
      setName("");
      setPrice("");
      onMessage(`${product.name} added`);
    } catch (err) {
      onError(err.message);
    }
  }

  async function update(product, changes) {
    try {
      const updated = await apiFetch(`/supplements/products/${product.id}`, {
        method: "PUT",
        json: changes,
      });
      setProducts(products.map((p) => (p.id === updated.id ? updated : p)));
      onMessage(`${updated.name} saved`);
    } catch (err) {
      onError(err.message);
    }
  }

  function changePrice(product) {
    const answer = window.prompt(
      `New price per scoop for ${product.name} (PKR)`,
      product.price_per_scoop,
    );
    if (answer) update(product, { price_per_scoop: Number(answer) });
  }

  return (
    <div className="card">
      <h3>Products</h3>
      <form className="inline-form" onSubmit={add}>
        <input
          placeholder="New product, e.g. Creatine"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          type="number"
          min="1"
          placeholder="Price per scoop"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
        <button type="submit">+ Add</button>
      </form>
      {products.length > 0 && (
        <div className="table-wrap spaced">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th className="money">Price / scoop</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td className="money">{pkr(p.price_per_scoop)}</td>
                  <td>
                    <span className={`badge ${p.is_active ? "green" : "grey"}`}>
                      {p.is_active ? "Selling" : "Stopped"}
                    </span>
                  </td>
                  <td className="actions">
                    <button
                      className="secondary"
                      onClick={() => changePrice(p)}
                    >
                      Change price
                    </button>
                    <button
                      className="secondary"
                      onClick={() => update(p, { is_active: !p.is_active })}
                    >
                      {p.is_active ? "Stop selling" : "Sell again"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------- The Supplements page ----------
export default function Supplements() {
  const [products, setProducts] = useState([]);
  const [month, setMonth] = useState(thisMonth());
  const [sales, setSales] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/supplements/products")
      .then(setProducts)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    apiFetch(`/supplements/sales?month=${month}`)
      .then(setSales)
      .catch((err) => setError(err.message));
  }, [month]);

  const names = Object.fromEntries(products.map((p) => [p.id, p.name]));
  const total = sales.reduce((sum, s) => sum + s.total, 0);
  const scoops = sales.reduce((sum, s) => sum + s.scoops, 0);

  function showMessage(text) {
    setError("");
    setMessage(text);
  }

  async function removeSale(sale) {
    if (!window.confirm("Delete this sale?")) return;
    try {
      await apiFetch(`/supplements/sales/${sale.id}`, { method: "DELETE" });
      setSales(sales.filter((s) => s.id !== sale.id));
      showMessage("Sale deleted");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="page-head">
        <h2>Supplements</h2>
      </div>

      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}

      <SaleForm
        products={products}
        onSold={(sale) => {
          if (sale.sale_date.startsWith(month)) setSales([sale, ...sales]);
          showMessage(`Sale saved: ${pkr(sale.total)}`);
        }}
      />

      <div className="card">
        <div className="page-head">
          <h3>Sales</h3>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
        <p className="muted small">
          {sales.length} sales · {scoops} scoops · <b>{pkr(total)}</b>
        </p>
        {sales.length > 0 && (
          <div className="table-wrap spaced">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th className="money">Scoops</th>
                  <th className="money">Price</th>
                  <th className="money">Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td>{s.sale_date}</td>
                    <td>{names[s.product_id] ?? "?"}</td>
                    <td className="money">{s.scoops}</td>
                    <td className="money">{pkr(s.price_per_scoop)}</td>
                    <td className="money">{pkr(s.total)}</td>
                    <td className="actions">
                      <button
                        className="secondary"
                        onClick={() => removeSale(s)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Products
        products={products}
        setProducts={setProducts}
        onMessage={showMessage}
        onError={setError}
      />
    </>
  );
}