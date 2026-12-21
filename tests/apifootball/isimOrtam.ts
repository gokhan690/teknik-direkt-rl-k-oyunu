/**
 * V8.1 gerçek isim ortamı (SENTETİK; gerçek kişi/kulüp adı YOKTUR): sentetik pilot klasörü (`pilotSentetik.ts`) + onunla eşleşen sentetik isim paketi.
 * "Gerçek" adlar uydurmadır (`Gerc…`/`Kulupgerc…`); kurgusal paket adları (`Ad Soyad…`, `Klub …`) ile çakışmaz. Paketteki bazı oyuncu/kulüpler bilerek YOKTUR:
 * bunlar "eşleşmemiş" sayılır ve kurgusal adla kalmalıdır (eşleşmeyene ad uydurulmaz).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gecici, yukle } from './araclar';
import { pilotSentetikKur } from './pilotSentetik';

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface IsimOrtami {
  klasor: string;
  yerel: string;
  isimDizini: string;
  /** Çözümleyici modu bayrakla/ortamla seçilir: gercek / kurgusal / paket yok. */
  envGercek: NodeJS.ProcessEnv;
  envKurgusal: NodeJS.ProcessEnv;
  envPaketsiz: NodeJS.ProcessEnv;
  dok: any;
  esleme: any;
  /** paket oyuncu kimliği (dökümdeki `key`) → sentetik gerçek ad ("Ad Soyad"). */
  gercekOyuncu: Map<string, string>;
  /** kurgusal tam ad → sentetik gerçek ad (yalnız paketi olanlar). */
  kurgusalOyuncuAdi: Map<string, string>;
  /** paket kulüp adı → sentetik gerçek kulüp adı (paketi olanlar). */
  gercekKulup: Map<string, string>;
  /** Eşleşmiş (esleme.json'da) ama isim paketinde KAYDI OLMAYAN oyuncular (kurgusal kalmalı): key → kurgusal ad. */
  paketsizOyuncu: Map<string, string>;
  /** Paketinde kaydı olmayan kulüp (kurgusal kalmalı). */
  paketsizKulup: string;
  gercekKulupAdlari: string[];
  paketKimlikleri: { oyuncuAnahtari: (k: string) => string; kulupAnahtari: (u: string, a: string) => string };
}

export const PAKETSIZ_KULUP = 'Klub Gamma';
const GERCEK_KULUP: Record<string, string> = { 'Klub Alfa': 'Kulupgerc Alfaspor', 'Klub Bravo': 'Kulupgerc Bravo Birligi', 'Klub Delta': 'Kulupgerc Deltaspor' };

/** Metinde kurgusal adın (tam sözcük sınırıyla, büyük/küçük harf duyarlı) geçip geçmediği. */
export function icerir(metin: string, ad: string): boolean {
  const e = ad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${e}($|[^\\p{L}\\p{N}])`, 'u').test(metin);
}

export async function isimOrtamiKur(): Promise<IsimOrtami> {
  const klasor = gecici();
  const yerel = gecici();
  const isimDizini = gecici();
  await pilotSentetikKur(klasor);
  const envPaketsiz = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel, API_FOOTBALL_ISIM: gecici(), API_FOOTBALL_ISIM_MODU: 'kurgusal' } as unknown as NodeJS.ProcessEnv; // paket hiç yok
  const { KURGUSAL_COZUCU } = await yukle('isim-coz');
  (await yukle('eslestir')).eslestir({ env: envPaketsiz, isim: KURGUSAL_COZUCU });
  (await yukle('cikti')).reytingHesapla({ env: envPaketsiz });
  const dok = JSON.parse(readFileSync(join(klasor, 'oyun-paketi.json'), 'utf8'));
  const esleme = JSON.parse(readFileSync(join(klasor, 'esleme.json'), 'utf8'));
  const P = await yukle('isim-paketi');
  const eslesen = new Set<string>(esleme.oyuncular.map((o: any) => o.oyunKimlik));

  const oyuncular: Record<string, any> = {};
  const gercekOyuncu = new Map<string, string>();
  const kurgusalOyuncuAdi = new Map<string, string>();
  const paketsizOyuncu = new Map<string, string>();
  const gercekKulup = new Map<string, string>(Object.entries(GERCEK_KULUP));
  let n = 0;
  for (const nat of dok.nations) for (const l of nat.leagues) for (const c of l.clubs) for (const p of c.players) {
    if (!eslesen.has(p.key)) continue;
    n++;
    const kurgusal = `${p.first} ${p.last}`;
    // Bilerek paketsiz: paketsiz kulüp (Gamma) oyuncuları + diğer kulüplerde her 7. oyuncu.
    if (c.name === PAKETSIZ_KULUP || n % 7 === 0) { paketsizOyuncu.set(p.key, kurgusal); continue; }
    const ad = `Gerc${n}`;
    const soyad = `Yaz${n}`;
    oyuncular[P.oyuncuAnahtari(p.key)] = { ad, soyad, tam: `${ad} Resmigerc ${soyad}` };
    gercekOyuncu.set(p.key, `${ad} ${soyad}`);
    kurgusalOyuncuAdi.set(kurgusal, `${ad} ${soyad}`);
  }
  const kulupler: Record<string, any> = {};
  for (const [paketAd, gad] of gercekKulup) kulupler[P.kulupAnahtari('TUR', paketAd)] = { ad: gad, kod: gad.slice(0, 3).toUpperCase(), stadyum: `${gad} Stadyumu` };
  const paket = { surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-20', oyuncular, kulupler, hocalar: {}, ligler: { 'TUR|1': { ad: 'Sentetik Gercek Lig' } }, kupalar: {} };
  writeFileSync(join(isimDizini, 'gercek-isimler.json'), JSON.stringify(paket));
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel, API_FOOTBALL_ISIM: isimDizini };
  return {
    klasor, yerel, isimDizini, dok, esleme,
    envGercek: { ...env, API_FOOTBALL_ISIM_MODU: 'gercek' } as unknown as NodeJS.ProcessEnv,
    envKurgusal: { ...env, API_FOOTBALL_ISIM_MODU: 'kurgusal' } as unknown as NodeJS.ProcessEnv,
    envPaketsiz,
    gercekOyuncu, kurgusalOyuncuAdi, gercekKulup, paketsizOyuncu, paketsizKulup: PAKETSIZ_KULUP, gercekKulupAdlari: [...gercekKulup.values()],
    paketKimlikleri: { oyuncuAnahtari: P.oyuncuAnahtari, kulupAnahtari: P.kulupAnahtari },
  };
}
