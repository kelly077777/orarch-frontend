import { useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL;
const DISCIPLINES = ['Architecture', 'Structure', 'MEP', 'Electrical', 'Plumbing', 'Landscape', 'Other'];
const TYPES = ['Floor Plan', 'Site Plan', 'Architectural Drawing', 'Structural Drawing', 'Blueprint'];

const label = { display: 'block', fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6 };
const field = { width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, boxSizing: 'border-box', background: '#fff' };

export default function EditPlanModal({ doc, folders = [], onClose, onSaved }) {
  const known = DISCIPLINES.indexOf(doc.discipline) >= 0;
  const [title, setTitle] = useState(doc.title || doc.fileName || '');
  const [type, setType] = useState(doc.documentType || TYPES[0]);
  const [disc, setDisc] = useState(known ? doc.discipline : (doc.discipline ? 'Other' : 'Architecture'));
  const [custom, setCustom] = useState(known || !doc.discipline ? '' : doc.discipline);
  const [desc, setDesc] = useState(doc.description || '');
  const [folderId, setFolderId] = useState(doc.folderId || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const types = !doc.documentType || TYPES.indexOf(doc.documentType) >= 0 ? TYPES : [doc.documentType].concat(TYPES);
  const folderLabel = function (f) {
    const names = [f.name];
    let p = f.parentId ? folders.find(function (x) { return x.id === f.parentId; }) : null;
    for (let g = 0; p && g < 20; g++) {
      names.unshift(p.name);
      const pid = p.parentId;
      p = pid ? folders.find(function (x) { return x.id === pid; }) : null;
    }
    return names.join(' / ');
  };
  const folderOptions = folders.map(function (f) { return { id: f.id, label: folderLabel(f) }; }).sort(function (a, b) { return a.label.localeCompare(b.label); });

  function save() {
    if (!title.trim()) { setErr('Title is required'); return; }
    const discipline = disc === 'Other' ? (custom.trim() || 'Other') : disc;
    const payload = { title: title.trim(), documentType: type, discipline: discipline, description: desc, folderId: folderId || null };
    let token = '';
    try { token = localStorage.getItem('orarch_token') || ''; } catch (e) {}
    setSaving(true);
    setErr('');
    fetch(API + '/documents/' + doc.id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(payload)
    })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status === 403 ? 'You do not have permission to edit this plan.' : 'Could not save changes.');
        return r.json().catch(function () { return {}; });
      })
      .then(function (d) { onSaved(Object.assign({ id: doc.id }, payload, d && d.id ? d : {})); })
      .catch(function (e) { setErr(e.message || 'Could not save changes.'); setSaving(false); });
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={function (e) { e.stopPropagation(); }} style={{ background: '#fff', borderRadius: 14, width: 460, maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 28 }}>
        <h3 style={{ margin: '0 0 18px', fontSize: 18, color: '#0f172a' }}>Edit plan</h3>
        <div style={{ marginBottom: 14 }}>
          <label style={label}>Title</label>
          <input value={title} onChange={function (e) { setTitle(e.target.value); }} style={field} />
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={label}>Type</label>
          <select value={type} onChange={function (e) { setType(e.target.value); }} style={field}>
            {types.map(function (t) { return <option key={t} value={t}>{t}</option>; })}
          </select>
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={label}>Discipline</label>
          <select value={disc} onChange={function (e) { setDisc(e.target.value); }} style={field}>
            {DISCIPLINES.map(function (d) { return <option key={d} value={d}>{d}</option>; })}
          </select>
          {disc === 'Other' ? <input value={custom} placeholder="Type the discipline" onChange={function (e) { setCustom(e.target.value); }} style={Object.assign({}, field, { marginTop: 8 })} /> : null}
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={label}>Folder</label>
          <select value={folderId} onChange={function (e) { setFolderId(e.target.value); }} style={field}>
            <option value="">No folder</option>
            {folderOptions.map(function (o) { return <option key={o.id} value={o.id}>{o.label}</option>; })}
          </select>
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={label}>Description</label>
          <textarea value={desc} rows={3} onChange={function (e) { setDesc(e.target.value); }} style={Object.assign({}, field, { resize: 'vertical' })} />
        </div>
        {err ? <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 12 }}>{err}</div> : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button onClick={onClose} style={{ padding: '10px 18px', border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#475569', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ padding: '10px 20px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.7 : 1 }}>{saving ? 'Saving...' : 'Save changes'}</button>
        </div>
      </div>
    </div>
  );
}
