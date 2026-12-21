/**
 * Kulüp kimlik tablosu senaryo dünyası: 306 kulüp (6 büyük ülke × 2 kademe × 18 + 27 havuz ülkesi / 90 kulüp), yükselen/düşen takımlar,
 * ağır benzetilmiş adlar, aynı şehirdeki ikiz kulüpler, yedek (B) ve kadın takımları, API karşılığı olmayan kulüpler.
 * Hiçbir ad gerçek değildir (hece üreticisi); ağa çıkılmaz: `fetchImpl` yerel bir sahte işlevdir. Gerçek veride ne olacağını ÖLÇMEZ.
 */

export interface KTakim { id: number; ad: string; ulke: string; sehir: string; kurulus: number; oyuncu: { id: number; ad: string; yas: number }[] }
export interface KKulup { name: string; city: string; rep: number; founded?: number; players: { key: string; first: string; last: string; born: number; bd: string; line: string }[] }

function rng(tohum: number) {
  let a = tohum >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const HECE = ['ka', 'ro', 'mi', 'te', 'la', 'vo', 'ne', 'su', 'di', 'pa', 'zu', 'he', 'bo', 'fi', 'ga', 'ju', 'ki', 'lo', 'mu', 'na', 'ox', 'pi', 'qa', 'ru', 'sa', 'ti', 'ul', 'ver', 'wa', 'xe', 'yo', 'zan'];
const SON = ['Atlet', 'Birlik', 'Gucu', 'Yildiz', 'Kale', 'Tepe', 'Vadi', 'Deniz', 'Orman', 'Bahar', 'Spor', 'United', 'Kartal', 'Liman'];
const unlu = 'aeiou';

export function kimlikDunyaKur() {
  const r = rng(20260701);
  const kullanilan = new Set<string>();
  const sozcuk = (en = 2) => { for (;;) { let s = ''; const n = en + Math.floor(r() * 2); for (let i = 0; i < n; i++) s += HECE[Math.floor(r() * HECE.length)]!; s = s[0]!.toUpperCase() + s.slice(1); if (!kullanilan.has(s)) { kullanilan.add(s); return s; } } };
  const takimlar = new Map<number, KTakim>();
  const ulkeTakim = new Map<string, number[]>(); // ülke adı → bütün takım kimlikleri (country listesi)
  const ligler = new Map<number, { id: number; ad: string; ulke: string; kod: string; kademe: number; sezonlar: Record<number, number[]> }>();

  const oyuncular = (id: number) => Array.from({ length: 20 }, (_, i) => ({ id: id * 100 + i + 1, ad: `${String.fromCharCode(65 + Math.floor(r() * 26))}. ${sozcuk(3)}${sozcuk(2).toLowerCase()}`, yas: 19 + Math.floor(r() * 16) }));
  const takimYap = (ulke: string, ad: string, sehir: string, id: number) => {
    const t: KTakim = { id, ad, ulke, sehir, kurulus: 1890 + Math.floor(r() * 100), oyuncu: oyuncular(id) };
    takimlar.set(id, t);
    if (!ulkeTakim.has(ulke)) ulkeTakim.set(ulke, []);
    ulkeTakim.get(ulke)!.push(id);
    return t;
  };

  const BUYUK = [['TUR', 'Turkey'], ['ENG', 'England'], ['ESP', 'Spain'], ['GER', 'Germany'], ['ITA', 'Italy'], ['FRA', 'France']] as const;
  const HAVUZ = ['BRA:Brazil', 'ARG:Argentina', 'NED:Netherlands', 'POR:Portugal', 'SEN:Senegal', 'BEL:Belgium', 'DEN:Denmark', 'CRO:Croatia', 'MAR:Morocco', 'SUI:Switzerland', 'CIV:Ivory-Coast', 'SWE:Sweden', 'NGA:Nigeria', 'USA:USA', 'GHA:Ghana', 'NOR:Norway', 'SCO:Scotland', 'AUT:Austria', 'POL:Poland', 'JPN:Japan', 'SRB:Serbia', 'MLI:Mali', 'IRL:Ireland', 'CMR:Cameroon', 'ALB:Albania', 'ALG:Algeria', 'URU:Uruguay'].map((x) => x.split(':') as [string, string]);

  const dogru = new Map<string, number | null>(); // paket kulüp anahtarı → gerçek API takımı (null: karşılığı yok)
  const kategori = new Map<string, string>(); // anahtar → senaryo sınıfı
  const nations: { code: string; name: string; wealth: number; leagues: { tier: number; name: string; clubs: KKulup[] }[] }[] = [];

  const benzet = (ad: string, k: number) => {
    const h = ad.split('');
    const yer = h.map((c, i) => [c, i] as const).filter(([c, i]) => /[a-z]/i.test(c) && i > 0).map(([, i]) => i);
    const sec = new Set<number>();
    while (sec.size < Math.min(k, yer.length)) sec.add(yer[Math.floor(r() * yer.length)]!);
    for (const i of sec) { const c = h[i]!; const k2 = c.toLowerCase(); const aday = unlu.includes(k2) ? unlu.replace(k2, '') : 'bcdfgklmnprstvz'.replace(k2, ''); const y = aday[Math.floor(r() * aday.length)]!; h[i] = c === c.toUpperCase() ? y.toUpperCase() : y; }
    return h.join('');
  };
  const benzetSoyad = (s: string) => benzet(s, 1);

  const kulupYap = (t: KTakim, ad: string, rep: number, oyuncuSayisi = 14, kurulusVer = false): KKulup => ({
    name: ad, city: t.sehir, rep, ...(kurulusVer ? { founded: t.kurulus } : {}),
    players: t.oyuncu.slice(0, oyuncuSayisi).map((p, i) => ({ key: `p${t.id}-${i}`, first: 'Ad', last: benzetSoyad(p.ad.replace(/^[A-Z]\. /, '')), born: 2026 - p.yas, bd: '03-04', line: 'M' })),
  });

  BUYUK.forEach(([kod, ulke], ci) => {
    const taban = 100000 * (ci + 1);
    const tk: KTakim[] = [];
    const sehirler: string[] = [];
    for (let k = 0; k < 54; k++) {
      const ikizli = k % 2 === 1 && k < 12 && k >= 5; // (5,6),(7,8),(9,10),(11,12): bir önceki takımla aynı ilk sözcük ve şehir
      const onceki = tk[k - 1];
      const w1 = ikizli && onceki ? onceki.ad.split(' ')[0]! : sozcuk(2);
      const son = SON[(k * 3 + ci) % SON.length]!;
      const ad = ikizli && onceki ? `${w1} ${SON[(k * 3 + ci + 5) % SON.length]!}` : `${w1} ${son}`;
      const sehir = ikizli && onceki ? onceki.sehir : `${sozcuk(2)}`;
      sehirler.push(sehir);
      tk.push(takimYap(ulke, ad, sehir, taban + k));
    }
    // yedek (B) ve kadın takımları
    const yedekler: number[] = [];
    for (const k of [2, 5, 9, 20, 24]) { const b = takimYap(ulke, `${tk[k]!.ad} B`, tk[k]!.sehir, taban + 60 + k); yedekler.push(b.id); }
    for (const k of [1, 3, 7]) takimYap(ulke, `${tk[k]!.ad} Women`, tk[k]!.sehir, taban + 80 + k);
    const ids = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => taban + a + i);
    const u1 = taban / 100 + 1; const u2 = u1 + 1; const u3 = u1 + 2;
    const sez25 = { 1: ids(0, 17), 2: ids(18, 35), 3: [...ids(36, 53), ...yedekler] };
    const sez26 = { 1: [...ids(0, 15), ...ids(18, 19)], 2: [...ids(16, 17), ...ids(20, 33), ...ids(36, 37)], 3: [...ids(34, 35), ...ids(38, 53), ...yedekler] };
    const sez24 = { 1: [...ids(0, 15), ...ids(18, 19)], 2: [...ids(16, 17), ...ids(20, 35)], 3: sez25[3] };
    const lg = (id: number, ad: string, kademe: 1 | 2 | 3) => ligler.set(id, { id, ad, ulke, kod, kademe, sezonlar: { 2023: sez25[kademe], 2024: sez24[kademe], 2025: sez25[kademe], 2026: sez26[kademe] } });
    lg(u1 * 10, `${ulke} Ust Ligi`, 1); lg(u2 * 10, `${ulke} Ikinci Ligi`, 2); lg(u3 * 10, `${ulke} Ucuncu Ligi`, 3);

    // paket kulüpleri: 2026/27 = sez26 yapısı (yükselen/düşen dahil)
    const paket1 = sez26[1]; const paket2 = sez26[2].slice(0, 18);
    const yap = (liste: number[], kademe: number, anahtarKod: string) => liste.map((id, i) => {
      const t = takimlar.get(id)!;
      const sinif = i % 9; // 0,1: ağır benzetme; 2: yalnız ilk sözcük; 3: karşılığı yok; 4-8: hafif (1-2 harf)
      let ad: string;
      let gercek: number | null = id;
      let sn = 'hafif';
      if (sinif === 3 && i % 2 === 1) { ad = `${sozcuk(2)} ${SON[(i + 2) % SON.length]!}`; gercek = null; sn = 'karsiliksiz'; }
      else if (sinif <= 1) { ad = benzet(t.ad, 5); sn = 'agir'; }
      else if (sinif === 2) { ad = benzet(t.ad.split(' ')[0]!, 1); sn = 'kisa'; }
      else ad = benzet(t.ad, i % 2 === 0 ? 1 : 2);
      const kulup = kulupYap(t, ad, 9000 - i * 90, sinif === 4 && i % 3 === 0 ? 5 : 14);
      if (sinif === 4 && i % 3 === 0) sn += '+az-oyuncu';
      if (gercek === null) { kulup.city = `${sozcuk(2)}`; kulup.players = kulup.players.map((p, j) => ({ ...p, last: `${sozcuk(3)}${sozcuk(2).toLowerCase()}`, key: `x${id}-${j}` })); }
      dogru.set(`${anahtarKod}|${kademe}|${ad}`, gercek);
      kategori.set(`${anahtarKod}|${kademe}|${ad}`, sn + (id - taban >= 16 && id - taban <= 19 ? '+yukselen/dusen' : id - taban >= 36 && id - taban <= 37 ? '+yukselen/dusen' : ''));
      return kulup;
    });
    nations.push({ code: kod, name: ulke, wealth: 1, leagues: [{ tier: 1, name: `${ulke} 1`, clubs: yap(paket1, 1, kod) }, { tier: 2, name: `${ulke} 2`, clubs: yap(paket2, 2, kod) }] });
  });

  HAVUZ.forEach(([kod, ulke], hi) => {
    const taban = 100000 * (20 + hi);
    const tk: KTakim[] = [];
    for (let k = 0; k < 24; k++) tk.push(takimYap(ulke, `${sozcuk(2)} ${SON[(k * 5 + hi) % SON.length]!}`, sozcuk(2), taban + k));
    const ids = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => taban + a + i);
    const u1 = 5000 + hi * 10;
    const s = { 1: ids(0, 11), 2: ids(12, 23) };
    const s26 = { 1: [...ids(0, 10), taban + 12], 2: [taban + 11, ...ids(13, 23)] };
    ligler.set(u1, { id: u1, ad: `${ulke} Ust Ligi`, ulke, kod, kademe: 1, sezonlar: { 2023: s[1], 2024: s[1], 2025: s[1], 2026: s26[1] } });
    ligler.set(u1 + 1, { id: u1 + 1, ad: `${ulke} Ikinci Ligi`, ulke, kod, kademe: 2, sezonlar: { 2023: s[2], 2024: s[2], 2025: s[2], 2026: s26[2] } });
    const sayi = hi < 9 ? 4 : 3;
    // 3-4 kulüp: ilk ikisi üst ligden (2025'te de), kalanlar: biri 2025'te 2. ligde olan ama 2026'da yükselen (taban+12), diğeri 2. ligden
    const secim = [0, 3, 12, 14].slice(0, sayi);
    const kulupler = secim.map((k, i) => {
      const t = tk[k]!;
      const agir = i === 1 && hi % 3 === 0;
      const ad = agir ? benzet(t.ad, 4) : benzet(t.ad, 1 + (i % 2));
      dogru.set(`${kod}|0|${ad}`, t.id);
      kategori.set(`${kod}|0|${ad}`, `havuz${k >= 12 ? '+ikinci-lig' : ''}${agir ? '+agir' : ''}`);
      return kulupYap(t, ad, 7000 - i * 100);
    });
    nations.push({ code: kod, name: ulke, wealth: 1, leagues: [{ tier: 0, name: `${ulke} havuz`, clubs: kulupler }] });
  });

  // UEFA benzeri üç yarışma (ülke "World")
  const ustler = [...ligler.values()].filter((l) => l.kademe === 1 && BUYUK.some(([, u]) => u === l.ulke));
  const parca = (a: number, b: number) => ustler.flatMap((l) => l.sezonlar[2025]!.slice(a, b));
  const kupalar = [{ id: 2, ad: 'Avrupa Kupasi Bir', takim: parca(0, 2) }, { id: 3, ad: 'Avrupa Kupasi Iki', takim: parca(2, 4) }, { id: 848, ad: 'Avrupa Kupasi Uc', takim: parca(4, 6) }];

  const dok = { format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, attrKeys: [], gameMatched: 0, total: 0, nations };
  const kapsam = { standings: true, players: true, top_scorers: true, injuries: true, fixtures: { events: true, lineups: true, statistics_fixtures: true, statistics_players: true } };
  const istekler: string[] = [];
  let sayi = 0;

  const takimGovde = (id: number, venue = true) => { const t = takimlar.get(id)!; return { team: { id, name: t.ad, code: null, country: t.ulke, founded: t.kurulus, national: false }, venue: venue ? { city: t.sehir } : {} }; };
  const yanit = (ep: string, q: Record<string, string>): unknown => {
    if (ep === 'status') return { account: { firstname: 'Sahte', lastname: 'Kisi', email: 'sahte.kisi@ornek.invalid' }, subscription: { plan: 'Pro', end: '2027-01-01', active: true }, requests: { current: sayi, limit_day: 7500 } };
    if (ep === 'leagues') {
      if (q.country === 'World') return kupalar.map((k) => ({ league: { id: k.id, name: k.ad, type: 'Cup' }, country: { name: 'World' }, seasons: [2023, 2024, 2025, 2026].map((y) => ({ year: y, start: `${y}-08-10`, end: `${y + 1}-05-25`, current: y === 2026, coverage: kapsam })) }));
      return [...ligler.values()].filter((l) => l.ulke === q.country).map((l) => ({ league: { id: l.id, name: l.ad, type: 'League' }, country: { name: l.ulke }, seasons: [2023, 2024, 2025, 2026].map((y) => ({ year: y, start: `${y}-08-10`, end: `${y + 1}-05-25`, current: y === 2026, coverage: kapsam })) }));
    }
    if (ep === 'teams') {
      if (q.country !== undefined) return (ulkeTakim.get(q.country.replace(/-/g, ' ')) ?? ulkeTakim.get(q.country) ?? []).map((id) => takimGovde(id));
      const kupa = kupalar.find((k) => k.id === Number(q.league));
      if (kupa) return kupa.takim.map((id) => takimGovde(id));
      const l = ligler.get(Number(q.league));
      return (l?.sezonlar[Number(q.season)] ?? []).map((id) => takimGovde(id));
    }
    if (ep === 'players/squads') { const t = takimlar.get(Number(q.team)); return t ? [{ team: { id: t.id, name: t.ad }, players: t.oyuncu.map((p, i) => ({ id: p.id, name: p.ad, age: p.yas, number: i + 1, position: 'Midfielder' })) }] : []; }
    return [];
  };

  const fetchImpl = async (url: URL | string) => {
    sayi += 1;
    const u = new URL(String(url));
    const ep = u.pathname.replace(/^\//, '');
    const q = Object.fromEntries(u.searchParams.entries());
    istekler.push(`${ep}?${Object.keys(q).sort().map((k) => `${k}=${q[k]}`).join('&')}`);
    const response = yanit(ep, q);
    const govde = { get: ep, parameters: q, errors: [], results: Array.isArray(response) ? response.length : 1, paging: { current: 1, total: 1 }, response };
    const basliklar: Record<string, string> = { 'x-ratelimit-requests-limit': '7500', 'x-ratelimit-requests-remaining': String(7500 - sayi), 'x-ratelimit-limit': '300', 'x-ratelimit-remaining': '299' };
    return { status: 200, headers: { get: (k: string) => basliklar[k.toLowerCase()] ?? null }, json: async () => govde };
  };

  return { dok, dogru, kategori, fetchImpl, istekler, takimlar, ligler, sayiSifirla: () => { istekler.length = 0; }, benzet, kulupYap };
}
