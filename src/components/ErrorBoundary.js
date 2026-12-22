import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error('Page error:', error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif', padding: '24px', textAlign: 'center' }}>
        <div>
          <h2 style={{ margin: '0 0 8px' }}>Something went wrong on this page</h2>
          <p style={{ color: '#6b7280', margin: '0 0 16px' }}>Your data is safe. Try reloading, or go back to your projects.</p>
          <button onClick={() => window.location.reload()} style={{ padding: '8px 16px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', marginRight: '8px' }}>Reload</button>
          <a href="/projects" style={{ padding: '8px 16px', color: '#2563eb', textDecoration: 'none' }}>Back to projects</a>
        </div>
      </div>
    );
  }
}
