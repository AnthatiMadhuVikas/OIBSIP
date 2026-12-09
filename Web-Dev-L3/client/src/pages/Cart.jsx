import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load Razorpay'));
    document.body.appendChild(s);
  });
}

export default function Cart() {
  const { items, setQty, remove, clear, total } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const payload = items.map((i) =>
    i.type === 'ready'
      ? { type: 'ready', pizzaId: i.pizzaId, qty: i.qty }
      : { type: 'custom', base: i.base, sauce: i.sauce, cheese: i.cheese, toppings: i.toppings, qty: i.qty }
  );

  const finish = () => { clear(); navigate('/orders'); };

  const pay = async () => {
    setErr('');
    setBusy(true);
    try {
      const { data } = await api.post('/orders/checkout', { items: payload, address, phone });

      if (data.mock) {
        // No Razorpay keys configured: simulate a successful payment for demos.
        await api.post('/orders/verify', { orderId: data.orderId });
        return finish();
      }

      await loadRazorpay();
      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        order_id: data.razorpayOrderId,
        name: 'Pizza Palace',
        description: 'Pizza order',
        prefill: { name: user.name, email: user.email, contact: phone },
        theme: { color: '#c2410c' },
        handler: async (resp) => {
          try {
            await api.post('/orders/verify', { orderId: data.orderId, ...resp });
            finish();
          } catch (e) { setErr(errMsg(e)); setBusy(false); }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on('payment.failed', () => { setErr('Payment failed. Please try again.'); setBusy(false); });
      rzp.open();
    } catch (e) {
      setErr(errMsg(e));
      setBusy(false);
    }
  };

  if (!items.length) {
    return <div className="center"><h2>Your cart is empty</h2><p><Link to="/">Browse the menu</Link> or <Link to="/build">build your own</Link>.</p></div>;
  }

  return (
    <div className="cart">
      <section>
        <h2>Your cart</h2>
        {items.map((i) => (
          <div className="card cart-item" key={i.key}>
            <div>
              <h3>{i.label}</h3>
              <p className="small">{i.detail}</p>
            </div>
            <div className="qty">
              <button onClick={() => setQty(i.key, i.qty - 1)} aria-label="Decrease">-</button>
              <span>{i.qty}</span>
              <button onClick={() => setQty(i.key, i.qty + 1)} aria-label="Increase">+</button>
            </div>
            <strong>Rs. {i.price * i.qty}</strong>
            <button className="link" onClick={() => remove(i.key)}>Remove</button>
          </div>
        ))}
      </section>
      <aside className="card summary">
        <h3>Delivery details</h3>
        <label>Address<textarea rows={3} value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label>Phone<input inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} /></label>
        <div className="row total"><strong>Total</strong><strong>Rs. {total}</strong></div>
        {err && <p className="error">{err}</p>}
        <button className="btn wide" disabled={busy} onClick={pay}>{busy ? 'Processing...' : `Pay Rs. ${total}`}</button>
      </aside>
    </div>
  );
}
