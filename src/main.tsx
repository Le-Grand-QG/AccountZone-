import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary onGoHome={() => window.location.assign(window.location.pathname)}>
    <App />
  </ErrorBoundary>
);
