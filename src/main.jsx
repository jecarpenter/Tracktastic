import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import App from './App';

const HEADING_FONT = 'Cinzel, Georgia, serif';

const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#9a6b14' },
        success: { main: '#2f7d4f' },
        background: { default: '#f4f1ea', paper: '#fffdf8' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#e0b354' },
        success: { main: '#5cc58a' },
        background: { default: '#0b0d12', paper: '#1a1d25' },
      },
    },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h4: { fontFamily: HEADING_FONT },
    h5: { fontFamily: HEADING_FONT, letterSpacing: 0.3 },
    h6: { fontFamily: HEADING_FONT },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, fontSize: 15 } } },
    MuiPaper: {
      defaultProps: { variant: 'outlined' },
      // Frosted panels over the backdrop, with a faint gold edge
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: 'rgba(255, 253, 248, .82)',
          backdropFilter: 'blur(10px)',
          ...theme.applyStyles('dark', {
            backgroundColor: 'rgba(24, 27, 35, .78)',
            backgroundImage: 'none',
          }),
        }),
        outlined: ({ theme }) => ({
          borderColor: 'rgba(154, 107, 20, .2)',
          ...theme.applyStyles('dark', { borderColor: 'rgba(224, 179, 84, .16)' }),
        }),
      },
    },
    // Dialogs and menus sit over other panels, so keep them solid
    MuiDialog: { styleOverrides: { paper: ({ theme }) => ({ backgroundColor: '#fffdf8', ...theme.applyStyles('dark', { backgroundColor: '#1a1d25' }) }) } },
    MuiPopover: { styleOverrides: { paper: ({ theme }) => ({ backgroundColor: '#fffdf8', ...theme.applyStyles('dark', { backgroundColor: '#1a1d25' }) }) } },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline />
      <App />
    </ThemeProvider>
  </StrictMode>,
);
