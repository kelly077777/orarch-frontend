import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Topbar from '../components/Topbar';
import { useT, saveSetting } from '../lib/i18n';

export default function SettingsPage() {
  const router = useRouter();
  const t = useT();
  const [orgName, setOrgName] = useState('');
  const [language, setLanguage] = useState('en');
  const [theme, setTheme] = useState('system');
  const [saved, setSaved] = useState(false);

  useEffect(function () {
    setOrgName(localStorage.getItem('settings_orgName') || 'OrArch');
    setLanguage(localStorage.getItem('settings_language') || 'en');
    setTheme(localStorage.getItem('settings_theme') || 'system');
  }, []);

  function changeLanguage(v) {
    setLanguage(v);
    saveSetting('language', v);
  }

  function changeTheme(v) {
    setTheme(v);
    saveSetting('theme', v);
  }

  function save(e) {
    e.preventDefault();
    saveSetting('orgName', orgName);
    saveSetting('language', language);
    saveSetting('theme', theme);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  const inp = { width:'100%', boxSizing:'border-box', padding:'10px 14px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, outline:'none', background:'#fff' };
  const lbl = { display:'block', fontSize:13, fontWeight:500, color:'#64748b', marginBottom:6 };

  return (
    <div style={{ minHeight:'100vh', background:'#f8fafc', fontFamily:'Inter,sans-serif' }}>
      <Topbar />
      <div style={{ maxWidth:640, margin:'0 auto', padding:'32px 16px' }}>
        <button onClick={()=>router.back()} style={{ display:'flex', alignItems:'center', gap:6, background:'none', border:'none', cursor:'pointer', color:'#64748b', fontSize:14, marginBottom:24, padding:0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          {t('Back')}
        </button>
        <h1 style={{ fontSize:22, fontWeight:700, color:'#1e293b', marginBottom:28 }}>{t('Settings')}</h1>
        <form onSubmit={save}>
          <div style={{ background:'#fff', border:'1px solid #e2e8f0', borderRadius:12, padding:28, marginBottom:20 }}>
            <h2 style={{ margin:'0 0 20px', fontSize:16, fontWeight:600, color:'#1e293b' }}>{t('Organization')}</h2>
            <div>
              <label style={lbl}>{t('Organization name')}</label>
              <input value={orgName} onChange={e=>setOrgName(e.target.value)} style={inp} placeholder="e.g. OrArch Ltd" />
            </div>
          </div>
          <div style={{ background:'#fff', border:'1px solid #e2e8f0', borderRadius:12, padding:28, marginBottom:20 }}>
            <h2 style={{ margin:'0 0 20px', fontSize:16, fontWeight:600, color:'#1e293b' }}>{t('Preferences')}</h2>
            <div style={{ marginBottom:20 }}>
              <label style={lbl}>{t('Language')}</label>
              <select value={language} onChange={e=>changeLanguage(e.target.value)} style={{ ...inp, cursor:'pointer' }}>
                <option value="en">English</option>
                <option value="fr">Français</option>
              </select>
            </div>
            <div>
              <label style={lbl}>{t('Theme')}</label>
              <div style={{ display:'flex', gap:12 }}>
                {[{value:'light',label:'Light'},{value:'dark',label:'Dark'},{value:'system',label:'System'}].map(opt => (
                  <button key={opt.value} type="button" onClick={()=>changeTheme(opt.value)} style={{ flex:1, padding:'14px 12px', border:theme===opt.value?'2px solid #2563eb':'2px solid #e2e8f0', borderRadius:10, background:theme===opt.value?'#eff6ff':'#fff', color:theme===opt.value?'#2563eb':'#64748b', cursor:'pointer', fontSize:13, fontWeight:theme===opt.value?600:400 }}>
                    {t(opt.label)}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {saved && <div style={{ padding:'10px 14px', borderRadius:8, background:'#f0fdf4', color:'#16a34a', fontSize:13, marginBottom:16 }}>{'✓ ' + t('Settings saved successfully.')}</div>}
          <button type="submit" style={{ padding:'11px 28px', background:'#2563eb', color:'#fff', border:'none', borderRadius:8, fontSize:14, fontWeight:600, cursor:'pointer' }}>
            {t('Save Settings')}
          </button>
        </form>
      </div>
    </div>
  );
}
