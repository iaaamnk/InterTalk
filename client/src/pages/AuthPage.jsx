import { useState } from 'react';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import { BriefcaseBusiness, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  if (user) return <Navigate to="/" replace/>;
  function update(e) { setForm({ ...form, [e.target.name]: e.target.value }); }
  async function submit(e) {
    e.preventDefault(); setError('');
    try { await (isRegister ? register(form) : login({ email: form.email, password: form.password })); navigate('/'); }
    catch (err) { setError(err.response?.data?.message || 'Unable to connect. Check that the API server is running.'); }
  }
  return <main className="auth-shell">
    <section className="auth-visual"><div className="brand light"><span className="brand-mark"><BriefcaseBusiness size={20}/></span> trackly</div><div className="visual-copy"><span className="pill"><Sparkles size={13}/> YOUR CAREER, ORGANIZED</span><h1>Make every<br/><em>application</em><br/>count.</h1><p>One calm space to track opportunities, interviews, and the next step in your career.</p></div><div className="visual-footer">A little more clarity. A lot less chaos.</div><div className="orb orb-one"/><div className="orb orb-two"/></section>
    <section className="auth-panel"><div className="auth-form-wrap"><p className="eyebrow">{isRegister ? 'GET STARTED' : 'WELCOME BACK'}</p><h2>{isRegister ? 'Create your account' : 'Sign in to Trackly'}</h2><p className="muted">{isRegister ? 'Start keeping your opportunities in one place.' : 'Your application dashboard is waiting for you.'}</p>
      <form onSubmit={submit} className="auth-form">{isRegister && <label>Full name<input name="name" value={form.name} onChange={update} placeholder="Your name" required maxLength="80"/></label>}<label>Email address<input name="email" type="email" value={form.email} onChange={update} placeholder="you@example.com" required autoComplete="email"/></label><label>Password<input name="password" type="password" value={form.password} onChange={update} placeholder="At least 8 characters" required minLength="8" autoComplete={isRegister ? 'new-password' : 'current-password'}/></label>
      {error && <p className="form-error">{error}</p>}<button className="button primary full" disabled={loading}>{loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}<ArrowRight size={17}/></button></form>
      <p className="switch-auth">{isRegister ? 'Already have an account?' : 'New to Trackly?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link></p>
      <p className="auth-note">Your application data is private to your account.</p>
    </div></section>
  </main>;
}
