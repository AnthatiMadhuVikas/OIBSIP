import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { Tracker } from './Orders';

const STATUSES = ['Order Received', 'In the Kitchen', 'Sent to Delivery', 'Delivered'];
const CATEGORIES = ['base', 'sauce', 'cheese', 'veggie', 'meat'];

export default function AdminDashboard() {
  const [tab, setTab] = useState('orders');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ category: 'veggie', name: '', price: 20, stock: 100, threshold: 20 });

  const load = useCallback(async () => {
    try {
      const [s, o, i] = await Promise.all([api.get('/admin/stats'), api.get('/admin/orders'), api.get('/admin/inventory')]);
      setStats(s.data); setOrders(o.data); setInventory(i.data);
    } catch (e) { setErr(errMsg(e)); }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const setStatus = async (id, status) => {
    try { await api.patch(`/admin/orders/${id}/status`, { status }); load(); } catch (e) { setErr(errMsg(e)); }
  };
  const updateItem = async (id, body) => {
    try { await api.put(`/admin/inventory/${id}`, body); load(); } catch (e) { setErr(errMsg(e)); }
  };
  const deleteItem = async (id) => {
    if (!window.confirm('Delete this ingredient?')) return;
    try { await api.delete(`/admin/inventory/${id}`); load(); } catch (e) { setErr(errMsg(e)); }
  };
  const addItem = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/inventory', form);
      setForm({ ...form, name: '' });
      load();
    } catch (e2) { setErr(errMsg(e2)); }
  };

  return (
    <div className="wide-page">
      <h2>Admin dashboard</h2>
      {err && <p className="error">{err}</p>}

      {stats && (
        <div className="stats">
          <div className="card"><small>Paid orders</small><strong>{stats.orders}</strong></div>
          <div className="card"><small>Revenue</small><strong>Rs. {stats.revenue}</strong></div>
          <div className="card"><small>Customers</small><strong>{stats.users}</strong></div>
          <div className={`card ${stats.lowStock.length ? 'alert' : ''}`}><small>Low stock items</small><strong>{stats.lowStock.length}</strong></div>
        </div>
      )}
      {stats?.lowStock.length > 0 && (
        <div className="banner">
          Running low: {stats.lowStock.map((i) => `${i.name} (${i.stock} left)`).join(', ')}. Restock in the Inventory tab.
        </div>
      )}

      <div className="tabs">
        <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>Orders</button>
        <button className={tab === 'inventory' ? 'active' : ''} onClick={() => setTab('inventory')}>Inventory</button>
      </div>

      {tab === 'orders' && (
        <>
          {!orders.length && <p className="muted">No paid orders yet.</p>}
          {orders.map((o) => (
            <div className="card order" key={o._id}>
              <div className="row">
                <strong>#{o._id.slice(-6).toUpperCase()} · {o.user?.name}</strong>
                <span className="muted">{new Date(o.createdAt).toLocaleString()}</span>
              </div>
              <Tracker status={o.status} />
              <ul>{o.items.map((i, n) => <li key={n}>{i.qty} x {i.name} <span className="small">({i.ingredients.join(', ')})</span></li>)}</ul>
              <p className="small">{o.address} · {o.phone}</p>
              <div className="row">
                <strong>Rs. {o.total}</strong>
                <label className="inline">Status
                  <select value={o.status} onChange={(e) => setStatus(o._id, e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'inventory' && (
        <>
          <form className="card add-form" onSubmit={addItem}>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input type="number" min="0" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: +e.target.value })} />
            <input type="number" min="0" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: +e.target.value })} />
            <input type="number" min="0" placeholder="Alert below" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: +e.target.value })} />
            <button className="btn">Add ingredient</button>
          </form>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Ingredient</th><th>Type</th><th>Price</th><th>Stock</th><th>Alert below</th><th /></tr></thead>
              <tbody>
                {inventory.map((i) => (
                  <tr key={i._id} className={i.stock < i.threshold ? 'low' : ''}>
                    <td>{i.name}</td>
                    <td>{i.category}</td>
                    <td>Rs. {i.price}</td>
                    <td><NumInput value={i.stock} onSave={(stock) => updateItem(i._id, { stock })} /></td>
                    <td><NumInput value={i.threshold} onSave={(threshold) => updateItem(i._id, { threshold })} /></td>
                    <td><button className="link" onClick={() => deleteItem(i._id)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function NumInput({ value, onSave }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <input
      className="num"
      type="number"
      min="0"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => Number(v) !== value && onSave(Number(v))}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}
