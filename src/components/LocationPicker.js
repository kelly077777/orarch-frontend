import { useEffect, useRef, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL;

function labelOf(r) {
  return r.name + (r.state ? ', ' + r.state : '') + ', ' + r.country;
}

export default function LocationPicker({ value, onChange, placeholder, style }) {
  const [text, setText] = useState(value || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);
  const seq = useRef(0);

  useEffect(function () { setText(value || ''); }, [value]);
  useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);

  function search(term) {
    clearTimeout(timer.current);
    const clean = term.trim();
    if (clean.length < 2) { setResults([]); setBusy(false); return; }
    setBusy(true);
    timer.current = setTimeout(function () {
      const id = ++seq.current;
      let token = '';
      try { token = localStorage.getItem('orarch_token') || ''; } catch (e) {}
      fetch(API + '/weather/search?q=' + encodeURIComponent(clean), { headers: { Authorization: 'Bearer ' + token } })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (d) {
          if (id !== seq.current) return;
          const seen = {};
          const list = (Array.isArray(d) ? d : []).filter(function (r) {
            const k = labelOf(r);
            if (seen[k]) return false;
            seen[k] = true;
            return true;
          });
          setResults(list);
          setBusy(false);
        })
        .catch(function () { if (id === seq.current) { setResults([]); setBusy(false); } });
    }, 350);
  }

  function pick(r) {
    const v = r.name + ', ' + r.country;
    setText(v);
    setOpen(false);
    setResults([]);
    onChange(v);
  }

  return (
    <div style={{ position: 'relative' }}>
      <input
        value={text}
        placeholder={placeholder || 'Search a city...'}
        onChange={function (e) { setText(e.target.value); onChange(e.target.value); setOpen(true); search(e.target.value); }}
        onFocus={function () { if (text.trim().length >= 2) { setOpen(true); search(text); } }}
        onBlur={function () { setTimeout(function () { setOpen(false); }, 150); }}
        style={style || { width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, boxSizing: 'border-box' }}
      />
      {open && (busy || results.length > 0 || text.trim().length >= 2) ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 4, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, boxShadow: '0 8px 24px rgba(15,23,42,0.12)', zIndex: 2000, maxHeight: 240, overflowY: 'auto' }}>
          {busy ? <div style={{ padding: '10px 12px', fontSize: 13, color: '#94a3b8' }}>Searching...</div> : null}
          {!busy && results.length === 0 ? <div style={{ padding: '10px 12px', fontSize: 13, color: '#94a3b8' }}>No matching city. The text you typed will be used as is.</div> : null}
          {results.map(function (r, i) {
            return (
              <div key={i} onMouseDown={function (e) { e.preventDefault(); pick(r); }} style={{ padding: '10px 12px', fontSize: 14, color: '#1e293b', cursor: 'pointer', borderTop: i ? '1px solid #f1f5f9' : 'none' }}
                onMouseEnter={function (e) { e.currentTarget.style.background = '#f8fafc'; }}
                onMouseLeave={function (e) { e.currentTarget.style.background = '#fff'; }}>
                {labelOf(r)}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
