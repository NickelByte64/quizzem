import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '~/App.tsx';
import '~/index.css';
import { setupAuthRedirect } from '~/lib/router/auth-redirect';

setupAuthRedirect();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
