import { useEffect, useState } from 'react';
import { Sparkles, X, Copy, Check, RefreshCw, AlertCircle } from 'lucide-react';
import api from '../api';
import StatusBadge from './StatusBadge';

const TASKS = [
  { id: 'follow-up-email', label: 'Follow-up email' },
  { id: 'thank-you-email', label: 'Thank-you email' },
  { id: 'interview-prep', label: 'Interview prep' },
  { id: 'next-steps', label: 'Next steps' }
];

const TONES = ['Professional', 'Warm', 'Concise'];

export default function AssistantModal({ application, onClose }) {
  const [task, setTask] = useState(() => (application.status === 'Interview' ? 'interview-prep' : 'follow-up-email'));
  const [tone, setTone] = useState('Professional');
  const [extraContext, setExtraContext] = useState('');
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [model, setModel] = useState('');
  const [generating, setGenerating] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    api.get('/assistant/status')
      .then(({ data }) => {
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setModel(data.model || '');
      })
      .catch(() => {
        if (!active) return;
        setConfigured(false);
        setError('Could not check assistant status. Make sure the API server is running.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function generate(e) {
    if (e) e.preventDefault();
    setGenerating(true);
    setError('');
    setCopied(false);
    try {
      const { data } = await api.post('/assistant/follow-up', {
        applicationId: application._id,
        task,
        tone,
        extraContext
      });
      setSuggestion(data.suggestion);
      if (data.model) setModel(data.model);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not generate a suggestion.');
    } finally {
      setGenerating(false);
    }
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(suggestion);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy automatically. Select the text and copy manually.');
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <section className="modal-card assistant-modal">
        <div className="modal-heading">
          <div>
            <p className="eyebrow assistant-eyebrow"><Sparkles size={12} /> GEMINI FOLLOW-UP ASSISTANT</p>
            <h2>{application.company}</h2>
            <div className="assistant-subtitle">
              <span>{application.role}</span>
              <StatusBadge status={application.status} />
            </div>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>

        {!statusLoading && !configured && (
          <div className="assistant-notice">
            <AlertCircle size={15} />
            <div>
              <strong>Gemini API key not configured</strong>
              <p>Add <code>GEMINI_API_KEY</code> to <code>server/.env</code> and restart the server to enable AI drafts.</p>
            </div>
          </div>
        )}

        <form onSubmit={generate} className="application-form">
          <div className="field-block">
            <span className="field-label">What do you need?</span>
            <div className="assistant-tasks">
              {TASKS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`task-chip ${task === item.id ? 'active' : ''}`}
                  onClick={() => setTask(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <label>
              Tone
              <select value={tone} onChange={e => setTone(e.target.value)}>
                {TONES.map(t => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>
              Model
              <input value={model || 'gemini-2.5-flash'} readOnly />
            </label>
          </div>

          <label>
            Extra context <span className="optional">(optional)</span>
            <textarea
              value={extraContext}
              onChange={e => setExtraContext(e.target.value)}
              rows="2"
              maxLength="500"
              placeholder="e.g. Spoke with the hiring manager last Tuesday about the backend team"
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="button secondary" onClick={onClose}>Close</button>
            <button className="button primary" disabled={generating || statusLoading || !configured}>
              {generating ? <><RefreshCw size={15} className="spin" /> Generating…</> : <><Sparkles size={15} /> {suggestion ? 'Regenerate' : 'Generate draft'}</>}
            </button>
          </div>
        </form>

        {suggestion && (
          <div className="assistant-output">
            <div className="assistant-output-head">
              <span>Suggested draft</span>
              <button type="button" className="button secondary copy-btn" onClick={copyDraft}>
                {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
              </button>
            </div>
            <pre>{suggestion}</pre>
          </div>
        )}
      </section>
    </div>
  );
}
