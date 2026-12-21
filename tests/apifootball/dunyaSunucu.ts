/**
 * Sentetik "dünya" sunucusu (node:http) ve eşlenik sentetik oyun paketi dökümü. Bütün adlar UYDURMADIR; gerçek ülke dışında gerçek lig/kulüp/kişi adı yoktur.
 * Lig kimlikleri BİLEREK kademeyle ters ya da karışık verilir (2. kademe 1.'den, 3. kademe ikisinden küçük kimlikli) ki "küçük kimlik = üst kademe" tahmini
 * test edilebilsin. Gerçek API'ye hiçbir istek atılmaz.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { TEST_EPOSTA } from './araclar';

const A = ['Aksu', 'Berat', 'Cevat', 'Dorya', 'Eltan', 'Fidan', 'Gazel', 'Hilal', 'Ilgaz', 'Jolen', 'Kayra', 'Lorin', 'Meral', 'Nehir', 'Orkun', 'Pelin', 'Rasim', 'Sedef', 'Tamer', 'Umran'];
const B = ['Atlet', 'Birlik', 'Gucu', 'Yildiz', 'Kale', 'Tepe', 'Vadi', 'Deniz', 'Orman', 'Bahar'];
export const TAKIM_PER_LIG = 8;
export const OYUNCU_PER_TAKIM = 22;

export interface DLig { id: number; ad: string; tur: 'League' | 'Cup'; ulke: string; kod: string; kademe: number | null; sezonlar: number[]; takimlar: number[]; kapsamPlayers: boolean; ulusal?: boolean }
export interface DTakim { id: number; ad: string; ulke: string; sehir: string }
export interface Dunya { ligler: DLig[]; takimlar: Map<number, DTakim>; ulkeler: { kod: string; ad: string; havuz: boolean; ust: number; ikinci: number | null }[]; uefa: number[] }

const SEZONLAR = [2026, 2025, 2024, 2023, 2022];
const BUYUK = [['TUR', 'Turkey'], ['ENG', 'England'], ['ESP', 'Spain'], ['GER', 'Germany'], ['ITA', 'Italy'], ['FRA', 'France']] as const;
const HAVUZ = [['POR', 'Portugal'], ['NED', 'Netherlands']] as const;

export function dunyaKur(): Dunya {
  const ligler: DLig[] = [];
  const takimlar = new Map<number, DTakim>();
  let sayac = 0;
  let takimId = 10000;
  const adUret = () => { const ad = `${A[sayac % A.length]!} ${B[Math.floor(sayac / A.length) % B.length]!}`; sayac += 1; return ad; };
  const takimYap = (ulke: string): number[] => Array.from({ length: TAKIM_PER_LIG }, () => { const id = takimId++; takimlar.set(id, { id, ad: adUret(), ulke, sehir: `Sehir${id % 97}` }); return id; });
  const ulkeler: Dunya['ulkeler'] = [];
  BUYUK.forEach(([kod, ad], k) => {
    const taban = 1000 * (k + 1);
    const ters = k % 2 === 0;
    const ust = taban + (ters ? 20 : 2);
    const ikinci = taban + (ters ? 10 : 5);
    const ucuncu = taban + 1; // en küçük kimlik: "iki küçük kimlik" tahmini bunu 1. ya da 2. kademe sanırdı
    ulkeler.push({ kod, ad, havuz: false, ust, ikinci });
    ligler.push({ id: ust, ad: `${ad} Ust Ligi`, tur: 'League', ulke: ad, kod, kademe: 1, sezonlar: SEZONLAR, takimlar: takimYap(ad), kapsamPlayers: true });
    ligler.push({ id: ikinci, ad: `${ad} Ikinci Ligi`, tur: 'League', ulke: ad, kod, kademe: 2, sezonlar: SEZONLAR, takimlar: takimYap(ad), kapsamPlayers: true });
    ligler.push({ id: ucuncu, ad: `${ad} Ucuncu Ligi`, tur: 'League', ulke: ad, kod, kademe: 3, sezonlar: SEZONLAR, takimlar: takimYap(ad), kapsamPlayers: true });
    ligler.push({ id: taban + 30, ad: `${ad} Kupasi`, tur: 'Cup', ulke: ad, kod, kademe: null, sezonlar: SEZONLAR, takimlar: [], kapsamPlayers: true });
    ligler.push({ id: taban + 31, ad: `${ad} Kadinlar Ligi`, tur: 'League', ulke: ad, kod, kademe: null, sezonlar: SEZONLAR, takimlar: takimYap(ad), kapsamPlayers: false });
  });
  HAVUZ.forEach(([kod, ad], k) => {
    const taban = 7000 + 100 * k;
    ulkeler.push({ kod, ad, havuz: true, ust: taban + 20, ikinci: null });
    ligler.push({ id: taban + 20, ad: `${ad} Ust Ligi`, tur: 'League', ulke: ad, kod, kademe: 1, sezonlar: SEZONLAR, takimlar: takimYap(ad), kapsamPlayers: true });
    ligler.push({ id: taban + 1, ad: `${ad} Ikinci Ligi`, tur: 'League', ulke: ad, kod, kademe: 2, sezonlar: SEZONLAR, takimlar: takimYap(ad), kapsamPlayers: true });
  });
  // UEFA benzeri üç yarışma (ülke "World", tür Cup): üst liglerin 0-1, 2-3, 4-5 numaralı takımları katılır.
  const ustler = ligler.filter((l) => l.kademe === 1);
  const parca = (a: number, b: number) => ustler.flatMap((l) => l.takimlar.slice(a, b));
  const uefa = [2, 3, 848];
  ligler.push({ id: 2, ad: 'Avrupa Kupasi Bir', tur: 'Cup', ulke: 'World', kod: 'WLD', kademe: null, sezonlar: SEZONLAR, takimlar: parca(0, 2), kapsamPlayers: true });
  ligler.push({ id: 3, ad: 'Avrupa Kupasi Iki', tur: 'Cup', ulke: 'World', kod: 'WLD', kademe: null, sezonlar: SEZONLAR, takimlar: parca(2, 4), kapsamPlayers: true });
  ligler.push({ id: 848, ad: 'Avrupa Kupasi Uc', tur: 'Cup', ulke: 'World', kod: 'WLD', kademe: null, sezonlar: SEZONLAR, takimlar: parca(4, 6), kapsamPlayers: true });
  // Aday ama yarışma olmayanlar: hazırlık maçları (kapsam yok), süper kupa (2 takım), ulusal takım turnuvası.
  ligler.push({ id: 10, ad: 'Hazirlik Maclari', tur: 'Cup', ulke: 'World', kod: 'WLD', kademe: null, sezonlar: SEZONLAR, takimlar: parca(0, 6), kapsamPlayers: false });
  ligler.push({ id: 531, ad: 'Super Kupa', tur: 'Cup', ulke: 'World', kod: 'WLD', kademe: null, sezonlar: SEZONLAR, takimlar: parca(0, 1).slice(0, 2), kapsamPlayers: true });
  const ulusal: number[] = [];
  for (let i = 0; i < 6; i++) { const id = takimId++; takimlar.set(id, { id, ad: `Ulusal ${i}`, ulke: 'World', sehir: 'X' }); ulusal.push(id); }
  ligler.push({ id: 1, ad: 'Dunya Turnuvasi', tur: 'Cup', ulke: 'World', kod: 'WLD', kademe: null, sezonlar: SEZONLAR, takimlar: ulusal, kapsamPlayers: true, ulusal: true });
  return { ligler, takimlar, ulkeler, uefa };
}

/** Oyun paketi adı: API adından bir harf değiştirilmiş (CLAUDE.md "benzetilmiş ad" kuralı). */
export const benzet = (ad: string) => { const p = ad.split(' '); const t = p[0]!; return [`${t.slice(0, -1)}${t.endsWith('a') ? 'e' : 'a'}`, ...p.slice(1)].join(' '); };

/** Sentetik oyun paketi dökümü (paketDok biçiminde): 12 lig + havuz ülkeleri; her kulüp 6 oyuncu. */
export function paketDok(d: Dunya, opt: { eksikKulup?: string[]; havuzKulup?: number } = {}) {
  const oyuncu = (t: number, i: number) => ({ key: `k${t}-${i}`, first: 'Ad', last: `Soyad${t}x${i}`, line: 'M', pos: null, alt: [], nat: null, born: 2000 + (i % 6), bd: '03-04', no: i, h: null, w: null, ovr: null, pot: null, givenAttrs: [], profBasis: null, imported: [], hasStats: false, deal: false, game: null });
  const nations = d.ulkeler.map((u) => {
    const lig = (id: number) => d.ligler.find((l) => l.id === id)!;
    const kulup = (t: number, rep: number) => ({ name: benzet(d.takimlar.get(t)!.ad), city: d.takimlar.get(t)!.sehir, rep, players: Array.from({ length: 6 }, (_, i) => oyuncu(t, i + 1)) });
    const liste = (l: DLig, n = l.takimlar.length) => l.takimlar.slice(0, n).map((t, i) => kulup(t, 9000 - i * 100)).filter((c) => !(opt.eksikKulup ?? []).includes(c.name));
    const leagues = u.havuz
      ? [{ tier: 0, name: `${u.ad} havuz`, clubs: liste(lig(u.ust), opt.havuzKulup ?? 3) }]
      : [{ tier: 1, name: `${u.ad} 1`, clubs: liste(lig(u.ust)) }, { tier: 2, name: `${u.ad} 2`, clubs: liste(lig(u.ikinci!)) }];
    return { code: u.kod, name: u.ad, wealth: 1, leagues };
  });
  return { format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, attrKeys: [], gameMatched: 0, total: 0, nations };
}

export interface DunyaAyar {
  plan?: string;
  limitGun?: number;
  dakikaLimit?: number;
  /** Bu n. istekten itibaren hesap askıdadır. */
  askidaSonra?: number;
  /** Anahtar alt dizgisini içeren isteklere bu hata gövdesi döner (HTTP 200). */
  hataGovdesi?: { alt: string; errors: Record<string, string> };
  /** Anahtar alt dizgisini içeren isteklere HTTP 500 döner. */
  http500?: string[];
  /** Anahtar alt dizgisini içeren isteklere HTTP 429 döner. */
  http429?: string[];
  /** true: bağlantıyı yanıtsız keser (ağ hatası). */
  baglantiKopar?: boolean;
  statusCurrent?: number;
}

export interface DunyaSunucu {
  adres: string;
  istekler: string[];
  basliklar: Record<string, string | string[] | undefined>[];
  eszamanliMaks: () => number;
  ayar: DunyaAyar;
  dunya: Dunya;
  sifirla: () => void;
  kapat: () => Promise<void>;
}

const kapsam = { standings: true, players: true, top_scorers: true, injuries: true, fixtures: { events: true, lineups: true, statistics_fixtures: true, statistics_players: true } };
const kapsamYok = { standings: false, players: false, top_scorers: false, injuries: false, fixtures: { events: false, lineups: false, statistics_fixtures: false, statistics_players: false } };

export async function dunyaSunucuBaslat(ayar: DunyaAyar = {}, dunya: Dunya = dunyaKur()): Promise<DunyaSunucu> {
  const istekler: string[] = [];
  const basliklar: DunyaSunucu['basliklar'] = [];
  let sayi = 0;
  let yolda = 0;
  let maks = 0;
  const takimLigi = (t: number) => dunya.ligler.filter((l) => l.takimlar.includes(t)).map((l) => l.id);
  const oyuncular = (takim: number, sezon: number, ligFiltre: number | null) => {
    const ligler = takimLigi(takim).filter((l) => ligFiltre === null || l === ligFiltre);
    return Array.from({ length: OYUNCU_PER_TAKIM }, (_, i) => i + 1).map((n) => ({
      player: { id: takim * 100 + n, name: `${String.fromCharCode(65 + (n % 26))}. Soyad${takim}x${n}`, firstname: 'Ad', lastname: `Soyad${takim}x${n}`, age: 20 + (n % 15), birth: { date: `${2026 - 20 - (n % 15)}-03-04` }, nationality: 'Turkey' },
      statistics: ligler.map((lig) => ({ team: { id: takim, name: dunya.takimlar.get(takim)?.ad }, league: { id: lig, season: sezon }, games: { appearences: 20, lineups: 18, minutes: 1500 + n, position: n % 2 ? 'Midfielder' : 'Attacker', rating: '6.9' }, goals: { total: n % 7, assists: 1 }, passes: { total: 800, key: 20, accuracy: 80 }, shots: { total: 40, on: 15 } })),
    }));
  };

  const srv: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    sayi += 1;
    yolda += 1;
    maks = Math.max(maks, yolda);
    res.on('close', () => { yolda -= 1; });
    const limit = ayar.limitGun ?? 7500;
    const url = new URL(req.url ?? '/', 'http://x');
    const ep = url.pathname.replace(/^\//, '');
    const q = Object.fromEntries(url.searchParams.entries());
    const anahtar = `${ep}?${Object.keys(q).sort().map((k) => `${k}=${q[k]}`).join('&')}`.replace(/\?$/, '');
    istekler.push(anahtar);
    basliklar.push(req.headers);
    if (ayar.baglantiKopar) { req.socket.destroy(); return; }
    const dk = ayar.dakikaLimit ?? 300;
    const h = { 'content-type': 'application/json', 'x-ratelimit-requests-limit': String(limit), 'x-ratelimit-requests-remaining': String(limit - sayi), 'x-ratelimit-limit': String(dk), 'x-ratelimit-remaining': String(dk - 1) };
    const yaz = (kod: number, govde: unknown) => { res.writeHead(kod, h); res.end(JSON.stringify(govde)); };
    const hata = (errors: Record<string, string>) => yaz(200, { get: ep, parameters: q, errors, results: 0, paging: { current: 1, total: 1 }, response: [] });
    if (ayar.askidaSonra && sayi >= ayar.askidaSonra) return hata({ access: 'Your account is suspended, check on https://dashboard.api-football.com.' });
    if (ayar.hataGovdesi && anahtar.includes(ayar.hataGovdesi.alt)) return hata(ayar.hataGovdesi.errors);
    if (ayar.http429?.some((a) => anahtar.includes(a))) return yaz(429, { errors: { rateLimit: 'Too many requests.' }, response: [] });
    if (ayar.http500?.some((a) => anahtar.includes(a))) return yaz(500, {});
    const ok = (response: unknown, paging = { current: 1, total: 1 }) => yaz(200, { get: ep, parameters: q, errors: [], results: Array.isArray(response) ? response.length : 1, paging, response });
    const sezon = Number(q.season);
    switch (ep) {
      case 'status': return ok({ account: { firstname: 'Sahte', lastname: 'Kisi', email: TEST_EPOSTA }, subscription: { plan: ayar.plan ?? 'Pro', end: '2027-01-01', active: true }, requests: { current: ayar.statusCurrent ?? sayi, limit_day: limit } });
      case 'leagues': {
        const hedef = dunya.ligler.filter((l) => l.ulke === q.country);
        return ok(hedef.map((l) => ({ league: { id: l.id, name: l.ad, type: l.tur }, country: { name: l.ulke }, seasons: l.sezonlar.map((y) => ({ year: y, start: `${y}-08-10`, end: `${y + 1}-05-25`, current: y === 2026, coverage: l.kapsamPlayers ? kapsam : kapsamYok })) })));
      }
      case 'teams': {
        const lig = dunya.ligler.find((l) => l.id === Number(q.league));
        if (!lig) return ok([]);
        return ok(lig.takimlar.map((t) => ({ team: { id: t, name: dunya.takimlar.get(t)!.ad, country: lig.ulke, national: lig.ulusal === true }, venue: { city: dunya.takimlar.get(t)!.sehir } })));
      }
      case 'players/squads': return ok([{ team: { id: Number(q.team), name: dunya.takimlar.get(Number(q.team))?.ad ?? 'x' }, players: Array.from({ length: 5 }, (_, i) => ({ id: Number(q.team) * 100 + i + 1, name: `K. Soyad${q.team}x${i + 1}`, age: 22 + i, number: i + 1, position: i === 0 ? 'Goalkeeper' : 'Midfielder' })) }]);
      case 'players': {
        const sayfa = Number(q.page ?? 1);
        let hepsi: ReturnType<typeof oyuncular> = [];
        if (q.team !== undefined) hepsi = oyuncular(Number(q.team), sezon, null);
        else if (q.league !== undefined) {
          const lig = dunya.ligler.find((l) => l.id === Number(q.league));
          for (const t of lig?.takimlar ?? []) hepsi = hepsi.concat(oyuncular(t, sezon, lig!.id));
        }
        const toplam = Math.max(1, Math.ceil(hepsi.length / 20));
        return ok(hepsi.slice((sayfa - 1) * 20, sayfa * 20), { current: sayfa, total: toplam });
      }
      case 'teams/statistics': return ok({ league: { id: Number(q.league) }, team: { id: Number(q.team) }, form: 'WDL' });
      case 'coachs': return ok([{ id: Number(q.team) * 7, name: 'Teknik Sahte', team: { id: Number(q.team) } }]);
      case 'transfers': return ok([{ player: { id: Number(q.team) * 100 + 1 }, transfers: [{ date: '2025-07-01', type: '€ 2.5M', teams: { in: { name: 'A' }, out: { name: 'B' } } }] }]);
      case 'injuries': return ok([{ player: { id: Number(q.team ?? q.league) * 1000 + 11, name: 'Sakat' }, fixture: { id: 9000 + sezon }, league: { season: sezon } }]);
      default: return yaz(404, { errors: { endpoint: 'yok' } });
    }
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const port = (srv.address() as AddressInfo).port;
  return { adres: `http://127.0.0.1:${port}/`, istekler, basliklar, eszamanliMaks: () => maks, ayar, dunya, sifirla: () => { sayi = 0; }, kapat: () => new Promise<void>((r) => { srv.closeAllConnections?.(); srv.close(() => r()); }) };
}
