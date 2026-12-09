import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Menu() {
  const [pizzas, setPizzas] = useState([]);
  const [err, setErr] = useState('');
  const [added, setAdded] = useState(null);
  const { add } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/menu/pizzas').then((r) => setPizzas(r.data)).catch((e) => setErr(errMsg(e)));
  }, []);

  const addToCart = (p) => {
    if (!user) return navigate('/login');
    add({ type: 'ready', pizzaId: p._id, label: p.name, detail: p.ingredients.join(', '), price: p.price });
    setAdded(p._id);
    setTimeout(() => setAdded(null), 1200);
  };

  return (
    <>
      <section className="hero">
        <h1>Hot pizza, made your way.</h1>
        <p>Pick a house favourite or build your own from five bases, five sauces, five cheeses and a full topping list.</p>
      </section>
      {err && <p className="error center">{err}</p>}
      <div className="grid">
        {pizzas.map((p) => (
          <article className="card pizza" key={p._id}>
            <div className="emoji">{p.emoji}</div>
            <h3>{p.name} <span className={p.isVeg ? 'dot veg' : 'dot nonveg'} title={p.isVeg ? 'Veg' : 'Non-veg'} /></h3>
            <p className="muted">{p.description}</p>
            <p className="small">{p.ingredients.join(' · ')}</p>
            <div className="row">
              <strong>Rs. {p.price}</strong>
              <button className="btn" disabled={!p.available} onClick={() => addToCart(p)}>
                {!p.available ? 'Sold out' : added === p._id ? 'Added' : 'Add to cart'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
