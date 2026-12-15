import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';

const Eye = ({ off }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" /><circle cx="12" cy="12" r="3" />{off && <path d="M3 3l18 18" />}
  </svg>
);

export default function Auth() {
  const [sp, setSp] = useSearchParams();
  const up = sp.get('mode') === 'up';
  const [f, setF] = useState({ name: '', email: '', password: '', company: '', role: 'hr' });
  const [eye, setEye] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const { login, register } = useAuth();
  const nav = useNavigate();
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const mode = m => { setErr(''); setSp(m === 'up' ? { mode: 'up' } : {}); };

  const submit = async e => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try { up ? await register(f) : await login(f.email, f.password); nav('/dashboard'); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };

  const onFormKeyDown = e => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    const inputs = Array.from(e.currentTarget.querySelectorAll('input:not([type="hidden"]):not([disabled])'));
    const idx = inputs.indexOf(e.target);
    if (idx > -1 && idx < inputs.length - 1) {
      e.preventDefault();
      inputs[idx + 1].focus();
    }
  };

  return (
    <div className="au">
      <form className="af" onSubmit={submit} onKeyDown={onFormKeyDown} noValidate>
        <div className="seg">
          <button type="button" className={!up ? 'on' : ''} onClick={() => mode('in')}>Sign in</button>
          <button type="button" className={up ? 'on' : ''} onClick={() => mode('up')}>Create account</button>
        </div>
        <h2>{up ? 'Create your HireFlow account' : 'Welcome back'}</h2>
        <p className="mut">{up ? 'Select your account type to launch your workspace.' : 'Sign in to access your HireFlow workspace.'}</p>
        {up && (
          <>
            <div className="rc">
              <button type="button" className={f.role === 'hr' ? 'on' : ''} onClick={() => setF({ ...f, role: 'hr' })}>
                Recruiter / HR<small>Manage roles, screen CVs & team</small>
              </button>
              <button type="button" className={f.role === 'cand' ? 'on' : ''} onClick={() => setF({ ...f, role: 'cand' })}>
                Applicant<small>Explore roles & schedule interviews</small>
              </button>
            </div>
            <label className="fl">Full name<input value={f.name} onChange={set('name')} placeholder="Your full name" /></label>
            {f.role === 'hr' && (
              <label className="fl">Organization / Company<input value={f.company} onChange={set('company')} placeholder="Enter your company name" /></label>
            )}
          </>
        )}
        <label className="fl">Work or personal email<input type="email" value={f.email} onChange={set('email')} placeholder="you@company.com" /></label>
        <label className="fl">Password
          <span className="pw">
            <input type={eye ? 'text' : 'password'} value={f.password} onChange={set('password')} placeholder="Minimum 8 characters" />
            <button type="button" className="eye" aria-label={eye ? 'Hide password' : 'Show password'} onClick={() => setEye(!eye)}><Eye off={eye} /></button>
          </span>
        </label>
        {err && <div className="er">{err}</div>}
        <button type="submit" className="p big" disabled={busy}>{busy ? 'Please wait...' : up ? 'Create account' : 'Sign in'}</button>
        <p className="sw">
          {up ? 'Already have an account? ' : 'New to HireFlow? '}
          <button type="button" className="lk" onClick={() => mode(up ? 'in' : 'up')}>{up ? 'Sign in' : 'Create account'}</button>
        </p>
      </form>
    </div>
  );
}
