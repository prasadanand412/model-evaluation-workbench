import { createRoot } from 'react-dom/client';
import App from './App';
import { callbackCode, callbackError } from '../features/auth/client';
import { ReleaseBoundary } from './ReleaseFallback';
import { AuthProvider } from '../features/auth/AuthProvider';

const query = new URLSearchParams(window.location.search);
if (
  callbackCode ||
  callbackError ||
  [
    'sb_flow_id',
    'refresh_token',
    'provider_token',
    'provider_refresh_token',
  ].some((key) => query.has(key))
) {
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex';
  document.head.append(robots);
}

const container = document.getElementById('root');
if (!container) throw new Error('Missing application root');
createRoot(container).render(
  <ReleaseBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </ReleaseBoundary>,
);
