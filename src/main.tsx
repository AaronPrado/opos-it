import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './index.css';
import { App } from './App';
import { CatalogProvider } from './content/CatalogProvider';
import { startServiceWorker } from './pwa';

// Offline support. New versions are applied when the user accepts the notice.
startServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <CatalogProvider>
        <App />
      </CatalogProvider>
    </HashRouter>
  </StrictMode>,
);
