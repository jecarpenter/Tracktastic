import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import { createServices } from '@/application/services';
import { gw2Http } from '@/infrastructure/gw2Http';
import { localStore } from '@/infrastructure/localStore';
import { createSyncHttp } from '@/infrastructure/syncHttp';
import { wikiHttp } from '@/infrastructure/wikiHttp';
import { ServicesProvider } from './services';
import { theme } from './theme';
import App from './App';

// The composition root: the one place that picks the real adapters and hands them to the app.
const services = createServices(gw2Http, localStore, createSyncHttp(), wikiHttp);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServicesProvider services={services}>
      <ThemeProvider theme={theme} defaultMode="system">
        <CssBaseline />
        <App />
      </ThemeProvider>
    </ServicesProvider>
  </StrictMode>,
);
