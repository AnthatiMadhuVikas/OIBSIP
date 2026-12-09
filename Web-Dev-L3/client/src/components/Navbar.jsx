import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  return (
    <header className="nav">
      <Link to="/" className="brand">Pizza Palace</Link>
      <nav>
        {user?.role === 'admin' ? (
          <NavLink to="/admin">Dashboard</NavLink>
        ) : (
          <>
            <NavLink to="/" end>Menu</NavLink>
            <NavLink to="/build">Build your own</NavLink>
            {user && <NavLink to="/orders">My orders</NavLink>}
            <NavLink to="/cart">Cart{count > 0 && <span className="badge">{count}</span>}</NavLink>
          </>
        )}
        {user ? (
          <button className="link" onClick={() => { logout(); navigate('/'); }}>
            Log out ({user.name.split(' ')[0]})
          </button>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Sign up</NavLink>
            <NavLink to="/admin/login">Admin</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}
