import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Topbar from '../components/Topbar';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://app.orarch247.fr/api';

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('orarch_token');
}

function parseJwt(token) {
  try { return JSON.parse(atob(token.split('.')[1])); } catch { return null; }
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nameMsg, setNameMsg] = useState(null);
  const [pwMsg, setPwMsg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);

  useEffect(function () {
    const token = getToken();
    if (!token) { router.push('/login'); return; }
    const payload = parseJwt(token);
    if (!payload) { router.push('/login'); return; }
    fetch(BASE_URL + '/users', { headers: { Authorization: 'Bearer ' + token } })
      .then(r => r.json())
      .then(users => {
        const me = Array.isArray(users) ? users.find(u => u.email === payload.email || u.email === payload.sub) : null;
        if (me) { setUser(me); setFirstName(me.firstName || ''); setLastName(me.lastName || ''); }
      }).catch(() => {});
  }, []);

  function saveName(e) {
    e.preventDefault();
    if (!user) return;
    setLoading(true); setNameMsg(null);
    const token = getToken();
    fetch(BASE_URL + '/users/' + user.id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ firstName, lastName, role: user.role, isActive: user.isActive })
    }).then(r => {
      if (r.ok) setNameMsg({ type: 'success', text: 'Name updated successfully.' });
      else setNameMsg({ type: 'error', text: 'Failed to update name.' });
    }).catch(() => setNameMsg({ type: 'error', text: 'Network error.' }))
      .finally(() => setLoading(false));
  }

  function changePassword(e) {
    e.preventDefault();
    if (newPassword !== confirmPassword) { setPwMsg({ type: 'error', text: 'Passwords do not match.' }); return; }
    if (newPassword.length < 6) { setPwMsg({ type: 'error', text: 'Password must be at least 6 characters.' }); return; }
    if (!user) return;
    setPwLoading(true); setPwMsg(null);
    const token = getToken();
    fetch(BASE_URL + '/users/' + user.id + '/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ currentPassword, newPassword })
    }).then(async r => {
      const text = await r.text();
      if (r.ok) { setPwMsg({ type: 'success', text: 'Password changed successfully.' }); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); }
      else setPwMsg({ type: 'error', text: text || 'Failed to change password.' });
    }).catch(() => setPwMsg({ type: 'error', text: 'Network error.' }))
      .finally(() => setPwLoading(false));
  }

  const initials = user ? (user.firstName||'?')[0].toUpperCase()+(user.lastName||'?')[0].toUpperCase() : '..';

  return (
    <div style={{ minHeight:'100vh', background:'#f8fafc', fontFamily:'Inter,sans-serif' }}>
      <Topbar />
      <div style={{ maxWidth:640, margin:'0 auto', padding:'32px 16px' }}>
        <button onClick={()=>router.back()} style={{ display:'flex', alignItems:'center', gap:6, background:'none', border:'none', cursor:'pointer', color:'#64748b', fontSize:14, marginBottom:24, padding:0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Back
        </button>
        <div style={{ display:'flex', alignItems:'center', gap:20, marginBottom:32 }}>
          <div style={{ width:72, height:72, borderRadius:'50%', background:'linear-gradient(135deg,#2563eb,#7c3aed)', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:26, fontWeight:700 }}>{initials}</div>
          <div>
            <div style={{ fontSize:22, fontWeight:700, color:'#1e293b' }}>{user ? user.firstName+' '+user.lastName : '...'}</div>
            <div style={{ fontSize:14, color:'#64748b', marginTop:2 }}>{user ? user.role : ''}</div>
          </div>
        </div>
        <div style={{ background:'#fff', border:'1px solid #e2e8f0', borderRadius:12, padding:28, marginBottom:20 }}>
          <h2 style={{ margin:'0 0 20px', fontSize:16, fontWeight:600, color:'#1e293b' }}>Personal Information</h2>
          <form onSubmit={saveName}>
            <div style={{ marginBottom:16 }}>
              <label style={{ display:'block', fontSize:13, fontWeight:500, color:'#64748b', marginBottom:6 }}>Email address</label>
              <input value={user ? user.email : ''} disabled style={{ width:'100%', boxSizing:'border-box', padding:'10px 14px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, background:'#f8fafc', color:'#94a3b8', cursor:'not-allowed' }} />
              <p style={{ margin:'4px 0 0', fontSize:12, color:'#94a3b8' }}>Email cannot be changed.</p>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:20 }}>
              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:500, color:'#64748b', marginBottom:6 }}>First name</label>
                <input value={firstName} onChange={e=>setFirstName(e.target.value)} required style={{ width:'100%', boxSizing:'border-box', padding:'10px 14px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, outline:'none' }} />
              </div>
              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:500, color:'#64748b', marginBottom:6 }}>Last name</label>
                <input value={lastName} onChange={e=>setLastName(e.target.value)} required style={{ width:'100%', boxSizing:'border-box', padding:'10px 14px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, outline:'none' }} />
              </div>
            </div>
            {nameMsg && <div style={{ marginBottom:14, padding:'10px 14px', borderRadius:8, background:nameMsg.type==='success'?'#f0fdf4':'#fef2f2', color:nameMsg.type==='success'?'#16a34a':'#dc2626', fontSize:13 }}>{nameMsg.text}</div>}
            <button type="submit" disabled={loading} style={{ padding:'10px 24px', background:'#2563eb', color:'#fff', border:'none', borderRadius:8, fontSize:14, fontWeight:600, cursor:loading?'not-allowed':'pointer', opacity:loading?0.7:1 }}>
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
        <div style={{ background:'#fff', border:'1px solid #e2e8f0', borderRadius:12, padding:28 }}>
          <h2 style={{ margin:'0 0 20px', fontSize:16, fontWeight:600, color:'#1e293b' }}>Change Password</h2>
          <form onSubmit={changePassword}>
            <div style={{ marginBottom:16 }}>
              <label style={{ display:'block', fontSize:13, fontWeight:500, color:'#64748b', marginBottom:6 }}>Current password</label>
              <input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required style={{ width:'100%', boxSizing:'border-box', padding:'10px 14px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, outline:'none' }} />
            </div>
            <div style={{ marginBottom:16 }}>
              <label style={{ display:'block', fontSize:13, fontWeight:500, color:'#64748b', marginBottom:6 }}>New password</label>
              <input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required minLength={6} style={{ width:'100%', boxSizing:'border-box', padding:'10px 14px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, outline:'none' }} />
            </div>
            <div style={{ marginBottom:20 }}>
              <label style={{ display:'block', fontSize:13, fontWeight:500, color:'#64748b', marginBottom:6 }}>Confirm new password</label>
              <input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required style={{ width:'100%', boxSizing:'border-box', padding:'10px 14px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, outline:'none' }} />
            </div>
            {pwMsg && <div style={{ marginBottom:14, padding:'10px 14px', borderRadius:8, background:pwMsg.type==='success'?'#f0fdf4':'#fef2f2', color:pwMsg.type==='success'?'#16a34a':'#dc2626', fontSize:13 }}>{pwMsg.text}</div>}
            <button type="submit" disabled={pwLoading} style={{ padding:'10px 24px', background:'#1e293b', color:'#fff', border:'none', borderRadius:8, fontSize:14, fontWeight:600, cursor:pwLoading?'not-allowed':'pointer', opacity:pwLoading?0.7:1 }}>
              {pwLoading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
