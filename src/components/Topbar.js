import { useRouter } from 'next/router';
import { useAuth } from '../hooks/useAuth';
import { useState, useEffect, useRef } from 'react';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';

function IconBell() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
      <path d="M10 2a6 6 0 00-6 6v3l-1.5 2.5h15L16 11V8a6 6 0 00-6-6z" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8.5 17a1.5 1.5 0 003 0" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

export default function Topbar({ hideSearch = false, projectSearch = null, onProjectSearch = null, projectName = null }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef();

  const initials = user
    ? `${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`.toUpperCase()
    : 'U';

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const timeout = setTimeout(async () => {
      try {
        const token = localStorage.getItem('orarch_token');
        const res = await fetch(`${BASE_URL}/documents/all`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        const filtered = (Array.isArray(data) ? data : [])
          .filter(d => (d.title || d.fileName || '').toLowerCase().includes(query.toLowerCase()))
          .slice(0, 6);
        setResults(filtered);
        setShowResults(true);
      } catch (err) { console.error(err); }
    }, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    const handleClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowResults(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <header style={{ background: '#fff', borderBottom: '1px solid #e5e7eb', height: '56px', display: 'flex', alignItems: 'center', padding: '0 24px', gap: '12px', flexShrink: 0 }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={() => router.push('/')}>
        <div style={{ width: '32px', height: '32px', background: '#2563EB', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect x="1" y="1" width="6" height="6" rx="1.5" fill="#fff"/>
            <rect x="11" y="1" width="6" height="6" rx="1.5" fill="#fff"/>
            <rect x="1" y="11" width="6" height="6" rx="1.5" fill="#fff"/>
            <rect x="11" y="11" width="6" height="6" rx="1.5" fill="rgba(255,255,255,0.5)"/>
          </svg>
        </div>
        <span style={{ fontWeight: 800, fontSize: '16px', color: '#111827', letterSpacing: '0.5px' }}>ORARCH247</span>
      </div>

      {/* Center project selector */}
      {projectName && (
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '4px 10px', borderRadius: '8px' }}
            onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            onClick={() => router.push('/projects')} title="Switch project">
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#F59E0B', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, flexShrink: 0 }}>
              {projectName.charAt(0).toUpperCase()}
            </div>
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#111827', maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{projectName}</span>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3.5 5.5L7 9l3.5-3.5" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
        </div>
      )}

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '16px' }}>
        {!hideSearch && (
          <div ref={searchRef} style={{ position: 'relative' }}>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onFocus={() => query && setShowResults(true)}
              placeholder="Search documents..."
              style={{ border: '1px solid #e5e7eb', borderRadius: '20px', padding: '7px 16px', fontSize: '13px', width: '240px', outline: 'none' }}
            />
            {showResults && results.length > 0 && (
              <div style={{ position: 'absolute', top: '36px', left: 0, width: '320px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.12)', zIndex: 100, overflow: 'hidden' }}>
                {results.map(doc => (
                  <div key={doc.id} onClick={() => {
                    router.push(`/document-detail?id=${doc.id}&projectId=${doc.projectId}`);
                    setShowResults(false);
                    setQuery('');
                  }}
                    style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: '10px' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                    <span style={{ fontSize: '16px' }}>📄</span>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>{doc.title || doc.fileName}</div>
                      <div style={{ fontSize: '11px', color: '#9ca3af' }}>{doc.documentType || '—'} · {doc.status || '—'}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {showResults && query && results.length === 0 && (
              <div style={{ position: 'absolute', top: '36px', left: 0, width: '280px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.12)', zIndex: 100, padding: '14px', fontSize: '13px', color: '#9ca3af' }}>
                No documents found
              </div>
            )}
          </div>
        )}
        {/* Bell */}
        <button style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}>
          <IconBell />
        </button>
        {/* Avatar */}
        <div title="Logout" onClick={logout}
          style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#2563EB', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
          {initials}
        </div>
      </div>
    </header>
  );
}
