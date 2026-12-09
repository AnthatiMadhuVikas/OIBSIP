import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';

const STATUSES = ['Order Received', 'In the Kitchen', 'Sent to Delivery', 'Delivered'];

export function Tracker({ status }) {
  const idx = STATUSES.indexOf(status);
  return (
    <ol className="tracker">
      {STATUSES.map((s, i) => (
        <li key={s} className={i <= idx ? 'on' : ''}>{s}</li>
      ))}
    </ol>
  );
}

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const load = () => api.get('/orders/mine').then((r) => setOrders(r.data)).catch((e) => setErr(errMsg(e)));
    load();
    const t = setInterval(load, 5000); // live status: refresh every 5 seconds
    return () => clearInterval(t);
  }, []);

  if (err) return <p className="error center">{err}</p>;
  if (!orders) return <p className="center">Loading...</p>;
  if (!orders.length) return <p className="center">No orders yet. Your first pizza is waiting on the menu.</p>;

  return (
    <div className="narrow">
      <h2>My orders</h2>
      {orders.map((o) => (
        <div className="card order" key={o._id}>
          <div className="row">
            <strong>#{o._id.slice(-6).toUpperCase()}</strong>
            <span className="muted">{new Date(o.createdAt).toLocaleString()}</span>
          </div>
          <Tracker status={o.status} />
          <ul>
            {o.items.map((i, n) => (
              <li key={n}>{i.qty} x {i.name} <span className="small">({i.ingredients.join(', ')})</span></li>
            ))}
          </ul>
          <div className="row"><span className="small">{o.address}</span><strong>Rs. {o.total}</strong></div>
        </div>
      ))}
    </div>
  );
}
