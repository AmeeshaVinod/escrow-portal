import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { login, register } from '../features/authSlice';

export default function Login() {
  const dispatch = useDispatch();
  const { status, error } = useSelector((s) => s.auth);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'CLIENT' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    if (mode === 'login') dispatch(login({ email: form.email, password: form.password }));
    else dispatch(register(form));
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h2>{mode === 'login' ? 'Login' : 'Register'}</h2>
      {mode === 'register' && (
        <>
          <input placeholder="Name" value={form.name} onChange={set('name')} />
          <select value={form.role} onChange={set('role')}>
            <option value="CLIENT">Client</option>
            <option value="VENDOR">Vendor</option>
          </select>
        </>
      )}
      <input placeholder="Email" value={form.email} onChange={set('email')} />
      <input placeholder="Password" type="password" value={form.password} onChange={set('password')} />
      {error && <div className="error">{error}</div>}
      <button disabled={status === 'loading'}>{mode === 'login' ? 'Login' : 'Create account'}</button>
      <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? 'Need an account?' : 'Have an account?'}
      </button>
      <p style={{ fontSize: 12 }}>Demo (after seeding): client1@demo.com / password123</p>
    </form>
  );
}