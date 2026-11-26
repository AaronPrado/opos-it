import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './index.css';
import { App } from './App';
import { CatalogProvider } from './content/CatalogProvider';
import { registerSW } from 'virtual:pwa-register';

// Offline support: the service worker updates itself when a new version is deployed.
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <CatalogProvider>
        <App />
      </CatalogProvider>
    </HashRouter>
  </StrictMode>,
);
