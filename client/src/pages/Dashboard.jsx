import { useEffect, useMemo, useRef, useState } from 'react';
import { BriefcaseBusiness, Plus, Search, SlidersHorizontal, LogOut, ExternalLink, Pencil, Trash2, CalendarDays, LayoutDashboard, Sparkles } from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import ApplicationModal from '../components/ApplicationModal';
import AssistantModal from '../components/AssistantModal';

const filters = ['All', 'Applied', 'Interview', 'Offer', 'Rejected'];
export default function Dashboard() {
  const { user, logout } = useAuth();
  const [applications, setApplications] = useState([]);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [assistantApp, setAssistantApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const abortRef = useRef(null);

  async function load() {
    // Cancel any previous in-flight request so stale responses cannot overwrite newer results.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true); setError('');
    try {
      const { data } = await api.get('/applications', { params: { status: filter, search }, signal: controller.signal });
      setApplications(data.applications);
    } catch (err) {
      if (err.code === 'ERR_CANCELED') return;
      // Clear stale rows/counts so previous results are not mistaken for the failed query.
      setApplications([]);
      setError(err.response?.data?.message || 'Could not load applications.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => { clearTimeout(timer); abortRef.current?.abort(); };
  }, [filter, search]);
  const counts = useMemo(() => filters.slice(1).reduce((acc, status) => ({ ...acc, [status]: applications.filter(a => a.status === status).length }), {}), [applications]);
  const total = applications.length;
  async function save(form) {
    setSaving(true);
    try {
      if (modal?.application) await api.patch(`/applications/${modal.application._id}`, form);
      else await api.post('/applications', form);
      setModal(null); await load();
    } finally { setSaving(false); }
  }
  async function remove(id) {
    if (!window.confirm('Delete this application? This cannot be undone.')) return;
    setDeleteId(id);
    try { await api.delete(`/applications/${id}`); await load(); }
    catch (err) { setError(err.response?.data?.message || 'Could not delete this application.'); }
    finally { setDeleteId(null); }
  }
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';
  return <div className="dashboard-shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark"><BriefcaseBusiness size={19}/></span> trackly</div><div className="side-label">WORKSPACE</div><div className="side-link active"><LayoutDashboard size={17}/> Overview</div><div className="sidebar-bottom"><div className="avatar">{firstName[0]?.toUpperCase()}</div><div className="user-meta"><strong>{user?.name}</strong><span>{user?.email}</span></div><button className="icon-button logout" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button></div></aside>
    <main className="main-content"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Overview</div><button className="profile-chip" onClick={logout} title="Sign out" aria-label="Sign out"><span className="avatar small">{firstName[0]?.toUpperCase()}</span>{firstName}<LogOut size={14}/></button></header>
      <section className="page-intro"><div><p className="eyebrow">YOUR JOB SEARCH HQ</p><h1>Good day, {firstName} <span className="wave">✦</span></h1><p className="muted">Keep an eye on every opportunity and what comes next.</p></div><button className="button primary" onClick={() => setModal({})}><Plus size={18}/> Add application</button></section>
      <section className="stats-grid"><article className="stat-card"><div className="stat-top"><span>Total applications</span><span className="stat-icon"><BriefcaseBusiness size={17}/></span></div><strong>{total}</strong><small>In your tracker</small></article><article className="stat-card"><div className="stat-top"><span>Applied</span><span className="stat-dot blue-dot"/></div><strong>{counts.Applied || 0}</strong><small>Waiting to hear back</small></article><article className="stat-card"><div className="stat-top"><span>Interview</span><span className="stat-dot violet-dot"/></div><strong>{counts.Interview || 0}</strong><small>Moving forward</small></article><article className="stat-card"><div className="stat-top"><span>Offers</span><span className="stat-dot green-dot"/></div><strong>{counts.Offer || 0}</strong><small>Great news</small></article></section>
      <section className="applications-section"><div className="section-heading"><div><h2>Applications</h2><p className="muted">Your opportunities, all in one place.</p></div><span className="record-count">{applications.length} {applications.length === 1 ? 'record' : 'records'}</span></div>
        <div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search company or role…"/></div><div className="filter-wrap"><SlidersHorizontal size={16}/><select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by status">{filters.map(f => <option key={f}>{f}</option>)}</select></div></div>
        {loading ? <div className="empty-state"><div className="loader"/><p>Loading your applications…</p></div> : error ? <div className="empty-state"><div className="notice error-notice">{error}</div><button className="button secondary" onClick={load}>Retry</button></div> : applications.length === 0 ? <div className="empty-state"><div className="empty-icon"><BriefcaseBusiness size={24}/></div><h3>{search || filter !== 'All' ? 'No matching applications' : 'Your tracker starts here'}</h3><p>{search || filter !== 'All' ? 'Try another search or choose a different status.' : 'Add your first opportunity and keep your job search organized.'}</p>{!search && filter === 'All' && <button className="button primary" onClick={() => setModal({})}><Plus size={17}/> Add your first application</button>}</div> : <div className="table-wrap"><table><thead><tr><th>COMPANY / ROLE</th><th>STATUS</th><th>DATE APPLIED</th><th>NOTES</th><th className="actions-head">ACTIONS</th></tr></thead><tbody>{applications.map(app => <tr key={app._id}><td><div className="company-cell"><div className="company-logo">{app.company[0]?.toUpperCase()}</div><div><strong>{app.company}</strong><span>{app.role}</span></div></div></td><td><StatusBadge status={app.status}/></td><td><span className="date-cell"><CalendarDays size={14}/>{new Date(app.appliedDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span></td><td><span className="notes-cell" title={app.notes}>{app.notes || '—'}</span></td><td><div className="row-actions"><button className="icon-button sparkle-action" onClick={() => setAssistantApp(app)} title="AI Follow-up Assistant" aria-label={`Open AI assistant for ${app.company}`}><Sparkles size={15}/></button>{app.jobUrl && <a className="icon-button" href={app.jobUrl} target="_blank" rel="noreferrer" title="Open job posting"><ExternalLink size={15}/></a>}<button className="icon-button" onClick={() => setModal({ application: app })} title="Edit"><Pencil size={15}/></button><button className="icon-button danger-action" onClick={() => remove(app._id)} disabled={deleteId === app._id} title="Delete"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>}
      </section><footer className="footer-note">Built to make the job search feel a little more manageable.</footer>
    </main>
    {modal && <ApplicationModal initial={modal.application} onClose={() => setModal(null)} onSave={save} saving={saving}/>}
    {assistantApp && <AssistantModal application={assistantApp} onClose={() => setAssistantApp(null)}/>}
  </div>;
}
