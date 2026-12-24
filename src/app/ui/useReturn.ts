import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';
import { keep, keepScroll, keptScroll, keptStore } from '../store/kept';

/** Alt sekmeden yeniden açılınca da kaldığı yerden süren listeler (süzgeci hatırlanan ekranlar): oyuncu araması ve kadro. */
const KEPT_PLACES: readonly string[] = ['/game/transfers', '/game/squad'];

/** İçerik geç gelirse kaydırma konumu en çok bu kadar beklenir (ms). */
const RESTORE_WAIT = 3000;

/**
 * Geri dönünce duran ekran durumu (sekme, seçili taraf…): `useState` gibi, ama aynı geçmiş kaydına geri gelinince son
 * değerini alır. Ekran yeniden açılırsa (alt sekme, bağlantı) `initial` ile başlar.
 */
export function useReturnState<T>(name: string, initial: T): [T, (value: T) => void] {
  const { key } = useLocation();
  // Geçmişte anahtarı olmayan kayıt (adres elle yazıldı): hatırlanmaz.
  const slot = key === 'default' ? null : `${key}:${name}`;
  const [value, setValue] = useState<T>(() => {
    const { values } = keptStore.getState();
    return slot !== null && slot in values ? (values[slot] as T) : initial;
  });
  useEffect(() => {
    if (slot !== null) keep(slot, value);
  }, [slot, value]);
  return [value, setValue];
}

/**
 * İçerik alanının kaydırma konumu. Yeni açılan ekran en baştan başlar; geri dönülen ekran ve hatırlanan listeler bıraktığı
 * yerde açılır. Aynı ekranın sekmeleri arasında konum korunur (hatırlanan listeye dönülürse listenin kendi konumu gelir).
 * Liste sonradan yüklenirse içerik geldikçe yeniden denenir; oyuncu ekrana dokunursa bırakılır.
 */
export function useScrollMemory(ref: RefObject<HTMLElement | null>, ready: boolean): void {
  const { pathname, search, key } = useLocation();
  const spot = `${pathname}${search}`;
  const place = KEPT_PLACES.includes(spot) ? spot : key === 'default' ? null : `${key}:${spot}`;
  const [seen] = useState<{ pathname: string | null }>(() => ({ pathname: null }));

  useLayoutEffect(() => {
    const main = ref.current;
    if (!main) return;
    const fresh = seen.pathname !== pathname;
    seen.pathname = pathname;
    const target = place === null ? 0 : keptScroll(place);
    if (fresh || target > 0) main.scrollTo(0, target);
    let waiting = target > 0 && main.scrollTop < target - 1;

    const save = () => {
      if (!waiting && place !== null) keepScroll(place, main.scrollTop);
    };
    main.addEventListener('scroll', save, { passive: true });
    if (!waiting) return () => main.removeEventListener('scroll', save);

    const watcher = new MutationObserver(() => {
      main.scrollTo(0, target);
      if (main.scrollTop >= target - 1) stop();
    });
    const stop = () => {
      waiting = false;
      watcher.disconnect();
    };
    watcher.observe(main, { childList: true, subtree: true });
    const timer = setTimeout(stop, RESTORE_WAIT);
    main.addEventListener('pointerdown', stop, { passive: true });
    main.addEventListener('wheel', stop, { passive: true });
    return () => {
      stop();
      clearTimeout(timer);
      main.removeEventListener('scroll', save);
      main.removeEventListener('pointerdown', stop);
      main.removeEventListener('wheel', stop);
    };
  }, [ref, ready, pathname, place, seen]);
}
