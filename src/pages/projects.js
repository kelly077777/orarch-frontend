import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../hooks/useAuth';
import LocationPicker from '../components/LocationPicker';
import { projects } from '../lib/api';
import Topbar from '../components/Topbar';
import { SignedImg } from '../components/fileAccess';
import Sidebar from '../components/Sidebar';

function IconGrid() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="11" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="1" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="11" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    </svg>
  );
}
function IconChevron({ open }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
      style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>
      <path d="M3 5L7 9L11 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function IconCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M2.5 7L5.5 10L11.5 4" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function IconLocation() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path d="M6.5 1C4.567 1 3 2.567 3 4.5C3 7 6.5 12 6.5 12C6.5 12 10 7 10 4.5C10 2.567 8.433 1 6.5 1Z" stroke="#94A3B8" strokeWidth="1.2"/>
      <circle cx="6.5" cy="4.5" r="1.2" stroke="#94A3B8" strokeWidth="1.2"/>
    </svg>
  );
}
function IconOrg() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="8" fill="#FEF3C7"/>
      <rect x="6" y="10" width="20" height="14" rx="2" fill="#F59E0B"/>
      <rect x="11" y="6" width="10" height="6" rx="2" fill="#D97706"/>
      <rect x="13" y="18" width="6" height="6" fill="#fff"/>
    </svg>
  );
}
function ProjectAvatar({ name, size = 36 }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const colors = ['#2563EB','#7C3AED','#059669','#D97706','#DC2626','#0EA5E9'];
  const color = colors[name?.charCodeAt(0) % colors.length] || '#2563EB';
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: color,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontSize: size * 0.35, fontWeight: 700, flexShrink: 0,
    }}>{initials}</div>
  );
}
function ViewToggle({ view, setView }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  const label = view === 'org' ? 'BY ORGANISATION' : view === 'list' ? 'LIST' : 'GRID';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div ref={ref} style={{ position: 'relative' }}>
        <button onClick={() => setOpen(o => !o)} style={{
          display: 'flex', alignItems: 'center', gap: '6px',
          padding: '6px 12px', background: '#fff', border: '1px solid #E2E8F0',
          borderRadius: '6px', fontSize: '12px', fontWeight: 700, color: '#475569',
          cursor: 'pointer', letterSpacing: '0.04em',
        }}>
          {label} <IconChevron open={open} />
        </button>
        {open && (
          <div style={{
            position: 'absolute', top: 'calc(100% + 4px)', right: 0,
            background: '#fff', border: '1px solid #E2E8F0', borderRadius: '8px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.1)', minWidth: '160px', zIndex: 50, overflow: 'hidden',
          }}>
            {[{ key: 'org', label: 'BY ORGANISATION' }, { key: 'list', label: 'LIST' }].map(opt => (
              <button key={opt.key} onClick={() => { setView(opt.key); setOpen(false); }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 14px', background: 'none', border: 'none',
                  fontSize: '12px', fontWeight: 700, color: '#475569', cursor: 'pointer', letterSpacing: '0.04em',
                }}
                onMouseEnter={e => e.currentTarget.style.background = '#F8FAFC'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}
              >
                {opt.label}
                {view === opt.key && <IconCheck />}
              </button>
            ))}
          </div>
        )}
      </div>
      <button onClick={() => setView(view === 'grid' ? 'org' : 'grid')} style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '32px', height: '32px', border: '1px solid #E2E8F0', borderRadius: '6px', cursor: 'pointer',
        background: view === 'grid' ? '#EFF6FF' : '#fff',
        color: view === 'grid' ? '#2563EB' : '#94A3B8',
      }}>
        <IconGrid />
      </button>
    </div>
  );
}
function ProjectRow({ project, onClick }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 20px', background: hovered ? '#F8FAFC' : '#fff',
        borderBottom: '1px solid #F1F5F9', cursor: 'pointer', transition: 'background 0.15s',
      }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
        <ProjectAvatar name={project.name} size={34} />
        <div>
          <div style={{ fontSize: '14px', fontWeight: 600, color: '#1E293B' }}>{project.name}</div>
          {project.clientName && <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '2px' }}>{project.clientName}</div>}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#94A3B8', fontSize: '12px' }}>
        <IconLocation />
        {project.location || 'no location available'}
      </div>
    </div>
  );
}
const colorPalette = ['#2563EB','#0EA5E9','#7C3AED','#059669','#D97706','#DC2626'];
const statusBg    = { ACTIVE:'#DCFCE7', ON_HOLD:'#FEF9C3', COMPLETED:'#DBEAFE', CANCELLED:'#FEE2E2', ARCHIVED:'#F1F5F9' };
const statusColor = { ACTIVE:'#15803D', ON_HOLD:'#A16207', COMPLETED:'#1D4ED8', CANCELLED:'#B91C1C', ARCHIVED:'#64748B' };
function formatDate(d) {
  if (!d) return '\u2014';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function ProjectCard({ project, index, onClick }) {
  const [hovered, setHovered] = useState(false);
  const color = colorPalette[index % colorPalette.length];
  return (
    <div onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: '#fff', border: '1px solid #E2E8F0', borderRadius: '12px',
        overflow: 'hidden', cursor: 'pointer',
        boxShadow: hovered ? '0 8px 24px rgba(15,23,42,0.10)' : '0 1px 2px rgba(15,23,42,0.04)',
        transform: hovered ? 'translateY(-2px)' : 'none',
        transition: 'box-shadow 0.2s, transform 0.2s',
      }}>
      <div style={{ height: '110px', position: 'relative', background: color + '26', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {project.imageUrl ? (
          <SignedImg src={project.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        ) : (
          <span style={{ fontSize: '38px', fontWeight: 700, color: color }}>{(project.name || '?').charAt(0).toUpperCase()}</span>
        )}
        <span style={{ position: 'absolute', top: '10px', right: '10px', background: statusBg[project.status]||'#F1F5F9', color: statusColor[project.status]||'#64748B', fontSize: '10px', fontWeight: 600, padding: '3px 9px', borderRadius: '20px' }}>
          {(project.status||'').replace('_',' ')}
        </span>
      </div>
      <div style={{ padding: '14px 16px' }}>
        <div style={{ fontSize: '15px', fontWeight: 700, color: '#1E293B', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project.name}</div>
        <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {project.clientName || 'No client'} {'\u00b7'} {project.location || 'No location'}
        </div>
        <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#94A3B8' }}>
          <span>{project.projectCode ? 'Code ' + project.projectCode : ''}</span>
          <span>Created {formatDate(project.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}
function OrgView({ projects: list, onSelect }) {
  const groups = {};
  list.forEach(p => {
    const org = p.clientName || 'Other';
    if (!groups[org]) groups[org] = [];
    groups[org].push(p);
  });
  return (
    <div>
      {Object.entries(groups).map(([org, items]) => (
        <div key={org} style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px', padding: '0 4px' }}>
            <IconOrg />
            <span style={{ fontSize: '16px', fontWeight: 700, color: '#1E293B' }}>{org}</span>
          </div>
          <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden', background: '#fff' }}>
            {items.map((p, i) => (
              <div key={p.id} style={{ borderBottom: i < items.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
                <ProjectRow project={p} onClick={() => onSelect(p)} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
const EMPTY_FORM = { name: '', projectCode: '', clientName: '', location: '', startDate: '', endDate: '', description: '' };
function NewProjectModal({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Project name is required.'); return; }
    setSaving(true);
    setError('');
    try {
      const payload = { name: form.name.trim() };
      if (form.projectCode.trim()) payload.projectCode = form.projectCode.trim();
      if (form.clientName.trim()) payload.clientName = form.clientName.trim();
      if (form.location.trim()) payload.location = form.location.trim();
      if (form.startDate) payload.startDate = form.startDate;
      if (form.endDate) payload.endDate = form.endDate;
      if (form.description.trim()) payload.description = form.description.trim();
      const created = await projects.create(payload);
      onCreated(created);
    } catch (err) {
      setError('Failed to create project. Please try again.');
    } finally {
      setSaving(false);
    }
  };
  const inputStyle = {
    width: '100%', padding: '9px 12px', border: '1px solid #E2E8F0', borderRadius: '7px',
    fontSize: '13px', color: '#1E293B', outline: 'none', background: '#fff', boxSizing: 'border-box',
  };
  const labelStyle = { fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '5px', display: 'block' };
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{
        background: '#fff', borderRadius: '14px', width: '540px', maxWidth: '96vw',
        boxShadow: '0 20px 60px rgba(0,0,0,0.18)', overflow: 'hidden',
      }}>
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#111827' }}>New Project</div>
            <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '2px' }}>Fill in the project details below</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', padding: '4px' }}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4 4L14 14M14 4L4 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '65vh', overflowY: 'auto' }}>
            <div>
              <label style={labelStyle}>Project Name <span style={{ color: '#EF4444' }}>*</span></label>
              <input style={inputStyle} placeholder="e.g. Kigali Office Building" value={form.name} onChange={e => set('name', e.target.value)} autoFocus />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Project Code</label>
                <input style={inputStyle} placeholder="e.g. KIG-2026" value={form.projectCode} onChange={e => set('projectCode', e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>Client Name</label>
                <input style={inputStyle} placeholder="e.g. Rwanda Construction Ltd" value={form.clientName} onChange={e => set('clientName', e.target.value)} />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Location</label>
              <LocationPicker style={inputStyle} placeholder="e.g. Kigali, Rwanda" value={form.location} onChange={v => set('location', v)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Start Date</label>
                <input type="date" style={inputStyle} value={form.startDate} onChange={e => set('startDate', e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>End Date</label>
                <input type="date" style={inputStyle} value={form.endDate} onChange={e => set('endDate', e.target.value)} />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Description</label>
              <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: '80px', fontFamily: 'inherit' }}
                placeholder="Brief description of the project..." value={form.description} onChange={e => set('description', e.target.value)} />
            </div>
            {error && (
              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '7px', padding: '10px 14px', fontSize: '13px', color: '#DC2626' }}>
                {error}
              </div>
            )}
          </div>
          <div style={{ padding: '16px 24px', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={onClose} style={{
              padding: '9px 18px', background: '#fff', border: '1px solid #E2E8F0',
              borderRadius: '7px', fontSize: '13px', fontWeight: 600, color: '#475569', cursor: 'pointer',
            }}>Cancel</button>
            <button type="submit" disabled={saving} style={{
              padding: '9px 22px', background: saving ? '#93C5FD' : '#2563EB', border: 'none',
              borderRadius: '7px', fontSize: '13px', fontWeight: 600, color: '#fff', cursor: saving ? 'not-allowed' : 'pointer',
            }}>
              {saving ? 'Creating\u2026' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
export default function ProjectsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [projectList, setProjectList] = useState([]);
  const [loading, setLoading]         = useState(false);
  const [search, setSearch]           = useState('');
  const [view, setView]               = useState('grid');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal]     = useState(false);
  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading]);
  useEffect(() => {
    if (user) loadProjects();
  }, [user]);
  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await projects.list();
      setProjectList(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  const handleSelect = (p) => { router.push(`/projects/${p.id}`); };
  const handleCreated = (newProject) => {
    setShowModal(false);
    setProjectList(prev => [newProject, ...prev]);
    router.push(`/projects/${newProject.id}`);
  };
  const statusCount = (k) => k === 'ALL' ? projectList.length : projectList.filter(p => p.status === k).length;
  const filtered = projectList.filter(p =>
    (statusFilter === 'ALL' || p.status === statusFilter) && (
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.clientName || '').toLowerCase().includes(search.toLowerCase())
    )
  );
  if (authLoading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Arial,sans-serif', color: '#94A3B8' }}>
      Loading...
    </div>
  );
  if (!user) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', fontFamily: 'Arial,sans-serif' }}>
      <Topbar hideSearch />
      {showModal && <NewProjectModal onClose={() => setShowModal(false)} onCreated={handleCreated} />}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar />
        <main style={{ flex: 1, background: '#F8FAFC', overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 28px', borderBottom: '1px solid #E2E8F0', background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ position: 'relative', width: '280px' }}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
                  style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}>
                  <circle cx="6" cy="6" r="4.5" stroke="#94A3B8" strokeWidth="1.4"/>
                  <path d="M9.5 9.5L12 12" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round"/>
                </svg>
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search projects"
                  style={{ width: '100%', padding: '7px 12px 7px 30px', border: '1px solid #E2E8F0', borderRadius: '6px', fontSize: '13px', outline: 'none', background: '#F8FAFC', boxSizing: 'border-box', color: '#1E293B' }} />
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ViewToggle view={view} setView={setView} />
              <button onClick={() => setShowModal(true)} style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '7px 16px', background: '#2563EB', border: 'none',
                borderRadius: '7px', fontSize: '13px', fontWeight: 600, color: '#fff', cursor: 'pointer',
              }}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 2V12M2 7H12" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
                </svg>
                New Project
              </button>
            </div>
          </div>
          <div style={{ padding: '24px 28px' }}>
            <div style={{ marginBottom: '18px' }}>
              <div style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B' }}>Projects</div>
              <div style={{ fontSize: '13px', color: '#94A3B8', marginTop: '2px' }}>{projectList.length} {projectList.length === 1 ? 'project' : 'projects'} in your organization</div>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
              {[['ALL','All'],['ACTIVE','Active'],['ON_HOLD','On hold'],['COMPLETED','Completed'],['ARCHIVED','Archived']].map(([key, label]) => (
                <button key={key} onClick={() => setStatusFilter(key)}
                  style={{ padding: '6px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', border: statusFilter === key ? '1px solid #1E293B' : '1px solid #E2E8F0', background: statusFilter === key ? '#1E293B' : '#fff', color: statusFilter === key ? '#fff' : '#64748B' }}>
                  {label} {statusCount(key)}
                </button>
              ))}
            </div>
            
            {loading ? (
              <div style={{ textAlign: 'center', padding: '60px', color: '#94A3B8' }}>Loading projects...</div>
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px', color: '#94A3B8' }}>
                <div style={{ fontSize: '40px', marginBottom: '12px' }}>\ud83c\udfd7\ufe0f</div>
                <div style={{ fontSize: '16px', fontWeight: 600, color: '#1E293B', marginBottom: '8px' }}>No projects yet</div>
                <div style={{ fontSize: '13px', marginBottom: '20px' }}>Create your first project to get started</div>
                <button onClick={() => setShowModal(true)} style={{
                  padding: '10px 24px', background: '#2563EB', border: 'none',
                  borderRadius: '8px', fontSize: '13px', fontWeight: 600, color: '#fff', cursor: 'pointer',
                }}>+ New Project</button>
              </div>
            ) : view === 'org' ? (
              <OrgView projects={filtered} onSelect={handleSelect} />
            ) : view === 'list' ? (
              <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden', background: '#fff' }}>
                {filtered.map((p, i) => (
                  <div key={p.id} style={{ borderBottom: i < filtered.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
                    <ProjectRow project={p} onClick={() => handleSelect(p)} />
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
                {filtered.map((p, i) => (
                  <ProjectCard key={p.id} project={p} index={i} onClick={() => handleSelect(p)} />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}