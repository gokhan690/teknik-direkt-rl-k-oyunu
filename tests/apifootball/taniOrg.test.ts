/**
 * V8.2 organizasyon tanısı (SENTETİK; gerçek ad yok; SORGU YOK): kulüp/hoca/stadyum/lig/kupa eksik nedenleri, elle onay denetimi (hangi koşul reddetti),
 * menü 13 dosya denetimi, kararların değişmemesi ve çıktıda ham yanıt/anahtar bulunmaması.
 */
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_ANAHTAR, gecici, yukle } from './araclar';
import { csvSatirlar, isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const agac = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? agac(p) : [`${p}:${statSync(p).size}`]; }).sort();

async function kos(ek: { v81?: boolean } = {}) {
  const klasor = gecici(); const yerel = gecici();
  const d = await isimDunyasiKur(klasor, yerel);
  const env = { ...d.env, API_FOOTBALL_KEY: TEST_ANAHTAR } as NodeJS.ProcessEnv;
  const M = await yukle('isim-paketi');
  if (ek.v81) {
    const r0 = M.isimPaketiKur({ env });
    const dir = join(klasor, 'isimler-yok');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, M.KULUP_TANI_DOSYASI), M.kulupTaniCsv(r0.tani.kulup));
  }
  const { taniOrg } = await yukle('tani-org');
  const r = taniOrg({ env });
  const tablo = async (ad: string) => csvSatirlar(String(r.dosyalar.find((x: any) => x.ad === ad).icerik));
  return { d, env, r, tablo, klasor, yerel };
}
const sat = (s: Record<string, string>[], alan: string, deger: string) => s.find((x) => x[alan] === deger)!;

describe('organizasyon tanısı: dosyalar ve eksik nedenleri', () => {
  it('dosya listesi ve adIcerir işaretleri', async () => {
    const { r } = await kos();
    expect(r.dosyalar.map((x: any) => x.ad)).toEqual(['org/kulup-eksik.csv', 'org/elle-onay-denetim.csv', 'org/hoca-eksik.csv', 'org/stadyum-eksik.csv', 'org/lig-eksik.csv', 'org/kupa-eksik.csv', 'org/kadro-kanit.csv', 'org/sehir-arastirma.csv', 'org/kulup-denetim.csv', 'org/kullanici-karar-listesi.csv', 'org/org-ozet.md']);
    expect(r.dosyalar.filter((x: any) => !x.adIcerir).map((x: any) => x.ad)).toEqual(['org/org-ozet.md']);
  });

  it('kulüp: doğrulanmış ama pakette olmayanlar neden, eksik kanıt ve çözüm yoluyla', async () => {
    const { tablo, r } = await kos();
    const k = await tablo('org/kulup-eksik.csv');
    expect(k.map((x) => x.kurgusal_ad).sort()).toEqual(['Klub D', 'Klub G']);
    expect(sat(k, 'kurgusal_ad', 'Klub D')).toMatchObject({ isim_paketi_karar_yolu: 'ad-yok', kullanici_onayli: 'evet', sorgu_gerekir: 'evet', uc_nokta: 'teams?id=13', yerelde_tamamlanabilir: 'hayir (sorgu gerekir)' });
    const g = sat(k, 'kurgusal_ad', 'Klub G');
    expect(g.isim_paketi_karar_yolu).toBe('zayif-kanit');
    expect(g.engelleyen_kodlar).toContain('lig-kimligi-yok');
    expect(g.eksik_bagimsiz_kanit).toContain('kadro-verisi-yok');
    expect(r.ozet.kulup).toMatchObject({ dogrulanan: 5, pakette: 3, eksik: 2, sorguGerekir: 2 });
  });

  it('hoca / stadyum: neden kodu, yerelde çözülebilirlik ve gereken sorgu', async () => {
    const { tablo } = await kos();
    const h = await tablo('org/hoca-eksik.csv');
    expect(sat(h, 'kurgusal_ad' in h[0]! ? 'kurgusal_ad' : 'kulup_dokum_anahtari', 'TUR|1|Klub B')).toMatchObject({ neden: 'o-tarihte-gorevde-degil', ayrinti: 'sonra-basladi', guncel_kipte_karar: 'yazilir' });
    expect(sat(h, 'kulup_dokum_anahtari', 'TUR|1|Klub B').yerelde_cozulebilir).toContain('kismen-guncel-kipte');
    expect(sat(h, 'kulup_dokum_anahtari', 'TUR|1|Klub E')).toMatchObject({ neden: 'hoca-indirilmedi', gereken_sorgu: 'coachs?team=14' });
    expect(sat(h, 'kulup_dokum_anahtari', 'TUR|1|Klub G')).toMatchObject({ neden: 'kulup-yazilmadi', ayrinti: 'zayif-kanit' });
    expect(sat(h, 'kulup_dokum_anahtari', 'TUR|1|Klub G').yerelde_cozulebilir).toContain('evet-kulup-cozulunce');
    const s = await tablo('org/stadyum-eksik.csv');
    expect(sat(s, 'kulup_dokum_anahtari', 'TUR|1|Klub B')).toMatchObject({ neden: 'venue-adi-bos', ham_teams_kaydi: 'evet' });
    expect(sat(s, 'kulup_dokum_anahtari', 'TUR|1|Klub E')).toMatchObject({ neden: 'teams-ham-kaydi-yok', gereken_sorgu: 'teams?id=14' });
    expect(sat(s, 'kulup_dokum_anahtari', 'TUR|1|Klub G').neden).toBe('kulup-pakette-yok');
  });

  it('lig ve kupa eksikleri neden + kanıt + sorgu bilgisiyle listelenir', async () => {
    const { tablo, r } = await kos();
    const l = await tablo('org/lig-eksik.csv');
    expect(l.map((x) => x.anahtar)).toEqual(['ZZZ|1']);
    expect(l[0]).toMatchObject({ neden: 'kimlik-ulke-bilinmiyor', kimlik_nedeni: 'ulke-bilinmiyor' });
    const k = await tablo('org/kupa-eksik.csv');
    expect(k.length).toBeGreaterThanOrEqual(2);
    expect(k.every((x) => x.durum === 'yazilmadi' && x.neden !== '')).toBe(true);
    expect(r.ozet.lig.eksik).toBe(1);
    expect(r.ozet.kupa.eksik).toBe(k.length);
    // V8.2.1: ülkenin bütün kupaları uzun → süper kupa API'de yok; eksik sayılmaz, sorgu yok, karar listesine girmez.
    const yok = k.filter((x) => x.neden === 'kisa-yarisma-yok');
    expect(yok.map((x) => x.anahtar)).toEqual(['1|TUR']);
    expect(yok[0]).toMatchObject({ yerelde_cozulebilir: "eksik-degil (API'de bu ülkede süper kupa yok)", uc_nokta: '(sorgu yok)' });
    expect(r.ozet.kupa).toMatchObject({ apideYok: 1, eksikGercek: k.length - 1 });
    const karar = await tablo('org/kullanici-karar-listesi.csv');
    expect(karar.some((x) => x.anahtar === '1|TUR')).toBe(false);
  });

  it('V8.1 kulüp tanı dosyası varsa çapraz kontrol edilir', async () => {
    const { tablo } = await kos({ v81: true });
    const k = await tablo('org/kulup-eksik.csv');
    expect(k.every((x) => x.v81_tani_dosyasinda === 'evet')).toBe(true);
  });
});

describe('organizasyon tanısı: elle onay denetimi', () => {
  it('her elle kaydın dört koşulu ayrı raporlanır; reddeden koşul ve pakete giriş doğru', async () => {
    const { tablo, r } = await kos();
    const e = (await tablo('org/elle-onay-denetim.csv')).filter((x) => x.satir_turu === 'tablo-kaydi');
    expect(e.map((x) => x.kurgusal_ad)).toEqual(['Klub D', 'Klub E', 'Klub F']);
    const D = sat(e, 'kurgusal_ad', 'Klub D');
    expect(D).toMatchObject({ kullanici_onayli: 'evet', reddeden_kosullar: '', pakete_girdi: 'hayir', pakete_girmeme_nedeni: 'ad-yok', elle_dosyasi_durumu: 'tabloya-uygulandi', denetim_sonucu: 'tamam' });
    const E = sat(e, 'kurgusal_ad', 'Klub E');
    expect(E).toMatchObject({ kosul_kaynak_elle: 'evet', kosul_kilitli: 'hayir', kosul_dogrulandi: 'evet', kosul_api_takim_id_tam_sayi: 'hayir', api_takim_id_tip: 'string', kullanici_onayli: 'hayir', reddeden_kosullar: 'kilitli+apiTakimId_tam_sayi', pakete_girdi: 'evet' });
    expect(E.elle_dosyasi_durumu).toContain('deger-gecersiz-string');
    const F = sat(e, 'kurgusal_ad', 'Klub F');
    expect(F).toMatchObject({ kosul_kilitli: 'evet', kosul_dogrulandi: 'hayir', reddeden_kosullar: 'dogrulandi+apiTakimId_tam_sayi' });
    expect(F.aciklama).toContain('karşılığı yok');
    expect(r.ozet.elleOnay).toMatchObject({ tabloElleKayit: 3, kullaniciOnayli: 1, pakete: 1, paketeGirmeyen: 2 });
  });

  it('elle dosyasında olup tabloya uygulanmayan girişler (paket dışı anahtar, güncellenmemiş tablo) görünür', async () => {
    const { tablo } = await kos();
    const e = (await tablo('org/elle-onay-denetim.csv')).filter((x) => x.satir_turu === 'elle-dosyasi');
    expect(sat(e, 'tablo_anahtari', 'TUR|1|Klub X').elle_dosyasi_durumu).toBe('anahtar-paket-kulupleri-arasinda-yok');
    expect(sat(e, 'tablo_anahtari', 'TUR|1|Klub C').elle_dosyasi_durumu).toContain('tablo-guncellenmemis');
  });

  it('menü 13 dosyası: alan adı uyuşmazlığı ve doğrulayıcının reddettiği kararlar raporlanır', async () => {
    const { tablo, r } = await kos();
    const e = await tablo('org/elle-onay-denetim.csv');
    const alan = e.filter((x) => x.satir_turu === 'menu13-dosya' && x.elle_dosyasi_durumu === 'alan-adi');
    expect(alan).toHaveLength(2);
    expect(alan[0]!.aciklama).toContain('alan adı uyuşmazlığı');
    const ret = e.filter((x) => x.satir_turu === 'menu13-ret');
    expect(ret.map((x) => x.aciklama).sort()).toEqual(['anahtar paket kulüpleri arasında yok', 'karar "#16" geçersiz (aday numarası, "yok" ya da boş olmalı)']);
    expect(r.ozet.menu13).toMatchObject({ dosyalar: 2, reddedilen: 2, alanSorunu: 2 });
  });

  it('karar dosyası yoksa uyarı (çökmez)', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel, { menu13: false });
    const { taniOrg } = await yukle('tani-org');
    const r = taniOrg({ env: d.env });
    expect(r.uyarilar.some((u: string) => u.includes('menü 13 karar dosyası'))).toBe(true);
    expect(r.ozet.menu13.dosyalar).toBe(0);
  });
});

describe('organizasyon tanısı: kararlar değişmez, sızıntı yok, sorgular', () => {
  it('isim paketi BAYT BAYT aynı kalır, dosya yazılmaz', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    const M = await yukle('isim-paketi');
    const once = JSON.stringify(M.isimPaketiKur({ env: d.env }).paket);
    const dizin = agac(klasor).concat(agac(yerel));
    const { taniOrg } = await yukle('tani-org');
    taniOrg({ env: d.env });
    expect(JSON.stringify(M.isimPaketiKur({ env: d.env }).paket)).toBe(once);
    expect(agac(klasor).concat(agac(yerel))).toEqual(dizin);
  });

  it('çıktıda ham JSON yanıtı ve anahtar yok; sorgular tani sözleşmesine uygun', async () => {
    const { r } = await kos();
    for (const f of r.dosyalar) {
      const t = String(f.icerik);
      expect(t).not.toContain(TEST_ANAHTAR);
      for (const yasak of ['"response"', '"parameters"', '"paging"', '"errors"']) expect(t).not.toContain(yasak);
    }
    expect(r.sorgular.length).toBeGreaterThan(0);
    for (const s of r.sorgular) {
      // yeni sorgu sözleşmesi: tek somut istek (parametre NESNE, adet 1, asama, fayda) ya da şablon (parametre metin, sablon + ustSinir)
      expect(Object.keys(s).sort()).toEqual(expect.arrayContaining(['adet', 'asama', 'fayda', 'kapsam', 'kategori', 'neden', 'parametre', 'ucNokta']));
      expect(s.adet).toBe(1);
      expect(s.asama).toBe(1);
      if (s.sablon) expect(s.ustSinir).toBeGreaterThanOrEqual(1);
      else expect(typeof s.parametre).toBe('object');
    }
    const anahtarlar = r.sorgular.filter((s: any) => !s.sablon).map((s: any) => `${s.ucNokta}?${Object.entries(s.parametre).map(([k, v]) => `${k}=${v}`).join('&')}`);
    expect(anahtarlar).toEqual(expect.arrayContaining(['teams?id=13', 'teams?id=15', 'players/squads?team=15', 'coachs?team=13', 'coachs?team=14', 'teams?id=14']));
  });

  it('girdi yoksa çökmez', async () => {
    const { taniOrg } = await yukle('tani-org');
    const bos = gecici();
    const r = taniOrg({ env: { API_FOOTBALL_DIR: bos, API_FOOTBALL_YEREL: bos } as unknown as NodeJS.ProcessEnv });
    expect(r.dosyalar).toEqual([]);
    expect(r.uyarilar[0]).toContain('oyun-paketi.json');
    const k = gecici();
    const d = await isimDunyasiKur(k, gecici());
    rmSync(join(k, 'kimlik-tablosu.json'));
    const r2 = taniOrg({ env: d.env });
    expect(r2.uyarilar.some((u: string) => u.includes('kimlik-tablosu.json'))).toBe(true);
  });
});
