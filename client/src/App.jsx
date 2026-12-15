import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import { Logo } from './ui';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import AdminAuth from './pages/AdminAuth';
import HR from './pages/HR';
import Cand from './pages/Cand';
import Outbox from './pages/Outbox';

export default function App() {
  const { user, ready, logout } = useAuth();
  const { pathname } = useLocation();

  if (!ready) return null;
  const isStaff = ['super_admin', 'hr', 'recruiter', 'employee'].includes(user?.role);
  const wide = pathname === '/' || (pathname === '/login' || pathname === '/admin') || pathname.startsWith('/dashboard');
  const initials = user?.name?.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const roleLabel = user?.role === 'cand' ? 'APPLICANT' : user?.role?.replace('_', ' ').toUpperCase();

  return (
    <>
      <header>
        <Link className="logo" to="/" style={{ cursor: 'pointer' }}><Logo />HireFlow</Link>
        {pathname !== '/login' && (
          <nav>
            {user ? (
              <>
                <NavLink className={({ isActive }) => 'btn' + (isActive ? ' on' : '')} to="/dashboard">Workspace</NavLink>
                {['super_admin', 'hr', 'recruiter'].includes(user.role) && (
                  <NavLink className={({ isActive }) => 'btn' + (isActive ? ' on' : '')} to="/outbox">Email outbox</NavLink>
                )}
                {isStaff && user.company && (
                  <span className="pill" style={{ background: 'var(--ac-soft)', borderColor: '#cde3dc', color: 'var(--ac)', fontWeight: 700 }}>{user.company}</span>
                )}
                <span className="pill">{roleLabel}</span>
                {!isStaff && <span className="av" title={user.name}>{initials}</span>}
                <button onClick={logout}>Sign out</button>
              </>
            ) : (
              <>
                <Link className="btn" to="/login">Sign in</Link>
                <Link className="btn on" to="/login?mode=up">Get started</Link>
              </>
            )}
          </nav>
        )}
      </header>
      <main className={wide ? 'home' : ''}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Auth />} />`r`n          <Route path="/admin" element={user ? <Navigate to="/dashboard" /> : <AdminAuth />} />
          <Route path="/dashboard" element={!user ? <Navigate to="/login" /> : isStaff ? <HR /> : <Cand />} />
          <Route path="/outbox" element={['super_admin', 'hr', 'recruiter'].includes(user?.role) ? <Outbox /> : <Navigate to="/login" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  );
}
