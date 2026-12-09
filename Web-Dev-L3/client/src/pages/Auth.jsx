import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';

function Card({ title, children }) {
  return (
    <div className="card form-card">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function useForm(initial) {
  const [values, setValues] = useState(initial);
  const bind = (name) => ({
    value: values[name],
    onChange: (e) => setValues({ ...values, [name]: e.target.value }),
  });
  return [values, bind];
}

export function Register() {
  const [v, bind] = useForm({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const { data } = await api.post('/auth/register', v);
      setMsg(data.message);
    } catch (e2) { setErr(errMsg(e2)); }
  };

  if (msg) return <Card title="Check your inbox"><p>{msg}</p><Link to="/login">Go to log in</Link></Card>;
  return (
    <Card title="Create your account">
      <form onSubmit={submit}>
        <label>Name<input {...bind('name')} required /></label>
        <label>Email<input type="email" {...bind('email')} required /></label>
        <label>Password<input type="password" minLength={6} {...bind('password')} required /></label>
        {err && <p className="error">{err}</p>}
        <button className="btn">Sign up</button>
      </form>
      <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
    </Card>
  );
}

function LoginForm({ endpoint, title, after, extra }) {
  const [v, bind] = useForm({ email: '', password: '' });
  const [err, setErr] = useState('');
  const { saveSession } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const { data } = await api.post(endpoint, v);
      saveSession(data);
      navigate(after);
    } catch (e2) { setErr(errMsg(e2)); }
  };

  return (
    <Card title={title}>
      <form onSubmit={submit}>
        <label>Email<input type="email" {...bind('email')} required /></label>
        <label>Password<input type="password" {...bind('password')} required /></label>
        {err && <p className="error">{err}</p>}
        <button className="btn">Log in</button>
      </form>
      <p className="muted"><Link to="/forgot-password">Forgot password?</Link></p>
      {extra}
    </Card>
  );
}

export const Login = () => (
  <LoginForm endpoint="/auth/login" title="Welcome back" after="/"
    extra={<p className="muted">New here? <Link to="/register">Create an account</Link></p>} />
);
export const AdminLogin = () => (
  <LoginForm endpoint="/auth/admin-login" title="Admin log in" after="/admin" />
);

export function VerifyEmail() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });
  const called = useRef(false);

  useEffect(() => {
    if (called.current) return;
    called.current = true;
    api.post('/auth/verify-email', { token })
      .then(({ data }) => setState({ message: data.message }))
      .catch((e) => setState({ error: errMsg(e) }));
  }, [token]);

  return (
    <Card title="Email verification">
      {state.loading && <p>Verifying...</p>}
      {state.message && <p className="success">{state.message}</p>}
      {state.error && <p className="error">{state.error}</p>}
      <Link to="/login">Go to log in</Link>
    </Card>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMsg(data.message);
    } catch (e2) { setErr(errMsg(e2)); }
  };

  return (
    <Card title="Reset your password">
      {msg ? <p className="success">{msg}</p> : (
        <form onSubmit={submit}>
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          {err && <p className="error">{err}</p>}
          <button className="btn">Send reset link</button>
        </form>
      )}
    </Card>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const { data } = await api.post('/auth/reset-password', { token, password });
      setMsg(data.message);
    } catch (e2) { setErr(errMsg(e2)); }
  };

  return (
    <Card title="Choose a new password">
      {msg ? (
        <><p className="success">{msg}</p><Link to="/login">Log in</Link></>
      ) : (
        <form onSubmit={submit}>
          <label>New password<input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {err && <p className="error">{err}</p>}
          <button className="btn">Update password</button>
        </form>
      )}
    </Card>
  );
}
