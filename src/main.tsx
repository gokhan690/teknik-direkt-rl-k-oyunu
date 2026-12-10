import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { initI18n } from './app/i18n';
import { initNative, isNative } from './app/native';
import { router } from './app/routes';
import './app/styles.css';

// Servis çalışanı uygulamanın tamamını önbelleğe alır; ilk açılıştan sonra ağ gerekmez.
// Yerel kabukta dosyalar zaten pakettedir; servis çalışanı gerekmez.
if (!isNative()) registerSW({ immediate: true });
void initNative();

void initI18n().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
});
