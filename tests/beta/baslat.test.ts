import { spawn } from 'node:child_process';
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, getir, REPO, yaz, yukleBeta } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const kapatilacak: Array<() => Promise<void> | void> = [];
afterEach(async () => { while (kapatilacak.length) await kapatilacak.pop()!(); });

function yerlesimKur() {
  const kok = gecici('beta-baslat-');
  const oyun = join(kok, 'oyun');
  yaz(oyun, 'index.html', '<html>oyun</html>');
  const durum = join(kok, 'beta');
  return { kok, oyun, y: { depoMu: false, kok, oyun, arac: join(kok, 'arac'), durum, ayarDosyasi: join(durum, 'ayar.json'), logDosyasi: join(durum, 'baslat.log') } };
}

describe('baslat: bayraklar ve yerleşim', () => {
  it('bayrakAyir', async () => {
    const b = await yukleBeta('baslat');
    expect(b.bayrakAyir([])).toMatchObject({ veri: null, yenidenHazirla: false, hazirlama: false, port: 47820, tarayiciAcma: false });
    expect(b.bayrakAyir(['--veri', 'C:\\x y', '--yeniden-hazirla', '--hazirlama', '--port', '0', '--tarayici-acma'])).toMatchObject({ veri: 'C:\\x y', yenidenHazirla: true, hazirlama: true, port: 0, tarayiciAcma: true });
    expect(b.bayrakAyir(['--veri=D:\\v', '--port=5'])).toMatchObject({ veri: 'D:\\v', port: 5 });
    expect(b.bayrakAyir(['--bilinmez']).bilinmeyen).toEqual(['--bilinmez']);
  });

  it('yerlesim: ZIP düzeni ve depo düzeni', async () => {
    const b = await yukleBeta('baslat');
    const z = b.yerlesim('/x/teknik-direktor-beta/beta');
    expect(z).toMatchObject({ depoMu: false, kok: '/x/teknik-direktor-beta', oyun: '/x/teknik-direktor-beta/oyun', arac: '/x/teknik-direktor-beta/arac', durum: '/x/teknik-direktor-beta/beta' });
    const d = b.yerlesim('/repo/scripts/beta');
    expect(d).toMatchObject({ depoMu: true, kok: '/repo', oyun: '/repo/dist-beta', arac: '/repo' });
    expect(d.durum.startsWith('/repo')).toBe(false); // depoyu kirletmez
  });

  it('nodeYeterliMi', async () => {
    const b = await yukleBeta('baslat');
    expect(b.nodeYeterliMi('18.19.0')).toBe(false);
    expect(b.nodeYeterliMi('20.0.0')).toBe(true);
    expect(b.nodeYeterliMi('22.23.5')).toBe(true);
  });

  it('tarayiciAc: yalnız win32\'de cmd /c start "" <url> çalıştırır', async () => {
    const b = await yukleBeta('baslat');
    const cagrilar: any[] = [];
    const sahte = (...a: any[]) => { cagrilar.push(a); return { on: () => {}, unref: () => {} }; };
    expect(b.tarayiciAc('http://127.0.0.1:1/', { platform: 'linux', baslat: sahte })).toBe(false);
    expect(cagrilar.length).toBe(0);
    expect(b.tarayiciAc('http://127.0.0.1:1/', { platform: 'win32', baslat: sahte })).toBe(true);
    expect(cagrilar[0][0]).toBe('cmd.exe');
    expect(cagrilar[0][1]).toEqual(['/c', 'start', '""', 'http://127.0.0.1:1/']);
  });
});

describe('baslat: akış', () => {
  async function kos(argv: string[], bag: any = {}) {
    const b = await yukleBeta('baslat');
    const { y, oyun } = yerlesimKur();
    const satirlar: string[] = [];
    const acilan: string[] = [];
    const sirasi: string[] = [];
    const r = await b.calistir(argv, {
      yerlesim: y, log: (m: string) => satirlar.push(m), soru: null,
      hazirla: async (o: any) => { sirasi.push('hazirla'); bag.hazirlaArg = o; return { veriKoku: null, uyarilar: ['deneme uyarısı'] }; },
      tarayiciAc: (u: string) => { acilan.push(u); return true; },
      sinyalBekle: async () => { sirasi.push('bekle'); },
      ...bag,
    });
    return { r, satirlar, acilan, sirasi, y, oyun };
  }

  it('hazırla → sunucu → tarayıcı; mesajlar; günlük dosyası yazılır; bayraklar hazırla\'ya iletilir', async () => {
    const bag: any = {};
    const { r, satirlar, acilan, sirasi, y } = await kos(['--port', '0', '--veri', 'D:\\veri', '--yeniden-hazirla'], bag);
    expect(r.kod).toBe(0);
    expect(sirasi).toEqual(['hazirla', 'bekle']);
    expect(acilan).toEqual([r.url]);
    expect(satirlar.join('\n')).toMatch(/Oyun açık: http:\/\/127\.0\.0\.1:\d+\/\. Bu pencereyi kapatınca oyun kapanır; kayıtlarınız tarayıcıda kalır\./);
    expect(satirlar.join('\n')).toContain('UYARI: deneme uyarısı');
    expect(bag.hazirlaArg).toMatchObject({ veriArg: 'D:\\veri', yenidenHazirla: true, hazirlama: false, aracKok: y.arac, betaKok: y.kok, ayarDosyasi: y.ayarDosyasi });
    expect(readFileSync(y.logDosyasi, 'utf8')).toContain('Oyun açık');
  });

  it('--tarayici-acma: tarayıcı AÇILMAZ', async () => {
    const { r, acilan, satirlar } = await kos(['--port', '0', '--tarayici-acma']);
    expect(r.kod).toBe(0);
    expect(acilan).toEqual([]);
    expect(satirlar.join('\n')).toContain('Oyun açık');
  });

  it('tarayıcı açılamayan sistemde (win32 dışı) adres yazılır', async () => {
    const { satirlar } = await kos(['--port', '0'], { tarayiciAc: () => false });
    expect(satirlar.join('\n')).toMatch(/Tarayıcıyı kendiniz açın: http:\/\/127\.0\.0\.1:\d+\//);
  });

  it('hazırlık istisna fırlatsa bile oyun açılır (uyarıyla)', async () => {
    const { r, satirlar, acilan } = await kos(['--port', '0'], { hazirla: async () => { throw new Error('hazırlık çöktü'); } });
    expect(r.kod).toBe(0);
    expect(acilan.length).toBe(1);
    expect(satirlar.join('\n')).toMatch(/Veri hazırlığı başarısız oldu: hazırlık çöktü.*GERI-AL\.cmd/);
  });

  it('veri klasörü bulunduysa sunucuya iletilir ve durum.json true döner', async () => {
    const veri = gecici('beta-veri-');
    yaz(veri, 'veri-yerel/kalibrasyon/kalibrasyon-katmani.json', '{}');
    const { r } = await kos(['--port', '0'], { hazirla: async () => ({ veriKoku: veri, uyarilar: [] }), sinyalBekle: async (sunucu: any) => { const d = JSON.parse((await getir(sunucu.port, '/yerel-veri/durum.json')).govde); expect(d.katman.temmuz).toBe(true); } });
    expect(r.kod).toBe(0);
  });

  it('port yabancı programda: Türkçe hata, kod 1, tarayıcı açılmaz', async () => {
    const yabanci = createServer((_q, s) => { s.writeHead(200); s.end('x'); });
    await new Promise<void>((c) => yabanci.listen(0, '127.0.0.1', () => c()));
    kapatilacak.push(() => new Promise<void>((c) => { yabanci.close(() => c()); yabanci.closeAllConnections(); }));
    const p = (yabanci.address() as any).port;
    const { r, satirlar, acilan } = await kos(['--port', String(p)]);
    expect(r.kod).toBe(1);
    expect(acilan).toEqual([]);
    expect(satirlar.join('\n')).toMatch(/Sunucu başlatılamadı: Port \d+ başka bir program/);
  });

  it('port imzalı beta sunucusunda: "zaten açık" — tarayıcı yeniden açılır, yeni sunucu yok, kod 0', async () => {
    const m = await yukleBeta('sunucu');
    const { oyun } = yerlesimKur();
    const ilk = await m.sunucuBaslat({ oyunKlasoru: oyun, port: 0 });
    kapatilacak.push(() => ilk.kapat());
    const { r, satirlar, acilan, sirasi } = await kos(['--port', String(ilk.port)]);
    expect(r.kod).toBe(0);
    expect(acilan).toEqual([`http://127.0.0.1:${ilk.port}/`]);
    expect(satirlar.join('\n')).toMatch(/Oyun zaten açık/);
    expect(sirasi).not.toContain('bekle');
  });

  it('oyun dosyaları yoksa kod 1 + yönerge', async () => {
    const b = await yukleBeta('baslat');
    const kok = gecici('beta-bos-');
    const satirlar: string[] = [];
    const r = await b.calistir(['--port', '0'], { yerlesim: { depoMu: true, kok, oyun: join(kok, 'dist-beta'), arac: kok, durum: kok, ayarDosyasi: join(kok, 'a.json'), logDosyasi: join(kok, 'l.log') }, log: (m: string) => satirlar.push(m) });
    expect(r.kod).toBe(1);
    expect(satirlar.join('\n')).toContain('npm run build:beta');
  });

  it('geçersiz --port → kod 1', async () => {
    const { r } = await kos(['--port', 'abc']);
    expect(r.kod).toBe(1);
  });
});

describe('baslat: ZIP düzeninde gerçek süreç', () => {
  it('node beta/baslat.mjs: sunucu açılır, oyun ve durum.json yanıtlar, PID ile durdurulur; günlükte anahtar yok', async () => {
    const kok = gecici('beta-zip-');
    for (const ad of ['baslat', 'hazirla', 'sunucu']) cpSyncDosya(join(REPO, 'scripts', 'beta', `${ad}.mjs`), join(kok, 'beta', `${ad}.mjs`));
    yaz(kok, 'oyun/index.html', '<html>zip oyunu</html>');
    const ev = gecici('beta-ev-'); // veri taraması boş bir ev klasöründe yapılsın
    const cocuk = spawn(process.execPath, [join(kok, 'beta', 'baslat.mjs'), '--port', '0', '--tarayici-acma', '--hazirlama'], {
      cwd: kok, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, HOME: ev, USERPROFILE: ev, API_FOOTBALL_KEY: 'TESTANAHTAR-gizli-9f3a7c' }, windowsHide: true,
    });
    kapatilacak.push(() => { try { cocuk.kill(); } catch { /* bitmiş */ } });
    let cikti = '';
    cocuk.stdout.on('data', (b: Buffer) => { cikti += b.toString('utf8'); });
    cocuk.stderr.on('data', (b: Buffer) => { cikti += b.toString('utf8'); });
    const url = await new Promise<string>((coz, red) => {
      const t = setTimeout(() => red(new Error(`sunucu açılmadı: ${cikti}`)), 15000);
      const k = setInterval(() => { const m = /Oyun açık: (http:\/\/127\.0\.0\.1:\d+\/)/.exec(cikti); if (m) { clearInterval(k); clearTimeout(t); coz(m[1]!); } }, 50);
    });
    const port = Number(new URL(url).port);
    expect((await getir(port, '/')).govde).toBe('<html>zip oyunu</html>');
    expect(JSON.parse((await getir(port, '/yerel-veri/durum.json')).govde)).toMatchObject({ surum: 1, isimPaketi: false });
    cocuk.kill();
    await new Promise<void>((c) => cocuk.on('close', () => c()));
    expect(cikti).not.toContain('TESTANAHTAR');
    const gunluk = readFileSync(join(kok, 'beta', 'baslat.log'), 'utf8');
    expect(gunluk).toContain('Oyun açık');
    expect(gunluk).not.toContain('TESTANAHTAR');
    expect(existsSync(join(kok, 'beta', 'ayar.json'))).toBe(false); // veri bulunamadı → seçim yazılmadı
  });
});

function cpSyncDosya(kaynak: string, hedef: string) {
  yaz(join(hedef, '..'), '.keep', '');
  cpSync(kaynak, hedef);
}
