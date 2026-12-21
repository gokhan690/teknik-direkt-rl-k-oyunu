/**
 * Pilot raporu ve katman (SENTETİK "dört kulüp" pilotu): gerçek ↔ benzetilmiş ad yan yana, "neden" tabloları, mükerrer/hazırlık/düzeltilmiş dakika bölümleri,
 * `game: null` oyuncunun "hesaplandı" sayılmaması, katmanın ad içermemesi. Gerçek veriyle sınanmamıştır.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';
import { pilotSentetikKur } from './pilotSentetik';

/* eslint-disable @typescript-eslint/no-explicit-any */
let klasor: string;
let yerel: string;
let beklenen: any;
let ozet: any;
let rapor: any;
let html: string;
let csv: string;

beforeAll(async () => {
  klasor = gecici();
  yerel = gecici();
  beklenen = await pilotSentetikKur(klasor);
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  (await yukle('eslestir')).eslestir({ env });
  ozet = (await yukle('cikti')).reytingHesapla({ env });
  rapor = (await yukle('raporlar')).pilotRaporu({ env });
  (await yukle('iceaktar')).iceAktar({ env, simdi: () => Date.UTC(2026, 11, 18, 12), enAz: 5 });
  html = readFileSync(join(klasor, 'rapor', 'pilot.html'), 'utf8');
  csv = readFileSync(join(klasor, 'rapor', 'pilot.csv'), 'utf8');
}, 120_000);

describe('pilot raporu (sentetik dört kulüp)', () => {
  it('en az 100 oyuncunun reytingi GERÇEKTEN hesaplanır; oyunda kaydı olmayan (game: null) oyuncu ayrı kategoridir ve hesaplanmış sayılmaz', () => {
    expect(ozet.hesaplanan).toBeGreaterThanOrEqual(100);
    expect(ozet.oyunVerisiYok).toBe(beklenen.oyunYok);
    expect(ozet.hesaplanan + ozet.yetersizVeri + ozet.oyunVerisiYok).toBe(ozet.esleseOyuncu);
    expect(rapor.hesaplanan).toBe(ozet.hesaplanan);
    expect(rapor.hedefKarsilandi).toBe(true);
    expect(html).toContain('oyunda kadro yok (game: null)');
  });

  it('gerçek (API) ad ve kulüp, kurgusal adla yan yana; API kimliği, doğum, mevki ve eşleşme güveni ayrıntıda', () => {
    expect(html).toContain('Gerçek ad (API)');
    expect(html).toContain('Gerçek kulüp');
    expect(html).toContain('Klup Alfa SK'); // resmî API takım adı (teams/squads), istatistik satırındaki ad değil
    expect(html).toContain('Ad Soyad0y1'); // gerçek ad: firstname + lastname'den tam ad (API'nin kısaltmalı `name` alanı "A. Soyad0y1" yerine)
    expect(html).not.toContain('A. Soyad0y1');
    expect(html).toContain('Ad Soyad0x1');
    expect(html).toContain('Eşleşme güveni');
    expect(html).toContain('API oyuncu kimliği');
    expect(csv.split('\r\n')[0]).toContain('gercekAd');
    expect(csv).toContain('Ad Soyad0y1');
    expect(csv).not.toContain('A. Soyad0y1');
  });

  it('"neden" tabloları: yetersiz veri, değişmeyen özellik, CA değişmedi, koruma kararları', () => {
    expect(html).toContain('Neden tabloları');
    expect(html).toContain('Veri yetersiz: neden');
    expect(html).toContain('CA değişmedi: neden');
    expect(html).toContain('Koruma kararları');
    expect(ozet.neden.yetersiz['dakika-az']).toBe(beklenen.azDakika);
    expect(Object.keys(ozet.neden.degismeyenOzellikNedenleri)).toContain('olculemez');
  });

  it('mükerrer, şüpheli kopya, dışlanan hazırlık ve düzeltilmiş dakika toplamları raporda ayrı bölümlerdedir', () => {
    expect(html).toContain('Mükerrer kayıtlar');
    expect(html).toContain('Şüpheli kopyalar');
    expect(html).toContain('Dışlanan hazırlık maçı satırları');
    expect(html).toContain('Düzeltilmiş dakika toplamları');
    expect(ozet.denetim.tekrarKaydi).toBe(beklenen.tekrar);
    expect(ozet.denetim.supheliKayit).toBe(beklenen.supheli);
    expect(ozet.denetim.hazirlikDakika).toBeGreaterThan(0);
    expect(ozet.denetim.dakikaSonra).toBeLessThan(ozet.denetim.dakikaOnce);
    // Gerçek takım değişimi (farklı takım, farklı istatistik) mükerrer sayılmadı: şüpheli yalnız kurulan tek kopya.
    expect(ozet.denetim.supheliKayit).toBe(1);
  });

  it('54 özellik tablosu rapora gömülüdür; maaş tarife basamağı işaretlenir; değer/maaş tutarlılığı özetlenir', () => {
    expect(html).toContain('54 özellik: hangi istatistik, hangi formül');
    expect(html).toContain('finishing');
    expect(ozet.tutarlilik.tarifeBasamagi).toBeGreaterThan(0);
    expect(ozet.tutarlilik.degerYonuCelisen).toBe(0);
    expect(ozet.tutarlilik.degerCaSiraKorelasyonu).toBeGreaterThan(0.5);
    expect(csv.split('\n')[0]).toContain('tarifeBasamagi');
  });

  it('katman ad içermez: API adı, API kimliği ve kulüp adı katmana girmez; anahtar sızmaz', () => {
    const katman = readFileSync(join(yerel, 'kalibrasyon-katmani.json'), 'utf8');
    for (const yasak of ['Soyad0y', 'Klup', 'Klub', 'A. Soyad', '700001', 'Friendlies', 'denetim', 'apiAd', TEST_ANAHTAR]) expect(katman, yasak).not.toContain(yasak);
    expect(katman).not.toMatch(/"pa"|apiId/);
  });
});
