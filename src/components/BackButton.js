import { useRouter } from 'next/router';

export default function BackButton({ fallback, label }) {
  const router = useRouter();

  function go() {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push(fallback || '/projects');
  }

  return (
    <div style={{ background: '#fff', borderBottom: '1px solid #E2E8F0', padding: '8px 24px', flexShrink: 0 }}>
      <button
        onClick={go}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: 14, padding: 0 }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        {label || 'Back'}
      </button>
    </div>
  );
}
