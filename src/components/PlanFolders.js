import { useState } from 'react';
import ConfirmDialog from './ConfirmDialog';

const API = process.env.NEXT_PUBLIC_API_URL;

export function isPlan(d) {
  const ext = ((d.fileName || '').split('.').pop() || '').toUpperCase();
  const t = (d.documentType || '').toLowerCase();
  return ext === 'DWG' || t.indexOf('plan') >= 0 || t.indexOf('drawing') >= 0 || t.indexOf('blueprint') >= 0;
}

function descendants(folders, id) {
  const ids = [id];
  for (let i = 0; i < ids.length; i++) {
    folders.forEach(function (f) {
      if (f.parentId === ids[i] && ids.indexOf(f.id) < 0) ids.push(f.id);
    });
  }
  return ids;
}

const inp = { padding: '7px 10px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 13, outline: 'none' };

export default function PlanFolders({ projectId, folders, setFolders, docs, current, onSelect, canWrite, canDelete, onMove, rootLabel, scope }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false);
  const [hover, setHover] = useState(null);

  const path = [];
  let cur = current;
  for (let g = 0; cur && g < 20; g++) {
    path.unshift(cur);
    const pid = cur.parentId;
    cur = pid ? folders.find(function (f) { return f.id === pid; }) : null;
  }

  const children = folders.filter(function (f) { return current ? f.parentId === current.id : !f.parentId; });
  const countOf = function (f) {
    const ids = descendants(folders, f.id);
    return docs.filter(function (d) { return isPlan(d) && ids.indexOf(d.folderId) >= 0; }).length;
  };

  function deleteCurrent() {
    if (!current) return;
    const hasSub = folders.some(function (f) { return f.parentId === current.id; });
    const hasDocs = docs.some(function (d) { return d.folderId === current.id; });
    if (hasSub || hasDocs) { setErr('This folder is not empty. Move or delete its sub-folders and files first.'); return; }
    setAsk(true);
  }

  function doDeleteFolder() {
    if (!current) return;
    setAsk(false);
    let token = '';
    try { token = localStorage.getItem('orarch_token') || ''; } catch (e) {}
    const parent = current.parentId ? folders.find(function (f) { return f.id === current.parentId; }) || null : null;
    const doomed = current.id;
    fetch(API + '/folders/' + doomed, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } })
      .then(function (r) {
        if (!r.ok) throw new Error('delete');
        setFolders(function (prev) { return prev.filter(function (f) { return f.id !== doomed; }); });
        setErr('');
        onSelect(parent);
      })
      .catch(function () { setErr('Could not delete the folder.'); });
  }

  function create() {
    if (!name.trim()) { setErr('Folder name is required'); return; }
    let token = '';
    let orgId = null;
    try {
      token = localStorage.getItem('orarch_token') || '';
      orgId = JSON.parse(atob(token.split('.')[1])).organizationId || null;
    } catch (e) {}
    setBusy(true);
    setErr('');
    fetch(API + '/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ name: name.trim(), code: code.trim(), projectId: projectId, organizationId: orgId, parentId: current ? current.id : null, scope: scope || 'PLANS' })
    })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status === 403 ? 'You do not have permission to create folders.' : 'Could not create the folder.');
        return r.json();
      })
      .then(function (f) {
        setFolders(function (prev) { return prev.concat([f]); });
        setName('');
        setCode('');
        setAdding(false);
        setBusy(false);
      })
      .catch(function (e) { setErr(e.message || 'Could not create the folder.'); setBusy(false); });
  }

  const dropProps = function (key, folderId) {
    if (!canWrite || !onMove) return {};
    return {
      onDragOver: function (e) { e.preventDefault(); if (hover !== key) setHover(key); },
      onDragLeave: function () { setHover(null); },
      onDrop: function (e) {
        e.preventDefault();
        setHover(null);
        const id = e.dataTransfer.getData('text/plain');
        if (id) onMove(id, folderId);
      }
    };
  };

  const crumb = function (label, onClick, active, key, folderId) {
    return (
      <button onClick={onClick} {...dropProps(key, folderId)} style={{ background: hover === key ? '#dbeafe' : 'none', border: 'none', borderRadius: 4, padding: '2px 4px', cursor: active ? 'default' : 'pointer', fontSize: 13, fontWeight: active ? 700 : 500, color: active ? '#0f172a' : '#2563eb' }}>{label}</button>
    );
  };

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: '10px 14px', marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 14 }}>📁</span>
        {crumb((rootLabel || 'All plans'), function () { onSelect(null); }, !current, 'root', null)}
        {path.map(function (f, i) {
          const last = i === path.length - 1;
          return (
            <span key={f.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#94a3b8' }}>›</span>
              {crumb(f.name, function () { onSelect(f); }, last, f.id, f.id)}
            </span>
          );
        })}
        {!adding && err ? <span style={{ color: '#dc2626', fontSize: 12 }}>{err}</span> : null}
        {canWrite && !adding ? (
          <button onClick={function () { setAdding(true); setErr(''); }} style={{ marginLeft: 'auto', background: '#eff6ff', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, color: '#2563eb', cursor: 'pointer' }}>
            {current ? '+ New sub-folder' : '+ New folder'}
          </button>
        ) : null}
        {canDelete && current && !adding ? (
          <button onClick={deleteCurrent} style={{ marginLeft: canWrite ? 0 : 'auto', background: '#fff', border: '1px solid #fecaca', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, color: '#dc2626', cursor: 'pointer' }}>Delete folder</button>
        ) : null}
        <ConfirmDialog open={ask} title="Delete folder?" message={current ? 'The empty folder "' + current.name + '" will be deleted.' : ''} confirmLabel="Delete" onCancel={function () { setAsk(false); }} onConfirm={doDeleteFolder} />
      </div>

      {adding ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
          <input autoFocus value={name} placeholder={current ? 'Sub-folder name' : 'Folder name'} onChange={function (e) { setName(e.target.value); }} onKeyDown={function (e) { if (e.key === 'Enter') create(); }} style={Object.assign({}, inp, { width: 220 })} />
          <input value={code} placeholder="Code (optional)" onChange={function (e) { setCode(e.target.value); }} style={Object.assign({}, inp, { width: 140 })} />
          <button onClick={create} disabled={busy} style={{ padding: '7px 16px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', opacity: busy ? 0.7 : 1 }}>{busy ? 'Creating...' : 'Create'}</button>
          <button onClick={function () { setAdding(false); setName(''); setCode(''); setErr(''); }} style={{ padding: '7px 14px', border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#475569', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          {err ? <span style={{ color: '#dc2626', fontSize: 12 }}>{err}</span> : null}
        </div>
      ) : null}

      {children.length > 0 ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          {children.map(function (f) {
            return (
              <button key={f.id} onClick={function () { onSelect(f); }} {...dropProps(f.id, f.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', border: hover === f.id ? '1.5px dashed #2563eb' : '1.5px solid #e5e7eb', borderRadius: 8, background: hover === f.id ? '#dbeafe' : '#f8fafc', cursor: 'pointer', fontSize: 13, color: '#1e293b' }}>
                <span>📁</span>
                <span style={{ fontWeight: 600 }}>{f.name}</span>
                {f.code ? <span style={{ fontSize: 11, color: '#94a3b8' }}>{f.code}</span> : null}
                <span style={{ fontSize: 11, color: '#64748b', background: '#e2e8f0', borderRadius: 10, padding: '1px 7px' }}>{countOf(f)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12, color: '#94a3b8' }}>{current ? 'No sub-folders here.' : 'No folders yet.'}</div>
      )}
    </div>
  );
}
