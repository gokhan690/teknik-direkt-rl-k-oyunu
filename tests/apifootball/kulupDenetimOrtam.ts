/**
 * V8.3 kulüp denetimi / düzeltmesi için SENTETİK dünya (bütün adlar uydurmadır; gerçek kişi/kulüp/lig adı YOKTUR).
 * Kulüpler (paket adları `Klub …`; API takım kimlikleri uydurma sayılar):
 *   Alfa    doğru bağlı: 14 oyuncunun hepsi bağlı takımda (101)                         → tamam
 *   Bravo   yanlış bağlı (202): oyuncuların adayları 301'de (bir oyuncu 202'de de)       → şüpheli, alternatif 301
 *   Charlie az veri: 5 oyuncu 401'de, bağlı 402                                          → veri-az (şüpheli DEĞİL)
 *   Delta   eşitlik: 8 oyuncu 501'de, 8 oyuncu 502'de (ikisi de Turkey), bağlı 503       → şüpheli, alternatif 501 (küçük kimlik)
 *   Echo    8 oyuncu 601'de (ülke bilinen: Spain), 8 oyuncu 602'de (Turkey), bağlı 603    → şüpheli, alternatif 602 (başka ülke elenir)
 *   Foxtrot doğru bağlı (701) ama esleme.json'da yalnız 3/14 oyuncu eşleşmiş             → dusuk-eslesme
 *   Golf    bağlı takımı yok (bulunamadı)                                                → bagli-degil
 *   Hotel   14 oyuncu 801'de (ülkesi BİLİNMEYEN takım), bağlı 802                        → şüpheli, alternatifUlkeBilinmiyor
 */
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
let sayac = 0;
const harf = 'bcdfgklmnprstvz';
const unlu = 'aeiou';
/** Benzersiz, uydurma soyad (her çağrıda farklı). */
function soyad(): string {
  sayac += 1;
  let n = sayac * 7919 + 13;
  let s = '';
  for (let i = 0; i < 3; i++) { s += harf[n % harf.length]! + unlu[Math.floor(n / 7) % unlu.length]!; n = Math.floor(n / 3) + 17 * (i + 1) + sayac; }
  return `${s[0]!.toUpperCase()}${s.slice(1)}x${harf[sayac % harf.length]}`;
}
const iki = (n: number) => String(n).padStart(2, '0');

export interface DenetimDunyasi {
  kulupler: any[];
  tablo: any;
  api: { takimlar: any[]; oyuncular: any[] };
  eslesme: any;
  anahtar: (ad: string) => string;
}

export async function denetimDunyasiKur(): Promise<DenetimDunyasi> {
  sayac = 0;
  const kulupler: any[] = [];
  const oyuncular: any[] = [];
  const takimlar: any[] = [];
  const tabloKulupler: Record<string, any> = {};
  const esleyen: { oyunKimlik: string }[] = [];
  let tarihNo = 0;
  const takimEkle = (id: number, ad: string, ulke = 'Turkey') => { if (!takimlar.some((t) => t.takimId === id)) takimlar.push({ ulke, kademe: 1, takimId: id, ad }); };

  /** @param takimOf oyuncu sırası → API oyuncusunun takım kümesi */
  const kulupYap = (ad: string, adet: number, bagli: number | null, takimOf: (i: number) => number[], eslesenAdet = adet) => {
    const anahtar = `TUR|1|${ad}`;
    const g: any[] = [];
    for (let i = 0; i < adet; i++) {
      tarihNo += 1;
      const born = 1980 + Math.floor(tarihNo / 336); // (yıl, ay, gün) üçlüsü her oyuncuda BENZERSİZ
      const bd = `${iki(1 + (Math.floor(tarihNo / 28) % 12))}-${iki(1 + (tarihNo % 28))}`;
      const last = soyad();
      const key = `${ad.replace(/\W/g, '')}-${i}`;
      g.push({ key, first: 'Ad', last, line: 'M', nat: 'TUR', born, bd, no: null });
      oyuncular.push({ id: 50000 + tarihNo, name: `A. ${last}`, first: 'Ad', last, birthDate: `${born}-${bd}`, birthYearApprox: null, uyrukKod: 'TUR', line: 'M', numara: null, takimlar: takimOf(i), guncel: null, uyruk: 'Turkey', transferTakim: [] });
      if (i < eslesenAdet) esleyen.push({ oyunKimlik: key });
    }
    kulupler.push({ anahtar, kod: 'TUR', ulkeAdi: 'Turkey', kademe: 1, ad, sehir: 'Sehir', oyuncular: g });
    tabloKulupler[anahtar] = {
      anahtar, ulkeKodu: 'TUR', kademe: 1, paketKulup: ad, sehir: 'Sehir', apiTakimId: bagli, apiAd: bagli === null ? null : `Api ${bagli}`, ligId: 1001,
      durum: bagli === null ? 'bulunamadi' : 'dogrulandi', kaynak: 'ligler.json', kilitli: false, toplam: 0.9, kanit: { ad: 0.9 }, adaylar: [], onaylar: ['sehir'], neden: 'ad',
    };
    return anahtar;
  };

  for (const t of [101, 202, 301, 401, 402, 501, 502, 503, 602, 603, 701, 802]) takimEkle(t, `Api ${t}`);
  takimEkle(601, 'Api 601', 'Spain');
  // 801: hiçbir takım listesinde yok (ülkesi bilinmeyen takım)

  kulupYap('Klub Alfa', 14, 101, () => [101]);
  kulupYap('Klub Bravo', 14, 202, (i) => (i === 0 ? [301, 202] : [301]));
  kulupYap('Klub Charlie', 5, 402, () => [401]);
  kulupYap('Klub Delta', 16, 503, (i) => (i < 8 ? [502] : [501]));
  kulupYap('Klub Echo', 16, 603, (i) => (i < 8 ? [601] : [602]));
  kulupYap('Klub Foxtrot', 14, 701, () => [701], 3);
  kulupYap('Klub Golf', 14, null, () => [901]);
  kulupYap('Klub Hotel', 14, 802, () => [801]);

  return {
    kulupler, tablo: { surum: 1, kulupler: tabloKulupler }, api: { takimlar, oyuncular }, eslesme: { surum: 2, oyuncular: esleyen },
    anahtar: (ad: string) => `TUR|1|${ad}`,
  };
}

export const denetimModulu = () => yukle('kulup-denetim');
