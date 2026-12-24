import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/baloo-2';
import '@fontsource-variable/figtree';
import '@fontsource-variable/martian-mono';
import '@fontsource/caveat/700.css';
import './index.css';
import './ui/discover.css';
import './ui/masa.css';
import { App } from './app/App';

const root = document.getElementById('root');
if (!root) throw new Error('#root element is missing');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
