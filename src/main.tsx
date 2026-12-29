import { invoke, isTauri } from '@tauri-apps/api/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { disableBrowserDefaults } from './app/browserDefaults';
import { createServices } from './app/composition';

disableBrowserDefaults(window, {
  developerMode: import.meta.env.DEV,
  openDevtools: isTauri() ? () => void invoke('open_devtools').catch(console.error) : undefined,
});

void createServices().then((services) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App services={services} />
    </StrictMode>,
  );
});
