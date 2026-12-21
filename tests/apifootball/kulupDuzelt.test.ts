/**
 * V8.3 onaylı kulüp düzeltmesi (`kulup-duzelt`; SENTETİK; SORGU YOK): doğrulamalar, yazılı onay ("DUZELT <kimlik>"), yedekler, atomik yazma,
 * diğer kulüp kayıtlarının bayt bayt aynı kalması ve sonraki `degerlendir` çalıştırmasında elle kaydın korunması.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { denetimDunyasiKur, denetimModulu } from './kulupDenetimOrtam';
import { isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ZAMAN = new Date(2026, 0, 2, 3, 4, 5).getTime();
const EK = '20260102-030405';

async function kur(o: { pretty?: boolean; bom?: boolean; elle?: Record<string, unknown> | null; csv?: string } = {}) {
  const M = await denetimModulu();
  const d = await denetimDunyasiKur();
  const klasor = gecici();
  const ham = o.pretty ? `${JSON.stringify(d.tablo, null, 2)}\n` : JSON.stringify(d.tablo);
  writeFileSync(join(klasor, 'kimlik-tablosu.json'), `${o.bom ? '\uFEFF' : ''}${ham}`);
  if (o.elle !== null) writeFileSync(join(klasor, 'kulupler-elle.json'), `${JSON.stringify(o.elle ?? {}, null, 2)}\n`);
  if (o.csv !== undefined) writeFileSync(join(klasor, 'eslesmeyen-kulupler.csv'), o.csv);
  const t = (id: number, ad: string, ulke: string, ulusal = false) => [id, { id, ad, ulke, ulusal, uyelik: [{ lig: 1001, sezon: 2025, ulke }, { lig: 1002, sezon: 2023, ulke }] }] as const;
  const korpus = { takimlar: new Map([t(301, 'Api Yeni Takim', 'Turkey'), t(101, 'Api 101', 'Turkey'), t(601, 'Api 601', 'Spain'), t(999, 'Milli Takim', 'Turkey', true), t(501, 'Api 501', 'Turkey'), t(502, 'Api 502', 'Turkey')]), kadrolar: new Map() };
  const tablo = JSON.parse(readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8').replace(/^\uFEFF/, ''));
  const takimBilgi = M.takimBilgiKur(d.api, korpus);
  const denetim = M.kulupDenetimi({ kulupler: d.kulupler, tablo, api: d.api, eslesme: d.eslesme, takimBilgi });
  const girdi = { klasor, tablo, kulupler: d.kulupler, api: d.api, korpus, takimBilgi, denetim };
  const oku = (ad: string) => readFileSync(join(klasor, ad), 'utf8');
  return { M, d, klasor, girdi, oku, bravo: d.anahtar('Klub Bravo'), once: oku('kimlik-tablosu.json') };
}
const komut = (k: Awaited<ReturnType<typeof kur>>, a: Record<string, unknown>) => {
  const log: string[] = [];
  const sorular: string[] = [];
  const cevaplar = (a.cevap as string[] | undefined) ?? [];
  const soru = a.soru === null ? null : async (m: string) => { sorular.push(m); return cevaplar.shift() ?? ''; };
  return k.M.kulupDuzeltKomutu({ girdi: k.girdi, simdi: () => ZAMAN, log: (x: string) => log.push(x), ...a, ...(a.soru === null ? { soru: null } : { soru }) }).then((r: any) => ({ r, log: log.join('\n'), sorular }));
};
const yedekler = (klasor: string) => readdirSync(klasor).filter((f) => f.includes('onceki')).sort();

describe('kulup-duzelt: geçerli düzeltme', () => {
  it('--evet: iki dosya + iki yedek yazılır; kayıt alanları doğru; sonraki adım metni yazılır', async () => {
    const k = await kur({ elle: { 'TUR|1|Klub X': 5 } });
    const eskiElle = k.oku('kulupler-elle.json');
    const { r, log, sorular } = await komut(k, { anahtar: k.bravo, takimId: '301', evet: true });
    expect(r.durum).toBe('yazildi');
    expect(sorular).toEqual([]);
    expect(yedekler(k.klasor)).toEqual([`kimlik-tablosu.onceki-${EK}.json`, 'kulupler-elle.onceki.json']);
    expect(k.oku(`kimlik-tablosu.onceki-${EK}.json`)).toBe(k.once); // yedek bayt bayt eski tablo
    expect(k.oku('kulupler-elle.onceki.json')).toBe(eskiElle);
    expect(JSON.parse(k.oku('kulupler-elle.json'))).toEqual({ 'TUR|1|Klub X': 5, [k.bravo]: 301 });
    const t = JSON.parse(k.oku('kimlik-tablosu.json'));
    expect(t.kulupler[k.bravo]).toMatchObject({
      apiTakimId: 301, apiAd: 'Api 301', durum: 'dogrulandi', kaynak: 'elle', kilitli: true, neden: 'elle-duzeltme', ligId: 1001,
      onceki: { apiTakimId: 202, apiAd: 'Api 202' }, kanit: { elle: true, denetim: { bagliOy: 1, alternatifOy: 14, dogumTamOyuncu: 14 } },
    });
    expect(log).toContain('Sonraki adım: menü 7 (eşleştirme), menü 9 (katman + isim), menü 21 (TANI). Sorgu gönderilmedi.');
    expect(log).toContain('kadro oyu 14');
  });

  it('diğer kayıtlar BAYT BAYT aynı (sıkıştırılmış JSON): yalnız bu kulübün kaydı metinde değişir', async () => {
    const k = await kur();
    const eski = JSON.stringify(k.girdi.tablo.kulupler[k.bravo]);
    expect(k.once).toContain(eski);
    await komut(k, { anahtar: k.bravo, takimId: '301', evet: true });
    const sonra = k.oku('kimlik-tablosu.json');
    const yeni = JSON.stringify(JSON.parse(sonra).kulupler[k.bravo]);
    expect(sonra).toBe(k.once.replace(eski, () => yeni));
    const a = JSON.parse(k.once).kulupler;
    const b = JSON.parse(sonra).kulupler;
    expect(Object.keys(b)).toEqual(Object.keys(a)); // anahtar sırası da aynı
    for (const anahtar of Object.keys(a)) if (anahtar !== k.bravo) expect(JSON.stringify(b[anahtar])).toBe(JSON.stringify(a[anahtar]));
  });

  it('girintili (okunur) tablo ve BOM biçimi korunur', async () => {
    const k = await kur({ pretty: true, bom: true });
    expect(k.once.charCodeAt(0)).toBe(0xfeff);
    await komut(k, { anahtar: k.bravo, takimId: '301', evet: true });
    const sonra = k.oku('kimlik-tablosu.json');
    expect(sonra.charCodeAt(0)).toBe(0xfeff);
    const eski = JSON.parse(k.once.slice(1));
    const yeni = JSON.parse(sonra.slice(1));
    expect(sonra.slice(1)).toBe(`${JSON.stringify({ ...eski, kulupler: { ...eski.kulupler, [k.bravo]: yeni.kulupler[k.bravo] } }, null, 2)}\n`);
    expect(sonra).toContain('\n  "kulupler": {\n    "');
  });

  it('elle dosyası yoksa oluşturulur (yedeği yok); yalnız tablo yedeği alınır', async () => {
    const k = await kur({ elle: null });
    await komut(k, { anahtar: k.bravo, takimId: '301', evet: true });
    expect(JSON.parse(k.oku('kulupler-elle.json'))).toEqual({ [k.bravo]: 301 });
    expect(yedekler(k.klasor)).toEqual([`kimlik-tablosu.onceki-${EK}.json`]);
  });

  it('sonraki kimlik değerlendirmesi (kimlik.mjs degerlendir) elle kaydı KORUR', async () => {
    const k = await kur();
    await komut(k, { anahtar: k.bravo, takimId: '301', evet: true });
    const K = await yukle('kimlik');
    const tablo = JSON.parse(k.oku('kimlik-tablosu.json'));
    const kulup = k.d.kulupler.find((x: any) => x.anahtar === k.bravo);
    K.degerlendir({ tablo, kulupler: [kulup], korpus: { takimlar: k.girdi.korpus.takimlar }, elle: K.elleAtamalar(k.klasor), yok: K.elleYok(k.klasor) });
    expect(tablo.kulupler[k.bravo]).toMatchObject({ apiTakimId: 301, durum: 'dogrulandi', kaynak: 'elle', kilitli: true, onceki: { apiTakimId: 202 } });
    // elle dosyası olmasaydı (yedek geri alınsaydı) kilitli kayıt yine de otomatik değerlendirmeden etkilenmezdi
    const tablo2 = JSON.parse(k.oku('kimlik-tablosu.json'));
    K.degerlendir({ tablo: tablo2, kulupler: [kulup], korpus: { takimlar: k.girdi.korpus.takimlar }, elle: new Map(), yok: new Set() });
    expect(tablo2.kulupler[k.bravo]).toMatchObject({ apiTakimId: 301, kaynak: 'elle', kilitli: true });
  });
});

describe('kulup-duzelt: yazılı onay', () => {
  it('yanlış / eksik onay metni = iptal: HİÇBİR dosya yazılmaz, yedek oluşmaz', async () => {
    for (const cevap of ['', 'evet', 'E', 'duzelt 301', 'DUZELT 302', 'DUZELT', 'DUZELT 301 lütfen', '301']) {
      const k = await kur();
      const { r, sorular } = await komut(k, { anahtar: k.bravo, takimId: '301', cevap: [cevap] });
      expect(r.durum, cevap).toBe('iptal');
      expect(sorular).toHaveLength(1);
      expect(sorular[0]).toContain('"DUZELT 301"');
      expect(k.oku('kimlik-tablosu.json')).toBe(k.once);
      expect(JSON.parse(k.oku('kulupler-elle.json'))).toEqual({});
      expect(yedekler(k.klasor)).toEqual([]);
    }
  });

  it('tam onay metni (DUZELT <kimlik>; baş/son boşluk önemsiz) yazar', async () => {
    const k = await kur();
    const { r } = await komut(k, { anahtar: k.bravo, takimId: '301', cevap: ['  DUZELT 301  '] });
    expect(r.durum).toBe('yazildi');
    expect(JSON.parse(k.oku('kimlik-tablosu.json')).kulupler[k.bravo].apiTakimId).toBe(301);
  });

  it('etkileşimsiz (soru yok) ve --evet yok: yazılmaz', async () => {
    const k = await kur();
    const { r } = await komut(k, { anahtar: k.bravo, takimId: '301', soru: null });
    expect(r.durum).toBe('etkilesimsiz');
    expect(k.oku('kimlik-tablosu.json')).toBe(k.once);
    expect(yedekler(k.klasor)).toEqual([]);
  });

  it('argümansız: şüpheliler numaralı listelenir, numara seçilir, kanıt özeti gösterilir, onay yazılır', async () => {
    const k = await kur();
    const { r, log, sorular } = await komut(k, { cevap: ['1', 'DUZELT 301'] });
    expect(log).toContain('Denetimde ŞÜPHELİ çıkan kulüp: 4');
    expect(log).toMatch(/1\) Klub Bravo \[TUR\|1\|Klub Bravo\]\s+bağlı takım: #202 Api 202 — kadro oyu 1\/14\s+önerilen {3}: #301 Api 301 — kadro oyu 14\/14/);
    expect(log).toContain('şimdiki bağlantı : #202 Api 202 — kadro oyu 1');
    expect(log).toContain('yeni bağlantı    : #301 Api 301 (Turkey) — kadro oyu 14');
    expect(sorular[0]).toContain('numarası');
    expect(r.durum).toBe('yazildi');
    expect(JSON.parse(k.oku('kimlik-tablosu.json')).kulupler[k.bravo].apiTakimId).toBe(301);
  });

  it('argümansız: boş numara çıkar, geçersiz numara iptal eder (yazılmaz); şüpheli yoksa "bos"', async () => {
    for (const cevap of ['', '0', '9', 'x']) {
      const k = await kur();
      const { r } = await komut(k, { cevap: [cevap] });
      expect(r.durum).toBe('iptal');
      expect(k.oku('kimlik-tablosu.json')).toBe(k.once);
    }
    const k = await kur();
    const bos = { ...k.girdi, denetim: { ...k.girdi.denetim, satirlar: k.girdi.denetim.satirlar.filter((s: any) => s.sinif !== 'supheli') } };
    const log: string[] = [];
    const r = await k.M.kulupDuzeltKomutu({ girdi: bos, soru: async () => 'x', log: (x: string) => log.push(x) });
    expect(r.durum).toBe('bos');
    expect(log.join('\n')).toContain('şüpheli kulüp yok');
  });
});

describe('kulup-duzelt: doğrulamalar (hepsi RED; hiçbir dosya yazılmaz)', () => {
  type Kur = Awaited<ReturnType<typeof kur>>;
  const red = async (a: (k: Kur) => Record<string, unknown>, parca: string, ek: Parameters<typeof kur>[0] = {}) => {
    const k = await kur(ek);
    const { r, log } = await komut(k, { evet: true, ...a(k) });
    expect(r.durum, log).toBe('red');
    expect(r.neden).toContain(parca);
    expect(k.oku('kimlik-tablosu.json')).toBe(k.once);
    expect(yedekler(k.klasor)).toEqual([]);
    return k;
  };

  it('anahtar paket kulüpleri arasında yok', async () => { await red((() => ({ anahtar: 'TUR|1|Klub Yok', takimId: '301' })) as any, 'paket kulüpleri arasında yok'); });
  it('takım kimliği geçersiz', async () => { for (const id of ['abc', '0', '-3', '3.5', '']) await red(((k: any) => ({ anahtar: k.bravo, takimId: id })) as any, 'geçersiz'); });
  it('yeni kimlik eskisinden farklı olmalı', async () => { await red(((k: any) => ({ anahtar: k.bravo, takimId: '202' })) as any, 'eskisinden farklı'); });
  it('takım başka bir kulübe ait (tabloda)', async () => { await red(((k: any) => ({ anahtar: k.bravo, takimId: '101' })) as any, 'başka bir kulübe ait'); });
  it('takım başka bir kulübe verilmiş (kulupler-elle.json)', async () => {
    await red(((k: any) => ({ anahtar: k.bravo, takimId: '301' })) as any, 'kulupler-elle.json içinde başka bir kulübe verilmiş', { elle: { 'TUR|1|Klub Delta': 301 } });
  });
  it('takımın ülkesi kulüp ülkesiyle çelişiyor', async () => { await red(((k: any) => ({ anahtar: k.bravo, takimId: '601' })) as any, 'çelişiyor'); });
  it('milli takım', async () => { await red(((k: any) => ({ anahtar: k.bravo, takimId: '999' })) as any, 'milli takım'); });
  it('takım yerel veride yok (sorgu atılmaz)', async () => { await red(((k: any) => ({ anahtar: k.bravo, takimId: '424242' })) as any, 'yerel veride yok'); });
  it('eslesmeyen-kulupler.csv içindeki elle_takim_id elle JSON\'unun üstüne yazacağından red', async () => {
    const k0 = await denetimDunyasiKur();
    await red(((k: any) => ({ anahtar: k.bravo, takimId: '301' })) as any, 'eslesmeyen-kulupler.csv', { csv: `anahtar;elle_takim_id\r\n${k0.anahtar('Klub Bravo')};555\r\n` });
  });
});

describe('kulup-duzelt: şüpheli olmayan kulüp', () => {
  it('çalışır ama "denetimde şüpheli değil" uyarısı verir ve yine yazılı onay ister', async () => {
    const k = await kur();
    const alfa = k.d.anahtar('Klub Alfa');
    const { r, log, sorular } = await komut(k, { anahtar: alfa, takimId: '301', cevap: ['hayir'] });
    expect(log).toContain('UYARI: denetimde şüpheli değil');
    expect(sorular).toHaveLength(1);
    expect(r.durum).toBe('iptal');
    expect(k.oku('kimlik-tablosu.json')).toBe(k.once);
    const k2 = await kur();
    const { r: r2 } = await komut(k2, { anahtar: k2.d.anahtar('Klub Alfa'), takimId: '301', cevap: ['DUZELT 301'] });
    expect(r2.durum).toBe('yazildi');
    expect(JSON.parse(k2.oku('kimlik-tablosu.json')).kulupler[k2.d.anahtar('Klub Alfa')].onceki.apiTakimId).toBe(101);
  });

  it('denetimin önerdiğinden farklı takım seçilirse bu uyarıda belirtilir', async () => {
    const k = await kur();
    const { log } = await komut(k, { anahtar: k.bravo, takimId: '501', evet: true });
    expect(log).toContain('denetimin önerdiği takım #301; siz #501 seçtiniz');
  });
});

describe('kulup-duzelt: komut satırı (gerçek disk dünyası, SORGUSUZ)', () => {
  const cli = new URL('../../scripts/apifootball/cli.mjs', import.meta.url).pathname;
  const calistir = (env: NodeJS.ProcessEnv, ...arg: string[]) => {
    try { return execFileSync('node', [cli, 'kulup-duzelt', ...arg], { env: { ...process.env, ...env, API_FOOTBALL_KEY: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e: any) { throw Object.assign(new Error(`cli çıkış ${e.status}: ${e.stdout}${e.stderr}`), { status: e.status, stdout: e.stdout }); }
  };

  const calistirHata = (env: NodeJS.ProcessEnv, ...arg: string[]) => { try { calistir(env, ...arg); } catch (e: any) { return String(e.message); } return ''; };

  it('şüpheli yoksa ("bos") hiçbir dosya değişmez; doğrudan --evet yolu yalnız o kulübü yazar', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    const tablo = () => readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8');
    const elle0 = JSON.parse(readFileSync(join(klasor, 'kulupler-elle.json'), 'utf8'));
    expect(elle0['TUR|1|Klub X']).toBe(99); // dünyada 99 paket dışı bir anahtara VERİLMİŞ: düzeltme reddedilmeli
    expect(calistirHata(d.env, 'TUR|1|Klub C', '99', '--evet')).toContain('kulupler-elle.json içinde başka bir kulübe verilmiş');
    delete elle0['TUR|1|Klub X'];
    writeFileSync(join(klasor, 'kulupler-elle.json'), JSON.stringify(elle0));
    const once = tablo();
    const cikti0 = calistir(d.env);
    expect(cikti0).toContain('şüpheli kulüp yok');
    expect(tablo()).toBe(once);
    const cikti = calistir(d.env, 'TUR|1|Klub C', '99', '--evet');
    expect(cikti).toContain('Kulüp düzeltildi: Klub C → #99');
    expect(cikti).toContain('Sonraki adım: menü 7 (eşleştirme), menü 9 (katman + isim), menü 21 (TANI). Sorgu gönderilmedi.');
    const eski = JSON.parse(once).kulupler;
    const yeni = JSON.parse(tablo()).kulupler;
    expect(yeni['TUR|1|Klub C']).toMatchObject({ apiTakimId: 99, kaynak: 'elle', kilitli: true, durum: 'dogrulandi', neden: 'elle-duzeltme', onceki: { apiTakimId: null } });
    for (const a of Object.keys(eski)) if (a !== 'TUR|1|Klub C') expect(JSON.stringify(yeni[a])).toBe(JSON.stringify(eski[a]));
    expect(JSON.parse(readFileSync(join(klasor, 'kulupler-elle.json'), 'utf8'))['TUR|1|Klub C']).toBe(99);
    expect(existsSync(join(klasor, 'kulupler-elle.onceki.json'))).toBe(true);
    expect(readdirSync(klasor).filter((f) => /^kimlik-tablosu\.onceki-\d{8}-\d{6}\.json$/.test(f))).toHaveLength(1);
  });

  it('yarım argüman kullanım metni verir (çıkış kodu 1)', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    let cikti = '';
    try { calistir(d.env, 'TUR|1|Klub C'); } catch (e: any) { cikti = String(e.stdout); expect(e.status).toBe(1); }
    expect(cikti).toContain('Kullanım: kulup-duzelt');
  });
});
