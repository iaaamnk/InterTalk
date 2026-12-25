import { createContext, useContext, useMemo, useState } from 'react';
import api from '../api';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('frigga_user')); } catch { return null; }
  });
  const [loading, setLoading] = useState(false);

  async function authenticate(mode, payload) {
    setLoading(true);
    try {
      const { data } = await api.post(`/auth/${mode}`, payload);
      localStorage.setItem('frigga_token', data.token);
      localStorage.setItem('frigga_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } finally { setLoading(false); }
  }
  function logout() {
    localStorage.removeItem('frigga_token');
    localStorage.removeItem('frigga_user');
    setUser(null);
  }
  const value = useMemo(() => ({ user, loading, login: p => authenticate('login', p), register: p => authenticate('register', p), logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }
