import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const STEPS = [
  { key: 'base', title: 'Choose your base', multi: false },
  { key: 'sauce', title: 'Choose your sauce', multi: false },
  { key: 'cheese', title: 'Choose your cheese', multi: false },
  { key: 'toppings', title: 'Add toppings (optional)', multi: true },
];

export default function Builder() {
  const [ings, setIngs] = useState([]);
  const [step, setStep] = useState(0);
  const [pick, setPick] = useState({ base: null, sauce: null, cheese: null, toppings: [] });
  const [err, setErr] = useState('');
  const { add } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/menu/ingredients').then((r) => setIngs(r.data)).catch((e) => setErr(errMsg(e)));
  }, []);

  const byId = useMemo(() => new Map(ings.map((i) => [i._id, i])), [ings]);
  const options = (key) =>
    key === 'toppings' ? ings.filter((i) => ['veggie', 'meat'].includes(i.category)) : ings.filter((i) => i.category === key);

  const chosen = [pick.base, pick.sauce, pick.cheese, ...pick.toppings].filter(Boolean).map((id) => byId.get(id)).filter(Boolean);
  const price = chosen.reduce((s, i) => s + i.price, 0);
  const current = STEPS[step];
  const canNext = current.key === 'toppings' || pick[current.key];

  const choose = (item) => {
    if (item.stock <= 0) return;
    if (current.multi) {
      const has = pick.toppings.includes(item._id);
      setPick({ ...pick, toppings: has ? pick.toppings.filter((t) => t !== item._id) : [...pick.toppings, item._id] });
    } else {
      setPick({ ...pick, [current.key]: item._id });
    }
  };
  const isSelected = (item) => (current.multi ? pick.toppings.includes(item._id) : pick[current.key] === item._id);

  const addToCart = () => {
    if (!user) return navigate('/login');
    add({
      type: 'custom',
      label: 'Custom pizza',
      detail: chosen.map((i) => i.name).join(', '),
      price,
      base: pick.base, sauce: pick.sauce, cheese: pick.cheese, toppings: pick.toppings,
    });
    navigate('/cart');
  };

  return (
    <div className="builder">
      <div>
        <div className="steps">
          {STEPS.map((s, i) => (
            <button key={s.key} className={i === step ? 'active' : i < step ? 'done' : ''} onClick={() => i <= step && setStep(i)}>
              {i + 1}. {s.key[0].toUpperCase() + s.key.slice(1)}
            </button>
          ))}
        </div>
        <h2>{current.title}</h2>
        {err && <p className="error">{err}</p>}
        <div className="options">
          {options(current.key).map((o) => (
            <button key={o._id} disabled={o.stock <= 0} className={`option ${isSelected(o) ? 'selected' : ''}`} onClick={() => choose(o)}>
              <span>{o.name}</span>
              <small>{o.stock <= 0 ? 'Sold out' : `+ Rs. ${o.price}`}</small>
            </button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 20 }}>
          <button className="btn ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
          {step < STEPS.length - 1 ? (
            <button className="btn" disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button>
          ) : (
            <button className="btn" disabled={!(pick.base && pick.sauce && pick.cheese)} onClick={addToCart}>Add to cart</button>
          )}
        </div>
      </div>
      <aside className="card summary">
        <h3>Your pizza</h3>
        {chosen.length === 0 && <p className="muted">Pick a base to begin.</p>}
        <ul>{chosen.map((i) => <li key={i._id}>{i.name}<span>Rs. {i.price}</span></li>)}</ul>
        <div className="row total"><strong>Total</strong><strong>Rs. {price}</strong></div>
      </aside>
    </div>
  );
}
