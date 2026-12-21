/**
 * Merkezi isim çözümleyici (`isim-coz.mjs`): yükleme, mod önceliği, eksik/bozuk paket, öncelik, eşleşmeyene ad atanmaması ve kulüp arama.
 * Bütün veri sentetiktir: "gerçek" adlar uydurmadır (kurgusal adın tersten/ek harfli biçimi), gerçek kişi ya da kulüp adı YOKTUR.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle, type Modul } from './araclar';

const C: Modul = await yukle('isim-coz');
const P: Modul = await yukle('isim-paketi');

/** Sentetik döküm kulüp listesi (kuluplerListele biçimi). */
function liste(): Modul[] {
  const k = (ulke: string, kademe: number, name: string) => ({ ulke, kademe, kulup: { name, key: `${ulke}|${kademe}|${name}` }, anahtar: P.kulupAnahtari(ulke, name) });
  return [k('AAA', 1, 'Zorlu Birlik'), k('AAA', 1, 'Zorlu Atletik'), k('AAA', 2, 'Maviova Kale'), k('BBB', 1, 'Kuzey Yildizi'), k('BBB', 1, 'Karadeniz Spor'), k('BBB', 2, 'Elmali')];
}

/** Sentetik paket: yalnız listedeki bazı kulüpler ve iki oyuncu doğrulanmış sayılır. */
function paketKur(): Modul {
  return {
    surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-20',
    oyuncular: {
      [P.oyuncuAnahtari('p:1')]: { ad: 'Gercekad', soyad: 'Birinci', tam: 'Gercekad Tamisim Birinci' },
      [P.oyuncuAnahtari('p:2')]: { soyad: 'Tekadli' },
    },
    kulupler: {
      [P.kulupAnahtari('AAA', 'Zorlu Birlik')]: { ad: 'Sentetik Arslan SK', kod: 'SAR', stadyum: 'Arslan Arena' },
      [P.kulupAnahtari('AAA', 'Maviova Kale')]: { ad: 'Maviova Gercek', kod: 'MVG' },
      [P.kulupAnahtari('BBB', 'Kuzey Yildizi')]: { ad: 'Kuzey Yildizi Gercek', kod: 'KYG' },
    },
    hocalar: { [P.kulupAnahtari('AAA', 'Zorlu Birlik')]: { ad: 'Hocaad', soyad: 'Hocasoyad' } },
    ligler: { 'AAA|1': { ad: 'Sentetik Ust Lig' } },
    kupalar: { '2|-': { ad: 'Sentetik Kita Kupasi' }, '0|AAA': { ad: 'Sentetik Ulusal Kupa' } },
  };
}

const sessiz = () => { /* uyarı yutulur */ };

describe('isim çözümleyici: paket ve mod', () => {
  it('paket yoksa kurgusal ad aynen döner ve TEK uyarı basılır', () => {
    const uy: string[] = [];
    const c = C.isimCozucu({ klasor: join(gecici(), 'yok'), env: {}, uyar: (m: string) => uy.push(m) });
    expect(c.paketVar).toBe(false);
    expect(c.etkin).toBe(false);
    expect(c.oyuncu('p:1', 'Kurgu Oyuncu')).toBe('Kurgu Oyuncu');
    expect(c.kulup('AAA', 'Zorlu Birlik')).toBe('Zorlu Birlik');
    expect(c.hoca('AAA', 'Zorlu Birlik', 'Kurgu Hoca')).toBe('Kurgu Hoca');
    expect(c.lig('AAA', 1, 'Kurgu Lig')).toBe('Kurgu Lig');
    expect(uy.filter((m) => /paketi yok/.test(m))).toHaveLength(1);
    expect(c.durumMetni()).toBe('Gerçek isim modu: kapalı (paket yok)');
  });

  it('paket varsa varsayılan AÇIK; doğrulanmış kayıt öncelikli, eşleşmeyene ASLA ad atanmaz', () => {
    const c = C.isimCozucu({ paket: paketKur(), env: {}, uyar: sessiz });
    expect(c.etkin).toBe(true);
    expect(c.modKaynagi).toBe('varsayilan');
    expect(c.oyuncu('p:1', 'Kurgu Birinci')).toBe('Gercekad Birinci');
    expect(c.oyuncu('p:2', 'Kurgu Tek')).toBe('Tekadli');
    expect(c.oyuncu('p:3', 'Kurgu Ucuncu')).toBe('Kurgu Ucuncu');
    expect(c.oyuncuAd('p:2')).toBeNull();
    expect(c.oyuncuBilgi('p:1', 'x').gercek).toBe(true);
    expect(c.oyuncuBilgi('p:3', 'Kurgu Ucuncu').gercek).toBe(false);
    expect(c.kulup('AAA', 'Zorlu Birlik')).toBe('Sentetik Arslan SK');
    expect(c.kulup('AAA', 'Zorlu Atletik')).toBe('Zorlu Atletik');
    expect(c.kulup('BBB', 'Zorlu Birlik')).toBe('Zorlu Birlik'); // ülke koduna da bağlı
    expect(c.kulupKod('AAA', 'Zorlu Birlik')).toBe('SAR');
    expect(c.kulupKod('AAA', 'Zorlu Atletik')).toBeNull();
    expect(c.stadyum('AAA', 'Zorlu Birlik', 'Kurgu Stad')).toBe('Arslan Arena');
    expect(c.stadyum('AAA', 'Maviova Kale', 'Kurgu Stad')).toBe('Kurgu Stad');
    expect(c.hoca('AAA', 'Zorlu Birlik', 'Kurgu Hoca')).toBe('Hocaad Hocasoyad');
    expect(c.hoca('AAA', 'Maviova Kale', 'Kurgu Hoca')).toBe('Kurgu Hoca');
    expect(c.lig('AAA', 1, 'Kurgu Lig')).toBe('Sentetik Ust Lig');
    expect(c.lig('AAA', 2, 'Kurgu Lig 2')).toBe('Kurgu Lig 2');
    expect(c.kupa(2, '-', 'Kurgu Kupa')).toBe('Sentetik Kita Kupasi');
    expect(c.kupa(0, 'AAA', 'Kurgu Kupa')).toBe('Sentetik Ulusal Kupa');
    expect(c.kupa(0, 'BBB', 'Kurgu Kupa')).toBe('Kurgu Kupa');
    expect(c.durumMetni()).toBe('Gerçek isim modu: açık (paket var)');
  });

  it('resmi tam ad (`tam`) varsa o döner; yoksa gösterim adı; mod kapalıyken kurgusal ad', () => {
    const c = C.isimCozucu({ paket: paketKur(), env: {}, uyar: sessiz });
    expect(c.oyuncuTam('p:1', 'Kurgu Birinci')).toBe('Gercekad Tamisim Birinci');
    expect(c.oyuncuTam('p:2', 'Kurgu Tek')).toBe('Tekadli');
    expect(c.oyuncuTam('p:3', 'Kurgu Ucuncu')).toBe('Kurgu Ucuncu');
    const k = C.isimCozucu({ paket: paketKur(), mod: 'kurgusal', env: {}, uyar: sessiz });
    expect(k.paketVar).toBe(true);
    expect(k.etkin).toBe(false);
    expect(k.oyuncu('p:1', 'Kurgu Birinci')).toBe('Kurgu Birinci');
    expect(k.oyuncuTam('p:1', 'Kurgu Birinci')).toBe('Kurgu Birinci');
    expect(k.kulup('AAA', 'Zorlu Birlik')).toBe('Zorlu Birlik');
    expect(k.lig('AAA', 1, 'Kurgu Lig')).toBe('Kurgu Lig');
    expect(k.kupa(2, '-', 'Kurgu Kupa')).toBe('Kurgu Kupa');
    expect(k.durumMetni()).toBe('Gerçek isim modu: kapalı (paket var; kurgusal ad istendi)');
  });

  it('mod önceliği: bayrak > ortam > yerel mod.json > varsayılan; geçersiz bayrak hata, geçersiz ortam yok sayılır', () => {
    const klasor = gecici();
    writeFileSync(join(klasor, 'gercek-isimler.json'), JSON.stringify(paketKur()));
    const yap = (o: Modul) => C.isimCozucu({ klasor, uyar: sessiz, ...o });
    expect(yap({ env: {} }).etkin).toBe(true);
    C.modDosyasiYaz(klasor, 'kurgusal');
    expect(yap({ env: {} }).etkin).toBe(false);
    expect(yap({ env: {} }).modKaynagi).toBe('yerel-dosya');
    expect(yap({ env: { API_FOOTBALL_ISIM_MODU: 'gercek' } }).etkin).toBe(true); // ortam > dosya
    expect(yap({ env: { API_FOOTBALL_ISIM_MODU: 'gercek' } }).modKaynagi).toBe('ortam');
    expect(yap({ env: { API_FOOTBALL_ISIM_MODU: 'gercek' }, mod: 'kurgusal' }).etkin).toBe(false); // bayrak > ortam
    expect(yap({ env: {}, mod: 'gercek' }).etkin).toBe(true); // bayrak > dosya
    expect(yap({ env: { API_FOOTBALL_ISIM_MODU: 'saçma' } }).etkin).toBe(false); // geçersiz ortam yok sayıldı: dosya (kurgusal) geçerli
    expect(() => yap({ env: {}, mod: 'belki' })).toThrow(/Geçersiz --isim/);
    expect(() => C.modDosyasiYaz(klasor, 'belki')).toThrow(/Geçersiz isim modu/);
    C.modDosyasiYaz(klasor, 'gercek');
    expect(C.modDosyasiOku(klasor)).toBe('gercek');
    expect(yap({ env: {} }).etkin).toBe(true);
  });

  it('paket yok ve gerçek mod istendi: hata yok, kurgusal ad; bozuk dosya güvenli düşer (tek uyarı)', () => {
    const bos = gecici();
    expect(C.isimCozucu({ klasor: bos, env: {}, mod: 'gercek', uyar: sessiz }).etkin).toBe(false);
    for (const icerik of ['{ bozuk json', JSON.stringify({ tur: 'baska', surum: 1 }), JSON.stringify({ ...paketKur(), surum: 99 }), JSON.stringify({ ...paketKur(), oyuncular: [] }), 'null']) {
      const klasor = gecici();
      writeFileSync(join(klasor, 'gercek-isimler.json'), icerik);
      const uy: string[] = [];
      const c = C.isimCozucu({ klasor, env: {}, uyar: (m: string) => uy.push(m) });
      expect(c.paketVar).toBe(false);
      expect(c.paketDurumu).toBe('bozuk');
      expect(c.oyuncu('p:1', 'Kurgu Birinci')).toBe('Kurgu Birinci');
      expect(c.kulup('AAA', 'Zorlu Birlik')).toBe('Zorlu Birlik');
      expect(uy).toHaveLength(1);
      expect(c.durumMetni()).toContain('paket bozuk');
    }
  });

  it('eksik bölümlü eski paket (hocalar/ligler/kupalar yok) geçerlidir; prototip anahtarları sızmaz', () => {
    const p = paketKur();
    delete p.hocalar; delete p.ligler; delete p.kupalar;
    const c = C.isimCozucu({ paket: p, env: {}, uyar: sessiz });
    expect(c.paketVar).toBe(true);
    expect(c.hoca('AAA', 'Zorlu Birlik', 'Kurgu')).toBe('Kurgu');
    expect(c.lig('AAA', 1, 'Kurgu Lig')).toBe('Kurgu Lig');
    expect(c.oyuncu('__proto__', 'Kurgu')).toBe('Kurgu');
    expect(c.kulup('constructor', 'toString')).toBe('toString');
  });

  it('gerçek paket dosyasını diskten okur (UTF-8 BOM dahil)', () => {
    const klasor = gecici();
    writeFileSync(join(klasor, 'gercek-isimler.json'), `\ufeff${JSON.stringify(paketKur())}`);
    const c = C.isimCozucu({ klasor, env: {}, uyar: sessiz });
    expect(c.etkin).toBe(true);
    expect(c.kulup('AAA', 'Zorlu Birlik')).toBe('Sentetik Arslan SK');
  });
});

describe('kulüp arama (kulupBul)', () => {
  const kulupler = liste();
  const takma = { FB: 'AAA|Zorlu Birlik', Arslan: 'Sentetik Arslan SK', Maviova: 'AAA|Maviova Kale', Yanlis: 'ZZZ|Yok Boyle Kulup' };
  const c = C.isimCozucu({ paket: paketKur(), takmaAdlar: takma, env: {}, uyar: sessiz });
  const adlar = (b: Modul) => b.adaylar.map((a: Modul) => a.kulup.name);

  it('gerçek ad, kurgusal ad, kod ve anahtarla tam eşleşme (aksan ve büyük/küçük harf katlanır)', () => {
    expect(adlar(c.kulupBul('Sentetik Arslan SK', kulupler))).toEqual(['Zorlu Birlik']);
    expect(adlar(c.kulupBul('SENTETİK ARSLAN sk', kulupler))).toEqual(['Zorlu Birlik']);
    expect(adlar(c.kulupBul('zorlu birlik', kulupler))).toEqual(['Zorlu Birlik']);
    expect(adlar(c.kulupBul('SAR', kulupler))).toEqual(['Zorlu Birlik']); // API kodu
    expect(c.kulupBul('sar', kulupler).adaylar[0].eslesme.tur).toBe('kod');
    expect(adlar(c.kulupBul(kulupler[0]!.anahtar, kulupler))).toEqual(['Zorlu Birlik']);
    expect(adlar(c.kulupBul('AAA|1|Zorlu Birlik', kulupler))).toEqual(['Zorlu Birlik']);
    const b = c.kulupBul('Sentetik Arslan SK', kulupler);
    expect(b.durum).toBe('tek');
    expect(b.seviye).toBe('tam');
    expect(b.adaylar[0].gorunenAd).toBe('Sentetik Arslan SK');
    expect(b.adaylar[0].kurgusalAd).toBe('Zorlu Birlik');
  });

  it('Türkçe aksan katlama: ç/c ş/s ğ/g ı/i ö/o ü/u', () => {
    const k = [{ ulke: 'AAA', kademe: 1, kulup: { name: 'Çağlayan İşçi Gücü' }, anahtar: 'kX' }, { ulke: 'AAA', kademe: 1, kulup: { name: 'Öğütçü Şehir' }, anahtar: 'kY' }];
    const t = C.isimCozucu({ paket: null, env: {}, uyar: sessiz });
    expect(t.kulupBul('caglayan isci', k).adaylar.map((a: Modul) => a.anahtar)).toEqual(['kX']);
    expect(t.kulupBul('ÖĞÜTÇÜ', k).adaylar.map((a: Modul) => a.anahtar)).toEqual(['kY']);
    expect(t.kulupBul('ogutcu sehir', k).durum).toBe('tek');
    expect(t.kulupBul('ISCI GUCU', k).durum).toBe('tek'); // içerir (≥3 harf): onay ister
    expect(t.kulupBul('ISCI GUCU', k).onayGerek).toBe(true);
  });

  it('seviye sırası: tam > kısaltma > önek > içerir; ilk dolu seviye kazanır', () => {
    // "zorlu" iki kulübün önekidir (belirsiz); "zorlu birlik" tam
    const onek = c.kulupBul('Zorlu', kulupler);
    expect(onek.seviye).toBe('onek');
    expect(onek.durum).toBe('coklu');
    expect(adlar(onek).sort()).toEqual(['Zorlu Atletik', 'Zorlu Birlik']);
    expect(c.kulupBul('Kuzey', kulupler).durum).toBe('tek'); // tek önek
    expect(c.kulupBul('Kuzey', kulupler).onayGerek).toBe(false);
    const icerir = c.kulupBul('yildiz', kulupler);
    expect(icerir.seviye).toBe('icerir');
    expect(icerir.durum).toBe('tek');
    expect(icerir.onayGerek).toBe(true); // yalnız içinde geçen tek aday da sorulur
    // tam eşleşme, aynı sözcüğü önek olarak taşıyanlardan önce gelir
    const k2 = [{ ulke: 'AAA', kademe: 1, kulup: { name: 'Roma' }, anahtar: 'k1' }, { ulke: 'AAA', kademe: 1, kulup: { name: 'Romania Birlik' }, anahtar: 'k2' }];
    const t = C.isimCozucu({ paket: null, env: {}, uyar: sessiz });
    expect(t.kulupBul('roma', k2).adaylar.map((a: Modul) => a.anahtar)).toEqual(['k1']);
    expect(t.kulupBul('roma', k2).seviye).toBe('tam');
  });

  it('kısaltma: yalnız ÇOK sözcüklü adların baş harfleri; tek sözcüklü adda uydurulmaz', () => {
    expect(C.baslHarfKisaltma('Zorlu Birlik')).toBe('zb');
    expect(C.baslHarfKisaltma('Çağlayan İşçi Gücü')).toBe('cig');
    expect(C.baslHarfKisaltma('Elmali')).toBeNull();
    const b = c.kulupBul('ZB', kulupler);
    expect(b.seviye).toBe('kisaltma');
    expect(adlar(b)).toEqual(['Zorlu Birlik']); // kurgusal adın baş harfleri
    expect(adlar(c.kulupBul('SAS', kulupler))).toEqual(['Zorlu Birlik']); // "Sentetik Arslan SK" → "sas": gerçek adın baş harfleri
    expect(c.kulupBul('sas', kulupler).adaylar[0].eslesme.tur).toBe('gercek-ad-kisaltma');
    expect(adlar(c.kulupBul('XQ', kulupler))).toEqual([]); // hiçbir adın baş harfleri değil
    const kisa = c.kulupBul('KS', kulupler); // "Kuzey Yildizi" = ky, "Karadeniz Spor" = ks
    expect(adlar(kisa)).toEqual(['Karadeniz Spor']);
    expect(adlar(c.kulupBul('E', kulupler))).toEqual(['Elmali']); // tek harf: kısaltma değil, önek
    expect(c.kulupBul('E', kulupler).seviye).toBe('onek');
  });

  it('gerçek kısa ad (`kisa`) pakette varsa bulunur', () => {
    const p = paketKur();
    p.kulupler[P.kulupAnahtari('BBB', 'Karadeniz Spor')] = { ad: 'Karadeniz Gercek Spor Kulubu', kisa: 'Kara' };
    const k = C.isimCozucu({ paket: p, env: {}, uyar: sessiz });
    const b = k.kulupBul('kara', kulupler);
    expect(b.seviye).toBe('tam');
    expect(b.adaylar.map((a: Modul) => a.kulup.name)).toEqual(['Karadeniz Spor']);
    expect(b.adaylar[0].eslesme.tur).toBe('kisa-ad');
  });

  it('takma ad dosyası: ülke|paket adı ve gerçek ad değerleri; bağlanamayan takma ad yok sayılır', () => {
    expect(adlar(c.kulupBul('fb', kulupler))).toEqual(['Zorlu Birlik']);
    expect(c.kulupBul('FB', kulupler).adaylar[0].eslesme.tur).toBe('takma-ad');
    expect(adlar(c.kulupBul('Arslan', kulupler))).toEqual(['Zorlu Birlik']); // gerçek ada bağlı takma ad
    expect(c.kulupBul('Arslan', kulupler).seviye).toBe('tam');
    expect(adlar(c.kulupBul('Maviova', kulupler))).toEqual(['Maviova Kale']);
    expect(c.kulupBul('Yanlis', kulupler).durum).toBe('yok');
    // takma ad dosyası yoksa sorun değil
    const t = C.isimCozucu({ paket: paketKur(), env: {}, uyar: sessiz });
    expect(t.kulupBul('FB', kulupler).durum).toBe('yok');
  });

  it('belirsizlik: birden çok aday listelenir (asla sessizce tek seçilmez); bulunamayan ve boş arama yok döner', () => {
    const b = c.kulupBul('Zorlu', kulupler);
    expect(b.durum).toBe('coklu');
    expect(b.adaylar).toHaveLength(2);
    const ayni = [{ ulke: 'AAA', kademe: 1, kulup: { name: 'Ikiz Kulup' }, anahtar: 'kA' }, { ulke: 'BBB', kademe: 1, kulup: { name: 'Ikiz Kulup' }, anahtar: 'kB' }];
    const t = C.isimCozucu({ paket: null, env: {}, uyar: sessiz });
    const i = t.kulupBul('ikiz kulup', ayni);
    expect(i.durum).toBe('coklu');
    expect(i.seviye).toBe('tam');
    expect(t.kulupBul('olmayan kulup adi', ayni).durum).toBe('yok');
    expect(t.kulupBul('   ', ayni).durum).toBe('yok');
    expect(t.kulupBul('ab', ayni).durum).toBe('yok'); // 2 harfli arama "içerir" seviyesinde aranmaz
  });

  it('mod kapalıyken de gerçek ad aranabilir ama gösterim kurgusal kalır', () => {
    const k = C.isimCozucu({ paket: paketKur(), mod: 'kurgusal', takmaAdlar: takma, env: {}, uyar: sessiz });
    const b = k.kulupBul('Sentetik Arslan', kulupler);
    expect(b.durum).toBe('tek');
    expect(b.adaylar[0].gorunenAd).toBe('Zorlu Birlik');
    expect(adayListe(b)).not.toContain('Sentetik');
  });

  const adayListe = (b: Modul): string => C.adayListeMetni(b.adaylar);

  it('aday listesi metni numaralıdır ve gösterim adını kullanır', () => {
    const m = adayListe(c.kulupBul('Zorlu', kulupler));
    expect(m).toMatch(/1\) Sentetik Arslan SK \(AAA, kademe 1\)/);
    expect(m).toMatch(/2\) Zorlu Atletik/);
  });
});

describe('takma ad kaydı', () => {
  it('yeni takma adı yazar, tekrarı bildirir, çakışmada ezmez, geçersizi reddeder', () => {
    const klasor = gecici();
    mkdirSync(klasor, { recursive: true });
    expect(C.takmaAdKaydet(klasor, 'FB', 'AAA', 'Zorlu Birlik').durum).toBe('yazildi');
    expect(C.takmaAdKaydet(klasor, 'fb', 'AAA', 'Zorlu Birlik').durum).toBe('zaten');
    const c = C.takmaAdKaydet(klasor, 'Fb', 'AAA', 'Zorlu Atletik');
    expect(c.durum).toBe('cakisma');
    expect(c.onceki).toBe('AAA|Zorlu Birlik');
    expect(C.takmaAdKaydet(klasor, '   ', 'AAA', 'X').durum).toBe('gecersiz');
    expect(C.takmaAdKaydet(klasor, 'a'.repeat(41), 'AAA', 'X').durum).toBe('gecersiz');
    // yazılan dosya çözümleyici tarafından okunur
    const p = C.isimCozucu({ klasor, paket: undefined, env: {}, uyar: sessiz });
    expect(p.kulupBul('FB', liste()).adaylar.map((a: Modul) => a.kulup.name)).toEqual(['Zorlu Birlik']);
  });

  it('bozuk takma ad dosyası uyarı verir ve yok sayılır', () => {
    const klasor = gecici();
    writeFileSync(join(klasor, 'kulup-takma-adlari.json'), '{ bozuk');
    const uy: string[] = [];
    const p = C.isimCozucu({ klasor, env: {}, uyar: (m: string) => uy.push(m) });
    expect(p.kulupBul('FB', liste()).durum).toBe('yok');
    expect(uy.some((m) => /takma ad/.test(m))).toBe(true);
  });
});
