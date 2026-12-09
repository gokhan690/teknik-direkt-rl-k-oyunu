import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { initI18n } from './app/i18n';
import { router } from './app/routes';
import './app/styles.css';

// Servis çalışanı uygulamanın tamamını önbelleğe alır; ilk açılıştan sonra ağ gerekmez.
registerSW({ immediate: true });

void initI18n().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
});
