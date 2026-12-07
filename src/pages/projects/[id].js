import { useEffect, useState, useRef } from 'react';

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(function(){
    function check(){ setIsMobile(window.innerWidth < 768); }
    check();
    window.addEventListener('resize', check);
    return function(){ window.removeEventListener('resize', check); };
  },[]);
  return isMobile;
}
import { useRouter } from 'next/router';
import { useAuth } from '../../hooks/useAuth';
import { projects, documents, approvals, notifications, folders as foldersApi, documentTypes as docTypesApi } from '../../lib/api';
import Topbar from '../../components/Topbar';

const typeColors  = { DWG:'#DBEAFE', PDF:'#FEE2E2', DOC:'#DCFCE7', DOCX:'#DCFCE7' };
const typeText    = { DWG:'#1D4ED8', PDF:'#991B1B', DOC:'#166534', DOCX:'#166534' };
const statusBg    = { APPROVED:'#DCFCE7', PENDING:'#FEF9C3', REJECTED:'#FEE2E2', DRAFT:'#F1F5F9', IN_REVIEW:'#EDE9FE' };
const statusColor = { APPROVED:'#15803D', PENDING:'#A16207', REJECTED:'#DC2626', DRAFT:'#64748B', IN_REVIEW:'#7C3AED' };

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
}

function getFileType(fileName = '') {
  const ext = fileName.split('.').pop().toUpperCase();
  return ['DWG','PDF','DOC','DOCX'].includes(ext) ? ext : 'FILE';
}

// ── Sidebar nav items ─────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { key:'overview', label:'Overview', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="2" y="2" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="10" y="2" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="2" y="10" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="10" y="10" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/>
    </svg>
  )},
  { key:'plans', label:'Plans', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="2" y="2" width="14" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M5 6h8M5 9h6M5 12h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    </svg>
  )},
  { key:'documents', label:'Documents', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4 2h7l4 4v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M11 2v4h4" stroke="currentColor" strokeWidth="1.3"/>
      <path d="M6 9h6M6 12h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    </svg>
  )},
  { key:'observations', label:'Observations', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M9 6v4M9 12v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  )},
  { key:'tasks', label:'Tasks', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4 5h10M4 9h7M4 13h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M13 11l1.5 1.5L17 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )},
  { key:'calendar', label:'Calendar', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="2" y="4" width="14" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M6 2v3M12 2v3M2 8h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  )},
  { key:'compterendu', label:'Compte rendu', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="3" y="2" width="12" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M6 6h6M6 9h6M6 12h3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    </svg>
  )},
  { key:'reports', label:'Reports', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M3 14V8l3 3 3-3 3 3 3-3v6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )},
  null,
  { key:'team', label:'Team & Permissions', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="7" cy="6" r="2.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M2 15a5 5 0 0110 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="13" cy="6" r="2" stroke="currentColor" strokeWidth="1.3"/>
      <path d="M15 15a3 3 0 00-4-2.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    </svg>
  )},
  { key:'settings', label:'Settings', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="9" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M9 2v1.5M9 14.5V16M2 9h1.5M14.5 9H16M4.1 4.1l1 1M12.9 12.9l1 1M13.9 4.1l-1 1M5.1 12.9l-1 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  )},
];

// ── Donut Chart ───────────────────────────────────────────────────────────────
function DonutChart({ data, total }) {
  const size = 140, cx = 70, cy = 70, r = 52, stroke = 18;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const segments = data.map(d => {
    const pct = total > 0 ? d.count / total : 0;
    const dash = pct * circ;
    const seg = { ...d, dash, offset };
    offset += dash;
    return seg;
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f3f4f6" strokeWidth={stroke}/>
      {segments.map((s, i) => (
        <circle key={i} cx={cx} cy={cy} r={r} fill="none"
          stroke={s.color} strokeWidth={stroke}
          strokeDasharray={`${s.dash} ${circ - s.dash}`}
          strokeDashoffset={circ / 4 - s.offset}
          strokeLinecap="butt" style={{ transition: 'stroke-dasharray 0.4s' }}/>
      ))}
      <text x={cx} y={cy - 6} textAnchor="middle" fontSize="22" fontWeight="700" fill="#111827">{total}</text>
      <text x={cx} y={cy + 12} textAnchor="middle" fontSize="11" fill="#6b7280">Tasks</text>
    </svg>
  );
}

// ── Overview Tab ──────────────────────────────────────────────────────────────

function ProjectImageUpload({ project, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [hover, setHover] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const fileRef = useRef(null);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const token = localStorage.getItem('orarch_token');
      const form = new FormData();
      form.append('file', file);
      form.append('projectId', project.id);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/files/upload`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form,
      });
      const data = await res.json();
      if (data.url) {
        await fetch(`${process.env.NEXT_PUBLIC_API_URL}/projects/${project.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ imageUrl: data.url }),
        });
        onUploaded(data.url);
      }
    } catch (err) { console.error('Upload failed', err); }
    finally { setUploading(false); }
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (!confirm('Remove project photo?')) return;
    const token = localStorage.getItem('orarch_token');
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/projects/${project.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ imageUrl: null }),
    });
    onUploaded(null);
  };

  return (
    <div style={{ position: 'relative', width: '100px', height: '100px', flexShrink: 0 }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
      <div style={{
        width: '100px', height: '100px', borderRadius: '12px', overflow: 'hidden',
        background: project?.imageUrl ? 'transparent' : '#dbeafe',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: project?.imageUrl ? '3px solid #e5e7eb' : '2px dashed #93c5fd',
        cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.10)',
      }} onClick={() => project?.imageUrl ? setLightbox(true) : fileRef.current?.click()}>
        {project?.imageUrl ? (
          <img src={project.imageUrl} alt="project" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : uploading ? (
          <span style={{ fontSize: '11px', color: '#3b82f6' }}>Uploading...</span>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="3" fill="#bfdbfe"/><path d="M3 15l5-5 4 4 3-3 6 6" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><circle cx="8" cy="8" r="1.5" fill="#3b82f6"/></svg>
            <span style={{ fontSize: '10px', color: '#3b82f6', fontWeight: 600 }}>Add photo</span>
          </div>
        )}
      </div>
      {project?.imageUrl && hover && (
        <div style={{ position: 'absolute', bottom: '4px', left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: '6px' }}>
          <button onClick={() => fileRef.current?.click()} title="Change photo"
            style={{ width: '28px', height: '28px', borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.95)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M15.232 5.232l3.536 3.536M9 11l6-6 3 3-6 6H9v-3z" stroke="#374151" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
          <button onClick={handleDelete} title="Remove photo"
            style={{ width: '28px', height: '28px', borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.95)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>
      )}

      {lightbox && (
        <div onClick={() => setLightbox(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.85)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center'}}>
          <div style={{position:'relative',maxWidth:'90vw',maxHeight:'90vh'}}>
            <img src={project.imageUrl} alt="project" style={{maxWidth:'90vw',maxHeight:'90vh',borderRadius:'12px',boxShadow:'0 20px 60px rgba(0,0,0,0.5)',objectFit:'contain'}} />
            <button onClick={() => setLightbox(false)} style={{position:'absolute',top:'-14px',right:'-14px',width:'32px',height:'32px',borderRadius:'50%',border:'none',background:'#fff',cursor:'pointer',fontSize:'16px',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(0,0,0,0.3)'}}>✕</button>
          </div>
        </div>
      )}

    </div>
  );
}

function OverviewTab({ project, docCount, taskList, onProjectUpdate, isMobile }) {
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  useEffect(function(){
    fetch('https://api.openweathermap.org/data/2.5/weather?q='+encodeURIComponent(project.location)+',RW&appid=a6cd820a8a09aa7c33cb0376b63eb083&units=metric')
      .then(function(r){ return r.json(); })
      .then(function(d){ if(d && d.main) setWeather(d); })
      .catch(function(){});
    fetch('https://api.openweathermap.org/data/2.5/forecast?q='+encodeURIComponent(project.location)+',RW&appid=a6cd820a8a09aa7c33cb0376b63eb083&units=metric')
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(!d || !d.list) return;
        var days = {};
        d.list.forEach(function(item){
          var date = item.dt_txt.split(' ')[0];
          var time = item.dt_txt.split(' ')[1];
          if(!days[date] && time === '12:00:00') days[date] = item;
        });
        var today = new Date().toISOString().split('T')[0];
        var arr = Object.entries(days).filter(function(e){ return e[0] !== today; }).slice(0,5).map(function(e){ return e[1]; });
        setForecast(arr);
      })
      .catch(function(){});
  },[project]);
  const completed = taskList.filter(t => t.status === 'COMPLETED').length;
  const inProgress = taskList.filter(t => t.status === 'IN_PROGRESS' || t.status === 'IN_PROGRESS').length;
  const pending = taskList.filter(t => t.status === 'PENDING').length;
  const overdue = taskList.filter(t => t.status === 'OVERDUE').length;
  const total = taskList.length;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  const chartData = [
    { label: 'Completed', count: completed || 0, color: '#10b981' },
    { label: 'In progress', count: inProgress || 0, color: '#3b82f6' },
    { label: 'Pending', count: pending || 0, color: '#f59e0b' },
    { label: 'Overdue', count: overdue || 0, color: '#ef4444' },
  ];

  const statTiles = [
    { label: 'Documents', count: docCount, accent: '#2563eb',
      icon: (<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)
    },
    { label: 'Observations', count: 0, accent: '#d97706',
      icon: (<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#d97706" strokeWidth="1.8"/><path d="M12 8v4M12 16h.01" stroke="#d97706" strokeWidth="2" strokeLinecap="round"/></svg>)
    },
    { label: 'Tasks in progress', count: taskList.filter(t=>t.status==='IN_PROGRESS').length, accent: '#059669',
      icon: (<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M9 11l3 3L22 4" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)
    },
    { label: 'Upcoming events', count: 0, accent: '#7c3aed',
      icon: (<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="18" rx="2" stroke="#7c3aed" strokeWidth="1.8"/><path d="M16 2v4M8 2v4M3 10h18" stroke="#7c3aed" strokeWidth="1.8" strokeLinecap="round"/></svg>)
    },
  ];

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px', background: '#f9fafb' }}>

      {/* Project header card */}
      <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e5e7eb', padding: '20px 24px', marginBottom: '20px', display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
        {/* Left: project info */}
        <div style={{ flex: 1, display: 'flex', gap: '20px' }}>
          <ProjectImageUpload project={project} onUploaded={(url) => onProjectUpdate && onProjectUpdate(url)} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <span style={{ fontSize: '20px', fontWeight: 700, color: '#111827' }}>{project?.name || '—'}</span>
              <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '12px', fontWeight: 600, padding: '3px 10px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#16a34a', display: 'inline-block' }}></span>
                Active
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', fontSize: '13px', color: '#6b7280' }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="1" y="2" width="12" height="10" rx="1" stroke="#9ca3af" strokeWidth="1.3"/><path d="M1 5h12" stroke="#9ca3af" strokeWidth="1.3"/></svg>
              <span><b style={{ color: '#374151' }}>Client:</b> {project?.clientName || 'Not specified'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#6b7280' }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1a4 4 0 014 4c0 3-4 8-4 8S3 8 3 5a4 4 0 014-4z" stroke="#9ca3af" strokeWidth="1.3"/><circle cx="7" cy="5" r="1.5" stroke="#9ca3af" strokeWidth="1.2"/></svg>
              <span><b style={{ color: '#374151' }}>Location:</b> {project?.location || 'Not specified'}</span>
            </div>
          </div>
        </div>
        {/* Right: dates */}
        <div style={{ width: isMobile ? '100%' : '220px', borderLeft: isMobile ? 'none' : '1px solid #f3f4f6', borderTop: isMobile ? '1px solid #f3f4f6' : 'none', paddingLeft: isMobile ? '0' : '24px', paddingTop: isMobile ? '16px' : '0', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="3" width="14" height="12" rx="1.5" stroke="#6b7280" strokeWidth="1.4"/><path d="M5 1v3M11 1v3M1 7h14" stroke="#6b7280" strokeWidth="1.4" strokeLinecap="round"/></svg>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#374151' }}>Project dates</span>
          </div>
          {[
            { label: 'Start date', value: formatDate(project?.startDate) },
            { label: 'Expected completion', value: formatDate(project?.endDate) },
          ].map(row => (
            <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontSize: '13px', color: '#6b7280' }}>{row.label}</span>
              <span style={{ background: '#eff6ff', color: '#1d4ed8', fontSize: '12px', fontWeight: 600, padding: '3px 10px', borderRadius: '6px' }}>{row.value}</span>
            </div>
          ))}
        </div>
        {/* Weather widget */}
        <div style={{width: isMobile ? '100%' : '320px', borderLeft: isMobile ? 'none' : '1px solid #f3f4f6', borderTop: isMobile ? '1px solid #f3f4f6' : 'none', paddingLeft: isMobile ? '0' : '24px', paddingTop: isMobile ? '16px' : '0', flexShrink:0}}>
          <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'14px'}}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round"/><circle cx="12" cy="12" r="4" stroke="#f59e0b" strokeWidth="1.8"/></svg>
            <span style={{fontSize:'13px',fontWeight:600,color:'#374151'}}>Weather</span>
          </div>
          <div style={{display:'flex',gap:'14px'}}>
            {weather ? (
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'6px',flex:1}}>
                <div style={{background:'#f8fafc',borderRadius:7,padding:'6px 8px'}}>
                  <div style={{fontSize:'10px',color:'#6b7280',marginBottom:1}}>Humidity</div>
                  <div style={{fontSize:'12px',fontWeight:700,color:'#374151'}}>{weather.main.humidity}%</div>
                </div>
                <div style={{background:'#f8fafc',borderRadius:7,padding:'6px 8px'}}>
                  <div style={{fontSize:'10px',color:'#6b7280',marginBottom:1}}>Wind</div>
                  <div style={{fontSize:'12px',fontWeight:700,color:'#374151'}}>{Math.round(weather.wind.speed*3.6)} km/h</div>
                </div>
                <div style={{background:'#f8fafc',borderRadius:7,padding:'6px 8px'}}>
                  <div style={{fontSize:'10px',color:'#6b7280',marginBottom:1}}>Feels like</div>
                  <div style={{fontSize:'12px',fontWeight:700,color:'#374151'}}>{Math.round(weather.main.feels_like)}°C</div>
                </div>
                <div style={{background:'#f8fafc',borderRadius:7,padding:'6px 8px'}}>
                  <div style={{fontSize:'10px',color:'#6b7280',marginBottom:1}}>Pressure</div>
                  <div style={{fontSize:'12px',fontWeight:700,color:'#374151'}}>{weather.main.pressure} hPa</div>
                </div>
              </div>
            ) : (
              <div style={{fontSize:'12px',color:'#9ca3af'}}>Loading...</div>
            )}
            <div style={{display:'flex',flexDirection:'column',alignItems:'center',borderLeft:'1px solid #f3f4f6',paddingLeft:'14px',minWidth:'110px'}}>
              {weather && (
                <div style={{textAlign:'center',marginBottom:'8px'}}>
                  <img src={'https://openweathermap.org/img/wn/'+weather.weather[0].icon+'@2x.png'} alt={weather.weather[0].description} style={{width:'44px',height:'44px'}} />
                  <div style={{fontSize:'20px',fontWeight:700,color:'#111827',lineHeight:1}}>{Math.round(weather.main.temp)}°C</div>
                  <div style={{fontSize:'10px',color:'#6b7280',textTransform:'capitalize'}}>{weather.weather[0].description}</div>
                </div>
              )}
              {forecast.length > 0 && (
                <div style={{display:'flex',flexDirection:'column',gap:'3px',width:'100%'}}>
                  <div style={{fontSize:'10px',fontWeight:600,color:'#6b7280',marginBottom:'2px'}}>5-DAY</div>
                  {forecast.map(function(item,i){
                    const date = new Date(item.dt*1000);
                    const day = date.toLocaleDateString('en',{weekday:'short'});
                    const icon = item.weather[0].icon;
                    const temp = Math.round(item.main.temp);
                    const rain = item.pop ? Math.round(item.pop*100) : 0;
                    return (
                      <div key={i} style={{display:'flex',alignItems:'center',gap:'3px'}}>
                        <span style={{fontSize:'10px',color:'#6b7280',width:'24px'}}>{day}</span>
                        <img src={'https://openweathermap.org/img/wn/'+icon+'.png'} alt="" style={{width:'18px',height:'18px'}} />
                        <span style={{fontSize:'11px',fontWeight:700,color:'#111827',flex:1}}>{temp}°</span>
                        {rain > 20 && <span style={{fontSize:'9px',color:'#3b82f6'}}>{rain}%</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Stat tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(5, 1fr)', gap: '14px', marginBottom: '20px' }}>
        {statTiles.map((tile, i) => (
          <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '18px 20px', cursor: 'pointer', transition: 'box-shadow 0.15s' }}
            onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)'}
            onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: tile.accent+'18', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {tile.icon}
              </div>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5 3l4 4-4 4" stroke="#d1d5db" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
            <div style={{ fontSize: '28px', fontWeight: 700, color: '#111827', lineHeight: 1, marginBottom: '4px' }}>{tile.count}</div>
            <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 500 }}>{tile.label}</div>
          </div>
        ))}
        {/* Progress tile */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '16px 18px', cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)'}
          onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, color: '#374151' }}>Project progress</span>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5 3l4 4-4 4" stroke="#d1d5db" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, color: '#16a34a', marginBottom: '8px' }}>{progress}%</div>
          <div style={{ height: '6px', background: '#f3f4f6', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progress}%`, background: '#16a34a', borderRadius: '3px', transition: 'width 0.5s' }}/>
          </div>
        </div>
      </div>

      {/* Bottom row: Next events + Tasks chart */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '16px' }}>

        {/* Next events */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '20px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="3" width="14" height="12" rx="1.5" stroke="#6b7280" strokeWidth="1.4"/><path d="M5 1v3M11 1v3M1 7h14" stroke="#6b7280" strokeWidth="1.4" strokeLinecap="round"/></svg>
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>Next events</span>
            </div>
            <span style={{ fontSize: '12px', color: '#2563eb', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
              View calendar →
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
            {[].length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 0', gap: '10px' }}>
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none"><rect x="4" y="8" width="32" height="28" rx="3" stroke="#d1d5db" strokeWidth="2"/><path d="M4 16h32M13 4v8M27 4v8" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round"/></svg>
                <div style={{ fontSize: '13px', color: '#9ca3af' }}>No upcoming events</div>
              </div>
            ) : [].map((ev, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px 0', borderBottom: i < 3 ? '1px solid #f9fafb' : 'none' }}>
                <div style={{ width: '48px', flexShrink: 0 }}>
                  <div style={{ background: i === 0 ? '#dbeafe' : i === 1 ? '#d1fae5' : i === 2 ? '#fef3c7' : '#ede9fe', borderRadius: '6px', padding: '4px 6px', textAlign: 'center' }}>
                    <div style={{ fontSize: '10px', color: '#6b7280', fontWeight: 500 }}>{ev.day}</div>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#111827' }}>{ev.date}</div>
                  </div>
                </div>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: ev.color, flexShrink: 0 }}/>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>{ev.title}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                    <svg width="11" height="11" viewBox="0 0 11 11" fill="none"><rect x="1" y="1" width="9" height="9" rx="1" stroke="#9ca3af" strokeWidth="1"/></svg>
                    {ev.sub}
                  </div>
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><circle cx="6" cy="6" r="4.5" stroke="#9ca3af" strokeWidth="1.2"/><path d="M6 3.5V6L7.5 7.5" stroke="#9ca3af" strokeWidth="1.2" strokeLinecap="round"/></svg>
                  {ev.time}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tasks by status */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '20px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12V6l3 3 3-3 3 3 3-3v6" stroke="#6b7280" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>Tasks by status</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            <DonutChart data={chartData} total={total || 0} />
            <div style={{ flex: 1 }}>
              {chartData.map((item, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: item.color, display: 'inline-block', flexShrink: 0 }}/>
                    <span style={{ fontSize: '12px', color: '#374151' }}>{item.label}</span>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#111827' }}>
                    {item.count} {total > 0 ? `(${Math.round(item.count/total*100)}%)` : '(0%)'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────




// ── Documents Tab ─────────────────────────────────────────────────────────────
function DocumentsTab({ projectId, docList, setDocList, folders, setFolders }) {
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderCode, setNewFolderCode] = useState('');
  const [parentForNew, setParentForNew] = useState(null);
  const [showUploadDoc, setShowUploadDoc] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedFolders, setExpandedFolders] = useState({});
  const [openMenu, setOpenMenu] = useState(null);
  const [viewMode, setViewMode] = useState('list');

  const rootFolders = folders.filter(function(f){ return !f.parentId; });
  const getChildren = function(folderId){ return folders.filter(function(f){ return f.parentId === folderId; }); };

  const folderDocs = docList.filter(function(d){
    const matchFolder = selectedFolder ? d.folderId === selectedFolder.id : true;
    const matchSearch = !search || (d.title||d.fileName||'').toLowerCase().includes(search.toLowerCase());
    return matchFolder && matchSearch;
  });

  const createFolder = async function(parentId) {
    if (!newFolderName.trim()) return;
    const token = localStorage.getItem('orarch_token');
    const payload = JSON.parse(atob(token.split('.')[1]));
    const orgId = payload.organizationId;
    const res = await fetch(process.env.NEXT_PUBLIC_API_URL + '/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ name: newFolderName, code: newFolderCode, projectId: projectId, organizationId: orgId, parentId: parentId || null }),
    });
    if (res.ok) {
      const folder = await res.json();
      setFolders(function(prev){ return [...prev, folder]; });
      setNewFolderName(''); setNewFolderCode(''); setShowNewFolder(false); setParentForNew(null);
    }
  };

  const deleteFolder = async function(folderId) {
    if (!confirm('Delete this folder?')) return;
    const token = localStorage.getItem('orarch_token');
    await fetch(process.env.NEXT_PUBLIC_API_URL + '/folders/' + folderId, { method:'DELETE', headers:{ Authorization:'Bearer '+token } });
    setFolders(function(prev){ return prev.filter(function(f){ return f.id !== folderId; }); });
    if (selectedFolder && selectedFolder.id === folderId) setSelectedFolder(null);
  };

  const toggleFolder = function(id){ setExpandedFolders(function(prev){ return Object.assign({}, prev, {[id]: !prev[id]}); }); };

  const FolderNode = function({ folder, depth }) {
    const d = depth || 0;
    const children = getChildren(folder.id);
    const isExpanded = expandedFolders[folder.id];
    const isSelected = selectedFolder && selectedFolder.id === folder.id;
    return (
      <div>
        <div style={{display:'flex',alignItems:'center',gap:'4px',padding:'6px 8px 6px '+(16+d*16)+'px',borderRadius:'6px',cursor:'pointer',background:isSelected?'#eff6ff':'transparent',color:isSelected?'#1d4ed8':'#374151',margin:'1px 4px'}}
          onClick={function(){ setSelectedFolder(folder); }}>
          {children.length > 0
            ? <span onClick={function(e){ e.stopPropagation(); toggleFolder(folder.id); }} style={{flexShrink:0,color:'#9ca3af'}}>{isExpanded ? '▾' : '▸'}</span>
            : <span style={{width:'12px',flexShrink:0}}/>}
          <span style={{fontSize:'15px',flexShrink:0}}>📁</span>
          <span style={{fontSize:'12px',fontWeight:isSelected?600:400,flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{folder.name}</span>
          {folder.code && <span style={{fontSize:'10px',color:'#9ca3af',flexShrink:0,marginRight:'2px'}}>{folder.code}</span>}
          <div style={{position:'relative',flexShrink:0}} onClick={function(e){ e.stopPropagation(); }}>
            <button
              onClick={function(e){ e.stopPropagation(); setOpenMenu(openMenu===folder.id?null:folder.id); }}
              style={{background:'none',border:'none',cursor:'pointer',padding:'1px 4px',color:'#9ca3af',fontSize:'14px',lineHeight:1,borderRadius:'3px'}}>⋯</button>
            {openMenu===folder.id&&(
              <div style={{position:'absolute',right:0,top:'100%',background:'#fff',border:'1px solid #e5e7eb',borderRadius:'6px',boxShadow:'0 4px 12px rgba(0,0,0,0.1)',zIndex:100,minWidth:'130px',padding:'4px 0'}}>
                <button onClick={function(e){ e.stopPropagation(); setParentForNew(folder.id); setShowNewFolder(true); setOpenMenu(null); }}
                  style={{display:'flex',alignItems:'center',gap:'8px',width:'100%',padding:'7px 12px',border:'none',background:'none',cursor:'pointer',fontSize:'12px',color:'#374151',textAlign:'left'}}>
                  <span style={{color:'#6b7280'}}>+</span> Add subfolder
                </button>
                <button onClick={function(e){ e.stopPropagation(); deleteFolder(folder.id); setOpenMenu(null); }}
                  style={{display:'flex',alignItems:'center',gap:'8px',width:'100%',padding:'7px 12px',border:'none',background:'none',cursor:'pointer',fontSize:'12px',color:'#dc2626',textAlign:'left'}}>
                  <span>×</span> Delete folder
                </button>
              </div>
            )}
          </div>
        </div>
        {isExpanded && children.map(function(child){ return <FolderNode key={child.id} folder={child} depth={d+1}/>; })}
      </div>
    );
  };

  const extBg    = { DWG:'#dbeafe',PDF:'#fee2e2',DOC:'#dcfce7',DOCX:'#dcfce7',PNG:'#f3e8ff',JPG:'#f3e8ff',JPEG:'#f3e8ff' };
  const extColor = { DWG:'#1d4ed8',PDF:'#991b1b',DOC:'#166534',DOCX:'#166534',PNG:'#7c3aed',JPG:'#7c3aed',JPEG:'#7c3aed' };
  const getExt = function(name){ return ((name||'').split('.').pop()||'').toUpperCase(); };
  const stBg    = { APPROVED:'#dcfce7',PENDING:'#fef9c3',DRAFT:'#f1f5f9',IN_REVIEW:'#ede9fe',REJECTED:'#fee2e2' };
  const stColor = { APPROVED:'#15803d',PENDING:'#a16207',DRAFT:'#64748b',IN_REVIEW:'#7c3aed',REJECTED:'#dc2626' };

  return (
    <div style={{flex:1,display:'flex',overflow:'hidden',height:'100%'}}>
      <div style={{width:'220px',background:'#fff',borderRight:'1px solid #e5e7eb',display:'flex',flexDirection:'column',flexShrink:0}}>
        <div style={{padding:'12px',borderBottom:'1px solid #f3f4f6',display:'flex',alignItems:'center',justifyContent:'space-between',flexShrink:0}}>
          <span style={{fontSize:'11px',fontWeight:700,color:'#374151',textTransform:'uppercase',letterSpacing:'0.5px'}}>Folders</span>
          <button onClick={function(){ setParentForNew(null); setShowNewFolder(true); }}
            style={{background:'#eff6ff',border:'none',borderRadius:'5px',padding:'3px 8px',fontSize:'11px',color:'#2563eb',cursor:'pointer',fontWeight:600}}>+ New</button>
        </div>
        
        <div style={{flex:1,overflowY:'auto'}}>
          {rootFolders.map(function(f){ return <FolderNode key={f.id} folder={f}/>; })}
          {rootFolders.length === 0 && (
            <div style={{padding:'20px 12px',textAlign:'center',fontSize:'11px',color:'#9ca3af'}}>No folders yet.<br/>Click &quot;+ New&quot; to create one.</div>
          )}
        </div>
        
      </div>
      <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden'}}>
        <div style={{padding:'12px 16px',borderBottom:'1px solid #e5e7eb',display:'flex',alignItems:'center',gap:'10px',background:'#fff',flexShrink:0}}>
          <span style={{fontSize:'13px',fontWeight:600,color:'#111827'}}>{selectedFolder ? selectedFolder.name : 'All Documents'}</span>
          <span style={{fontSize:'11px',color:'#9ca3af'}}>({folderDocs.length})</span>
          <input value={search} onChange={function(e){ setSearch(e.target.value); }} placeholder="Search..."
            style={{marginLeft:'auto',border:'1px solid #e5e7eb',borderRadius:'6px',padding:'5px 10px',fontSize:'12px',outline:'none',width:'160px'}} />
          <div style={{display:'flex',gap:'4px',border:'1px solid #e5e7eb',borderRadius:'6px',overflow:'hidden'}}>
            <button onClick={function(){ setViewMode('list'); }} title='List view'
              style={{padding:'5px 10px',border:'none',background:viewMode==='list'?'#2563eb':'#fff',color:viewMode==='list'?'#fff':'#6b7280',cursor:'pointer',fontSize:'13px'}}>&#9776;</button>
            <button onClick={function(){ setViewMode('grid'); }} title='Grid view'
              style={{padding:'5px 10px',border:'none',background:viewMode==='grid'?'#2563eb':'#fff',color:viewMode==='grid'?'#fff':'#6b7280',cursor:'pointer',fontSize:'13px'}}>&#9638;</button>
          </div>
          <button onClick={function(){ setShowUploadDoc(true); }}
            style={{padding:'6px 14px',border:'none',borderRadius:'6px',background:'#2563eb',color:'#fff',fontSize:'12px',fontWeight:600,cursor:'pointer',flexShrink:0}}>+ Upload</button>
        </div>
        {showUploadDoc && (
          <UploadDocumentModal projectId={projectId} folderId={selectedFolder ? selectedFolder.id : null}
            onClose={function(){ setShowUploadDoc(false); }}
            onUploaded={function(doc){ setDocList(function(prev){ return [doc,...prev]; }); setShowUploadDoc(false); }} />
        )}
        <div style={{flex:1,overflowY:'auto'}}>
          {viewMode==='grid' ? (
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))',gap:'12px',padding:'16px'}}>
              {folderDocs.map(function(doc){
                const ext = getExt(doc.fileName);
                return (
                  <div key={doc.id} style={{background:'#fff',border:'1px solid #e5e7eb',borderRadius:'10px',padding:'14px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:'8px',textAlign:'center'}}
                    onMouseEnter={function(e){ e.currentTarget.style.borderColor='#2563eb'; e.currentTarget.style.boxShadow='0 2px 8px rgba(37,99,235,0.1)'; }}
                    onMouseLeave={function(e){ e.currentTarget.style.borderColor='#e5e7eb'; e.currentTarget.style.boxShadow='none'; }}>
                    <div style={{width:'48px',height:'48px',background:extBg[ext]||'#f1f5f9',borderRadius:'8px',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'12px',fontWeight:700,color:extColor[ext]||'#374151'}}>{ext||'FILE'}</div>
                    <div style={{fontSize:'11px',fontWeight:500,color:'#111827',wordBreak:'break-word',lineHeight:1.3}}>{doc.title||doc.fileName}</div>
                    <div style={{display:'flex',gap:'4px',marginTop:'auto'}}>
                      {doc.fileUrl&&<button onClick={function(){ window.open(doc.fileUrl,'_blank'); }} style={{padding:'3px 8px',border:'none',borderRadius:'4px',background:'#eff6ff',color:'#2563eb',fontSize:'10px',fontWeight:600,cursor:'pointer'}}>View</button>}
                      <button onClick={function(){ if(!confirm('Delete?')) return; const token=localStorage.getItem('orarch_token'); fetch(process.env.NEXT_PUBLIC_API_URL+'/documents/'+doc.id,{method:'DELETE',headers:{Authorization:'Bearer '+token}}).then(function(){ setDocList(function(prev){ return prev.filter(function(d){ return d.id!==doc.id; }); }); }); }} style={{padding:'3px 8px',border:'none',borderRadius:'4px',background:'#fee2e2',color:'#dc2626',fontSize:'10px',fontWeight:600,cursor:'pointer'}}>Del</button>
                    </div>
                  </div>
                );
              })}
              {folderDocs.length===0&&<div style={{gridColumn:'1/-1',padding:'48px',textAlign:'center',color:'#9ca3af',fontSize:'13px'}}>No documents in this folder — click Upload to add one</div>}
            </div>
          ) : (
          <table style={{width:'100%',borderCollapse:'collapse'}}>
            <thead><tr style={{background:'#f9fafb',borderBottom:'1px solid #e5e7eb'}}>
              {['Name','Type','Status','Version','Date',''].map(function(h){ return (
                <th key={h} style={{padding:'9px 16px',fontSize:'11px',fontWeight:600,color:'#6b7280',textAlign:'left',textTransform:'uppercase',letterSpacing:'0.4px'}}>{h}</th>
              ); })}
            </tr></thead>
            <tbody>
              {folderDocs.map(function(doc){
                const ext = getExt(doc.fileName);
                return (
                  <tr key={doc.id} style={{borderBottom:'1px solid #f3f4f6',cursor:'pointer'}}
                    onMouseEnter={function(e){ e.currentTarget.style.background='#f9fafb'; }}
                    onMouseLeave={function(e){ e.currentTarget.style.background='transparent'; }}>
                    <td style={{padding:'10px 16px'}}>
                      <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                        <span style={{background:extBg[ext]||'#f1f5f9',color:extColor[ext]||'#374151',fontSize:'10px',fontWeight:700,padding:'2px 5px',borderRadius:'3px',minWidth:'28px',textAlign:'center'}}>{ext||'FILE'}</span>
                        <span style={{fontSize:'13px',fontWeight:500,color:'#111827'}}>{doc.title||doc.fileName}</span>
                      </div>
                    </td>
                    <td style={{padding:'10px 16px',fontSize:'12px',color:'#6b7280'}}>{doc.documentType||'—'}</td>
                    <td style={{padding:'10px 16px'}}>
                      <span style={{background:stBg[doc.status]||'#f1f5f9',color:stColor[doc.status]||'#64748b',fontSize:'11px',fontWeight:600,padding:'2px 7px',borderRadius:'4px'}}>{doc.status||'DRAFT'}</span>
                    </td>
                    <td style={{padding:'10px 16px',fontSize:'12px',color:'#6b7280'}}>v{doc.currentVersion||'1.0'}</td>
                    <td style={{padding:'10px 16px',fontSize:'12px',color:'#6b7280'}}>{doc.createdAt ? new Date(doc.createdAt).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}) : '—'}</td>
                    <td style={{padding:'10px 16px'}}>
                      <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
                        {doc.fileUrl && <button onClick={function(e){ e.stopPropagation(); window.open(doc.fileUrl,'_blank'); }}
                          style={{background:'#eff6ff',border:'none',borderRadius:'4px',padding:'4px 8px',fontSize:'11px',color:'#2563eb',cursor:'pointer',fontWeight:600}}>View</button>}
                        <button onClick={function(e){ e.stopPropagation(); if(!confirm('Delete this document?')) return; const token=localStorage.getItem('orarch_token'); fetch(process.env.NEXT_PUBLIC_API_URL+'/documents/'+doc.id,{method:'DELETE',headers:{Authorization:'Bearer '+token}}).then(function(){ setDocList(function(prev){ return prev.filter(function(d){ return d.id!==doc.id; }); }); }); }}
                          style={{background:'#fee2e2',border:'none',borderRadius:'4px',padding:'4px 8px',fontSize:'11px',color:'#dc2626',cursor:'pointer',fontWeight:600}}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {folderDocs.length === 0 && (
                <tr><td colSpan={5} style={{padding:'48px',textAlign:'center',color:'#9ca3af',fontSize:'13px'}}>
                  {selectedFolder ? 'No documents in this folder — click Upload to add one' : 'No documents yet'}
                </td></tr>
              )}
            </tbody>
          </table>
          )}
        </div>
      </div>
    </div>
  );
}

function UploadDocumentModal({ projectId, folderId, onClose, onUploaded }) {
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({ title:'', documentType:'', discipline:'', description:'' });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { setError('Please select a file'); return; }
    setUploading(true); setError('');
    try {
      const token = localStorage.getItem('orarch_token');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('projectId', projectId);
      const uploadRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/files/upload`, {
        method:'POST', headers:{ Authorization:`Bearer ${token}` }, body: fd,
      });
      const uploadData = await uploadRes.json();
      if (!uploadData.url) { setError('File upload failed'); setUploading(false); return; }

      const docRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/documents`, {
        method:'POST',
        headers:{'Content-Type':'application/json', Authorization:`Bearer ${token}`},
        body: JSON.stringify({
          title: form.title || file.name,
          documentType: form.documentType==='Other'?(form.customDocType||'Other'):form.documentType,
          discipline: form.discipline === 'Other' ? (form.customDiscipline || 'Other') : form.discipline,
          description: form.description,
          projectId,
          fileUrl: uploadData.url,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          folderId: folderId || null,
          status: 'DRAFT',
        }),
      });
      const doc = await docRes.json();
      if (docRes.ok) { onUploaded(doc); onClose(); }
      else setError(doc.message || 'Failed to save document');
    } catch { setError('Network error'); } finally { setUploading(false); }
  };

  const inp = { width:'100%', border:'1px solid #e5e7eb', borderRadius:'8px', padding:'9px 12px', fontSize:'13px', outline:'none', boxSizing:'border-box', background:'#fff' };
  const lbl = { fontSize:'12px', fontWeight:600, color:'#374151', marginBottom:'5px', display:'block' };

  return (
    <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.4)',zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div style={{background:'#fff',borderRadius:'14px',width:'500px',maxHeight:'90vh',overflowY:'auto',boxShadow:'0 20px 60px rgba(0,0,0,0.15)'}}>
        <div style={{padding:'20px 24px',borderBottom:'1px solid #f3f4f6',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <span style={{fontSize:'16px',fontWeight:700,color:'#111827'}}>Upload Document</span>
          <button onClick={onClose} style={{background:'none',border:'none',cursor:'pointer',fontSize:'20px',color:'#9ca3af'}}>×</button>
        </div>
        <form onSubmit={handleSubmit} style={{padding:'20px 24px',display:'flex',flexDirection:'column',gap:'16px'}}>
          {error && <div style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:'6px',padding:'8px 12px',fontSize:'12px',color:'#dc2626'}}>{error}</div>}

          {/* File picker */}
          <div onClick={()=>fileRef.current?.click()}
            style={{border:'2px dashed #d1d5db',borderRadius:'10px',padding:'24px',textAlign:'center',cursor:'pointer',background:'#f9fafb',transition:'border-color 0.15s'}}
            onMouseEnter={e=>e.currentTarget.style.borderColor='#2563eb'}
            onMouseLeave={e=>e.currentTarget.style.borderColor='#d1d5db'}>
            <input ref={fileRef} type="file" style={{display:'none'}} onChange={e=>setFile(e.target.files[0])} />
            {file ? (
              <div style={{fontSize:'13px',color:'#111827',fontWeight:600}}>{file.name} <span style={{color:'#9ca3af',fontWeight:400}}>({(file.size/1024/1024).toFixed(2)} MB)</span></div>
            ) : (
              <>
                <div style={{fontSize:'13px',fontWeight:600,color:'#374151',marginBottom:'4px'}}>Click to select a file</div>
                <div style={{fontSize:'11px',color:'#9ca3af'}}>DWG, PDF, DOC, DOCX, PNG, JPG up to 20MB</div>
              </>
            )}
          </div>

          <div><label style={lbl}>Title</label>
            <input style={inp} placeholder="Document title (optional — uses filename if blank)" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} /></div>

          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'14px'}}>
            <div><label style={lbl}>Type</label>
              <select style={inp} value={form.documentType} onChange={e=>setForm(f=>({...f,documentType:e.target.value}))}>
                <option value="">— Select type —</option>
                {['Plan','Drawing','Blueprint','Report','Contract','Specification','Photo','Permit','Invoice','Meeting Minutes','Other'].map(t=><option key={t} value={t}>{t}</option>)}
              </select>
              {form.documentType==='Other'&&<input value={form.customDocType||''} onChange={e=>setForm(f=>({...f,customDocType:e.target.value}))} placeholder="Enter document type..." style={{...inp,marginTop:'6px'}}/>}
              </div>
            <div><label style={lbl}>Discipline</label>
              <select style={inp} value={form.discipline} onChange={e=>setForm(f=>({...f,discipline:e.target.value}))}>
                <option value="">— Select —</option>
                {['Architecture','Structure','MEP','Electrical','Plumbing','Landscape','Civil','Interior','Facade','Other'].map(d=><option key={d} value={d}>{d}</option>)}
              </select>
              {form.discipline==='Other'&&<input value={form.customDiscipline||''} onChange={e=>setForm(f=>({...f,customDiscipline:e.target.value}))} placeholder="Enter your discipline..." style={{...inp,marginTop:'6px'}}/>}
              </div>
          </div>

          <div><label style={lbl}>Description</label>
            <textarea style={{...inp,minHeight:'70px',resize:'vertical'}} placeholder="Optional notes..." value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} /></div>

          <div style={{display:'flex',gap:'10px',justifyContent:'flex-end'}}>
            <button type="button" onClick={onClose} style={{padding:'9px 20px',border:'1px solid #e5e7eb',borderRadius:'8px',background:'#fff',fontSize:'13px',color:'#374151',cursor:'pointer'}}>Cancel</button>
            <button type="submit" disabled={uploading} style={{padding:'9px 20px',border:'none',borderRadius:'8px',background:uploading?'#93c5fd':'#2563eb',color:'#fff',fontSize:'13px',fontWeight:600,cursor:uploading?'not-allowed':'pointer'}}>
              {uploading?'Uploading...':'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Plans Tab ─────────────────────────────────────────────────────────────────
const PLAN_DISCIPLINES = ['All','Architecture','Structure','MEP','Electrical','Plumbing','Landscape','Other'];
const planStatusBg    = { APPROVED:'#dcfce7', PENDING:'#fef9c3', REJECTED:'#fee2e2', DRAFT:'#f1f5f9', IN_REVIEW:'#ede9fe' };
const planStatusColor = { APPROVED:'#15803d', PENDING:'#a16207', REJECTED:'#dc2626', DRAFT:'#64748b', IN_REVIEW:'#7c3aed' };

function PlansTab({ projectId, docList, onUploadClick }) {
  const [discipline, setDiscipline] = useState('All');
  const [search, setSearch] = useState('');
  const [view, setView] = useState('grid');

  // Filter to plan-type documents (DWG, PDF, images)
  const planDocs = docList.filter(d => {
    const ext = (d.fileName||'').split('.').pop().toUpperCase();
    const isPlan = ext === 'DWG' ||
      (d.documentType||'').toLowerCase().includes('plan') ||
      (d.documentType||'').toLowerCase().includes('drawing') ||
      (d.documentType||'').toLowerCase().includes('blueprint');
    const matchDisc = discipline === 'All' || (d.discipline||'Other') === discipline;
    const matchSearch = !search || (d.title||d.fileName||'').toLowerCase().includes(search.toLowerCase());
    return isPlan && matchDisc && matchSearch;
  });

  const getExt = (fileName='') => fileName.split('.').pop().toUpperCase();
  const extBg    = { DWG:'#dbeafe', PDF:'#fee2e2', PNG:'#dcfce7', JPG:'#dcfce7', JPEG:'#dcfce7', SVG:'#ede9fe' };
  const extColor = { DWG:'#1d4ed8', PDF:'#991b1b', PNG:'#166534', JPG:'#166534', JPEG:'#166534', SVG:'#7c3aed' };

  return (
    <div style={{flex:1,overflowY:'auto',padding:'0 28px 24px',background:'#f9fafb'}}>
      {/* Toolbar */}
      <div style={{display:'flex',gap:'8px',marginBottom:'16px',flexWrap:'wrap',alignItems:'center'}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search plans..."
          style={{border:'1px solid #e5e7eb',borderRadius:'8px',padding:'7px 12px',fontSize:'13px',outline:'none',background:'#fff',width:'200px'}} />
        {PLAN_DISCIPLINES.map(d=>(
          <button key={d} onClick={()=>setDiscipline(d)}
            style={{padding:'5px 12px',borderRadius:'20px',border:`1.5px solid ${discipline===d?'#2563eb':'#e5e7eb'}`,background:discipline===d?'#eff6ff':'#fff',color:discipline===d?'#1d4ed8':'#6b7280',fontSize:'12px',fontWeight:discipline===d?600:400,cursor:'pointer'}}>
            {d}
          </button>
        ))}
        <div style={{marginLeft:'auto',display:'flex',gap:'6px'}}>
          <button onClick={()=>setView('grid')} style={{padding:'6px 10px',border:`1px solid ${view==='grid'?'#2563eb':'#e5e7eb'}`,borderRadius:'6px',background:view==='grid'?'#eff6ff':'#fff',cursor:'pointer',color:view==='grid'?'#1d4ed8':'#6b7280'}}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="1" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/><rect x="8" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/><rect x="1" y="8" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/><rect x="8" y="8" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/></svg>
          </button>
          <button onClick={()=>setView('list')} style={{padding:'6px 10px',border:`1px solid ${view==='list'?'#2563eb':'#e5e7eb'}`,borderRadius:'6px',background:view==='list'?'#eff6ff':'#fff',cursor:'pointer',color:view==='list'?'#1d4ed8':'#6b7280'}}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M1 3h12M1 7h12M1 11h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>
          </button>
        </div>
      </div>

      {/* Grid view */}
      {view === 'grid' && (
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:'16px'}}>
          {planDocs.map(doc => {
            const ext = getExt(doc.fileName);
            const isImage = ['PNG','JPG','JPEG','SVG'].includes(ext);
            return (
              <div key={doc.id}
                style={{background:'#fff',borderRadius:'10px',border:'1px solid #e5e7eb',overflow:'hidden',cursor:'pointer',transition:'box-shadow 0.15s'}}
                onMouseEnter={e=>e.currentTarget.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'}
                onMouseLeave={e=>e.currentTarget.style.boxShadow='none'}
                onClick={()=>window.open(doc.fileUrl,'_blank')}>
                {/* Preview area */}
                <div style={{height:'130px',background:isImage?'#f9fafb':'#f1f5f9',display:'flex',alignItems:'center',justifyContent:'center',borderBottom:'1px solid #f3f4f6',position:'relative'}}>
                  {isImage && doc.fileUrl ? (
                    <img src={doc.fileUrl} alt={doc.title} style={{width:'100%',height:'100%',objectFit:'cover'}} />
                  ) : (
                    <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:'8px'}}>
                      <div style={{width:'48px',height:'56px',background:extBg[ext]||'#f1f5f9',borderRadius:'6px',display:'flex',alignItems:'center',justifyContent:'center',border:`1px solid ${extColor[ext]||'#d1d5db'}33`}}>
                        <span style={{fontSize:'11px',fontWeight:700,color:extColor[ext]||'#374151'}}>{ext}</span>
                      </div>
                    </div>
                  )}
                  <span style={{position:'absolute',top:'8px',right:'8px',background:planStatusBg[doc.status]||'#f1f5f9',color:planStatusColor[doc.status]||'#64748b',fontSize:'10px',fontWeight:600,padding:'2px 6px',borderRadius:'4px'}}>
                    {doc.status||'DRAFT'}
                  </span>
                </div>
                {/* Info */}
                <div style={{padding:'10px 12px'}}>
                  <div style={{fontSize:'12px',fontWeight:600,color:'#111827',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{doc.title||doc.fileName}</div>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:'4px'}}>
                    <span style={{fontSize:'11px',color:'#9ca3af'}}>{doc.discipline||'—'}</span>
                    <span style={{fontSize:'10px',color:'#6b7280'}}>v{doc.currentVersion||'1.0'}</span>
                  </div>
                </div>
              </div>
            );
          })}
          {/* Upload card */}
          <div onClick={onUploadClick}
            style={{background:'#fff',borderRadius:'10px',border:'2px dashed #d1d5db',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'8px',cursor:'pointer',minHeight:'180px',transition:'border-color 0.15s'}}
            onMouseEnter={e=>e.currentTarget.style.borderColor='#2563eb'}
            onMouseLeave={e=>e.currentTarget.style.borderColor='#d1d5db'}>
            <div style={{width:'40px',height:'40px',borderRadius:'50%',background:'#eff6ff',display:'flex',alignItems:'center',justifyContent:'center'}}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 4v12M4 10h12" stroke="#2563eb" strokeWidth="2" strokeLinecap="round"/></svg>
            </div>
            <span style={{fontSize:'12px',fontWeight:600,color:'#2563eb'}}>Upload Plan</span>
          </div>
        </div>
      )}

      {/* List view */}
      {view === 'list' && (
        <div style={{background:'#fff',borderRadius:'10px',border:'1px solid #e5e7eb',overflow:'hidden'}}>
          <table style={{width:'100%',borderCollapse:'collapse'}}>
            <thead><tr style={{background:'#f9fafb',borderBottom:'1px solid #e5e7eb'}}>
              {['Name','Type','Discipline','Status','Version','Date'].map(h=>(
                <th key={h} style={{padding:'10px 16px',fontSize:'11px',fontWeight:600,color:'#6b7280',textAlign:'left',textTransform:'uppercase',letterSpacing:'0.4px'}}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {planDocs.map(doc=>{
                const ext = getExt(doc.fileName);
                return (
                  <tr key={doc.id} onClick={()=>window.open(doc.fileUrl,'_blank')}
                    style={{borderBottom:'1px solid #f9fafb',cursor:'pointer'}}
                    onMouseEnter={e=>e.currentTarget.style.background='#f9fafb'}
                    onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                    <td style={{padding:'11px 16px'}}>
                      <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                        <span style={{background:extBg[ext]||'#f1f5f9',color:extColor[ext]||'#374151',fontSize:'10px',fontWeight:700,padding:'2px 6px',borderRadius:'4px',flexShrink:0}}>{ext}</span>
                        <span style={{fontSize:'13px',fontWeight:500,color:'#111827'}}>{doc.title||doc.fileName}</span>
                      </div>
                    </td>
                    <td style={{padding:'11px 16px',fontSize:'12px',color:'#6b7280'}}>{doc.documentType||'—'}</td>
                    <td style={{padding:'11px 16px',fontSize:'12px',color:'#6b7280'}}>{doc.discipline||'—'}</td>
                    <td style={{padding:'11px 16px'}}>
                      <span style={{background:planStatusBg[doc.status]||'#f1f5f9',color:planStatusColor[doc.status]||'#64748b',fontSize:'11px',fontWeight:600,padding:'2px 8px',borderRadius:'4px'}}>{doc.status||'DRAFT'}</span>
                    </td>
                    <td style={{padding:'11px 16px',fontSize:'12px',color:'#6b7280'}}>v{doc.currentVersion||'1.0'}</td>
                    <td style={{padding:'11px 16px',fontSize:'12px',color:'#6b7280'}}>{doc.createdAt?new Date(doc.createdAt).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'—'}</td>
                  </tr>
                );
              })}
              {planDocs.length===0&&(
                <tr><td colSpan={6} style={{padding:'48px',textAlign:'center'}}>
                  <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:'10px'}}>
                    <svg width="40" height="40" viewBox="0 0 40 40" fill="none"><rect x="4" y="4" width="32" height="32" rx="3" stroke="#d1d5db" strokeWidth="2"/><path d="M12 20h16M12 28h10M20 4v10l4-4" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    <div style={{fontSize:'14px',fontWeight:600,color:'#6b7280'}}>No plans yet</div>
                    <div style={{fontSize:'12px',color:'#9ca3af'}}>Upload DWG, PDF or image files using the button above</div>
                  </div>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Tasks Tab ─────────────────────────────────────────────────────────────────
const TASK_STATUSES = ['Open', 'In Progress', 'Completed', 'Overdue', 'Canceled'];
const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const priorityBg    = { LOW: '#f0fdf4', MEDIUM: '#fefce8', HIGH: '#fef2f2' };
const priorityColor = { LOW: '#16a34a', MEDIUM: '#ca8a04', HIGH: '#dc2626' };
const taskStatusBg    = { 'Open':'#eff6ff','In Progress':'#ede9fe','Completed':'#dcfce7','Overdue':'#fef2f2','Canceled':'#f1f5f9' };
const taskStatusColor = { 'Open':'#1d4ed8','In Progress':'#7c3aed','Completed':'#15803d','Overdue':'#dc2626','Canceled':'#64748b' };

function NewTaskModal({ projectId, onClose, onCreated }) {
  const [form, setForm] = useState({ title:'', description:'', priority:'MEDIUM', assigneeName:'', dueDate:'' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setSaving(true); setError('');
    try {
      const token = localStorage.getItem('orarch_token');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/tasks`, {
        method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${token}`},
        body: JSON.stringify({...form, projectId}),
      });
      const data = await res.json();
      if (res.ok) { onCreated(data); onClose(); } else setError(data.message||'Failed');
    } catch { setError('Network error'); } finally { setSaving(false); }
  };
  const inp = { width:'100%', border:'1px solid #e5e7eb', borderRadius:'8px', padding:'9px 12px', fontSize:'13px', outline:'none', boxSizing:'border-box' };
  return (
    <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.4)',zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div style={{background:'#fff',borderRadius:'14px',width:'480px',maxHeight:'90vh',overflowY:'auto',boxShadow:'0 20px 60px rgba(0,0,0,0.15)'}}>
        <div style={{padding:'20px 24px',borderBottom:'1px solid #f3f4f6',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <span style={{fontSize:'16px',fontWeight:700,color:'#111827'}}>New Task</span>
          <button onClick={onClose} style={{background:'none',border:'none',cursor:'pointer',fontSize:'20px',color:'#9ca3af'}}>×</button>
        </div>
        <form onSubmit={handleSubmit} style={{padding:'20px 24px',display:'flex',flexDirection:'column',gap:'16px'}}>
          {error && <div style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:'6px',padding:'8px 12px',fontSize:'12px',color:'#dc2626'}}>{error}</div>}
          <div><label style={{fontSize:'12px',fontWeight:600,color:'#374151',marginBottom:'5px',display:'block'}}>Task Title *</label>
            <input style={inp} placeholder="e.g. Install roof structure" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} /></div>
          <div><label style={{fontSize:'12px',fontWeight:600,color:'#374151',marginBottom:'5px',display:'block'}}>Description</label>
            <textarea style={{...inp,minHeight:'80px',resize:'vertical'}} placeholder="Task details..." value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} /></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'14px'}}>
            <div><label style={{fontSize:'12px',fontWeight:600,color:'#374151',marginBottom:'5px',display:'block'}}>Priority</label>
              <select style={inp} value={form.priority} onChange={e=>setForm(f=>({...f,priority:e.target.value}))}>
                {TASK_PRIORITIES.map(p=><option key={p} value={p}>{p.charAt(0)+p.slice(1).toLowerCase()}</option>)}
              </select></div>
            <div><label style={{fontSize:'12px',fontWeight:600,color:'#374151',marginBottom:'5px',display:'block'}}>Due Date</label>
              <input type="date" style={inp} value={form.dueDate} onChange={e=>setForm(f=>({...f,dueDate:e.target.value}))} /></div>
          </div>
          <div><label style={{fontSize:'12px',fontWeight:600,color:'#374151',marginBottom:'5px',display:'block'}}>Assigned To</label>
            <input style={inp} placeholder="Assignee name" value={form.assigneeName} onChange={e=>setForm(f=>({...f,assigneeName:e.target.value}))} /></div>
          <div style={{display:'flex',gap:'10px',justifyContent:'flex-end'}}>
            <button type="button" onClick={onClose} style={{padding:'9px 20px',border:'1px solid #e5e7eb',borderRadius:'8px',background:'#fff',fontSize:'13px',color:'#374151',cursor:'pointer'}}>Cancel</button>
            <button type="submit" disabled={saving} style={{padding:'9px 20px',border:'none',borderRadius:'8px',background:saving?'#93c5fd':'#2563eb',color:'#fff',fontSize:'13px',fontWeight:600,cursor:saving?'not-allowed':'pointer'}}>
              {saving?'Creating...':'Create Task'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TasksTab({ projectId, taskList, setTaskList }) {
  const [showNew, setShowNew] = useState(false);
  const [filterStatus, setFilterStatus] = useState('All');
  const [search, setSearch] = useState('');
  const filtered = taskList.filter(t => {
    const matchStatus = filterStatus === 'All' || t.status === filterStatus;
    const matchSearch = !search || t.title.toLowerCase().includes(search.toLowerCase()) || (t.assigneeName||'').toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });
  const handleCreated = (task) => setTaskList(prev => [task, ...prev]);
  const statusCounts = TASK_STATUSES.reduce((acc,s)=>{ acc[s]=taskList.filter(t=>t.status===s).length; return acc; },{});
  const updateStatus = async (task, newStatus) => {
    const token = localStorage.getItem('orarch_token');
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/tasks/${task.id}`, {
      method:'PUT', headers:{'Content-Type':'application/json', Authorization:`Bearer ${token}`},
      body: JSON.stringify({status: newStatus}),
    });
    if (res.ok) setTaskList(prev => prev.map(t => t.id===task.id ? {...t, status:newStatus} : t));
  };
  const deleteTask = async (taskId) => {
    if (!confirm('Delete this task?')) return;
    const token = localStorage.getItem('orarch_token');
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/tasks/${taskId}`, { method:'DELETE', headers:{Authorization:`Bearer ${token}`} });
    setTaskList(prev => prev.filter(t => t.id !== taskId));
  };
  return (
    <div style={{flex:1,overflowY:'auto',background:'#f9fafb'}}>
      {showNew && <NewTaskModal projectId={projectId} onClose={()=>setShowNew(false)} onCreated={handleCreated} />}
      <div style={{display:'flex',gap:'8px',marginBottom:'16px',flexWrap:'wrap',alignItems:'center'}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search tasks..."
          style={{border:'1px solid #e5e7eb',borderRadius:'8px',padding:'7px 12px',fontSize:'13px',outline:'none',background:'#fff',width:'220px'}} />
        {['All',...TASK_STATUSES].map(s=>(
          <button key={s} onClick={()=>setFilterStatus(s)}
            style={{padding:'5px 14px',borderRadius:'20px',border:`1.5px solid ${filterStatus===s?'#2563eb':'#e5e7eb'}`,background:filterStatus===s?'#eff6ff':'#fff',color:filterStatus===s?'#1d4ed8':'#6b7280',fontSize:'12px',fontWeight:filterStatus===s?600:400,cursor:'pointer'}}>
            {s}{s!=='All'&&statusCounts[s]>0?` (${statusCounts[s]})`:''}
          </button>
        ))}
        <button onClick={()=>setShowNew(true)} style={{marginLeft:'auto',padding:'8px 18px',border:'none',borderRadius:'8px',background:'#2563eb',color:'#fff',fontSize:'13px',fontWeight:600,cursor:'pointer'}}>+ New Task</button>
      </div>
      <div style={{background:'#fff',borderRadius:'10px',border:'1px solid #e5e7eb',overflow:'hidden'}}>
        <table style={{width:'100%',borderCollapse:'collapse'}}>
          <thead><tr style={{background:'#f9fafb',borderBottom:'1px solid #e5e7eb'}}>
            {['Title','Priority','Status','Assigned To','Due Date',''].map(h=>(
              <th key={h} style={{padding:'10px 16px',fontSize:'11px',fontWeight:600,color:'#6b7280',textAlign:'left',textTransform:'uppercase',letterSpacing:'0.4px'}}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {filtered.map(task=>(
              <tr key={task.id} style={{borderBottom:'1px solid #f9fafb'}}
                onMouseEnter={e=>e.currentTarget.style.background='#f9fafb'}
                onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                <td style={{padding:'12px 16px'}}>
                  <div style={{fontSize:'13px',fontWeight:600,color:'#111827'}}>{task.title}</div>
                  {task.description&&<div style={{fontSize:'11px',color:'#9ca3af',marginTop:'2px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:'260px'}}>{task.description}</div>}
                </td>
                <td style={{padding:'12px 16px'}}>
                  {task.priority?<span style={{background:priorityBg[task.priority]||'#f9fafb',color:priorityColor[task.priority]||'#374151',fontSize:'11px',fontWeight:600,padding:'2px 8px',borderRadius:'4px'}}>{task.priority}</span>:<span style={{color:'#9ca3af',fontSize:'12px'}}>—</span>}
                </td>
                <td style={{padding:'12px 16px'}}>
                  <select value={task.status||'Open'} onChange={e=>updateStatus(task,e.target.value)}
                    onClick={e=>e.stopPropagation()}
                    style={{background:taskStatusBg[task.status]||'#f1f5f9',color:taskStatusColor[task.status]||'#64748b',border:'none',borderRadius:'4px',fontSize:'11px',fontWeight:600,padding:'2px 6px',cursor:'pointer',outline:'none'}}>
                    {TASK_STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td style={{padding:'12px 16px',fontSize:'13px',color:'#374151'}}>{task.assigneeName||<span style={{color:'#9ca3af'}}>—</span>}</td>
                <td style={{padding:'12px 16px',fontSize:'12px',color:'#6b7280'}}>{task.dueDate?new Date(task.dueDate).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):<span style={{color:'#9ca3af'}}>—</span>}</td>
                <td style={{padding:'12px 16px'}}>
                  <button onClick={()=>deleteTask(task.id)} style={{background:'none',border:'none',cursor:'pointer',color:'#ef4444',fontSize:'13px',padding:'4px 8px',borderRadius:'4px'}} title="Delete">🗑</button>
                </td>
              </tr>
            ))}
            {filtered.length===0&&(
              <tr><td colSpan={6} style={{padding:'48px',textAlign:'center'}}>
                <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:'10px'}}>
                  <svg width="40" height="40" viewBox="0 0 40 40" fill="none"><rect x="6" y="4" width="28" height="32" rx="3" stroke="#d1d5db" strokeWidth="2"/><path d="M12 14h16M12 20h12M12 26h8" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round"/></svg>
                  <div style={{fontSize:'14px',fontWeight:600,color:'#6b7280'}}>{search||filterStatus!=='All'?'No tasks match your filter':'No tasks yet'}</div>
                  {!search&&filterStatus==='All'&&<div style={{fontSize:'12px',color:'#9ca3af'}}>Click "+ New Task" to create your first task</div>}
                </div>
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [newStatus, setNewStatus] = useState('');
  const actionsRef = useRef(null);
  const router = useRouter();
  const { id } = router.query;
  const { user, loading: authLoading } = useAuth();

  const [project, setProject] = useState(null);
  const [docList, setDocList] = useState([]);
  const [taskList, setTaskList] = useState([]);
  const [activeSection, setActiveSection] = useState('overview');
  const [loading, setLoading] = useState(true);

  // Document state (kept from original)
  const [folders, setFolders] = useState([]);
  const [docTypes, setDocTypes] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [showApproval, setShowApproval] = useState(null);
  const [search, setSearch] = useState('');
  const [showAdvSearch, setShowAdvSearch] = useState(false);
  const [advFilter, setAdvFilter] = useState({});
  const [view, setView] = useState('list');
  const [activeDiscipline, setActiveDiscipline] = useState('All');
  const [expandedFolders, setExpandedFolders] = useState({});
  const [showNewDocType, setShowNewDocType] = useState(false);
  const [newDocTypeName, setNewDocTypeName] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [user, authLoading]);

  useEffect(() => {
    if (!id) return;
    loadAll();
  }, [id]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [proj, docs, fols, dts] = await Promise.all([
        projects.get(id),
        documents.list(id),
        foldersApi.list(id).catch(() => []),
        docTypesApi.list(id).catch(() => []),
      ]);
      setProject(proj);
      setDocList(Array.isArray(docs) ? docs : []);
      setFolders(Array.isArray(fols) ? fols : []);
      setDocTypes(Array.isArray(dts) ? dts : []);

      const token = localStorage.getItem('orarch_token');
      const tRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/tasks?projectId=${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (tRes.ok) { const tData = await tRes.json(); setTaskList(Array.isArray(tData) ? tData : []); }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f9fafb' }}>
        <div style={{ fontSize: '14px', color: '#6b7280' }}>Loading...</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div style={{ fontSize: '14px', color: '#6b7280' }}>Project not found</div>
      </div>
    );
  }

  const handleEditSave = async () => {
    if (!project) return;
    try {
      const token = localStorage.getItem('orarch_token');
      await fetch(BASE_URL + '/projects/' + project.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ ...project, ...editForm })
      });
      setProject(p => ({ ...p, ...editForm }));
      setShowEditModal(false);
    } catch(e) { alert('Failed to save changes'); }
  };

  const handleStatusSave = async () => {
    if (!project) return;
    try {
      const token = localStorage.getItem('orarch_token');
      await fetch(BASE_URL + '/projects/' + project.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ ...project, status: newStatus })
      });
      setProject(p => ({ ...p, status: newStatus }));
      setShowStatusModal(false);
    } catch(e) { alert('Failed to update status'); }
  };

  const handleArchive = async () => {
    if (!project || !confirm('Archive this project?')) return;
    try {
      const token = localStorage.getItem('orarch_token');
      await fetch(BASE_URL + '/projects/' + project.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ ...project, status: 'ARCHIVED' })
      });
      router.push('/projects');
    } catch(e) { alert('Failed to archive project'); }
  };

  const handleDeleteProject = async () => {
    if (!project || !confirm('Delete this project? This cannot be undone.')) return;
    try {
      const token = localStorage.getItem('orarch_token');
      await fetch(BASE_URL + '/projects/' + project.id, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + token }
      });
      router.push('/projects');
    } catch(e) { alert('Failed to delete project'); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f9fafb', overflow: 'hidden' }}>
      <Topbar projectName={project?.name} />

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
      {showUpload && <UploadDocumentModal projectId={id} onClose={()=>setShowUpload(false)} onUploaded={(doc)=>{ setDocList(prev=>[doc,...prev]); setShowUpload(false); }} />}

        {/* Mobile sidebar overlay */}
        {isMobile && sidebarOpen && (
          <div onClick={() => setSidebarOpen(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',zIndex:40}} />
        )}
        {/* Dark Sidebar */}
        <aside style={{ width: isMobile ? (sidebarOpen ? '220px' : '0') : '220px', background: '#1e2433', display: 'flex', flexDirection: 'column', flexShrink: 0, overflowY: 'auto', transition:'width 0.25s', overflow:'hidden', position: isMobile ? 'fixed' : 'relative', top: isMobile ? 0 : 'auto', left: isMobile ? 0 : 'auto', height: isMobile ? '100vh' : 'auto', zIndex: isMobile ? 50 : 'auto' }}>
          {/* Project label */}
          <div style={{ padding: '16px 16px 8px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Project</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project.name}</div>
          </div>

          {/* Nav */}
          <nav style={{ padding: '8px 0', flex: 1 }}>
            {NAV_ITEMS.map((item, i) => {
              if (!item) return <div key={'sep'+i} style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '6px 0' }} />;
              const active = activeSection === item.key;
              return (
                <button key={item.key} onClick={() => setActiveSection(item.key)}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', background: active ? 'rgba(37,99,235,0.3)' : 'transparent', border: 'none', borderLeft: active ? '3px solid #3b82f6' : '3px solid transparent', cursor: 'pointer', color: active ? '#fff' : '#94a3b8', fontSize: '13px', fontWeight: active ? 600 : 400, textAlign: 'left', transition: 'all 0.15s' }}
                  onMouseEnter={e => { if (!active) { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = '#fff'; } }}
                  onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94a3b8'; } }}>
                  <span style={{ color: active ? '#3b82f6' : '#6b7280', display: 'flex' }}>{item.icon}</span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main content */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Breadcrumb + header */}
          <div style={{ padding: '16px 28px 0', background: '#f9fafb', flexShrink: 0 }}>
            <div style={{marginBottom:'6px',display:'flex',alignItems:'center',gap:'10px'}}>
              {isMobile && (
                <button onClick={() => setSidebarOpen(true)} style={{background:'none',border:'none',cursor:'pointer',padding:'4px',display:'flex',alignItems:'center'}}>
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 5h14M3 10h14M3 15h14" stroke="#374151" strokeWidth="1.8" strokeLinecap="round"/></svg>
                </button>
              )}
              <button onClick={() => router.push('/projects')} style={{display:'flex',alignItems:'center',gap:'6px',background:'none',border:'none',cursor:'pointer',color:'#6b7280',fontSize:'13px',padding:'4px 0'}}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M10 3L5 8l5 5" stroke="#6b7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Back to Projects
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '14px' }}>
              <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#111827', margin: 0, textTransform: 'capitalize' }}>
                {activeSection === 'overview' ? 'Project Overview' : activeSection === 'compterendu' ? 'Compte rendu' : activeSection.charAt(0).toUpperCase() + activeSection.slice(1)}
              </h1>
              {activeSection === 'overview' && (
                <div style={{ display: 'flex', gap: '10px' }}>
                  
                  <div style={{position:'relative'}} ref={actionsRef}>
                    <button onClick={()=>setShowActions(a=>!a)} style={{padding:'8px 18px',border:'none',borderRadius:'8px',background:'#2563eb',color:'#fff',fontSize:'13px',fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',gap:'6px'}}>
                      Actions
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    {showActions && (
                      <div style={{position:'absolute',right:0,top:'calc(100% + 6px)',background:'#fff',border:'1px solid #e2e8f0',borderRadius:10,boxShadow:'0 8px 24px rgba(0,0,0,0.12)',minWidth:200,zIndex:200,overflow:'hidden'}}>
                        <button onClick={()=>{setShowActions(false);setEditForm({});setShowEditModal(true);}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#1e293b',textAlign:'left'}}>Edit project</button>
                        <button onClick={()=>{setShowActions(false);setNewStatus(project.status||'ACTIVE');setShowStatusModal(true);}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#1e293b',textAlign:'left'}}>Change status</button>
                        <div style={{height:1,background:'#f1f5f9'}}/>
                        <button onClick={()=>{setShowActions(false);handleArchive();}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#d97706',textAlign:'left'}}>Archive project</button>
                        <button onClick={()=>{setShowActions(false);handleDeleteProject();}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#dc2626',textAlign:'left'}}>Delete project</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
              
            </div>
          </div>

          {/* Section content */}
          {activeSection === 'overview' && (
            <OverviewTab project={project} docCount={docList.length} taskList={taskList} onProjectUpdate={(url) => setProject(p => ({...p, imageUrl: url}))} isMobile={isMobile} />
          )}

          {activeSection === 'documents' && (
            <DocumentsTab projectId={id} docList={docList} setDocList={setDocList} folders={folders} setFolders={setFolders} />
          )}
          {false && (
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 28px 24px' }}>
              {/* Search bar */}
              <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', marginTop: '4px' }}>
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search documents..."
                  style={{ flex: 1, border: '1px solid #e5e7eb', borderRadius: '8px', padding: '9px 14px', fontSize: '13px', outline: 'none', background: '#fff' }} />
              </div>
              {/* Document list */}
              <div style={{ background: '#fff', borderRadius: '10px', border: '1px solid #e5e7eb', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                      {['Title', 'Type', 'Status', 'Version', 'Date'].map(h => (
                        <th key={h} style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: '#6b7280', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.4px' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {docList.filter(d => !search || (d.title||d.fileName||'').toLowerCase().includes(search.toLowerCase())).map(doc => (
                      <tr key={doc.id} onClick={() => router.push(`/document-detail?id=${doc.id}&projectId=${id}`)}
                        style={{ borderBottom: '1px solid #f9fafb', cursor: 'pointer' }}
                        onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <td style={{ padding: '12px 16px', fontSize: '13px', color: '#111827', fontWeight: 500 }}>{doc.title || doc.fileName}</td>
                        <td style={{ padding: '12px 16px', fontSize: '12px', color: '#6b7280' }}>{doc.documentType || '—'}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ background: statusBg[doc.status] || '#f1f5f9', color: statusColor[doc.status] || '#64748b', fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '4px' }}>
                            {doc.status || 'DRAFT'}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', fontSize: '12px', color: '#6b7280' }}>v{doc.currentVersion || '1.0'}</td>
                        <td style={{ padding: '12px 16px', fontSize: '12px', color: '#6b7280' }}>{formatDate(doc.createdAt)}</td>
                      </tr>
                    ))}
                    {docList.length === 0 && (
                      <tr><td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#9ca3af', fontSize: '13px' }}>No documents yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Placeholder for other sections */}
          {activeSection === 'plans' && (
            <PlansTab projectId={id} docList={docList} onUploadClick={()=>setShowUpload(true)} />
          )}

          {activeSection === 'tasks' && (
            <div style={{ flex:1, overflowY:'auto', padding:'0 28px 24px', background:'#f9fafb' }}>
              <TasksTab projectId={id} taskList={taskList} setTaskList={setTaskList} />
            </div>
          )}

          {!["overview","documents","tasks","plans"].includes(activeSection) && (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px', color: '#9ca3af' }}>
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><rect x="8" y="8" width="32" height="32" rx="4" stroke="#d1d5db" strokeWidth="2"/><path d="M16 24h16M16 32h10" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round"/></svg>
              <div style={{ fontSize: '15px', fontWeight: 600, color: '#6b7280', textTransform: 'capitalize' }}>{activeSection} — Coming soon</div>
              <div style={{ fontSize: '13px', color: '#9ca3af' }}>This section will be available soon</div>
            </div>
          )}
        </main>
      </div>
      {/* Edit Project Modal */}
      {showEditModal && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.4)',zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center'}} onClick={()=>setShowEditModal(false)}>
          <div style={{background:'#fff',borderRadius:16,padding:32,width:480,maxWidth:'90vw',boxShadow:'0 20px 60px rgba(0,0,0,0.2)'}} onClick={e=>e.stopPropagation()}>
            <h2 style={{margin:'0 0 20px',fontSize:20,fontWeight:700,color:'#1e293b'}}>Edit Project</h2>
            <div style={{display:'flex',flexDirection:'column',gap:14}}>
              <div>
                <label style={{fontSize:13,fontWeight:600,color:'#64748b',display:'block',marginBottom:4}}>Project Name</label>
                <input defaultValue={project.name||''} onChange={e=>setEditForm(f=>({...f,name:e.target.value}))} style={{width:'100%',padding:'10px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,fontSize:14,outline:'none',boxSizing:'border-box'}} />
              </div>
              <div>
                <label style={{fontSize:13,fontWeight:600,color:'#64748b',display:'block',marginBottom:4}}>Location</label>
                <input defaultValue={project.location||''} onChange={e=>setEditForm(f=>({...f,location:e.target.value}))} style={{width:'100%',padding:'10px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,fontSize:14,outline:'none',boxSizing:'border-box'}} />
              </div>
              <div>
                <label style={{fontSize:13,fontWeight:600,color:'#64748b',display:'block',marginBottom:4}}>Description</label>
                <textarea defaultValue={project.description||''} onChange={e=>setEditForm(f=>({...f,description:e.target.value}))} rows={3} style={{width:'100%',padding:'10px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,fontSize:14,outline:'none',resize:'vertical',boxSizing:'border-box'}} />
              </div>
            </div>
            <div style={{display:'flex',gap:10,marginTop:24,justifyContent:'flex-end'}}>
              <button onClick={()=>setShowEditModal(false)} style={{padding:'10px 20px',border:'1.5px solid #e2e8f0',borderRadius:8,background:'#fff',color:'#64748b',fontWeight:600,cursor:'pointer',fontSize:14}}>Cancel</button>
              <button onClick={handleEditSave} style={{padding:'10px 20px',border:'none',borderRadius:8,background:'#2563eb',color:'#fff',fontWeight:600,cursor:'pointer',fontSize:14}}>Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* Change Status Modal */}
      {showStatusModal && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.4)',zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center'}} onClick={()=>setShowStatusModal(false)}>
          <div style={{background:'#fff',borderRadius:16,padding:32,width:400,maxWidth:'90vw',boxShadow:'0 20px 60px rgba(0,0,0,0.2)'}} onClick={e=>e.stopPropagation()}>
            <h2 style={{margin:'0 0 20px',fontSize:20,fontWeight:700,color:'#1e293b'}}>Change Status</h2>
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              {['ACTIVE','ON_HOLD','COMPLETED','CANCELLED'].map(s=>(
                <button key={s} onClick={()=>setNewStatus(s)} style={{padding:'12px 16px',border:'2px solid',borderColor:newStatus===s?'#2563eb':'#e2e8f0',borderRadius:10,background:newStatus===s?'#eff6ff':'#fff',color:newStatus===s?'#2563eb':'#1e293b',fontWeight:600,cursor:'pointer',fontSize:14,textAlign:'left'}}>
                  {s.replace('_',' ')}
                </button>
              ))}
            </div>
            <div style={{display:'flex',gap:10,marginTop:24,justifyContent:'flex-end'}}>
              <button onClick={()=>setShowStatusModal(false)} style={{padding:'10px 20px',border:'1.5px solid #e2e8f0',borderRadius:8,background:'#fff',color:'#64748b',fontWeight:600,cursor:'pointer',fontSize:14}}>Cancel</button>
              <button onClick={handleStatusSave} style={{padding:'10px 20px',border:'none',borderRadius:8,background:'#2563eb',color:'#fff',fontWeight:600,cursor:'pointer',fontSize:14}}>Update Status</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
