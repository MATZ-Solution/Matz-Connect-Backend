import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/sora/800.css';
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/500.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { startInstallPromptCapture } from './components/layout/installPrompt';

// DEC-037: Chrome announces that the app can be installed once, as the page loads, before anyone has
// signed in. Listen from the start so the Get the app button can open the browser's install popup.
startInstallPromptCapture();

const container = document.getElementById('root');
if (!container) throw new Error('The #root element is missing from index.html');

// DEC-033: lets the browser offer to install the app. Skipped in development, where a service
// worker would only get in the way of reloading.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Installing is a convenience; the app works the same without it.
    });
  });
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
