/**
 * Sentetik yerel API-Football sunucusu (node:http). Bütün adlar ve sayılar uydurmadır; gerçek veri içermez.
 * Test için davranışlar ayarlanır: plan reddi, sunucu hatası, 429, başlıktaki kalan hak vb.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { TEST_EPOSTA } from './araclar';

export interface SunucuAyar {
  planYasakSezon?: number[];
  /** Bu istek anahtarı alt dizgisini içeren isteklere HTTP 500 döner. */
  http500?: string[];
  /** İlk n istek 429 döner. */
  http429Ilk?: number;
  /** Verilirse bu n. istekten sonra başlıktaki günlük kalan hak bu değerdir. */
  kalanSonra?: { n: number; kalan: number };
  /** Genel hata iletisi dönen istek alt dizgisi. */
  hataIletisi?: { alt: string; ileti: Record<string, string> };
  limitGun?: number;
  /** Bu n. istekten itibaren hesap askıdadır (errors.access). */
  askidaSonra?: number;
  /** Sayfa parametresi bunun üstündeyse ücretsiz plan sayfa sınırı hatası döner. */
  maxSayfa?: number;
  /** paging.total (varsayılan 2; sahte oyuncu havuzu 25 kişi/takım, bu yüzden 2'den fazlası boş sayfa üretir). */
  sayfaToplam?: number;
  /** Takım başına oyuncu sayısı (varsayılan 25). 80 verilirse 4 sayfa olur; kadroya sayfa 4'teki 70 numaralı oyuncu da eklenir. */
  oyuncuSayi?: number;
  /** /status plan adı (varsayılan 'Free'). */
  plan?: string;
  /** x-ratelimit-limit (dakikalık) başlığı (varsayılan 10). */
  dakikaLimit?: number;
  /** /status requests.current değerini sabitler (başka araç/oturum harcamış gibi). */
  statusCurrent?: number;
}

export interface Sunucu {
  adres: string;
  istekler: string[];
  basliklar: Record<string, string | string[] | undefined>[];
  kapat: () => Promise<void>;
  ayar: SunucuAyar;
  /** Yeni gün: sunucudaki günlük sayaç sıfırlanır. */
  sifirla: () => void;
}

const ULKELER: Record<string, { ad: string; kod: string; taban: number }> = {
  Turkey: { ad: 'Turkey', kod: 'TR', taban: 1000 }, England: { ad: 'England', kod: 'GB', taban: 2000 }, Spain: { ad: 'Spain', kod: 'ES', taban: 3000 },
  Germany: { ad: 'Germany', kod: 'DE', taban: 4000 }, Italy: { ad: 'Italy', kod: 'IT', taban: 5000 }, France: { ad: 'France', kod: 'FR', taban: 6000 },
};

const kapsam = { standings: true, players: true, top_scorers: true, injuries: true, fixtures: { events: true, lineups: true, statistics_fixtures: true, statistics_players: true } };

function ligler(ulke: string) {
  const u = ULKELER[ulke];
  if (!u) return [];
  const sezonlar = [2026, 2025, 2024, 2023, 2022].map((y) => ({ year: y, start: `${y}-08-10`, end: `${y + 1}-05-25`, current: y === 2026, coverage: kapsam }));
  return [
    { league: { id: u.taban + 1, name: `${u.ad} Birinci Lig`, type: 'League' }, country: { name: u.ad, code: u.kod }, seasons: sezonlar },
    { league: { id: u.taban + 2, name: `${u.ad} İkinci Lig`, type: 'League' }, country: { name: u.ad, code: u.kod }, seasons: sezonlar },
    { league: { id: u.taban + 90, name: `${u.ad} Kupası`, type: 'Cup' }, country: { name: u.ad, code: u.kod }, seasons: sezonlar },
    { league: { id: u.taban + 91, name: `${u.ad} Kadınlar Ligi`, type: 'League' }, country: { name: u.ad, code: u.kod }, seasons: sezonlar },
  ];
}

const takimlar = (lig: number) => [1, 2, 3].map((i) => ({ team: { id: lig * 10 + i, name: `Takim ${lig}-${i}`, country: 'X' }, venue: { id: 1 } }));

function oyuncuIstatistik(takim: number, sezon: number, sayfa: number, adet = 25) {
  const hepsi = Array.from({ length: adet }, (_, i) => i + 1);
  const dilim = hepsi.slice((sayfa - 1) * 20, sayfa * 20);
  return dilim.map((i) => ({
    player: { id: takim * 100 + i, name: `Oyuncu ${takim}-${i}`, firstname: 'Ad', lastname: `Soyad${takim}x${i}`, age: 20 + (i % 15), birth: { date: `${2026 - 20 - (i % 15)}-03-04` }, nationality: 'Turkey', height: i % 4 === 0 ? null : '180 cm', weight: '75 kg' },
    statistics: [{ team: { id: takim, name: `Takim ${takim}` }, league: { id: Math.floor(takim / 10), season: sezon }, games: { appearences: 20, lineups: 18, minutes: 1500 + i, position: i % 2 ? 'Midfielder' : 'Attacker', rating: '6.9', captain: false }, goals: { total: i % 7, assists: 1 }, passes: { total: 800, key: 20, accuracy: 80 }, shots: { total: 40, on: 15 } }],
  }));
}

export async function sunucuBaslat(ayar: SunucuAyar = {}): Promise<Sunucu> {
  const istekler: string[] = [];
  const basliklar: Sunucu['basliklar'] = [];
  let sayi = 0;
  const srv: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    sayi += 1;
    const limit = ayar.limitGun ?? 100;
    const url = new URL(req.url ?? '/', 'http://x');
    const ep = url.pathname.replace(/^\//, '');
    const q = Object.fromEntries(url.searchParams.entries());
    const anahtar = `${ep}?${Object.keys(q).sort().map((k) => `${k}=${q[k]}`).join('&')}`.replace(/\?$/, '');
    istekler.push(anahtar);
    basliklar.push(req.headers);
    const kalan = ayar.kalanSonra && sayi >= ayar.kalanSonra.n ? ayar.kalanSonra.kalan : limit - sayi;
    const h = { 'content-type': 'application/json', 'x-ratelimit-requests-limit': String(limit), 'x-ratelimit-requests-remaining': String(kalan), 'x-ratelimit-limit': String(ayar.dakikaLimit ?? 10), 'x-ratelimit-remaining': String((ayar.dakikaLimit ?? 10) - 1) };
    const yaz = (kod: number, govde: unknown) => { res.writeHead(kod, h); res.end(JSON.stringify(govde)); };
    if (ayar.askidaSonra && sayi >= ayar.askidaSonra) return yaz(200, { get: ep, parameters: q, errors: { access: 'Your account is suspended, check on https://dashboard.api-football.com.' }, results: 0, paging: { current: 1, total: 1 }, response: [] });
    if (ayar.maxSayfa && Number(q.page ?? 1) > ayar.maxSayfa) return yaz(200, { get: ep, parameters: q, errors: { plan: `Free plans are limited to a maximum value of ${ayar.maxSayfa} for the Page parameter` }, results: 0, paging: { current: 1, total: 1 }, response: [] });
    if (ayar.http429Ilk && sayi <= ayar.http429Ilk) return yaz(429, { errors: { rateLimit: 'Too many requests.' }, response: [] });
    if (ayar.http500?.some((a) => anahtar.includes(a))) return yaz(500, {});
    if (ayar.hataIletisi && anahtar.includes(ayar.hataIletisi.alt)) return yaz(200, { get: ep, parameters: q, errors: ayar.hataIletisi.ileti, results: 0, paging: { current: 1, total: 1 }, response: [] });
    const sezon = Number(q.season);
    if (ayar.planYasakSezon?.includes(sezon) && ep !== 'leagues') return yaz(200, { get: ep, parameters: q, errors: { plan: 'Free plans do not have access to this season, try from 2022 to 2024.' }, results: 0, paging: { current: 1, total: 1 }, response: [] });
    const ok = (response: unknown, paging = { current: 1, total: 1 }) => yaz(200, { get: ep, parameters: q, errors: [], results: Array.isArray(response) ? response.length : 1, paging, response });
    switch (ep) {
      case 'status': return ok({ account: { firstname: 'Sahte', lastname: 'Kisi', email: TEST_EPOSTA }, subscription: { plan: ayar.plan ?? 'Free', end: '2027-01-01', active: true }, requests: { current: ayar.statusCurrent ?? sayi, limit_day: limit } });
      case 'leagues': return ok(ligler(q.country ?? ''));
      case 'teams': return ok(takimlar(Number(q.league)));
      case 'players/squads': return ok([{ team: { id: Number(q.team), name: `Takim ${q.team}` }, players: [1, 2, 3, 4, ...((ayar.oyuncuSayi ?? 25) > 60 ? [70] : [])].map((n, i) => ({ id: Number(q.team) * 100 + n, name: `A. Soyad${q.team}x${i + 1}`, age: 22 + i, number: i + 1, position: i === 0 ? 'Goalkeeper' : 'Midfielder' })) }]);
      case 'players': {
        if (q.id) return ok(oyuncuIstatistik(Math.floor(Number(q.id) / 100), sezon, 1, 1000).filter((x) => x.player.id === Number(q.id)));
        const sayfa = Number(q.page ?? 1);
        // Lig modu (league+season): takım parametresi yoktur; sahte havuz lig kimliğinden türetilen tek takımın oyuncularıdır.
        const takim = q.team !== undefined ? Number(q.team) : Number(q.league) * 10 + 1;
        return ok(oyuncuIstatistik(takim, sezon, sayfa, ayar.oyuncuSayi ?? 25), { current: sayfa, total: ayar.sayfaToplam ?? 2 });
      }
      case 'teams/statistics': return ok({ league: { id: Number(q.league) }, team: { id: Number(q.team) }, form: 'WDL' });
      case 'coachs': return ok([{ id: Number(q.team) * 7, name: 'Teknik Sahte', team: { id: Number(q.team) } }]);
      case 'transfers': return ok([{ player: { id: Number(q.team ?? q.player) * 100 + 1 }, transfers: [{ date: '2025-07-01', type: '€ 2.5M', teams: { in: { name: 'Takim A' }, out: { name: 'Takim B' } } }] }]);
      case 'injuries': return ok([{ player: { id: Number(q.league) * 1000 + 11, name: 'Sakat' }, fixture: { id: 9000 + sezon }, league: { season: sezon } }]);
      default: return yaz(404, { errors: { endpoint: 'yok' } });
    }
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const port = (srv.address() as AddressInfo).port;
  return { adres: `http://127.0.0.1:${port}/`, istekler, basliklar, ayar, sifirla: () => { sayi = 0; }, kapat: () => new Promise<void>((r) => { srv.closeAllConnections?.(); srv.close(() => r()); }) };
}
