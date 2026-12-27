import ErrorBoundary from '../components/ErrorBoundary';
import '../components/dialogs';
import { useEffect } from 'react';
import { AuthProvider } from '../hooks/useAuth';
import { applyStoredTheme } from '../lib/i18n';
import '../styles/globals.css';

export default function App({ Component, pageProps }) {
  useEffect(function () {
    applyStoredTheme();
    const onChange = function () { applyStoredTheme(); };
    window.addEventListener('orarch-settings', onChange);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', onChange);
    return function () {
      window.removeEventListener('orarch-settings', onChange);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  return (
    <AuthProvider>
      <ErrorBoundary><Component {...pageProps} /></ErrorBoundary>
    </AuthProvider>
  );
}
