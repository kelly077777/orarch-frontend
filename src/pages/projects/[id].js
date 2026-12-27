import { openFile, SignedImg } from '../../components/fileAccess';
import { ApprovalsView } from '../approvals';
import { useT } from '../../lib/i18n';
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
import { setUrlParam, getUrlParam } from '../../lib/urlParam';
import NewObservationModal from '../../components/NewObservationModal';
import { useAuth } from '../../hooks/useAuth';
import { usePerms } from '../../lib/perms';
import WeatherPanel from '../../components/WeatherPanel';
import LocationPicker from '../../components/LocationPicker';
import PdfThumb from '../../components/PdfThumb';
import EditPlanModal from '../../components/EditPlanModal';
import PlanFolders from '../../components/PlanFolders';
import ConfirmDialog from '../../components/ConfirmDialog';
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

function remaining(p) {
  if (!p || !p.endDate) return null;
  const end = new Date(p.endDate);
  if (isNaN(end.getTime())) return null;
  if (String(p.status || '').toUpperCase() === 'COMPLETED') return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const n = Math.round((end - today) / 86400000);
  if (n < 0) return { text: Math.abs(n) + (Math.abs(n) === 1 ? ' day overdue' : ' days overdue'), color: '#dc2626' };
  if (n === 0) return { text: 'Due today', color: '#d97706' };
  return { text: n + (n === 1 ? ' day left' : ' days left'), color: n <= 7 ? '#d97706' : '#16a34a' };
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
  { key:'approvals', label:'Approvals', icon: (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4 9.5l3.2 3.2L14 5.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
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
    if (!(await window.askConfirm('Remove project photo?'))) return;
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
          <SignedImg src={project.imageUrl} alt="project" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
            <SignedImg src={project.imageUrl} alt="project" style={{maxWidth:'90vw',maxHeight:'90vh',borderRadius:'12px',boxShadow:'0 20px 60px rgba(0,0,0,0.5)',objectFit:'contain'}} />
            <button onClick={() => setLightbox(false)} style={{position:'absolute',top:'-14px',right:'-14px',width:'32px',height:'32px',borderRadius:'50%',border:'none',background:'#fff',cursor:'pointer',fontSize:'16px',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(0,0,0,0.3)'}}>✕</button>
          </div>
        </div>
      )}

    </div>
  );
}

function OverviewTab({ project, docCount, taskList, onProjectUpdate, isMobile, events = [], onViewCalendar }) {
  const t = useT();
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  const normStatus = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '');
  const completed = taskList.filter(t => normStatus(t.status) === 'COMPLETED').length;
  const inProgress = taskList.filter(t => normStatus(t.status) === 'INPROGRESS').length;
  const pending = taskList.filter(t => ['PENDING', 'OPEN'].includes(normStatus(t.status))).length;
  const overdue = taskList.filter(t => normStatus(t.status) === 'OVERDUE').length;
  const total = taskList.length;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  const chartData = [
    { label: 'Completed', count: completed || 0, color: '#10b981' },
    { label: 'In progress', count: inProgress || 0, color: '#3b82f6' },
    { label: 'Pending', count: pending || 0, color: '#f59e0b' },
    { label: 'Overdue', count: overdue || 0, color: '#ef4444' },
  ];

  const nextEvents = events.filter(function (e) { const s = evDate(e.startTime); return s && s >= new Date(new Date().setHours(0, 0, 0, 0)); })
    .sort(function (a, b) { return evDate(a.startTime) - evDate(b.startTime); })
    .slice(0, 4)
    .map(function (e, i) {
      const s = evDate(e.startTime);
      const hhmm = pad2(s.getHours()) + ':' + pad2(s.getMinutes());
      return { day: s.toLocaleDateString('en-GB', { weekday: 'short' }), date: s.getDate() + ' ' + s.toLocaleDateString('en-GB', { month: 'short' }), color: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'][i % 4], title: e.title, time: hhmm, location: e.location || '', place: e.location || '' };
    });

  const statTiles = [
    { label: 'Documents', count: docCount, accent: '#2563eb',
      icon: (<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)
    },
    { label: 'Observations', count: 0, accent: '#d97706',
      icon: (<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#d97706" strokeWidth="1.8"/><path d="M12 8v4M12 16h.01" stroke="#d97706" strokeWidth="2" strokeLinecap="round"/></svg>)
    },
    { label: 'Tasks in progress', count: inProgress, accent: '#059669',
      icon: (<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M9 11l3 3L22 4" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)
    },
    { label: 'Upcoming events', count: events.filter(function (e) { const s = evDate(e.startTime); return s && s >= new Date(new Date().setHours(0, 0, 0, 0)); }).length, accent: '#7c3aed',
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
              {(() => {
                const st = project?.status || 'ACTIVE';
                const map = {
                  ACTIVE:    { bg: '#dcfce7', fg: '#15803d', dot: '#16a34a', label: 'Active' },
                  ON_HOLD:   { bg: '#fef9c3', fg: '#a16207', dot: '#ca8a04', label: 'On hold' },
                  COMPLETED: { bg: '#dbeafe', fg: '#1d4ed8', dot: '#2563eb', label: 'Completed' },
                  CANCELLED: { bg: '#fee2e2', fg: '#b91c1c', dot: '#dc2626', label: 'Cancelled' },
                  ARCHIVED:  { bg: '#f1f5f9', fg: '#64748b', dot: '#94a3b8', label: 'Archived' }
                };
                const s = map[st] || map.ACTIVE;
                return (
                  <span style={{ background: s.bg, color: s.fg, fontSize: '12px', fontWeight: 600, padding: '3px 10px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: s.dot, display: 'inline-block' }}></span>
                    {s.label}
                  </span>
                );
              })()}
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
            { label: 'Start date', value: formatDate(project?.startDate), note: null },
            { label: 'Expected completion', value: formatDate(project?.endDate), note: remaining(project) },
          ].map(row => (
            <div key={row.label} style={{ marginBottom: '12px' }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>{row.label}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ background: '#eff6ff', color: '#1d4ed8', fontSize: '12px', fontWeight: 600, padding: '3px 10px', borderRadius: '6px', whiteSpace: 'nowrap' }}>{row.value}</span>
                {row.note ? <span style={{ fontSize: '11px', fontWeight: 600, color: row.note.color }}>{row.note.text}</span> : null}
              </div>
            </div>
          ))}
        </div>
        
      </div>

      <div style={{ marginBottom: '20px' }}><WeatherPanel location={project?.location} t={t} /></div>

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
            <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 500 }}>{t(tile.label)}</div>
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
            <span onClick={onViewCalendar} style={{ fontSize: '12px', color: '#2563eb', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
              View calendar →
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
            {nextEvents.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 0', gap: '10px' }}>
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none"><rect x="4" y="8" width="32" height="28" rx="3" stroke="#d1d5db" strokeWidth="2"/><path d="M4 16h32M13 4v8M27 4v8" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round"/></svg>
                <div style={{ fontSize: '13px', color: '#9ca3af' }}>No upcoming events</div>
              </div>
            ) : nextEvents.map((ev, i) => (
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
  const perms = usePerms();
  const [selectedFolder, setSelectedFolderRaw] = useState(null);
  const setSelectedFolder = function (f) {
    setSelectedFolderRaw(f);
    setUrlParam('dfolder', f ? f.id : null);
  };
  useEffect(function () {
    function sync() {
      const fid = getUrlParam('dfolder');
      const found = fid ? (folders || []).find(function (x) { return x.id === fid; }) : null;
      setSelectedFolderRaw(found || null);
    }
    sync();
    window.addEventListener('popstate', sync);
    return function () { window.removeEventListener('popstate', sync); };
  }, [folders]);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderCode, setNewFolderCode] = useState('');
  const [parentForNew, setParentForNew] = useState(null);
  const [showUploadDoc, setShowUploadDoc] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedFolders, setExpandedFolders] = useState({});
  const [openMenu, setOpenMenu] = useState(null);
  const [viewMode, setViewMode] = useState('list');
  const moveDocTo = function (docId, folderId) {
    let token = '';
    try { token = localStorage.getItem('orarch_token') || ''; } catch (e) {}
    fetch(process.env.NEXT_PUBLIC_API_URL + '/documents/' + docId, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ folderId: folderId }) })
      .then(function (r) { if (!r.ok) throw new Error('move'); })
      .then(function () { setDocList(function (prev) { return prev.map(function (d) { return d.id === docId ? Object.assign({}, d, { folderId: folderId }) : d; }); }); })
      .catch(function () { window.notify('Could not move the document.'); });
  };

  const isPlanDoc = function (d) {
    const t = (d.documentType || '').toLowerCase();
    return (((d.fileName || '').split('.').pop()) || '').toUpperCase() === 'DWG' || /plan|drawing|blueprint/.test(t);
  };
  const rootFolders = folders.filter(function(f){ return !f.parentId; });
  const getChildren = function(folderId){ return folders.filter(function(f){ return f.parentId === folderId; }); };

  const folderDocs = docList.filter(function(d){
    if (isPlanDoc(d)) return false;
    const matchFolder = selectedFolder ? d.folderId === selectedFolder.id : (search ? true : (!d.folderId || !folders.some(function (f) { return f.id === d.folderId; })));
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
    if (!(await window.askConfirm('Delete this folder?'))) return;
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
                {perms.canWrite && <button onClick={function(e){ e.stopPropagation(); setParentForNew(folder.id); setShowNewFolder(true); setOpenMenu(null); }}
                  style={{display:'flex',alignItems:'center',gap:'8px',width:'100%',padding:'7px 12px',border:'none',background:'none',cursor:'pointer',fontSize:'12px',color:'#374151',textAlign:'left'}}>
                  <span style={{color:'#6b7280'}}>+</span> Add subfolder
                </button>}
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
          {perms.canWrite && <button onClick={function(){ setShowUploadDoc(true); }}
            style={{padding:'6px 14px',border:'none',borderRadius:'6px',background:'#2563eb',color:'#fff',fontSize:'12px',fontWeight:600,cursor:'pointer',flexShrink:0}}>+ Upload</button>}
        </div>
        <div style={{padding:'12px 16px 0',flexShrink:0}}>
          <PlanFolders projectId={projectId} folders={folders} setFolders={setFolders} docs={docList.filter(function (d) { return !isPlanDoc(d); }).map(function (d) { return Object.assign({}, d, { documentType: 'plan' }); })} current={selectedFolder} onSelect={setSelectedFolder} canWrite={perms.canWrite} canDelete={perms.canDelete} onMove={moveDocTo} rootLabel="All documents" scope="DOCUMENTS" />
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
                  <div key={doc.id} draggable={perms.canWrite} onDragStart={function(e){ e.dataTransfer.setData('text/plain', String(doc.id)); }} style={{background:'#fff',border:'1px solid #e5e7eb',borderRadius:'10px',padding:'14px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:'8px',textAlign:'center'}}
                    onMouseEnter={function(e){ e.currentTarget.style.borderColor='#2563eb'; e.currentTarget.style.boxShadow='0 2px 8px rgba(37,99,235,0.1)'; }}
                    onMouseLeave={function(e){ e.currentTarget.style.borderColor='#e5e7eb'; e.currentTarget.style.boxShadow='none'; }}>
                    <div style={{width:'48px',height:'48px',background:extBg[ext]||'#f1f5f9',borderRadius:'8px',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'12px',fontWeight:700,color:extColor[ext]||'#374151'}}>{ext||'FILE'}</div>
                    <div style={{fontSize:'11px',fontWeight:500,color:'#111827',wordBreak:'break-word',lineHeight:1.3}}>{doc.title||doc.fileName}</div>
                    <div style={{display:'flex',gap:'4px',marginTop:'auto'}}>
                      <button onClick={function(){ window.location.href='/document-detail/?id='+doc.id+'&projectId='+doc.projectId; }} style={{padding:'3px 8px',border:'none',borderRadius:'4px',background:'#f1f5f9',color:'#374151',fontSize:'10px',fontWeight:600,cursor:'pointer'}}>Details</button>{doc.fileUrl&&<button onClick={function(){ openFile(doc.fileUrl); }} style={{padding:'3px 8px',border:'none',borderRadius:'4px',background:'#eff6ff',color:'#2563eb',fontSize:'10px',fontWeight:600,cursor:'pointer'}}>View</button>}
                      {perms.canDelete && <button onClick={async function(){ if(!(await window.askConfirm('Delete?'))) return; const token=localStorage.getItem('orarch_token'); fetch(process.env.NEXT_PUBLIC_API_URL+'/documents/'+doc.id,{method:'DELETE',headers:{Authorization:'Bearer '+token}}).then(function(){ setDocList(function(prev){ return prev.filter(function(d){ return d.id!==doc.id; }); }); }); }} style={{padding:'3px 8px',border:'none',borderRadius:'4px',background:'#fee2e2',color:'#dc2626',fontSize:'10px',fontWeight:600,cursor:'pointer'}}>Del</button>}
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
                  <tr key={doc.id} draggable={perms.canWrite} onDragStart={function(e){ e.dataTransfer.setData('text/plain', String(doc.id)); }} style={{borderBottom:'1px solid #f3f4f6',cursor:'pointer'}}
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
                        <button onClick={function(e){ e.stopPropagation(); window.location.href='/document-detail/?id='+doc.id+'&projectId='+doc.projectId; }} style={{background:'#f1f5f9',border:'none',borderRadius:'4px',padding:'4px 8px',fontSize:'11px',color:'#374151',cursor:'pointer',fontWeight:600}}>Details</button>{doc.fileUrl && <button onClick={function(e){ e.stopPropagation(); openFile(doc.fileUrl); }}
                          style={{background:'#eff6ff',border:'none',borderRadius:'4px',padding:'4px 8px',fontSize:'11px',color:'#2563eb',cursor:'pointer',fontWeight:600}}>View</button>}
                        {perms.canDelete && <button onClick={async function(e){ e.stopPropagation(); if(!(await window.askConfirm('Delete this document?'))) return; const token=localStorage.getItem('orarch_token'); fetch(process.env.NEXT_PUBLIC_API_URL+'/documents/'+doc.id,{method:'DELETE',headers:{Authorization:'Bearer '+token}}).then(function(){ setDocList(function(prev){ return prev.filter(function(d){ return d.id!==doc.id; }); }); }); }}
                          style={{background:'#fee2e2',border:'none',borderRadius:'4px',padding:'4px 8px',fontSize:'11px',color:'#dc2626',cursor:'pointer',fontWeight:600}}>Delete</button>}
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

function PlansTab({ projectId, docList, setDocList, folders = [], setFolders = function () {}, onUploadClick }) {
  const perms = usePerms();
  const [discipline, setDiscipline] = useState('All');
  const [search, setSearch] = useState('');
  const [view, setView] = useState('grid');
  const [editDoc, setEditDoc] = useState(null);
  const [confirmDoc, setConfirmDoc] = useState(null);
  const [curFolder, setCurFolderRaw] = useState(null);
  const setCurFolder = function (f) {
    setCurFolderRaw(f);
    setUrlParam('pfolder', f ? f.id : null);
  };
  useEffect(function () {
    function sync() {
      const fid = getUrlParam('pfolder');
      const found = fid ? (folders || []).find(function (x) { return x.id === fid; }) : null;
      setCurFolderRaw(found || null);
    }
    sync();
    window.addEventListener('popstate', sync);
    return function () { window.removeEventListener('popstate', sync); };
  }, [folders]);
  const [showUploadPlan, setShowUploadPlan] = useState(false);
  const openDoc = function (doc) { window.location.href = '/document-detail/?id=' + doc.id + '&projectId=' + (doc.projectId || projectId); };
  const moveDoc = function (docId, folderId) {
    let token = '';
    try { token = localStorage.getItem('orarch_token') || ''; } catch (e) {}
    fetch(process.env.NEXT_PUBLIC_API_URL + '/documents/' + docId, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ folderId: folderId }) })
      .then(function (r) { if (!r.ok) throw new Error('move'); return r; })
      .then(function () { setDocList(function (prev) { return prev.map(function (d) { return d.id === docId ? Object.assign({}, d, { folderId: folderId }) : d; }); }); })
      .catch(function () { window.notify('Could not move the plan.'); });
  };
  const deletePlan = function (doc) { setConfirmDoc(doc); };
  const runDelete = function (doc) {
    let token = '';
    try { token = localStorage.getItem('orarch_token') || ''; } catch (e) {}
    fetch(process.env.NEXT_PUBLIC_API_URL + '/documents/' + doc.id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } })
      .then(function (r) { if (!r.ok) throw new Error('delete'); setDocList(function (prev) { return prev.filter(function (d) { return d.id !== doc.id; }); }); })
      .catch(function () { window.notify('Could not delete the plan.'); });
  };

  // Filter to plan-type documents (DWG, PDF, images)
  const planDocs = docList.filter(d => {
    const ext = (d.fileName||'').split('.').pop().toUpperCase();
    const isPlan = ext === 'DWG' ||
      (d.documentType||'').toLowerCase().includes('plan') ||
      (d.documentType||'').toLowerCase().includes('drawing') ||
      (d.documentType||'').toLowerCase().includes('blueprint');
    const matchDisc = discipline === 'All' || (d.discipline||'Other') === discipline;
    const matchSearch = !search || (d.title||d.fileName||'').toLowerCase().includes(search.toLowerCase());
    const inFolder = curFolder ? d.folderId === curFolder.id : (search ? true : (!d.folderId || !folders.some(function (f) { return f.id === d.folderId; })));
    return isPlan && matchDisc && matchSearch && inFolder;
  });

  const getExt = (fileName='') => fileName.split('.').pop().toUpperCase();
  const extBg    = { DWG:'#dbeafe', PDF:'#fee2e2', PNG:'#dcfce7', JPG:'#dcfce7', JPEG:'#dcfce7', SVG:'#ede9fe' };
  const extColor = { DWG:'#1d4ed8', PDF:'#991b1b', PNG:'#166534', JPG:'#166534', JPEG:'#166534', SVG:'#7c3aed' };

  return (
    <div style={{flex:1,overflowY:'auto',padding:'0 28px 24px',background:'#f9fafb'}}>
      {editDoc && <EditPlanModal doc={editDoc} folders={folders} onClose={()=>setEditDoc(null)} onSaved={function(u){ setDocList(function(prev){ return prev.map(function(d){ return d.id===u.id ? Object.assign({}, d, u) : d; }); }); setEditDoc(null); }} />}
      {showUploadPlan && <UploadDocumentModal projectId={projectId} folderId={curFolder ? curFolder.id : null} onClose={()=>setShowUploadPlan(false)} onUploaded={function(doc){ setDocList(function(prev){ return [doc,...prev]; }); setShowUploadPlan(false); }} />}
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

      <PlanFolders projectId={projectId} folders={folders} setFolders={setFolders} docs={docList} current={curFolder} onSelect={setCurFolder} canWrite={perms.canWrite} canDelete={perms.canDelete} onMove={moveDoc} />
      <ConfirmDialog open={!!confirmDoc} title="Delete plan?" message={confirmDoc ? '"' + (confirmDoc.title || confirmDoc.fileName) + '" will be permanently deleted. This cannot be undone.' : ''} confirmLabel="Delete" onCancel={function () { setConfirmDoc(null); }} onConfirm={function () { const d = confirmDoc; setConfirmDoc(null); if (d) runDelete(d); }} />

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
                draggable={perms.canWrite} onDragStart={function(e){ e.dataTransfer.setData('text/plain', String(doc.id)); }} onClick={()=>openDoc(doc)}>
                {/* Preview area */}
                <div style={{height:'130px',background:isImage?'#f9fafb':'#f1f5f9',display:'flex',alignItems:'center',justifyContent:'center',borderBottom:'1px solid #f3f4f6',position:'relative'}}>
                  {ext === 'PDF' && doc.fileUrl ? (
                    <PdfThumb src={doc.fileUrl} />
                  ) : isImage && doc.fileUrl ? (
                    <SignedImg src={doc.fileUrl} alt={doc.title} style={{width:'100%',height:'100%',objectFit:'cover'}} />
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
                  <div style={{display:'flex',gap:'6px',marginTop:'8px'}}>{perms.canWrite && <button onClick={function(e){ e.stopPropagation(); setEditDoc(doc); }} style={{flex:1,padding:'4px 0',border:'1px solid #e5e7eb',borderRadius:'6px',background:'#fff',color:'#2563eb',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>Edit</button>}{perms.canDelete && <button onClick={function(e){ e.stopPropagation(); deletePlan(doc); }} style={{flex:1,padding:'4px 0',border:'1px solid #fecaca',borderRadius:'6px',background:'#fff',color:'#dc2626',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>Delete</button>}</div>
                </div>
              </div>
            );
          })}
          {/* Upload card */}
          {perms.canWrite && <div onClick={()=>setShowUploadPlan(true)}
            style={{background:'#fff',borderRadius:'10px',border:'2px dashed #d1d5db',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'8px',cursor:'pointer',minHeight:'180px',transition:'border-color 0.15s'}}
            onMouseEnter={e=>e.currentTarget.style.borderColor='#2563eb'}
            onMouseLeave={e=>e.currentTarget.style.borderColor='#d1d5db'}>
            <div style={{width:'40px',height:'40px',borderRadius:'50%',background:'#eff6ff',display:'flex',alignItems:'center',justifyContent:'center'}}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 4v12M4 10h12" stroke="#2563eb" strokeWidth="2" strokeLinecap="round"/></svg>
            </div>
            <span style={{fontSize:'12px',fontWeight:600,color:'#2563eb'}}>Upload Plan</span>
          </div>}
        </div>
      )}

      {/* List view */}
      {view === 'list' && (
        <div style={{background:'#fff',borderRadius:'10px',border:'1px solid #e5e7eb',overflow:'hidden'}}>
          <table style={{width:'100%',borderCollapse:'collapse'}}>
            <thead><tr style={{background:'#f9fafb',borderBottom:'1px solid #e5e7eb'}}>
              {['Name','Type','Discipline','Status','Version','Date',''].map(h=>(
                <th key={h} style={{padding:'10px 16px',fontSize:'11px',fontWeight:600,color:'#6b7280',textAlign:'left',textTransform:'uppercase',letterSpacing:'0.4px'}}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {planDocs.map(doc=>{
                const ext = getExt(doc.fileName);
                return (
                  <tr key={doc.id} draggable={perms.canWrite} onDragStart={function(e){ e.dataTransfer.setData('text/plain', String(doc.id)); }} onClick={()=>openDoc(doc)}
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
                    <td style={{padding:'11px 16px'}}>{perms.canWrite && <button onClick={function(e){ e.stopPropagation(); setEditDoc(doc); }} style={{padding:'3px 10px',border:'1px solid #e5e7eb',borderRadius:'6px',background:'#fff',color:'#2563eb',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>Edit</button>}{perms.canDelete && <button onClick={function(e){ e.stopPropagation(); deletePlan(doc); }} style={{marginLeft:'6px',padding:'3px 10px',border:'1px solid #fecaca',borderRadius:'6px',background:'#fff',color:'#dc2626',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>Delete</button>}</td>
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
  const [form, setForm] = useState({ title:'', description:'', priority:'MEDIUM', assigneeName:'', assignedTo:'', dueDate:'' });
  const [people, setPeople] = useState([]);
  useEffect(function () {
    let alive = true;
    const h = { Authorization: 'Bearer ' + localStorage.getItem('orarch_token') };
    const base = process.env.NEXT_PUBLIC_API_URL;
    Promise.all([
      fetch(base + '/projects/' + projectId + '/members', { headers: h }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch(base + '/users', { headers: h }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
    ]).then(function (res) {
      if (!alive) return;
      const members = Array.isArray(res[0]) ? res[0] : [];
      const users = Array.isArray(res[1]) ? res[1] : [];
      const out = [];
      members.forEach(function (m) {
        const u = users.find(function (x) { return x.id === m.userId; });
        if (!u) return;
        const name = (((u.firstName || '') + ' ' + (u.lastName || '')).trim()) || u.email;
        const company = u.company || '';
        out.push({ id: u.id, display: name + (company ? ' · ' + company : ''), label: name + ' · ' + u.email + (company ? ' · ' + company : '') });
      });
      out.sort(function (a, b) { return a.display.localeCompare(b.display); });
      setPeople(out);
    });
    return function () { alive = false; };
  }, [projectId]);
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
            <select style={inp} value={form.assignedTo} onChange={function (e) { const v = e.target.value; const p = people.find(function (x) { return x.id === v; }); setForm(function (f) { return Object.assign({}, f, { assignedTo: v, assigneeName: p ? p.display : '' }); }); }}>
              <option value="">{people.length ? 'Select a team member' : 'No team members in this project'}</option>
              {people.map(function (p) { return <option key={p.id} value={p.id}>{p.label}</option>; })}
            </select></div>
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
  const perms = usePerms();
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
    if (!(await window.askConfirm('Delete this task?'))) return;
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
        {perms.canWrite && <button onClick={()=>setShowNew(true)} style={{marginLeft:'auto',padding:'8px 18px',border:'none',borderRadius:'8px',background:'#2563eb',color:'#fff',fontSize:'13px',fontWeight:600,cursor:'pointer'}}>+ New Task</button>}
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
                  {perms.canDelete && <button onClick={()=>deleteTask(task.id)} style={{background:'none',border:'none',cursor:'pointer',color:'#ef4444',fontSize:'13px',padding:'4px 8px',borderRadius:'4px'}} title="Delete">🗑</button>}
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

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://app.orarch247.fr/api';

function evDate(v) {
  if (!v) return null;
  if (Array.isArray(v)) return new Date(v[0], v[1] - 1, v[2], v[3] || 0, v[4] || 0);
  return new Date(v);
}
function pad2(n) { return String(n).padStart(2, '0'); }
function toLocalInput(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function CalendarTab({ projectId, events, setEvents }) {
  const perms = usePerms();
  const [month, setMonth] = useState(function () { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', location: '', startTime: '', endTime: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const authHeaders = function () {
    return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('orarch_token') };
  };

  const openNew = function (day) {
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0);
    setForm({ title: '', description: '', location: '', startTime: toLocalInput(d), endTime: '' });
    setError('');
    setModal({ id: null });
  };

  const openEdit = function (ev) {
    const s = evDate(ev.startTime);
    const e = evDate(ev.endTime);
    setForm({ title: ev.title || '', description: ev.description || '', location: ev.location || '', startTime: s ? toLocalInput(s) : '', endTime: e ? toLocalInput(e) : '' });
    setError('');
    setModal({ id: ev.id });
  };

  const save = async function () {
    if (!form.title.trim() || !form.startTime) { setError('Title and start time are required'); return; }
    setSaving(true);
    setError('');
    try {
      const payload = { projectId: projectId, title: form.title.trim(), description: form.description, location: form.location, startTime: form.startTime, endTime: form.endTime || null };
      const url = BASE_URL + '/events' + (modal.id ? '/' + modal.id : '');
      const res = await fetch(url, { method: modal.id ? 'PUT' : 'POST', headers: authHeaders(), body: JSON.stringify(payload) });
      if (!res.ok) { setError('Could not save the event'); setSaving(false); return; }
      const saved = await res.json();
      setEvents(function (prev) {
        return modal.id ? prev.map(function (x) { return x.id === saved.id ? saved : x; }) : prev.concat([saved]);
      });
      setModal(null);
    } catch (e) { setError('Could not save the event'); }
    setSaving(false);
  };

  const remove = async function () {
    if (!modal.id || !(await window.askConfirm('Delete this event?'))) return;
    try {
      const res = await fetch(BASE_URL + '/events/' + modal.id, { method: 'DELETE', headers: authHeaders() });
      if (!res.ok) { setError('Could not delete the event'); return; }
      setEvents(function (prev) { return prev.filter(function (x) { return x.id !== modal.id; }); });
      setModal(null);
    } catch (e) { setError('Could not delete the event'); }
  };

  const year = month.getFullYear();
  const m = month.getMonth();
  const offset = (new Date(year, m, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, m, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const today = new Date();
  const monthLabel = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const eventsOn = function (day) {
    return events.filter(function (ev) { const s = evDate(ev.startTime); return s && sameDay(s, day); })
      .sort(function (a, b) { return evDate(a.startTime) - evDate(b.startTime); });
  };
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const upcoming = events.filter(function (ev) { const s = evDate(ev.startTime); return s && s >= startOfToday; })
    .sort(function (a, b) { return evDate(a.startTime) - evDate(b.startTime); })
    .slice(0, 8);

  const navBtn = { width: 32, height: 32, border: '1px solid #e5e7eb', borderRadius: 8, background: '#fff', cursor: 'pointer', fontSize: 16, color: '#374151' };
  const fieldLabel = { fontSize: 13, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 };
  const fieldInput = { width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' };

  return (
    <div style={{ paddingTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button style={navBtn} onClick={function () { setMonth(new Date(year, m - 1, 1)); }}>&lsaquo;</button>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#111827', minWidth: 170, textAlign: 'center' }}>{monthLabel}</div>
          <button style={navBtn} onClick={function () { setMonth(new Date(year, m + 1, 1)); }}>&rsaquo;</button>
          <button style={Object.assign({}, navBtn, { width: 'auto', padding: '0 12px', fontSize: 13, fontWeight: 600 })} onClick={function () { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); }}>Today</button>
        </div>
        {perms.canWrite && <button onClick={function () { openNew(new Date()); }} style={{ padding: '9px 18px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>+ New event</button>}
      </div>

      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) {
            return <div key={d} style={{ padding: '8px 10px', fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>{d}</div>;
          })}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
          {cells.map(function (day, i) {
            if (!day) return <div key={i} style={{ minHeight: 96, background: '#fafafa', borderRight: '1px solid #f3f4f6', borderBottom: '1px solid #f3f4f6' }} />;
            const list = eventsOn(day);
            const isToday = sameDay(day, today);
            return (
              <div key={i} onClick={function () { if (perms.canWrite) openNew(day); }} style={{ minHeight: 96, padding: 6, borderRight: '1px solid #f3f4f6', borderBottom: '1px solid #f3f4f6', cursor: 'pointer', background: '#fff' }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4, width: 22, height: 22, lineHeight: '22px', textAlign: 'center', borderRadius: '50%', background: isToday ? '#2563eb' : 'transparent', color: isToday ? '#fff' : '#374151' }}>{day.getDate()}</div>
                {list.slice(0, 3).map(function (ev) {
                  const s = evDate(ev.startTime);
                  return (
                    <div key={ev.id} onClick={function (e) { e.stopPropagation(); openEdit(ev); }} title={ev.title}
                      style={{ fontSize: 11, background: '#eff6ff', color: '#1d4ed8', borderRadius: 4, padding: '2px 6px', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {pad2(s.getHours()) + ':' + pad2(s.getMinutes()) + ' ' + ev.title}
                    </div>
                  );
                })}
                {list.length > 3 && <div style={{ fontSize: 10, color: '#6b7280' }}>{'+' + (list.length - 3) + ' more'}</div>}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '16px 20px', marginTop: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 10 }}>Upcoming events</div>
        {upcoming.length === 0 ? (
          <div style={{ fontSize: 13, color: '#9ca3af' }}>No upcoming events</div>
        ) : upcoming.map(function (ev) {
          const s = evDate(ev.startTime);
          return (
            <div key={ev.id} onClick={function () { openEdit(ev); }} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '8px 0', borderBottom: '1px solid #f3f4f6', cursor: 'pointer' }}>
              <div style={{ width: 46, textAlign: 'center', background: '#eff6ff', borderRadius: 8, padding: '4px 0' }}>
                <div style={{ fontSize: 10, color: '#2563eb', fontWeight: 600, textTransform: 'uppercase' }}>{s.toLocaleDateString('en-GB', { month: 'short' })}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#1d4ed8' }}>{s.getDate()}</div>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{ev.title}</div>
                <div style={{ fontSize: 11, color: '#6b7280' }}>{pad2(s.getHours()) + ':' + pad2(s.getMinutes())}{ev.location ? ' - ' + ev.location : ''}</div>
              </div>
            </div>
          );
        })}
      </div>

      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={function () { setModal(null); }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 480, maxWidth: '92vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={function (e) { e.stopPropagation(); }}>
            <h2 style={{ margin: '0 0 18px', fontSize: 20, fontWeight: 700, color: '#1e293b' }}>{modal.id ? 'Edit event' : 'New event'}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={fieldLabel}>Title</label>
                <input value={form.title} onChange={function (e) { setForm(Object.assign({}, form, { title: e.target.value })); }} style={fieldInput} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12 }}>
                <div>
                  <label style={fieldLabel}>Starts</label>
                  <input type="datetime-local" value={form.startTime} onChange={function (e) { setForm(Object.assign({}, form, { startTime: e.target.value })); }} style={fieldInput} />
                </div>
                <div>
                  <label style={fieldLabel}>Ends (optional)</label>
                  <input type="datetime-local" value={form.endTime} onChange={function (e) { setForm(Object.assign({}, form, { endTime: e.target.value })); }} style={fieldInput} />
                </div>
              </div>
              <div>
                <label style={fieldLabel}>Location</label>
                <input value={form.location} onChange={function (e) { setForm(Object.assign({}, form, { location: e.target.value })); }} style={fieldInput} />
              </div>
              <div>
                <label style={fieldLabel}>Description</label>
                <textarea rows={3} value={form.description} onChange={function (e) { setForm(Object.assign({}, form, { description: e.target.value })); }} style={Object.assign({}, fieldInput, { resize: 'vertical' })} />
              </div>
            </div>
            {error && <div style={{ color: '#dc2626', fontSize: 13, marginTop: 10 }}>{error}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 22, alignItems: 'center' }}>
              {modal.id && perms.canDelete && <button onClick={remove} style={{ padding: '10px 16px', border: '1.5px solid #fecaca', borderRadius: 8, background: '#fff', color: '#dc2626', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>Delete</button>}
              <div style={{ flex: 1 }} />
              <button onClick={function () { setModal(null); }} style={{ padding: '10px 20px', border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#64748b', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>Cancel</button>
              <button onClick={save} disabled={saving} style={{ padding: '10px 20px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: 14, opacity: saving ? 0.7 : 1 }}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EventsLoader({ projectId, setEvents }) {
  useEffect(function () {
    if (!projectId) return;
    fetch(BASE_URL + '/events?projectId=' + projectId, { headers: { Authorization: 'Bearer ' + localStorage.getItem('orarch_token') } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (d) { setEvents(Array.isArray(d) ? d : []); })
      .catch(function () {});
  }, [projectId]);
  return null;
}

function parseItems(s) {
  try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

function printReport(r, items) {
  const esc = function (s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  const md = evDate(r.meetingDate);
  const nm = evDate(r.nextMeeting);
  const rows = items.map(function (it) {
    return '<tr><td>' + esc(it.task) + '</td><td>' + esc(it.responsible) + '</td><td>' + esc(it.due) + '</td><td>' + (it.done ? 'Done' : 'Open') + '</td></tr>';
  }).join('');
  const attendees = String(r.attendees || '').split('\n').filter(function (x) { return x.trim(); }).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
  const html = '<html><head><title>' + esc(r.title) + '</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#111}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}th{background:#f3f4f6}.meta{color:#555;font-size:13px}pre{white-space:pre-wrap;font-family:inherit;font-size:14px}</style></head><body>'
    + '<h1>Compte rendu - ' + esc(r.title) + '</h1>'
    + '<div class="meta">' + (md ? md.toLocaleString('en-GB') : '') + (r.location ? ' - ' + esc(r.location) : '') + '</div>'
    + '<h2>Attendees</h2><ul>' + attendees + '</ul>'
    + '<h2>Discussion and decisions</h2><pre>' + esc(r.notes) + '</pre>'
    + '<h2>Action items</h2>' + (rows ? '<table><tr><th>Action</th><th>Responsible</th><th>Due</th><th>Status</th></tr>' + rows + '</table>' : '<div class="meta">None</div>')
    + (nm ? '<h2>Next meeting</h2><div>' + nm.toLocaleString('en-GB') + '</div>' : '')
    + '</body></html>';
  const w = window.open('', '_blank');
  if (!w) { window.notify('Please allow pop-ups to print'); return; }
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(function () { w.print(); }, 300);
}

function CompteRenduTab({ projectId }) {
  const perms = usePerms();
  const emptyForm = function () {
    return { title: '', meetingDate: toLocalInput(new Date()), location: '', attendees: '', notes: '', nextMeeting: '', actionItems: [] };
  };
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const authHeaders = function () {
    return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('orarch_token') };
  };

  useEffect(function () {
    if (!projectId) return;
    fetch(BASE_URL + '/meeting-reports?projectId=' + projectId, { headers: authHeaders() })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (d) { setReports(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(function () { setLoading(false); });
  }, [projectId]);

  const openNew = function () {
    setForm(emptyForm());
    setError('');
    setModal({ id: null });
  };

  const openEdit = function (r) {
    const md = evDate(r.meetingDate);
    const nm = evDate(r.nextMeeting);
    setForm({
      title: r.title || '',
      meetingDate: md ? toLocalInput(md) : '',
      location: r.location || '',
      attendees: r.attendees || '',
      notes: r.notes || '',
      nextMeeting: nm ? toLocalInput(nm) : '',
      actionItems: parseItems(r.actionItems)
    });
    setError('');
    setModal({ id: r.id });
  };

  const setField = function (k, v) { setForm(function (f) { return Object.assign({}, f, { [k]: v }); }); };
  const setItem = function (i, k, v) {
    setForm(function (f) {
      const items = f.actionItems.map(function (it, idx) { return idx === i ? Object.assign({}, it, { [k]: v }) : it; });
      return Object.assign({}, f, { actionItems: items });
    });
  };
  const addItem = function () {
    setForm(function (f) { return Object.assign({}, f, { actionItems: f.actionItems.concat([{ task: '', responsible: '', due: '', done: false }]) }); });
  };
  const removeItem = function (i) {
    setForm(function (f) { return Object.assign({}, f, { actionItems: f.actionItems.filter(function (_, idx) { return idx !== i; }) }); });
  };

  const save = async function () {
    if (!form.title.trim() || !form.meetingDate) { setError('Title and meeting date are required'); return; }
    setSaving(true);
    setError('');
    try {
      const payload = {
        projectId: projectId,
        title: form.title.trim(),
        meetingDate: form.meetingDate,
        location: form.location,
        attendees: form.attendees,
        notes: form.notes,
        nextMeeting: form.nextMeeting || null,
        actionItems: JSON.stringify(form.actionItems.filter(function (it) { return it.task && it.task.trim(); }))
      };
      const url = BASE_URL + '/meeting-reports' + (modal.id ? '/' + modal.id : '');
      const res = await fetch(url, { method: modal.id ? 'PUT' : 'POST', headers: authHeaders(), body: JSON.stringify(payload) });
      if (!res.ok) { setError('Could not save the report'); setSaving(false); return; }
      const saved = await res.json();
      setReports(function (prev) {
        const next = modal.id ? prev.map(function (x) { return x.id === saved.id ? saved : x; }) : prev.concat([saved]);
        return next.sort(function (a, b) { return evDate(b.meetingDate) - evDate(a.meetingDate); });
      });
      setModal(null);
    } catch (e) { setError('Could not save the report'); }
    setSaving(false);
  };

  const remove = async function () {
    if (!modal.id || !(await window.askConfirm('Delete this compte rendu?'))) return;
    try {
      const res = await fetch(BASE_URL + '/meeting-reports/' + modal.id, { method: 'DELETE', headers: authHeaders() });
      if (!res.ok) { setError('Could not delete the report'); return; }
      setReports(function (prev) { return prev.filter(function (x) { return x.id !== modal.id; }); });
      setModal(null);
    } catch (e) { setError('Could not delete the report'); }
  };

  const fieldLabel = { fontSize: 13, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 };
  const fieldInput = { width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' };

  return (
    <div style={{ paddingTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ fontSize: 14, color: '#6b7280' }}>{reports.length + (reports.length === 1 ? ' report' : ' reports')}</div>
        {perms.canWrite && <button onClick={openNew} style={{ padding: '9px 18px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>+ New compte rendu</button>}
      </div>

      {loading ? (
        <div style={{ color: '#9ca3af', fontSize: 13 }}>Loading...</div>
      ) : reports.length === 0 ? (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '48px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#6b7280', marginBottom: 6 }}>No compte rendu yet</div>
          <div style={{ fontSize: 13, color: '#9ca3af' }}>Record a meeting: attendees, decisions and action items.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {reports.map(function (r) {
            const d = evDate(r.meetingDate);
            const items = parseItems(r.actionItems);
            const open = items.filter(function (it) { return !it.done; }).length;
            const people = String(r.attendees || '').split('\n').filter(function (x) { return x.trim(); }).length;
            return (
              <div key={r.id} onClick={function () { openEdit(r); }} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 16, cursor: 'pointer' }}>
                <div style={{ width: 52, textAlign: 'center', background: '#eff6ff', borderRadius: 8, padding: '6px 0', flexShrink: 0 }}>
                  <div style={{ fontSize: 10, color: '#2563eb', fontWeight: 600, textTransform: 'uppercase' }}>{d ? d.toLocaleDateString('en-GB', { month: 'short' }) : ''}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#1d4ed8' }}>{d ? d.getDate() : ''}</div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>{r.title}</div>
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                    {(d ? d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '') + (r.location ? ' - ' + r.location : '')}
                  </div>
                </div>
                <div style={{ fontSize: 12, color: '#6b7280', textAlign: 'right' }}>
                  <div>{people + (people === 1 ? ' attendee' : ' attendees')}</div>
                  <div style={{ color: open > 0 ? '#d97706' : '#16a34a', fontWeight: 600 }}>{open > 0 ? open + ' open action' + (open === 1 ? '' : 's') : (items.length > 0 ? 'All actions done' : 'No actions')}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={function () { setModal(null); }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 680, maxWidth: '94vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={function (e) { e.stopPropagation(); }}>
            <h2 style={{ margin: '0 0 18px', fontSize: 20, fontWeight: 700, color: '#1e293b' }}>{modal.id ? 'Compte rendu' : 'New compte rendu'}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={fieldLabel}>Title</label>
                <input value={form.title} onChange={function (e) { setField('title', e.target.value); }} placeholder="e.g. Weekly site meeting" style={fieldInput} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12 }}>
                <div>
                  <label style={fieldLabel}>Date and time</label>
                  <input type="datetime-local" value={form.meetingDate} onChange={function (e) { setField('meetingDate', e.target.value); }} style={fieldInput} />
                </div>
                <div>
                  <label style={fieldLabel}>Location</label>
                  <input value={form.location} onChange={function (e) { setField('location', e.target.value); }} style={fieldInput} />
                </div>
              </div>
              <div>
                <label style={fieldLabel}>Attendees (one per line)</label>
                <textarea rows={3} value={form.attendees} onChange={function (e) { setField('attendees', e.target.value); }} placeholder={'Name - Company - Role'} style={Object.assign({}, fieldInput, { resize: 'vertical' })} />
              </div>
              <div>
                <label style={fieldLabel}>Discussion and decisions</label>
                <textarea rows={6} value={form.notes} onChange={function (e) { setField('notes', e.target.value); }} style={Object.assign({}, fieldInput, { resize: 'vertical' })} />
              </div>
              <div>
                <label style={fieldLabel}>Action items</label>
                {form.actionItems.map(function (it, i) {
                  return (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '22px minmax(0,2fr) minmax(0,1.2fr) 140px 30px', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                      <input type="checkbox" checked={!!it.done} onChange={function (e) { setItem(i, 'done', e.target.checked); }} />
                      <input value={it.task} onChange={function (e) { setItem(i, 'task', e.target.value); }} placeholder="Action" style={fieldInput} />
                      <input value={it.responsible} onChange={function (e) { setItem(i, 'responsible', e.target.value); }} placeholder="Responsible" style={fieldInput} />
                      <input type="date" value={it.due} onChange={function (e) { setItem(i, 'due', e.target.value); }} style={fieldInput} />
                      <button onClick={function () { removeItem(i); }} style={{ border: 'none', background: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 16 }}>&times;</button>
                    </div>
                  );
                })}
                <button onClick={addItem} style={{ padding: '7px 14px', border: '1.5px dashed #cbd5e1', borderRadius: 8, background: '#fff', color: '#2563eb', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>+ Add action item</button>
              </div>
              <div style={{ maxWidth: 260 }}>
                <label style={fieldLabel}>Next meeting (optional)</label>
                <input type="datetime-local" value={form.nextMeeting} onChange={function (e) { setField('nextMeeting', e.target.value); }} style={fieldInput} />
              </div>
            </div>
            {error && <div style={{ color: '#dc2626', fontSize: 13, marginTop: 10 }}>{error}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 22, alignItems: 'center' }}>
              {modal.id && perms.canDelete && <button onClick={remove} style={{ padding: '10px 16px', border: '1.5px solid #fecaca', borderRadius: 8, background: '#fff', color: '#dc2626', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>Delete</button>}
              <button onClick={function () { printReport(form, form.actionItems.filter(function (it) { return it.task && it.task.trim(); })); }} style={{ padding: '10px 16px', border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#374151', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>Print / PDF</button>
              <div style={{ flex: 1 }} />
              <button onClick={function () { setModal(null); }} style={{ padding: '10px 20px', border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#64748b', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>Cancel</button>
              <button onClick={save} disabled={saving} style={{ padding: '10px 20px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: 14, opacity: saving ? 0.7 : 1 }}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function rptCountBy(list, getter) {
  const map = {};
  list.forEach(function (x) { const k = getter(x) || 'Unspecified'; map[k] = (map[k] || 0) + 1; });
  return Object.keys(map).map(function (k) { return { label: k, count: map[k] }; }).sort(function (a, b) { return b.count - a.count; });
}
function rptNorm(s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, ''); }
function rptParse(s) {
  try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

function RptBreakdown({ title, rows, color }) {
  const total = rows.reduce(function (s, r) { return s + r.count; }, 0);
  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '16px 18px' }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 12 }}>{title}</div>
      {rows.length === 0 ? (
        <div style={{ fontSize: 13, color: '#9ca3af' }}>No data</div>
      ) : rows.map(function (r) {
        const pct = total ? Math.round((r.count / total) * 100) : 0;
        return (
          <div key={r.label} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#374151', marginBottom: 4 }}>
              <span>{r.label}</span>
              <span style={{ fontWeight: 600 }}>{r.count + ' (' + pct + '%)'}</span>
            </div>
            <div style={{ height: 6, background: '#f3f4f6', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: pct + '%', background: color, borderRadius: 3 }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ReportsTab({ project, taskList, docList, events }) {
  const [observations, setObservations] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const projectId = project && project.id;

  useEffect(function () {
    if (!projectId) return;
    const h = { Authorization: 'Bearer ' + localStorage.getItem('orarch_token') };
    Promise.all([
      fetch(BASE_URL + '/observations?projectId=' + projectId, { headers: h }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch(BASE_URL + '/meeting-reports?projectId=' + projectId, { headers: h }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
    ]).then(function (res) {
      setObservations(Array.isArray(res[0]) ? res[0] : []);
      setMeetings(Array.isArray(res[1]) ? res[1] : []);
      setLoading(false);
    });
  }, [projectId]);

  const tasks = taskList || [];
  const docs = docList || [];
  const evs = events || [];
  const doneTasks = tasks.filter(function (t) { return rptNorm(t.status) === 'COMPLETED'; }).length;
  const progress = tasks.length ? Math.round((doneTasks / tasks.length) * 100) : 0;
  const closedObs = ['CLOSED', 'RESOLVED', 'DONE', 'COMPLETED'];
  const openObs = observations.filter(function (o) { return closedObs.indexOf(rptNorm(o.status)) === -1; }).length;
  const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
  const upcoming = evs.filter(function (e) { const s = evDate(e.startTime); return s && s >= todayStart; })
    .sort(function (a, b) { return evDate(a.startTime) - evDate(b.startTime); }).slice(0, 5);
  const openTasks = tasks.filter(function (t) { const n = rptNorm(t.status); return n !== 'COMPLETED' && n !== 'CANCELED' && n !== 'CANCELLED'; }).slice(0, 8);
  const taskRows = rptCountBy(tasks, function (t) { return t.status; });
  const obsStatusRows = rptCountBy(observations, function (o) { return o.status; });
  const obsPriorityRows = rptCountBy(observations, function (o) { return o.priority; });
  const docStatusRows = rptCountBy(docs, function (d) { return d.status; });
  const docTypeRows = rptCountBy(docs, function (d) { return d.documentType; });
  const openActions = meetings.reduce(function (s, m) { return s + rptParse(m.actionItems).filter(function (it) { return !it.done; }).length; }, 0);

  const exportCsv = function () {
    const q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    const lines = [['Type', 'Title', 'Status', 'Assigned / Responsible', 'Priority', 'Due'].map(q).join(',')];
    tasks.forEach(function (t) { lines.push(['Task', t.title, t.status, t.assigneeName, t.priority, t.dueDate || t.deadline].map(q).join(',')); });
    observations.forEach(function (o) { lines.push(['Observation', o.title, o.status, o.responsibleCompany, o.priority, o.deadline].map(q).join(',')); });
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (project.name || 'project') + '-report.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const printPdf = function () {
    const esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    const table = function (rows) {
      return rows.length ? '<table>' + rows.map(function (r) { return '<tr><td>' + esc(r.label) + '</td><td style="width:70px">' + r.count + '</td></tr>'; }).join('') + '</table>' : '<div class="meta">No data</div>';
    };
    const tile = function (label, val) { return '<div class="tile"><b>' + esc(val) + '</b><span>' + esc(label) + '</span></div>'; };
    const taskTable = openTasks.length ? '<table><tr><th>Task</th><th>Assigned to</th><th>Status</th></tr>' + openTasks.map(function (t) { return '<tr><td>' + esc(t.title) + '</td><td>' + esc(t.assigneeName) + '</td><td>' + esc(t.status) + '</td></tr>'; }).join('') + '</table>' : '<div class="meta">No open tasks</div>';
    const html = '<html><head><title>' + esc(project.name) + ' - Project report</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#111}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}th{background:#f3f4f6}.meta{color:#555;font-size:13px}.tiles{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}.tile{border:1px solid #ddd;border-radius:8px;padding:10px 14px;min-width:120px}.tile b{display:block;font-size:20px}.tile span{font-size:12px;color:#555}</style></head><body>'
      + '<h1>' + esc(project.name) + ' - Project report</h1>'
      + '<div class="meta">' + [project.clientName, project.location, project.status].filter(Boolean).map(esc).join(' - ') + ' | Generated ' + new Date().toLocaleString('en-GB') + '</div>'
      + '<div class="tiles">' + tile('Documents', docs.length) + tile('Tasks done', doneTasks + ' / ' + tasks.length) + tile('Progress', progress + '%') + tile('Open observations', openObs) + tile('Upcoming events', upcoming.length) + tile('Compte rendu', meetings.length) + '</div>'
      + '<h2>Tasks by status</h2>' + table(taskRows)
      + '<h2>Observations by status</h2>' + table(obsStatusRows)
      + '<h2>Observations by priority</h2>' + table(obsPriorityRows)
      + '<h2>Documents by status</h2>' + table(docStatusRows)
      + '<h2>Documents by type</h2>' + table(docTypeRows)
      + '<h2>Open tasks</h2>' + taskTable
      + '</body></html>';
    const w = window.open('', '_blank');
    if (!w) { window.notify('Please allow pop-ups to print'); return; }
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 300);
  };

  const tiles = [
    { label: 'Documents', value: docs.length, color: '#2563eb' },
    { label: 'Tasks done', value: doneTasks + ' / ' + tasks.length, color: '#059669' },
    { label: 'Progress', value: progress + '%', color: '#16a34a' },
    { label: 'Open observations', value: loading ? '...' : openObs, color: '#d97706' },
    { label: 'Upcoming events', value: upcoming.length, color: '#7c3aed' },
    { label: 'Compte rendu', value: loading ? '...' : meetings.length, color: '#0891b2' }
  ];
  const card = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '16px 18px' };
  const cardTitle = { fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 12 };

  return (
    <div style={{ paddingTop: 8 }}>
      <div style={Object.assign({}, card, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 })}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#111827' }}>{(project && project.name) || ''}</div>
          <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
            {[project && project.clientName, project && project.location, project && project.status].filter(Boolean).join(' - ') + ' | Generated ' + new Date().toLocaleDateString('en-GB')}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={exportCsv} style={{ padding: '9px 16px', border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#374151', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Export CSV</button>
          <button onClick={printPdf} style={{ padding: '9px 16px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Print / PDF</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
        {tiles.map(function (t) {
          return (
            <div key={t.label} style={card}>
              <div style={{ fontSize: 24, fontWeight: 700, color: t.color }}>{t.value}</div>
              <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{t.label}</div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 16 }}>
        <RptBreakdown title="Tasks by status" rows={taskRows} color="#3b82f6" />
        <RptBreakdown title="Observations by status" rows={obsStatusRows} color="#d97706" />
        <RptBreakdown title="Observations by priority" rows={obsPriorityRows} color="#ef4444" />
        <RptBreakdown title="Documents by status" rows={docStatusRows} color="#2563eb" />
        <RptBreakdown title="Documents by type" rows={docTypeRows} color="#7c3aed" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
        <div style={card}>
          <div style={cardTitle}>Open tasks</div>
          {openTasks.length === 0 ? <div style={{ fontSize: 13, color: '#9ca3af' }}>No open tasks</div> : openTasks.map(function (t, i) {
            return (
              <div key={t.id || i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderBottom: '1px solid #f3f4f6', fontSize: 13 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: '#111827' }}>{t.title}</div>
                  {t.assigneeName && <div style={{ fontSize: 11, color: '#6b7280' }}>{t.assigneeName}</div>}
                </div>
                <span style={{ fontSize: 11, color: '#6b7280', whiteSpace: 'nowrap' }}>{t.status}</span>
              </div>
            );
          })}
        </div>
        <div style={card}>
          <div style={cardTitle}>Upcoming events</div>
          {upcoming.length === 0 ? <div style={{ fontSize: 13, color: '#9ca3af' }}>No upcoming events</div> : upcoming.map(function (e) {
            const s = evDate(e.startTime);
            return (
              <div key={e.id} style={{ padding: '7px 0', borderBottom: '1px solid #f3f4f6', fontSize: 13 }}>
                <div style={{ fontWeight: 600, color: '#111827' }}>{e.title}</div>
                <div style={{ fontSize: 11, color: '#6b7280' }}>{s.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</div>
              </div>
            );
          })}
        </div>
        <div style={card}>
          <div style={cardTitle}>{'Recent compte rendu' + (openActions > 0 ? ' (' + openActions + ' open actions)' : '')}</div>
          {meetings.length === 0 ? <div style={{ fontSize: 13, color: '#9ca3af' }}>No compte rendu yet</div> : meetings.slice(0, 5).map(function (m) {
            const d = evDate(m.meetingDate);
            const open = rptParse(m.actionItems).filter(function (it) { return !it.done; }).length;
            return (
              <div key={m.id} style={{ padding: '7px 0', borderBottom: '1px solid #f3f4f6', fontSize: 13 }}>
                <div style={{ fontWeight: 600, color: '#111827' }}>{m.title}</div>
                <div style={{ fontSize: 11, color: '#6b7280' }}>{(d ? d.toLocaleDateString('en-GB', { dateStyle: 'medium' }) : '') + ' - ' + open + ' open action' + (open === 1 ? '' : 's')}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const PROJECT_ROLES = ['ADMIN', 'MANAGER', 'ARCHITECT', 'ENGINEER', 'VIEWER'];
const ROLE_BG = { ADMIN: '#FEE2E2', MANAGER: '#EDE9FE', ARCHITECT: '#DBEAFE', ENGINEER: '#DCFCE7', VIEWER: '#F1F5F9' };
const ROLE_FG = { ADMIN: '#DC2626', MANAGER: '#7C3AED', ARCHITECT: '#1D4ED8', ENGINEER: '#15803D', VIEWER: '#64748B' };
const AVATAR_COLORS = ['#2563EB', '#7C3AED', '#059669', '#D97706', '#0EA5E9'];

function TeamTab({ projectId }) {
  const [members, setMembers] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addUserId, setAddUserId] = useState('');
  const [addRole, setAddRole] = useState('VIEWER');
  const [error, setError] = useState('');

  const headers = function () {
    return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('orarch_token') };
  };

  useEffect(function () {
    if (!projectId) return;
    Promise.all([
      fetch(BASE_URL + '/projects/' + projectId + '/members', { headers: headers() }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch(BASE_URL + '/users', { headers: headers() }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
    ]).then(function (res) {
      setMembers(Array.isArray(res[0]) ? res[0] : []);
      setUsers(Array.isArray(res[1]) ? res[1] : []);
      setLoading(false);
    });
  }, [projectId]);

  const userOf = function (id) { return users.find(function (u) { return u.id === id; }); };
  const nameOf = function (u) {
    if (!u) return 'Unknown user';
    const n = ((u.firstName || '') + ' ' + (u.lastName || '')).trim();
    return n || u.email || 'Unknown user';
  };
  const initialsOf = function (u) {
    if (!u) return '?';
    return (((u.firstName || '').charAt(0)) + ((u.lastName || '').charAt(0))).toUpperCase() || (u.email || '?').charAt(0).toUpperCase();
  };
  const available = users.filter(function (u) { return !members.some(function (m) { return m.userId === u.id; }); });

  const addMember = async function () {
    if (!addUserId) { setError('Choose a person to add'); return; }
    setError('');
    try {
      const res = await fetch(BASE_URL + '/projects/' + projectId + '/members', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: addUserId, role: addRole }) });
      if (!res.ok) { setError('Could not add this member'); return; }
      const saved = await res.json();
      setMembers(function (prev) { return prev.filter(function (m) { return m.userId !== saved.userId; }).concat([saved]); });
      setAddUserId('');
      setAddRole('VIEWER');
    } catch (e) { setError('Could not add this member'); }
  };

  const changeRole = async function (m, role) {
    setError('');
    try {
      const res = await fetch(BASE_URL + '/projects/' + projectId + '/members/' + m.userId, { method: 'PUT', headers: headers(), body: JSON.stringify({ role: role }) });
      if (!res.ok) { setError('Could not change the role'); return; }
      const saved = await res.json();
      setMembers(function (prev) { return prev.map(function (x) { return x.userId === saved.userId ? saved : x; }); });
    } catch (e) { setError('Could not change the role'); }
  };

  const removeMember = async function (m) {
    if (!(await window.askConfirm('Remove ' + nameOf(userOf(m.userId)) + ' from this project?'))) return;
    setError('');
    try {
      const res = await fetch(BASE_URL + '/projects/' + projectId + '/members/' + m.userId, { method: 'DELETE', headers: headers() });
      if (!res.ok) { setError('Could not remove this member'); return; }
      setMembers(function (prev) { return prev.filter(function (x) { return x.userId !== m.userId; }); });
    } catch (e) { setError('Could not remove this member'); }
  };

  const card = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12 };
  const select = { padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 13, background: '#fff', outline: 'none' };

  return (
    <div style={{ paddingTop: 8 }}>
      <div style={Object.assign({}, card, { padding: '16px 18px', marginBottom: 16 })}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 10 }}>Add a team member</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={addUserId} onChange={function (e) { setAddUserId(e.target.value); }} style={Object.assign({}, select, { minWidth: 240 })}>
            <option value="">{available.length === 0 ? 'Everyone is already a member' : 'Select a person...'}</option>
            {available.map(function (u) { return <option key={u.id} value={u.id}>{nameOf(u) + (u.email ? ' (' + u.email + ')' : '')}</option>; })}
          </select>
          <select value={addRole} onChange={function (e) { setAddRole(e.target.value); }} style={select}>
            {PROJECT_ROLES.map(function (r) { return <option key={r} value={r}>{r}</option>; })}
          </select>
          <button onClick={addMember} style={{ padding: '9px 18px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Add to project</button>
        </div>
        {error && <div style={{ color: '#dc2626', fontSize: 13, marginTop: 10 }}>{error}</div>}
      </div>

      <div style={Object.assign({}, card, { overflow: 'hidden' })}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #f3f4f6', fontSize: 14, fontWeight: 700, color: '#111827' }}>{'Project members (' + members.length + ')'}</div>
        {loading ? (
          <div style={{ padding: 20, fontSize: 13, color: '#9ca3af' }}>Loading...</div>
        ) : members.length === 0 ? (
          <div style={{ padding: '36px 20px', textAlign: 'center', fontSize: 13, color: '#9ca3af' }}>No members yet. Add someone above.</div>
        ) : members.map(function (m, i) {
          const u = userOf(m.userId);
          const joined = evDate(m.joinedAt);
          return (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 18px', borderBottom: '1px solid #f3f4f6', flexWrap: 'wrap' }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: AVATAR_COLORS[i % AVATAR_COLORS.length], color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{initialsOf(u)}</div>
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>{nameOf(u)}</div>
                <div style={{ fontSize: 12, color: '#6b7280' }}>{u && u.email ? u.email : ''}</div>
              </div>
              <div style={{ fontSize: 12, color: '#9ca3af', minWidth: 90 }}>{joined ? 'Joined ' + joined.toLocaleDateString('en-GB', { dateStyle: 'medium' }) : ''}</div>
              <select value={m.role || 'VIEWER'} onChange={function (e) { changeRole(m, e.target.value); }}
                style={{ padding: '6px 10px', border: 'none', borderRadius: 20, fontSize: 12, fontWeight: 600, background: ROLE_BG[m.role] || '#F1F5F9', color: ROLE_FG[m.role] || '#64748B', cursor: 'pointer', outline: 'none' }}>
                {PROJECT_ROLES.map(function (r) { return <option key={r} value={r}>{r}</option>; })}
              </select>
              <button onClick={function () { removeMember(m); }} style={{ padding: '6px 12px', border: '1.5px solid #fecaca', borderRadius: 8, background: '#fff', color: '#dc2626', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Remove</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function toDateInput(v) {
  if (!v) return '';
  if (Array.isArray(v)) return v[0] + '-' + pad2(v[1]) + '-' + pad2(v[2]);
  return String(v).slice(0, 10);
}

function ProjectSettingsTab({ project, onSaved, onArchive, onDelete }) {
  const perms = usePerms();
  const t = useT();
  const initial = function () {
    return {
      name: (project && project.name) || '',
      projectCode: (project && project.projectCode) || '',
      clientName: (project && project.clientName) || '',
      location: (project && project.location) || '',
      description: (project && project.description) || '',
      startDate: toDateInput(project && project.startDate),
      endDate: toDateInput(project && project.endDate),
      status: (project && project.status) || 'ACTIVE'
    };
  };
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const setField = function (k, v) { setForm(function (f) { return Object.assign({}, f, { [k]: v }); }); setMessage(''); };

  const save = async function () {
    if (!form.name.trim()) { setError('Project name is required'); return; }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        name: form.name.trim(),
        projectCode: form.projectCode,
        clientName: form.clientName,
        location: form.location,
        description: form.description,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        status: form.status
      };
      const res = await fetch(BASE_URL + '/projects/' + project.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('orarch_token') },
        body: JSON.stringify(payload)
      });
      if (!res.ok) { setError('Could not save the settings'); setSaving(false); return; }
      const updated = await res.json();
      onSaved(updated);
      setMessage('Settings saved');
    } catch (e) { setError('Could not save the settings'); }
    setSaving(false);
  };

  const card = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '20px 22px', marginBottom: 16 };
  const label = { fontSize: 13, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 };
  const input = { width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', background: '#fff' };
  const two = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 };

  return (
    <div style={{ paddingTop: 8, maxWidth: 820 }}>
      <div style={card}>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#111827', marginBottom: 16 }}>Project information</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={two}>
            <div>
              <label style={label}>Project name</label>
              <input value={form.name} onChange={function (e) { setField('name', e.target.value); }} style={input} />
            </div>
            <div>
              <label style={label}>Project code</label>
              <input value={form.projectCode} onChange={function (e) { setField('projectCode', e.target.value); }} style={input} />
            </div>
          </div>
          <div style={two}>
            <div>
              <label style={label}>Client</label>
              <input value={form.clientName} onChange={function (e) { setField('clientName', e.target.value); }} style={input} />
            </div>
            <div>
              <label style={label}>Location</label>
              <LocationPicker value={form.location} onChange={function (v) { setField('location', v); }} style={input} />
            </div>
          </div>
          <div style={two}>
            <div>
              <label style={label}>Start date</label>
              <input type="date" value={form.startDate} onChange={function (e) { setField('startDate', e.target.value); }} style={input} />
            </div>
            <div>
              <label style={label}>Expected completion</label>
              <input type="date" value={form.endDate} onChange={function (e) { setField('endDate', e.target.value); }} style={input} />
            </div>
          </div>
          <div style={{ maxWidth: 300 }}>
            <label style={label}>Status</label>
            <select value={form.status} onChange={function (e) { setField('status', e.target.value); }} style={input}>
              {['ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED', 'ARCHIVED'].map(function (s) { return <option key={s} value={s}>{s.replace('_', ' ')}</option>; })}
            </select>
          </div>
          <div>
            <label style={label}>Description</label>
            <textarea rows={4} value={form.description} onChange={function (e) { setField('description', e.target.value); }} style={Object.assign({}, input, { resize: 'vertical' })} />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18 }}>
          <button onClick={save} disabled={saving} style={{ padding: '10px 22px', border: 'none', borderRadius: 8, background: '#2563eb', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.7 : 1 }}>{saving ? 'Saving...' : 'Save changes'}</button>
          {message && <span style={{ fontSize: 13, color: '#16a34a', fontWeight: 600 }}>{message}</span>}
          {error && <span style={{ fontSize: 13, color: '#dc2626' }}>{error}</span>}
        </div>
      </div>

      <div style={Object.assign({}, card, { borderColor: '#fecaca' })}>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#b91c1c', marginBottom: 14 }}>Danger zone</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #f3f4f6', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>Archive this project</div>
            <div style={{ fontSize: 12, color: '#6b7280' }}>Hide it from the active list. Nothing is deleted.</div>
          </div>
          <button onClick={onArchive} style={{ padding: '8px 16px', border: '1.5px solid #fde68a', borderRadius: 8, background: '#fff', color: '#d97706', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{t('Archive project')}</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 0', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>Delete this project</div>
            <div style={{ fontSize: 12, color: '#6b7280' }}>This cannot be undone.</div>
          </div>
          {perms.isAdmin && <button onClick={onDelete} style={{ padding: '8px 16px', border: '1.5px solid #fecaca', borderRadius: 8, background: '#fff', color: '#dc2626', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{t('Delete project')}</button>}
        </div>
      </div>
    </div>
  );
}

const OBS_STATUSES = [
  { value: 'OPEN', label: 'Open', bg: '#fef3c7', fg: '#b45309' },
  { value: 'IN_PROGRESS', label: 'In progress', bg: '#dbeafe', fg: '#1d4ed8' },
  { value: 'RESOLVED', label: 'Resolved', bg: '#dcfce7', fg: '#15803d' },
  { value: 'CLOSED', label: 'Closed', bg: '#e5e7eb', fg: '#374151' },
];
const OBS_PRIORITY_COLORS = { URGENT: '#dc2626', HIGH: '#ef4444', MEDIUM: '#f59e0b', LOW: '#10b981' };

function obsNorm(s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, ''); }
function obsStatusOf(s) {
  const n = obsNorm(s);
  for (let i = 0; i < OBS_STATUSES.length; i++) { if (obsNorm(OBS_STATUSES[i].value) === n) return OBS_STATUSES[i]; }
  return OBS_STATUSES[0];
}

function ObservationsTab({ projectId, onOpenDoc }) {
  const perms = usePerms();
  const t = useT();
  const [list, setList] = useState([]);
  const [docs, setDocs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fStatus, setFStatus] = useState('ALL');
  const [fPriority, setFPriority] = useState('ALL');
  const [q, setQ] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [planDocs, setPlanDocs] = useState([]);

  function hdr() {
    return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('orarch_token') };
  }

  useEffect(function () {
    let alive = true;
    setLoading(true);
    const h = { Authorization: 'Bearer ' + localStorage.getItem('orarch_token') };
    Promise.all([
      fetch(BASE_URL + '/observations?projectId=' + projectId, { headers: h }).then(function (r) { if (!r.ok) throw new Error('obs'); return r.json(); }),
      fetch(BASE_URL + '/documents/all', { headers: h }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
    ]).then(function (res) {
      if (!alive) return;
      setList(Array.isArray(res[0]) ? res[0] : []);
      const m = {};
      (Array.isArray(res[1]) ? res[1] : []).forEach(function (d) { m[d.id] = d.title || d.fileName || 'Document'; });
      setPlanDocs((Array.isArray(res[1]) ? res[1] : []).filter(function (d) {
        const ty = (d.documentType || '').toLowerCase();
        return String(d.projectId) === String(projectId) && ((((d.fileName || '').split('.').pop()) || '').toUpperCase() === 'DWG' || /plan|drawing|blueprint/.test(ty));
      }));
      setDocs(m);
      setLoading(false);
    }).catch(function () {
      if (!alive) return;
      setError('Could not load observations.');
      setLoading(false);
    });
    return function () { alive = false; };
  }, [projectId]);

  function isClosed(o) { const n = obsNorm(o.status); return n === 'RESOLVED' || n === 'CLOSED'; }
  const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
  function isOverdue(o) {
    if (!o.deadline || isClosed(o)) return false;
    const d = new Date(String(o.deadline).slice(0, 10) + 'T00:00:00');
    return d < todayStart;
  }

  function changeStatus(o, value) {
    const prev = list;
    setList(list.map(function (x) { return x.id === o.id ? Object.assign({}, x, { status: value }) : x; }));
    fetch(BASE_URL + '/observations/' + o.id, { method: 'PUT', headers: hdr(), body: JSON.stringify(Object.assign({}, o, { status: value })) })
      .then(function (r) { if (!r.ok) throw new Error('save'); })
      .catch(function () { setList(prev); window.notify('Could not update the status.'); });
  }

  async function remove(o) {
    if (!(await window.askConfirm('Delete this observation?'))) return;
    fetch(BASE_URL + '/observations/' + o.id, { method: 'DELETE', headers: hdr() })
      .then(function (r) {
        if (!r.ok) throw new Error('delete');
        setList(function (prev) { return prev.filter(function (x) { return x.id !== o.id; }); });
      })
      .catch(function () { window.notify('Could not delete the observation.'); });
  }

  const shown = list.filter(function (o) {
    if (fStatus !== 'ALL' && obsNorm(o.status || 'OPEN') !== obsNorm(fStatus)) return false;
    if (fPriority !== 'ALL' && obsNorm(o.priority) !== obsNorm(fPriority)) return false;
    if (q.trim()) {
      const hay = [o.title, o.description, o.responsibleCompany, o.trade, o.category, docs[o.documentId]].join(' ').toLowerCase();
      if (hay.indexOf(q.trim().toLowerCase()) === -1) return false;
    }
    return true;
  }).sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });

  const tiles = [
    { label: 'Total', value: list.length, color: '#2563eb' },
    { label: 'Open', value: list.filter(function (o) { return !isClosed(o); }).length, color: '#d97706' },
    { label: 'Overdue', value: list.filter(isOverdue).length, color: '#dc2626' },
    { label: 'Closed', value: list.filter(isClosed).length, color: '#16a34a' },
  ];

  const box = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px' };
  const input = { padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '13px', background: '#fff' };
  const th = { textAlign: 'left', padding: '10px 12px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#6b7280', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' };
  const td = { padding: '10px 12px', fontSize: '13px', borderBottom: '1px solid #f3f4f6', verticalAlign: 'top' };

  return (
    <div style={{ padding: '0 32px 32px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '16px' }}>
        {tiles.map(function (tile) {
          return (
            <div key={tile.label} style={Object.assign({}, box, { padding: '14px 16px' })}>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>{tile.label}</div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: tile.color }}>{loading ? '...' : tile.value}</div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <input value={q} onChange={function (e) { setQ(e.target.value); }} placeholder={t('Search observations...')} style={Object.assign({}, input, { flex: '1 1 220px' })} />
        <select value={fStatus} onChange={function (e) { setFStatus(e.target.value); }} style={input}>
          <option value="ALL">All statuses</option>
          {OBS_STATUSES.map(function (s) { return <option key={s.value} value={s.value}>{s.label}</option>; })}
        </select>
        <select value={fPriority} onChange={function (e) { setFPriority(e.target.value); }} style={input}>
          <option value="ALL">All priorities</option>
          <option value="URGENT">Urgent</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        {perms.canWrite && <button onClick={function () { setShowNew(true); }} style={{ padding: '8px 16px', border: 'none', borderRadius: '8px', background: '#2563eb', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', marginLeft: 'auto' }}>+ New observation</button>}
        {showNew && <NewObservationModal projectId={projectId} plans={planDocs} companies={Array.from(new Set(list.map(function (o) { return o.responsibleCompany; }).filter(Boolean)))} onClose={function () { setShowNew(false); }} onCreated={function (o) { setList(function (prev) { return [o].concat(prev); }); setShowNew(false); window.notify('Observation created.', 'success'); }} />}
      </div>

      <div style={Object.assign({}, box, { overflowX: 'auto' })}>
        {loading ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>Loading...</div>
        ) : error ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#dc2626' }}>{error}</div>
        ) : shown.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: '#6b7280' }}>
            {list.length === 0 ? t('No observations yet. Open a document and click on the plan to add one.') : 'No observations match your filters.'}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '820px' }}>
            <thead>
              <tr>
                <th style={th}>Observation</th>
                <th style={th}>Document</th>
                <th style={th}>Priority</th>
                <th style={th}>Status</th>
                <th style={th}>Responsible</th>
                <th style={th}>Deadline</th>
                <th style={th}></th>
              </tr>
            </thead>
            <tbody>
              {shown.map(function (o) {
                const st = obsStatusOf(o.status);
                const pc = OBS_PRIORITY_COLORS[obsNorm(o.priority)] || '#6b7280';
                const over = isOverdue(o);
                return (
                  <tr key={o.id}>
                    <td style={td}>
                      <div style={{ fontWeight: 600, color: '#111827' }}>{o.title}</div>
                      {o.description ? <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{o.description}</div> : null}
                      <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>{[o.trade, o.category, o.floor, o.apartment].filter(Boolean).join(' \u00b7 ')}</div>
                    </td>
                    <td style={td}>{docs[o.documentId] || '-'}</td>
                    <td style={td}>
                      {o.priority ? <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 600, color: pc, background: pc + '1a' }}>{o.priority}</span> : '-'}
                    </td>
                    <td style={td}>
                      <select value={st.value} onChange={function (e) { changeStatus(o, e.target.value); }} style={{ padding: '4px 8px', borderRadius: '999px', border: 'none', fontSize: '12px', fontWeight: 600, background: st.bg, color: st.fg, cursor: 'pointer' }}>
                        {OBS_STATUSES.map(function (s) { return <option key={s.value} value={s.value}>{s.label}</option>; })}
                      </select>
                    </td>
                    <td style={td}>{o.responsibleCompany || '-'}</td>
                    <td style={Object.assign({}, td, { color: over ? '#dc2626' : '#111827', fontWeight: over ? 600 : 400, whiteSpace: 'nowrap' })}>
                      {o.deadline ? String(o.deadline).slice(0, 10) : '-'}{over ? ' (overdue)' : ''}
                    </td>
                    <td style={Object.assign({}, td, { whiteSpace: 'nowrap' })}>
                      <button onClick={function () { onOpenDoc(o.documentId); }} style={{ padding: '4px 10px', border: '1px solid #d1d5db', borderRadius: '6px', background: '#fff', fontSize: '12px', cursor: 'pointer', marginRight: '6px' }}>View</button>
                      {perms.canDelete && <button onClick={function () { remove(o); }} style={{ padding: '4px 10px', border: 'none', borderRadius: '6px', background: '#fee2e2', color: '#dc2626', fontSize: '12px', cursor: 'pointer' }}>Delete</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const perms = usePerms();
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const t = useT();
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
  const [events, setEvents] = useState([]);
  const [activeSection, setActiveSectionRaw] = useState('overview');
  const setActiveSection = function (sec) {
    setActiveSectionRaw(sec);
    try {
      const u = new URL(window.location.href);
      const cur = u.searchParams.get('tab') || 'overview';
      if (cur === sec) return;
      if (sec === 'overview') u.searchParams.delete('tab'); else u.searchParams.set('tab', sec);
      window.history.pushState({ tab: sec }, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  };
  useEffect(function () {
    function readTab() {
      try {
        const t = new URLSearchParams(window.location.search).get('tab');
        setActiveSectionRaw(t && /^[a-z-]+$/.test(t) ? t : 'overview');
      } catch (e) {}
    }
    readTab();
    window.addEventListener('popstate', readTab);
    return function () { window.removeEventListener('popstate', readTab); };
  }, []);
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
    } catch(e) { window.notify('Failed to save changes'); }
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
    } catch(e) { window.notify('Failed to update status'); }
  };

  const handleArchive = async () => {
    if (!project || !(await window.askConfirm('Archive this project?'))) return;
    try {
      const token = localStorage.getItem('orarch_token');
      await fetch(BASE_URL + '/projects/' + project.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ ...project, status: 'ARCHIVED' })
      });
      router.push('/projects');
    } catch(e) { window.notify('Failed to archive project'); }
  };

  const handleDeleteProject = async () => {
    if (!project || !(await window.askConfirm('Delete this project? This cannot be undone.'))) return;
    try {
      const token = localStorage.getItem('orarch_token');
      await fetch(BASE_URL + '/projects/' + project.id, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + token }
      });
      router.push('/projects');
    } catch(e) { window.notify('Failed to delete project'); }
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
        <aside className="keep-dark" style={{ width: isMobile ? (sidebarOpen ? '220px' : '0') : '220px', background: '#1e2433', display: 'flex', flexDirection: 'column', flexShrink: 0, overflowY: 'auto', transition:'width 0.25s', overflow:'hidden', position: isMobile ? 'fixed' : 'relative', top: isMobile ? 0 : 'auto', left: isMobile ? 0 : 'auto', height: isMobile ? '100vh' : 'auto', zIndex: isMobile ? 50 : 'auto' }}>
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
                {t(activeSection === 'overview' ? 'Project Overview' : activeSection === 'compterendu' ? 'Compte rendu' : activeSection.charAt(0).toUpperCase() + activeSection.slice(1))}
              </h1>
              {activeSection === 'overview' && (
                <div style={{ display: 'flex', gap: '10px' }}>
                  
                  <div style={{position:'relative'}} ref={actionsRef}>
                    <button onClick={()=>setShowActions(a=>!a)} style={{padding:'8px 18px',border:'none',borderRadius:'8px',background:'#2563eb',color:'#fff',fontSize:'13px',fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',gap:'6px'}}>
                      {t('Actions')}
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    {showActions && (
                      <div style={{position:'absolute',right:0,top:'calc(100% + 6px)',background:'#fff',border:'1px solid #e2e8f0',borderRadius:10,boxShadow:'0 8px 24px rgba(0,0,0,0.12)',minWidth:200,zIndex:200,overflow:'hidden'}}>
                        {perms.canManage && <button onClick={()=>{setShowActions(false);setEditForm({});setShowEditModal(true);}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#1e293b',textAlign:'left'}}>{t('Edit project')}</button>}
                        <button onClick={()=>{setShowActions(false);setNewStatus(project.status||'ACTIVE');setShowStatusModal(true);}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#1e293b',textAlign:'left'}}>{t('Change status')}</button>
                        <div style={{height:1,background:'#f1f5f9'}}/>
                        <button onClick={()=>{setShowActions(false);handleArchive();}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#d97706',textAlign:'left'}}>Archive project</button>
                        {perms.isAdmin && <button onClick={()=>{setShowActions(false);handleDeleteProject();}} style={{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:14,color:'#dc2626',textAlign:'left'}}>Delete project</button>}
                      </div>
                    )}
                  </div>
                </div>
              )}
              
            </div>
          </div>

          {/* Section content */}
          {activeSection === 'overview' && (
            <OverviewTab project={project} docCount={docList.length} taskList={taskList} events={events} onViewCalendar={() => setActiveSection('calendar')} onProjectUpdate={(url) => setProject(p => ({...p, imageUrl: url}))} isMobile={isMobile} />
          )}

          {activeSection === 'documents' && (
            <DocumentsTab projectId={id} docList={docList} setDocList={setDocList} folders={folders.filter(function (f) { return f.scope === 'DOCUMENTS'; })} setFolders={setFolders} />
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
            <PlansTab projectId={id} docList={docList} setDocList={setDocList} folders={folders.filter(function (f) { return (f.scope || 'PLANS') === 'PLANS'; })} setFolders={setFolders} onUploadClick={()=>setShowUpload(true)} />
          )}

          {activeSection === 'tasks' && (
            <div style={{ flex:1, overflowY:'auto', padding:'0 28px 24px', background:'#f9fafb' }}>
              <TasksTab projectId={id} taskList={taskList} setTaskList={setTaskList} />
            </div>
          )}

          {activeSection === 'calendar' && (
            <div style={{ flex:1, overflowY:'auto', padding:'0 28px 24px', background:'#f9fafb' }}>
              <CalendarTab projectId={id} events={events} setEvents={setEvents} />
            </div>
          )}

          {activeSection === 'approvals' && (
            <div style={{ flex:1, overflowY:'auto', padding:'24px 28px', background:'#f9fafb' }}>
              <ApprovalsView projectId={id} embedded />
            </div>
          )}

          {activeSection === 'compterendu' && (
            <div style={{ flex:1, overflowY:'auto', padding:'0 28px 24px', background:'#f9fafb' }}>
              <CompteRenduTab projectId={id} />
            </div>
          )}

          {activeSection === 'reports' && (
            <div style={{ flex:1, overflowY:'auto', padding:'0 28px 24px', background:'#f9fafb' }}>
              <ReportsTab project={project} taskList={taskList} docList={docList} events={events} />
            </div>
          )}

          {activeSection === 'observations' && (
          <ObservationsTab projectId={id} onOpenDoc={function (docId) { router.push('/document-detail?id=' + docId + '&projectId=' + id); }} />
        )}
        {activeSection === 'team' && (
            <div style={{ flex:1, overflowY:'auto', padding:'0 28px 24px', background:'#f9fafb' }}>
              <TeamTab projectId={id} />
            </div>
          )}

          {activeSection === 'settings' && project && (
            <div style={{ flex:1, overflowY:'auto', padding:'0 28px 24px', background:'#f9fafb' }}>
              <ProjectSettingsTab project={project} onSaved={(u) => setProject(p => ({...p, ...u}))} onArchive={handleArchive} onDelete={handleDeleteProject} />
            </div>
          )}

          {!["overview","documents","tasks","plans","calendar","compterendu","approvals","reports","team","settings", "observations"].includes(activeSection) && (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px', color: '#9ca3af' }}>
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><rect x="8" y="8" width="32" height="32" rx="4" stroke="#d1d5db" strokeWidth="2"/><path d="M16 24h16M16 32h10" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round"/></svg>
              <div style={{ fontSize: '15px', fontWeight: 600, color: '#6b7280', textTransform: 'capitalize' }}>{activeSection} — Coming soon</div>
              <div style={{ fontSize: '13px', color: '#9ca3af' }}>This section will be available soon</div>
            </div>
          )}
        </main>
      </div>
      <EventsLoader projectId={id} setEvents={setEvents} />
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
                <LocationPicker value={editForm.location !== undefined ? editForm.location : (project.location||'')} onChange={function(v){ setEditForm(function(f){ return Object.assign({}, f, { location: v }); }); }} style={{width:'100%',padding:'10px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,fontSize:14,outline:'none',boxSizing:'border-box'}} />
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
