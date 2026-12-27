import { useState, useRef, useEffect } from 'react';

const PRIORITIES = [['LOW', 'Low'], ['NORMAL', 'Normal'], ['HIGH', 'High'], ['URGENT', 'Urgent']];

export default function UploadApprovalModal({ projectId, onClose, onCreated }) {
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', priority: 'NORMAL' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);

  useEffect(function () {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return function () { window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  function pick(f) {
    if (!f) return;
    setFile(f);
    setForm(function (prev) {
      return prev.title ? prev : Object.assign({}, prev, { title: f.name.replace(/\.[^.]+$/, '') });
    });
  }

  async function submit(e) {
    e.preventDefault();
    if (!file) { setError('Please choose a file.'); return; }
    if (!form.title.trim()) { setError('Title is required.'); return; }
    setSaving(true);
    setError('');
    try {
      const token = localStorage.getItem('orarch_token') || '';
      const base = process.env.NEXT_PUBLIC_API_URL;
      const json = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
      const fd = new FormData();
      fd.append('file', file);
      fd.append('projectId', projectId);
      const up = await fetch(base + '/files/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
      const upData = await up.json();
      if (!up.ok || !upData.url) throw new Error('upload');
      const docRes = await fetch(base + '/documents', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({
          title: form.title.trim(),
          documentType: 'For approval',
          description: form.description.trim(),
          projectId: projectId,
          fileUrl: upData.url,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          folderId: null,
          status: 'IN_REVIEW',
        }),
      });
      const doc = await docRes.json();
      if (!docRes.ok || !doc.id) throw new Error('document');
      const apRes = await fetch(base + '/approvals', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({ documentId: doc.id, projectId: projectId, title: form.title.trim(), description: form.description.trim(), priority: form.priority }),
      });
      if (!apRes.ok) throw new Error('approval');
      onCreated(await apRes.json());
    } catch (err) {
      setError('Could not send the file for approval. Please try again.');
      setSaving(false);
    }
  }

  const label = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6 };
  const field = { width: '100%', boxSizing: 'border-box', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, background: '#fff', outline: 'none', fontFamily: 'inherit' };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500, padding: 16 }}>
      <form onSubmit={submit} style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 520, maxHeight: '92vh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>Upload for approval</div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, color: '#6b7280', cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>

        <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={function (e) { pick(e.target.files && e.target.files[0]); }} />
        <div
          onClick={function () { fileRef.current && fileRef.current.click(); }}
          onDragOver={function (e) { e.preventDefault(); setDrag(true); }}
          onDragLeave={function () { setDrag(false); }}
          onDrop={function (e) { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files && e.dataTransfer.files[0]); }}
          style={{ border: '2px dashed ' + (drag ? '#2563eb' : '#cbd5e1'), background: drag ? '#eff6ff' : '#f8fafc', borderRadius: 12, padding: '22px 16px', textAlign: 'center', cursor: 'pointer', marginBottom: 16 }}
        >
          {file ? (
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a', wordBreak: 'break-word' }}>{file.name}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{(file.size / 1024 / 1024).toFixed(2)} MB · click to choose another file</div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#2563eb' }}>Choose a file or drop it here</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>PDF, DWG, Word, images and more</div>
            </div>
          )}
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={label}>Title *</label>
          <input value={form.title} onChange={function (e) { const v = e.target.value; setForm(function (f) { return Object.assign({}, f, { title: v }); }); }} maxLength={255} style={field} />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={label}>Description</label>
          <textarea value={form.description} onChange={function (e) { const v = e.target.value; setForm(function (f) { return Object.assign({}, f, { description: v }); }); }} maxLength={255} rows={3} style={Object.assign({}, field, { resize: 'vertical' })} />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={label}>Priority</label>
          <select value={form.priority} onChange={function (e) { const v = e.target.value; setForm(function (f) { return Object.assign({}, f, { priority: v }); }); }} style={field}>
            {PRIORITIES.map(function (p) { return <option key={p[0]} value={p[0]}>{p[1]}</option>; })}
          </select>
        </div>

        {error ? <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 12 }}>{error}</div> : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" onClick={onClose} style={{ padding: '9px 18px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', color: '#334155', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          <button type="submit" disabled={saving} style={{ padding: '9px 18px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.7 : 1 }}>{saving ? 'Sending...' : 'Send for approval'}</button>
        </div>
      </form>
    </div>
  );
}
