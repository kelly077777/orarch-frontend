import { useState, useEffect } from 'react';

const CATEGORIES = ['Quality / Defect', 'Safety', 'Coordination', 'Design', 'Progress', 'Other'];
const PRIORITIES = [['URGENT', 'Urgent'], ['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']];

export default function NewObservationModal({ projectId, plans, companies, onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', description: '', category: CATEGORIES[0], priority: 'MEDIUM', location: '', responsibleCompany: '', deadline: '', documentId: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(function () {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return function () { window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  function set(key, value) {
    setForm(function (f) { return Object.assign({}, f, { [key]: value }); });
  }

  function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required.'); return; }
    if (!form.description.trim()) { setError('Description is required.'); return; }
    setError('');
    setSaving(true);
    const payload = {
      projectId: projectId,
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      priority: form.priority,
      location: form.location.trim() || null,
      responsibleCompany: form.responsibleCompany.trim() || null,
      deadline: form.deadline || null,
      status: 'OPEN',
    };
    if (form.documentId) payload.documentId = form.documentId;
    let token = '';
    try { token = localStorage.getItem('orarch_token') || ''; } catch (err) {}
    fetch(process.env.NEXT_PUBLIC_API_URL + '/observations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(payload),
    })
      .then(function (r) { if (!r.ok) throw new Error('save'); return r.json(); })
      .then(function (o) { onCreated(o); })
      .catch(function () { setError('Could not save the observation.'); setSaving(false); });
  }

  const label = { display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 6 };
  const field = { width: '100%', boxSizing: 'border-box', padding: '10px 14px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, background: '#fff', outline: 'none', fontFamily: 'inherit' };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500, padding: 16 }}>
      <form onSubmit={submit} style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 560, maxHeight: '92vh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>New observation</div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, color: '#6b7280', cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={label}>Title *</label>
          <input value={form.title} onChange={function (e) { set('title', e.target.value); }} maxLength={255} style={field} autoFocus />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={label}>Description *</label>
          <textarea value={form.description} onChange={function (e) { set('description', e.target.value); }} maxLength={255} rows={3} style={Object.assign({}, field, { resize: 'vertical' })} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
          <div>
            <label style={label}>Category</label>
            <select value={form.category} onChange={function (e) { set('category', e.target.value); }} style={field}>
              {CATEGORIES.map(function (c) { return <option key={c} value={c}>{c}</option>; })}
            </select>
          </div>
          <div>
            <label style={label}>Priority</label>
            <select value={form.priority} onChange={function (e) { set('priority', e.target.value); }} style={field}>
              {PRIORITIES.map(function (p) { return <option key={p[0]} value={p[0]}>{p[1]}</option>; })}
            </select>
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={label}>Location</label>
          <input value={form.location} onChange={function (e) { set('location', e.target.value); }} maxLength={255} placeholder="e.g. Building A – Level 2" style={field} />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={label}>Responsible company</label>
          <input value={form.responsibleCompany} onChange={function (e) { set('responsibleCompany', e.target.value); }} maxLength={255} list="obs-companies" placeholder="e.g. Plumbing contractor" style={field} />
          <datalist id="obs-companies">
            {(companies || []).map(function (c) { return <option key={c} value={c} />; })}
          </datalist>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={label}>Due date (optional)</label>
          <input type="date" value={form.deadline} onChange={function (e) { set('deadline', e.target.value); }} style={field} />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={label}>Associated plan (optional)</label>
          <select value={form.documentId} onChange={function (e) { set('documentId', e.target.value); }} style={field}>
            <option value="">No associated plan</option>
            {(plans || []).map(function (p) { return <option key={p.id} value={p.id}>{p.title || p.fileName}</option>; })}
          </select>
        </div>

        {error ? <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 12 }}>{error}</div> : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" onClick={onClose} style={{ padding: '9px 18px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', color: '#334155', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          <button type="submit" disabled={saving} style={{ padding: '9px 18px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.7 : 1 }}>{saving ? 'Saving...' : 'Create observation'}</button>
        </div>
      </form>
    </div>
  );
}
