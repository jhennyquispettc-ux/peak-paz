import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App';
import CrashScreen from './CrashScreen';
import { STATIC_DEMO } from './deployment';
import './styles/tokens.css';
import './styles/typography.css';
import './styles/components.css';
import './styles/app.css';
import './styles/panel.css';
import './styles/admin.css';

if (STATIC_DEMO) document.body.classList.add('static-demo');

const sentryDsn = import.meta.env.VITE_SENTRY_DSN;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment:
      import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<CrashScreen />}>
      <App />
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
