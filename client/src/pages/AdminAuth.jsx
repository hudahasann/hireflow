import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

const Eye = ({ off }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" /><circle cx="12" cy="12" r="3" />{off && <path d="M3 3l18 18" />}
  </svg>
);

export default function AdminAuth() {
  const [up, setUp] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '', company: '' });
  const [eye, setEye] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const { login, register, logout } = useAuth();
  const nav = useNavigate();
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const mode = isUp => { setErr(''); setUp(isUp); };

  const submit = async e => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const u = up
        ? await register({ ...f, role: 'super_admin', department: 'Executive & Governance' })
        : await login(f.email, f.password);
      if (u?.role !== 'super_admin') {
        logout();
        setErr('Access denied: This portal is restricted to Super Admin accounts.');
        setBusy(false);
        return;
      }
      nav('/dashboard');
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <div className="au">
      <form className="af" onSubmit={submit} noValidate>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span className="pill" style={{ background: 'var(--ac-soft)', borderColor: '#cde3dc', color: 'var(--ac)', fontWeight: 700, fontSize: 11, letterSpacing: '.04em' }}>
            GOVERNANCE PORTAL
          </span>
          <Link to="/login" className="lk" style={{ fontSize: 13 }}>Standard login &rarr;</Link>
        </div>

        <div className="seg">
          <button type="button" className={!up ? 'on' : ''} onClick={() => mode(false)}>Sign in</button>
          <button type="button" className={up ? 'on' : ''} onClick={() => mode(true)}>Register admin</button>
        </div>

        <h2>{up ? 'Create Super Admin account' : 'Super Admin sign in'}</h2>
        <p className="mut">
          {up
            ? 'Set up a top-level organization owner account with full security audit access.'
            : 'Sign in with your Super Admin credentials to manage governance and audit logs.'}
        </p>

        {up && (
          <>
            <label className="fl">Full name<input value={f.name} onChange={set('name')} placeholder="System Owner" /></label>
            <label className="fl">Organization / Company<input value={f.company} onChange={set('company')} placeholder="Enter your company name" /></label>
          </>
        )}

        <label className="fl">Admin email<input type="email" value={f.email} onChange={set('email')} placeholder="admin@company.com" /></label>
        <label className="fl">Password
          <span className="pw">
            <input type={eye ? 'text' : 'password'} value={f.password} onChange={set('password')} placeholder="Minimum 8 characters" />
            <button type="button" className="eye" aria-label={eye ? 'Hide password' : 'Show password'} onClick={() => setEye(!eye)}><Eye off={eye} /></button>
          </span>
        </label>

        {err && <div className="er">{err}</div>}
        <button type="submit" className="p big" disabled={busy}>{busy ? 'Please wait...' : up ? 'Create admin account' : 'Sign in'}</button>

        <p className="sw">
          {up ? 'Already have an admin account? ' : 'Need a Super Admin account? '}
          <button type="button" className="lk" onClick={() => mode(!up)}>{up ? 'Sign in' : 'Register admin'}</button>
        </p>
      </form>
    </div>
  );
}