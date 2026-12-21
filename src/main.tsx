import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { initI18n } from './app/i18n';
import { initNative, isNative } from './app/native';
import { router } from './app/routes';
import { gameStore } from './app/store';
import { applyPrefs, prefsStore } from './app/store/prefs';
import './app/styles.css';

// Servis çalışanı uygulamanın tamamını önbelleğe alır; ilk açılıştan sonra ağ gerekmez.
// Yerel kabukta dosyalar zaten pakettedir; servis çalışanı gerekmez.
if (!isNative()) registerSW({ immediate: true });
void initNative();

// Cihaz tercihleri (dil, yazı boyutu, palet) açılışta ve her değişiklikte uygulanır.
applyPrefs(prefsStore.getState());

// Yerel isim paketi durumu (cihaza özgü mod ve kupa adları) açılışta bir kez istenir.
void gameStore.getState().refreshNames();

void initI18n(prefsStore.getState().language).then((i18n) => {
  prefsStore.subscribe((prefs) => {
    applyPrefs(prefs);
    if (i18n.language !== prefs.language) void i18n.changeLanguage(prefs.language);
  });
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
});
