import { createContext, useContext, useEffect, useState } from 'react';
import { api, setToken } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api.get('/auth/me').then(d => setUser(d.user)).catch(() => setToken(null)).finally(() => setReady(true));
  }, []);

  const done = d => { setToken(d.token); setUser(d.user); };
  const login = async (email, password) => done(await api.post('/auth/login', { email, password }));
  const register = async f => done(await api.post('/auth/register', f));
  const refreshUser = async () => { const d = await api.get('/auth/me'); setUser(d.user); };
  const logout = () => { setToken(null); setUser(null); };

  return <Ctx.Provider value={{ user, ready, login, register, refreshUser, logout }}>{children}</Ctx.Provider>;
}
