import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const empty = { company: '', role: '', status: 'Applied', appliedDate: new Date().toISOString().slice(0, 10), jobUrl: '', notes: '' };
export default function ApplicationModal({ initial, onClose, onSave, saving }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  useEffect(() => {
    if (initial) setForm({ ...empty, ...initial, appliedDate: initial.appliedDate ? new Date(initial.appliedDate).toISOString().slice(0, 10) : empty.appliedDate });
  }, [initial]);
  function update(e) { setForm(current => ({ ...current, [e.target.name]: e.target.value })); }
  async function submit(e) {
    e.preventDefault(); setError('');
    if (!form.company.trim() || !form.role.trim()) return setError('Company and role are required.');
    try { await onSave(form); } catch (err) { setError(err.response?.data?.message || 'Could not save this application.'); }
  }
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="modal-card">
      <div className="modal-heading"><div><p className="eyebrow">APPLICATION DETAILS</p><h2>{initial ? 'Edit application' : 'Add an application'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
      <form onSubmit={submit} className="application-form">
        <label>Company name<input name="company" value={form.company} onChange={update} placeholder="e.g. Frigga Cloud" maxLength="120" required /></label>
        <label>Role / position<input name="role" value={form.role} onChange={update} placeholder="e.g. Software Engineering Intern" maxLength="120" required /></label>
        <div className="form-grid"><label>Status<select name="status" value={form.status} onChange={update}><option>Applied</option><option>Interview</option><option>Offer</option><option>Rejected</option></select></label><label>Date applied<input type="date" name="appliedDate" value={form.appliedDate} onChange={update}/></label></div>
        <label>Job posting URL <span className="optional">(optional)</span><input name="jobUrl" value={form.jobUrl} onChange={update} placeholder="https://..." /></label>
        <label>Notes <span className="optional">(optional)</span><textarea name="notes" value={form.notes} onChange={update} rows="3" placeholder="Recruiter details, next steps, etc." maxLength="2000"/></label>
        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save changes' : 'Add application'}</button></div>
      </form>
    </section>
  </div>;
}
