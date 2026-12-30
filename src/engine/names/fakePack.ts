/**
 * Test ve e2e için UYDURMA isim paketi üretici: yerleşik paketin (kurgusal) adlarından, belirgin biçimde uydurma işaretli
 * adlar (`işaret` + kurgusal ad) türetir. Hiçbir gerçek ad içermez; yalnız testlerde ve `tests/e2e` içinde kullanılır,
 * uygulama paketine girmez (hiçbir uygulama modülü bunu import etmez).
 */

import { clubKey, playerKey } from '../datapack/localCalibration';
import { packKeys, type DataPack } from '../datapack/schema';
import { NAME_PACK_KEY_MODE, NAME_PACK_TYPE, NAME_PACK_VERSION, type NamePack } from './namePack';

export interface FakePackOptions {
  /** Her uydurma adın önüne gelen işaret (varsayılan "Zz"). */
  mark?: string;
  /** Üretilecek en çok oyuncu kaydı (varsayılan hepsi). */
  maxPlayers?: number;
  /** Kulüp kaydına 3 harfli kod ve stadyum eklensin mi (varsayılan evet). */
  extras?: boolean;
  /** Oyuncu ve hoca kaydına uydurma resmi tam ad (`tam`) eklensin mi (varsayılan hayır). */
  full?: boolean;
  /** Kulüp ve lig kaydında kısa ad (`kisa`) ve kod bulunmasın (varsayılan hayır; eksik paket denemesi). */
  noShort?: boolean;
}

export function fakeNamePack(base: DataPack, options: FakePackOptions = {}): NamePack {
  const mark = options.mark ?? 'Zz';
  const extras = options.extras !== false;
  const full = options.full === true;
  const noShort = options.noShort === true;
  const pack: NamePack = {
    surum: NAME_PACK_VERSION, tur: NAME_PACK_TYPE, kimlikKipi: NAME_PACK_KEY_MODE, uretim: 'uydurma-test',
    oyuncular: {}, kulupler: {}, hocalar: {}, ligler: {}, kupalar: {},
  };
  const keys = packKeys(base);
  let players = 0;
  const limit = options.maxPlayers ?? Infinity;
  base.nations.forEach((nation, n) => {
    const teams = [
      ...nation.leagues.flatMap((l, i) => (l.teams ?? []).map((t) => ({ t, tier: i + 1 }))),
      ...(nation.light ? nation.light.teams.map((t) => ({ t: t as { name: string; short: string; players?: { first: string; last: string }[] }, tier: 0 })) : []),
    ];
    for (const { t } of teams) {
      const ck = clubKey(nation.code, t.name);
      pack.kulupler[ck] = noShort
        ? { ad: `${mark}${t.name}` }
        : extras
        ? { ad: `${mark}${t.name}`, kisa: `${mark}${t.short}`, kod: `Z${String.fromCharCode(65 + (n % 26))}${String.fromCharCode(65 + (Object.keys(pack.kulupler).length % 26))}`, stadyum: `${mark} Arena ${t.name}` }
        : { ad: `${mark}${t.name}`, kisa: `${mark}${t.short}` };
      pack.hocalar[ck] = { ad: `${mark}Hoca`, soyad: `${mark}${t.name}`, ...(full ? { tam: `${mark}Hoca Resmi ${t.name}` } : {}) };
      for (const p of t.players ?? []) {
        if (players >= limit) break;
        const id = keys.get(p as never);
        if (!id) continue;
        pack.oyuncular[playerKey(id)] = {
          ad: `${mark}${p.first}`, soyad: `${mark}${p.last}`, ...(full ? { tam: `${mark}${p.first} Resmi ${p.last} Tam` } : {}),
        };
        players++;
      }
    }
    nation.leagues.forEach((league, i) => {
      pack.ligler[`${nation.code}|${i + 1}`] = noShort ? { ad: `${mark} ${league.name}` } : { ad: `${mark} ${league.name}`, kisa: `${mark}${league.short}` };
    });
    if (nation.leagues.length === 0 && nation.light) pack.ligler[`${nation.code}|0`] = { ad: `${mark} ${nation.light.name}`, kisa: `${mark}${nation.light.short}` };
    if (nation.leagues.length > 0) {
      pack.kupalar[`0|${nation.code}`] = { ad: `${mark} ${nation.name} Ulusal Kupası` };
      pack.kupalar[`1|${nation.code}`] = { ad: `${mark} ${nation.name} Süper Kupa` };
      pack.kupalar[`5|${nation.code}`] = { ad: `${mark} ${nation.name} Play-off` };
    }
  });
  pack.kupalar['2|-'] = { ad: `${mark} Kıta Şampiyonlar` };
  pack.kupalar['3|-'] = { ad: `${mark} Kıta İkinci Kupa` };
  pack.kupalar['4|-'] = { ad: `${mark} Kıta Üçüncü Kupa` };
  pack.kupalar['7|-'] = { ad: `${mark} Asya Kupası` };
  pack.kupalar['8|-'] = { ad: `${mark} Güney Kupası` };
  pack.kupalar['9|-'] = { ad: `${mark} Kuzey Kupası` };
  return pack;
}
