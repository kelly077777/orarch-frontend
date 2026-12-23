import { useRouter } from 'next/router';
import { useT } from '../lib/i18n';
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

export default function Topbar({ hideSearch = false, projectName = null }) {
  const router = useRouter();
  const t = useT();
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);
  const [showProfile, setShowProfile] = useState(false);
  const searchRef = useRef();
  const bellRef = useRef();
  const profileRef = useRef();

  const initials = user
    ? `${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`.toUpperCase()
    : 'U';
  const fullName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '';

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const timeout = setTimeout(async () => {
      try {
        const token = localStorage.getItem('orarch_token');
        const res = await fetch(`${BASE_URL}/documents/all`, { headers: { Authorization: `Bearer ${token}` } });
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

  const fetchNotifs = async () => {
    try {
      const token = localStorage.getItem('orarch_token');
      const res = await fetch(`${BASE_URL}/documents/all`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      const docs = (Array.isArray(data) ? data : [])
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 10);
      setNotifs(docs);
      const lastSeen = parseInt(localStorage.getItem('notif_last_seen') || '0');
      setUnread(docs.filter(d => new Date(d.createdAt).getTime() > lastSeen).length);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchNotifs(); }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowResults(false);
      if (bellRef.current && !bellRef.current.contains(e.target)) setShowNotifs(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfile(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const toggleNotifs = () => {
    if (!showNotifs) {
      fetchNotifs();
      localStorage.setItem('notif_last_seen', Date.now().toString());
      setUnread(0);
    }
    setShowNotifs(v => !v);
    setShowProfile(false);
  };

  const timeAgo = (dateStr) => {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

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

      {projectName && (
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '4px 10px', borderRadius: '8px' }}
            onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            onClick={() => router.push('/projects')}>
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
            <input value={query} onChange={e => setQuery(e.target.value)} onFocus={() => query && setShowResults(true)}
              placeholder={t('Search documents...')}
              style={{ border: '1px solid #e5e7eb', borderRadius: '20px', padding: '7px 16px', fontSize: '13px', width: '240px', outline: 'none' }} />
            {showResults && results.length > 0 && (
              <div style={{ position: 'absolute', top: '36px', left: 0, width: '320px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.12)', zIndex: 100, overflow: 'hidden' }}>
                {results.map(doc => (
                  <div key={doc.id} onClick={() => { router.push(`/document-detail?id=${doc.id}&projectId=${doc.projectId}`); setShowResults(false); setQuery(''); }}
                    style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: '10px' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="#6b7280" strokeWidth="1.5"/><path d="M14 2v6h6" stroke="#6b7280" strokeWidth="1.5"/></svg>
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
        <div ref={bellRef} style={{ position: 'relative' }}>
          <button onClick={toggleNotifs} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px', position: 'relative' }}>
            <IconBell />
            {unread > 0 && (
              <span style={{ position: 'absolute', top: '0', right: '0', width: '16px', height: '16px', background: '#ef4444', borderRadius: '50%', fontSize: '9px', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>
          {showNotifs && (
            <div style={{ position: 'absolute', top: '36px', right: 0, width: '320px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 200, overflow: 'hidden' }}>
              <div style={{ padding: '14px 16px', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>Recent Uploads</span>
                <span style={{ fontSize: '11px', color: '#9ca3af' }}>Last 10 documents</span>
              </div>
              {notifs.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#9ca3af' }}>No documents yet</div>
              ) : (
                <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
                  {notifs.map((doc, i) => (
                    <div key={doc.id} onClick={() => { router.push(`/document-detail?id=${doc.id}&projectId=${doc.projectId}`); setShowNotifs(false); }}
                      style={{ padding: '12px 16px', cursor: 'pointer', borderBottom: i < notifs.length-1 ? '1px solid #f9fafb' : 'none', display: 'flex', alignItems: 'flex-start', gap: '10px' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                      onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="#2563eb" strokeWidth="1.8"/><path d="M14 2v6h6" stroke="#2563eb" strokeWidth="1.8"/></svg>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.title || doc.fileName}</div>
                        <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '2px' }}>{doc.documentType || 'Document'} · {doc.projectName || 'Project'}</div>
                        <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>{timeAgo(doc.createdAt)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Avatar with profile dropdown */}
        <div ref={profileRef} style={{ position: 'relative' }}>
          <div onClick={() => { setShowProfile(v => !v); setShowNotifs(false); }}
            style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#2563EB', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
            {initials}
          </div>
          {showProfile && (
            <div style={{ position: 'absolute', top: '42px', right: 0, width: '220px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 200, overflow: 'hidden' }}>
              {/* User info */}
              <div style={{ padding: '16px', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#2563EB', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '15px', fontWeight: 700, flexShrink: 0 }}>
                  {initials}
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#111827' }}>{fullName || 'User'}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>{user?.email || ''}</div>
                </div>
              </div>
              {/* Menu items */}
              <div style={{ padding: '6px 0' }}>
                {[
                  { label: t('My Profile'), icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" stroke="#6b7280" strokeWidth="1.8"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="#6b7280" strokeWidth="1.8" strokeLinecap="round"/></svg>, action: () => router.push('/profile') },
                  { label: t('Settings'), icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3" stroke="#6b7280" strokeWidth="1.8"/><path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="#6b7280" strokeWidth="1.8" strokeLinecap="round"/></svg>, action: () => router.push('/settings') },
                  { label: 'Messages', icon: <svg width="15" height="15" viewBox="0 0 18 18" fill="none"><rect x="2" y="3" width="14" height="10" rx="1.5" stroke="#6b7280" strokeWidth="1.4"/><path d="M6 13l3 3 3-3" stroke="#6b7280" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>, action: () => router.push('/messages') },
                  { label: 'Address Book', icon: <svg width="15" height="15" viewBox="0 0 18 18" fill="none"><rect x="4" y="2" width="10" height="14" rx="1.5" stroke="#6b7280" strokeWidth="1.4"/><circle cx="9" cy="7" r="1.8" stroke="#6b7280" strokeWidth="1.4"/><path d="M6.5 13a2.5 2.5 0 015 0" stroke="#6b7280" strokeWidth="1.4"/></svg>, action: () => router.push('/address-book') },
                  ...(user?.role === 'ADMIN' ? [{ label: t('Team'), icon: <svg width="15" height="15" viewBox="0 0 18 18" fill="none"><circle cx="7" cy="6" r="2.5" stroke="#6b7280" strokeWidth="1.4"/><path d="M2.5 15a4.5 4.5 0 019 0" stroke="#6b7280" strokeWidth="1.4"/><path d="M12 4a2.5 2.5 0 010 5" stroke="#6b7280" strokeWidth="1.4"/></svg>, action: () => router.push('/team') }] : []),
                ].map((item, i) => (
                  <button key={i} onClick={item.action} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: '#374151', textAlign: 'left' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                    {item.icon}
                    {item.label}
                  </button>
                ))}
                <div style={{ height: '1px', background: '#f3f4f6', margin: '4px 0' }} />
                <button onClick={logout} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: '#ef4444', textAlign: 'left' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#fef2f2'}
                  onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  {t('Sign out')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
