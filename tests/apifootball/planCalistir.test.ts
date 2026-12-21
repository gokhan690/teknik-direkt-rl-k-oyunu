/**
 * V8.2 onaylı maliyet planı yürütücüsü (SENTETİK; gerçek ad yok; AĞ YOK: sahte fetchImpl). Onaysız / yanlış onay / sorgusuz ortam = 0 istek.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_ANAHTAR, gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const S = (kategori: string, ucNokta: string, parametre: any, ek: any = {}) => ({ kategori, neden: 'n', ucNokta, parametre, adet: 1, kapsam: 'k', ...ek });

async function kur(sorgular: any[]) {
  const { maliyetPlani } = await yukle('maliyet-plani');
  const klasor = gecici();
  const yerel = gecici();
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: join(yerel, 'kalibrasyon'), API_FOOTBALL_KEY: TEST_ANAHTAR } as any;
  const r = maliyetPlani({ env, planlayici: false, sorgular });
  const planKlasor = join(yerel, 'tani', 'k1', 'maliyet');
  mkdirSync(planKlasor, { recursive: true });
  const planYolu = join(planKlasor, 'plan.json');
  writeFileSync(planYolu, String(r.dosyalar.find((x: any) => x.ad === 'maliyet/plan.json').icerik));
  const cagrilar: string[] = [];
  const fetchImpl = async (url: URL) => {
    cagrilar.push(`${url.pathname}?${[...url.searchParams.entries()].map(([k, v]) => `${k}=${v}`).join('&')}`);
    return { status: 200, headers: { get: (h: string) => ({ 'x-ratelimit-requests-remaining': '6000', 'x-ratelimit-requests-limit': '7500', 'x-ratelimit-remaining': '170', 'x-ratelimit-limit': '180' } as any)[h] ?? null }, json: async () => ({ get: 'x', parameters: {}, errors: [], results: 0, paging: { current: 1, total: 1 }, response: [] }) };
  };
  const uyku = async () => {};
  return { env, klasor, planYolu, plan: r.plan, cagrilar, fetchImpl, uyku, yerel };
}
const girdi = (n: number) => Array.from({ length: n }, (_, i) => S('isim-kisaltma', 'players', { id: 100 + i, season: 2025 }));
const log0 = () => {};

describe('plan-calistir (onaylı yürütücü)', () => {
  it('kuru çalışma (varsayılan): 0 istek; sayı, aşama ve kota yazılır', async () => {
    const { planCalistir } = await yukle('plan-calistir');
    const k = await kur(girdi(6));
    const satirlar: string[] = [];
    const r = await planCalistir({ env: k.env, plan: k.planYolu, asama: 1, fetchImpl: k.fetchImpl, uyku: k.uyku, log: (m: string) => satirlar.push(m) });
    expect(r).toMatchObject({ sebep: 'kuru', gonderilen: 0 });
    expect(k.cagrilar).toHaveLength(0);
    const metin = satirlar.join('\n');
    expect(metin).toContain('KURU ÇALIŞMA');
    expect(metin).toContain('GÖNDERİLECEK SORGU: 6');
    expect(metin).toContain('Bugünkü kota');
  });

  it('en yeni plan veri-yerel/tani altından bulunur (--plan verilmezse)', async () => {
    const { planCalistir, sonPlanBul } = await yukle('plan-calistir');
    const k = await kur(girdi(2));
    expect(sonPlanBul(k.env)).toBe(k.planYolu);
    const r = await planCalistir({ env: k.env, log: log0 });
    expect(r).toMatchObject({ sebep: 'kuru', gidecek: 2 });
  });

  it('--calistir ama onay yok / terminal yok → 0 istek', async () => {
    const { planCalistir } = await yukle('plan-calistir');
    const k = await kur(girdi(4));
    const r = await planCalistir({ env: k.env, plan: k.planYolu, calistir: true, fetchImpl: k.fetchImpl, uyku: k.uyku, log: log0 });
    expect(r.sebep).toBe('onay-yok');
    expect(k.cagrilar).toHaveLength(0);
  });

  it('yanlış onay ifadesi → 0 istek (TAM INDIR ya da yanlış özet kabul edilmez)', async () => {
    const { planCalistir } = await yukle('plan-calistir');
    const k = await kur(girdi(4));
    for (const yanlis of ['TAM INDIR', 'PLAN 00000000', 'PLAN', '', 'evet', `${k.plan.planOzeti.slice(0, 8)}`]) {
      const r = await planCalistir({ env: k.env, plan: k.planYolu, calistir: true, onay: yanlis, soru: async () => yanlis, fetchImpl: k.fetchImpl, uyku: k.uyku, log: log0 });
      expect(r.sebep, yanlis).toBe('onay-yok');
    }
    expect(k.cagrilar).toHaveLength(0);
  });

  it('doğru onay + --en-cok 3 → tam 3 istek, sıra kararlı (plan sırası), kota defterine işlenir', async () => {
    const { planCalistir, onayIfadesi } = await yukle('plan-calistir');
    const k = await kur(girdi(10));
    const beklenenSira = k.plan.sorgular.slice(0, 3).map((q: any) => `/players?id=${q.parametre.id}&season=${q.parametre.season}`);
    const r = await planCalistir({ env: k.env, plan: k.planYolu, asama: 1, enCok: 3, calistir: true, onay: onayIfadesi(k.plan.planOzeti).toLowerCase(), fetchImpl: k.fetchImpl, uyku: k.uyku, log: log0 });
    expect(r).toMatchObject({ gonderilen: 3, tamam: 3 });
    expect(k.cagrilar).toEqual(beklenenSira);
    const defter = JSON.parse(readFileSync(join(k.klasor, 'kota.json'), 'utf8'));
    expect(defter.kullanilan).toBe(3);
    // ikinci çalıştırma: diskte olan 3 atlanır, sonraki 3 gider (sıra aynı plan sırası)
    const r2 = await planCalistir({ env: k.env, plan: k.planYolu, asama: 1, enCok: 3, calistir: true, onay: onayIfadesi(k.plan.planOzeti), fetchImpl: k.fetchImpl, uyku: k.uyku, log: log0 });
    expect(r2.gonderilen).toBe(3);
    expect(k.cagrilar.slice(3)).toEqual(k.plan.sorgular.slice(3, 6).map((q: any) => `/players?id=${q.parametre.id}&season=${q.parametre.season}`));
    expect(new Set(k.cagrilar).size).toBe(6);
  });

  it('diskte ham yanıtı olan istek atlanır (kuru çalışmada da sayılmaz)', async () => {
    const { planCalistir, onayIfadesi } = await yukle('plan-calistir');
    const { Depo } = await yukle('depo');
    const k = await kur(girdi(5));
    const q0 = k.plan.sorgular[0].parametre;
    new Depo(k.klasor).hamYaz('players', { id: q0.id, season: q0.season }, { get: 'players', parameters: {}, errors: [], results: 0, paging: { current: 1, total: 1 }, response: [] });
    const kuru = await planCalistir({ env: k.env, plan: k.planYolu, log: log0 });
    expect(kuru.gidecek).toBe(4);
    const r = await planCalistir({ env: k.env, plan: k.planYolu, calistir: true, onay: onayIfadesi(k.plan.planOzeti), fetchImpl: k.fetchImpl, uyku: k.uyku, log: log0 });
    expect(r.gonderilen).toBe(4);
    expect(r.atlanan).toBe(1);
    expect(k.cagrilar).not.toContain(`/players?id=${q0.id}&season=${q0.season}`);
  });

  it('API_FOOTBALL_SORGUSUZ=1 ortamında doğru onayla bile 0 istek (anahtar bile okunmaz)', async () => {
    const { planCalistir, onayIfadesi } = await yukle('plan-calistir');
    const k = await kur(girdi(5));
    const env = { ...k.env, API_FOOTBALL_SORGUSUZ: '1' };
    delete env.API_FOOTBALL_KEY;
    const r = await planCalistir({ env, plan: k.planYolu, calistir: true, onay: onayIfadesi(k.plan.planOzeti), fetchImpl: k.fetchImpl, uyku: k.uyku, log: log0 });
    expect(r.sebep).toBe('sorgusuz');
    expect(k.cagrilar).toHaveLength(0);
  });

  it('aşama seçimi: 0 yalnız örneği, 1 aşama ≤ 1 satırları çalıştırır; şablonlu ve geçersiz kalemler asla', async () => {
    const { planCalistir } = await yukle('plan-calistir');
    const k = await kur([
      ...Array.from({ length: 130 }, (_, i) => S('kalibrasyon-api-satiri-yok', 'players', { id: 500 + i, season: 2024 })),
      S('x', 'players', { team: 5, season: 2025, page: '<n>' }, { sablon: true, ustSinir: 9 }),
      { kategori: 'x', neden: 'n', ucNokta: 'players', parametre: 'id,season', adet: 400, kapsam: 'k' },
    ]);
    const a0 = await planCalistir({ env: k.env, plan: k.planYolu, asama: 0, log: log0 });
    const a1 = await planCalistir({ env: k.env, plan: k.planYolu, asama: 1, log: log0 });
    expect(a0.gidecek).toBe(100);
    expect(a1.gidecek).toBe(130);
    expect(k.cagrilar).toHaveLength(0);
  });

  it('değiştirilmiş (özeti uyuşmayan) plan reddedilir; 0 istek', async () => {
    const { planCalistir, onayIfadesi } = await yukle('plan-calistir');
    const k = await kur(girdi(3));
    const p = JSON.parse(readFileSync(k.planYolu, 'utf8'));
    p.sorgular[0].parametre.id = '999999';
    writeFileSync(k.planYolu, JSON.stringify(p));
    const r = await planCalistir({ env: k.env, plan: k.planYolu, calistir: true, onay: onayIfadesi(k.plan.planOzeti), fetchImpl: k.fetchImpl, uyku: k.uyku, log: log0 });
    expect(r.sebep).toBe('plan-bozuk');
    expect(k.cagrilar).toHaveLength(0);
  });

  it('bozuk yanıtta (kota/hata) otomatik durur: ağ hatası art arda → durur, kalan sorgular gönderilmez', async () => {
    const { planCalistir, onayIfadesi } = await yukle('plan-calistir');
    const k = await kur(girdi(30));
    let n = 0;
    const kotuFetch = async () => { n += 1; throw new Error('ag'); };
    const r = await planCalistir({ env: k.env, plan: k.planYolu, calistir: true, onay: onayIfadesi(k.plan.planOzeti), fetchImpl: kotuFetch as any, uyku: k.uyku, log: log0 });
    expect(r.sebep).toBe('ag');
    expect(n).toBeLessThan(30);
  });
});
