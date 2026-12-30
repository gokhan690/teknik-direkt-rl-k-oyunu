/**
 * İsim defteri (V4.1 / MOTOR-İSİM): doğrulanmış yerel isim paketini (`namePack.ts`) açık bir oyuna GÖSTERİM katmanı olarak uygular.
 *
 * İlke: oyun durumu her zaman kurgusal adları taşır; kayıt dosyası, durum özeti, RNG ve sonuçlar paketten etkilenmez.
 * Görünüm sorguları `withDisplay` içinde çalışır: sorgu süresince (eşzamanlı) oyuncu/kulüp/lig/hoca ad alanları ve durumda
 * "pişmiş" metin taşıyan kayıtlar (gelen kutusu/haber parametreleri, transfer geçmişi, ödüller, rekorlar, kariyer satırları)
 * geçici olarak gerçek adlarla değiştirilir ve `finally` ile HER ZAMAN geri yazılır. Böylece bütün görünümler (kadro, transfer,
 * maç anlatımı, haberler, istatistik...) tek noktadan, aynı adı görür; komutlar ve kayıt hiçbir zaman gerçek ad görmez.
 *
 * Eşleştirme asla tahmin etmez: oyuncu `playerKey(paket kimliği)`, kulüp `clubKey(ülke, paket kulüp adı)`, lig `ÜLKE|kademe`.
 * Tohumdan üretilen varlıklar (altyapı, üretilen serbestler, sonradan gelen hocalar) anahtarsızdır, kurgusal kalır. Pişmiş metin
 * yalnız tek bir varlığa ait olduğu kanıtlanırsa (kimlik ya da dünyada TEK olan ad) çevrilir; belirsizse kurgusal kalır.
 *
 * Başarım: anahtarlar varlık başına bir kez hesaplanır ve önbelleğe yazılır (`WeakMap<GameState, Index>`); dünya imzası
 * (oyuncu/kulüp/lig sayıları) değişmedikçe sorgu başına yalnız eşlenmiş varlıkların alanları atanır.
 */

import { clubKey, playerKey } from '../datapack/localCalibration';
import { packKeys, type DataPack } from '../datapack/schema';
import type { Club, Competition, GameState, InboxRef, Manager, Player } from '../model/state';
import { personFull, type NameClub, type NameComp, type NamePack, type NamePerson } from './namePack';
import { enterDisplay, leaveDisplay } from './active';

const MAX_LIST_PARTS = 8;

/** Gazeteci adı taşıyan parametre/alan anahtarları: pakette karşılığı yoktur, oyuncu adıyla çakışsa da çevrilmez. */
const NOT_A_NAME_PARAM: ReadonlySet<string> = new Set(['journalist', 'flips']);

/** Gerçek ad paketinin kapsadığı kupa türleri: 0 ulusal, 1 süper, 5 yükselme play-off'u, 6 şampiyonluk play-off'u (ülkeli); 2-4 ve 7-9 kıta (ülkesiz). */
const NATIONAL_CUPS: readonly number[] = [0, 1, 5, 6];
const CONTINENTAL_CUPS: readonly number[] = [2, 3, 4, 7, 8, 9];

export interface MatchCount {
  /** Paketten tanınan (gerçek adı olan) kayıt sayısı, bu dünyada bulunanlar arasından. */
  matched: number;
  /** Bu dünyada pakete bağlı (kurgusal adı paketten gelen) kayıt sayısı. */
  present: number;
}

export interface WorldMatch {
  players: MatchCount;
  clubs: MatchCount;
  coaches: MatchCount;
  leagues: MatchCount;
  stadiums: MatchCount;
}

interface PlayerRow {
  p: Player;
  fictional: string;
  realFirst: string;
  realLast: string;
  real: string;
  tam?: string;
}

interface ClubRow {
  c: Club;
  real: NameClub;
}

interface CompRow {
  c: Competition;
  real: NameComp;
}

interface Index {
  sig: string;
  players: PlayerRow[];
  byPlayer: Map<number, PlayerRow>;
  clubs: ClubRow[];
  byClub: Map<number, ClubRow>;
  comps: CompRow[];
  /** Kurgusal metin → gerçek metin; null = belirsiz ya da eşlenmemiş varlıkla çakışıyor (çevrilmez). */
  reverse: Map<string, string | null>;
  /** Sorgudan sorguya taşınan hoca eşleşmeleri (menajer kimliği → gerçek ad). */
  coaches: Map<number, NamePerson>;
  /** Eşlenemeyen anahtarların önbelleği (paket oyuncusu ama paketle eşleşmeyen: null). */
  playerCache: Map<number, NamePerson | null>;
  clubCache: Map<number, NameClub | null>;
  clubKeys: Map<number, string>;
  presentPlayers: number;
  presentClubs: number;
  presentComps: number;
}

class Recorder {
  private objs: object[] = [];
  private keys: string[] = [];
  private olds: unknown[] = [];

  set(obj: object, key: string, value: unknown): void {
    const target = obj as Record<string, unknown>;
    if (target[key] === value) return;
    this.objs.push(obj);
    this.keys.push(key);
    this.olds.push(target[key]);
    target[key] = value;
  }

  restore(): void {
    for (let i = this.objs.length - 1; i >= 0; i--) (this.objs[i] as Record<string, unknown>)[this.keys[i]!] = this.olds[i];
    this.objs = [];
    this.keys = [];
    this.olds = [];
  }
}

/**
 * Adı olan bütün oyuncular: A takım ve serbestler (`state.players`) ile her kulübün U19 ve rezerv listeleri. Kimlikler üçünde
 * ortak sayaçtan verilir (bir oyuncu tek listede bulunur); sıra deterministiktir (önce `players`, sonra kulüp sırasıyla U19, rezerv).
 */
function* everyPlayer(state: GameState): Generator<Player> {
  yield* state.players;
  for (const club of state.clubs) {
    yield* club.u19;
    yield* club.reserve;
  }
}

function worldSize(state: GameState): number {
  let n = 0;
  for (const club of state.clubs) n += club.u19.length + club.reserve.length;
  return n;
}

/** Gerçek addan 3 harfli kod türetir (harf dışı atılır: "1907 Kulüp" → KUL); 3 harf çıkmazsa verilen yedek. "i" yalnız Türk kulübünde "İ" olur. */
function derivedCode(name: string, fallback: string, turkish: boolean): string {
  const letters = name.replace(/[^\p{L}]/gu, '');
  if ([...letters].length < 3) return fallback;
  const head = [...letters].slice(0, 3).join('');
  return turkish ? head.toLocaleUpperCase('tr') : head.toUpperCase();
}

function add(map: Map<string, string | null>, key: string, real: string | null): void {
  map.set(key, map.has(key) ? null : real);
}

export class NameBook {
  readonly pack: NamePack;
  private readonly base: DataPack;
  private readonly teams = new Set<string>();
  private readonly leagueNames = new Map<string, string>();
  private readonly nationName = new Map<string, string>();
  private readonly slotClubs = new Map<string, string | null>();
  private readonly indexes = new WeakMap<GameState, Index>();
  private departedCache: Map<string, string | null> | undefined;
  private readonly players: Map<string, NamePerson>;
  private readonly clubs: Map<string, NameClub>;
  private readonly coachTable: Map<string, NamePerson>;
  private readonly comps: Map<string, NameComp>;

  constructor(pack: NamePack, base: DataPack) {
    this.pack = pack;
    this.base = base;
    this.players = new Map(Object.entries(pack.oyuncular));
    this.clubs = new Map(Object.entries(pack.kulupler));
    this.coachTable = new Map(Object.entries(pack.hocalar));
    this.comps = new Map(Object.entries(pack.ligler));
    for (const nation of base.nations) {
      this.nationName.set(nation.code, nation.name);
      nation.leagues.forEach((league, i) => {
        this.leagueNames.set(`${nation.code}|${i + 1}`, league.name);
        for (const team of league.teams ?? []) this.addTeam(nation.code, team.name);
      });
      if (nation.leagues.length === 0 && nation.light) {
        this.leagueNames.set(`${nation.code}|0`, nation.light.name);
        for (const team of nation.light.teams) this.addTeam(nation.code, team.name);
      }
    }
  }

  private addTeam(code: string, name: string): void {
    this.teams.add(`${code}|${name}`);
    const real = this.clubs.get(clubKey(code, name));
    add(this.slotClubs, name, real ? real.ad : null);
  }

  /** Dünyadan bağımsız kupa adları: `tür|ülke adı` (kıta kupalarında ülke adı boş) → gerçek ad. Arayüz çeviri öncesi buna bakar. */
  cupNames(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const kind of NATIONAL_CUPS) {
      for (const nation of this.base.nations) {
        const real = this.pack.kupalar[`${kind}|${nation.code}`];
        if (real) out[`${kind}|${nation.name}`] = real.ad;
      }
    }
    for (const kind of CONTINENTAL_CUPS) {
      const real = this.pack.kupalar[`${kind}|-`];
      if (real) out[`${kind}|`] = real.ad;
    }
    return out;
  }

  /** Kayıt yuvasında saklı kulüp adı (kurgusal) → görüntülenecek ad. Pakette tek bir kulübe ait değilse ya da eşleşmezse aynı ad. */
  slotClub(name: string): string {
    return this.slotClubs.get(name) ?? name;
  }

  /** Yeni oyun kulüp listesi (`previewClubs`): yerleşik paket sırasıyla kulüp ve lig adları gerçek adla değişir. */
  clubChoices<T extends { name: string; compName: string; tier: number; nationCode: string }>(list: readonly T[]): T[] {
    return list.map((row) => {
      const real = this.clubs.get(clubKey(row.nationCode, row.name));
      const leagueKey = this.leagueKeyFor(row.nationCode, row.tier);
      const leagueReal = this.comps.get(leagueKey);
      const known = this.teams.has(`${row.nationCode}|${row.name}`) && this.leagueNames.get(leagueKey) === row.compName;
      return { ...row, name: known && real ? real.ad : row.name, compName: known && leagueReal ? leagueReal.ad : row.compName };
    });
  }

  /** Lig anahtarı: hafif kıta ülkesinin tek ligi (kademe 1) pakette kademe 0 olarak anılır. */
  private leagueKeyFor(code: string, tier: number): string {
    return this.leagueNames.has(`${code}|${tier}`) || tier !== 1 || !this.leagueNames.has(`${code}|0`) ? `${code}|${tier}` : `${code}|0`;
  }

  /** Bu oyunda gösterim uygulanabilir mi: yalnız yerleşik paketle başlamış kariyerler (özel paket adları paketle eşleşmez). */
  applies(state: GameState): boolean {
    return state.pack === null;
  }

  /** Paketten tanınan ve dünyada bulunan kayıt sayıları (ayarlar ekranı). */
  worldMatch(state: GameState): WorldMatch {
    const empty = (): MatchCount => ({ matched: 0, present: 0 });
    const out: WorldMatch = { players: empty(), clubs: empty(), coaches: empty(), leagues: empty(), stadiums: empty() };
    if (!this.applies(state)) return out;
    const idx = this.index(state);
    out.players = { matched: idx.players.length, present: idx.presentPlayers };
    out.clubs = { matched: idx.clubs.length, present: idx.presentClubs };
    out.leagues = { matched: idx.comps.length, present: idx.presentComps };
    out.stadiums = { matched: idx.clubs.filter((r) => r.real.stadyum !== undefined).length, present: idx.presentClubs };
    const coaches = this.coachRows(state, idx);
    let present = 0;
    for (const m of state.managers) if (m.clubId !== null && m.since === state.meta.startDay) present++;
    out.coaches = { matched: coaches.length, present };
    return out;
  }

  private clubKeyOf(state: GameState, idx: Index, club: Club): string {
    let key = idx.clubKeys.get(club.id);
    if (key === undefined) {
      key = clubKey(state.nations[club.nation]?.code ?? '', club.name);
      idx.clubKeys.set(club.id, key);
    }
    return key;
  }


  /**
   * `from`un yerine geçen dünyaya (önden hazırlanmış kopya) eşleşmeleri taşır: kimlikler aynıdır. Kulüp değiştirmiş ama bir kez eşleşmiş hocanın
   * gerçek adı böyle korunur; oyuncular da yeniden aranmaz.
   */
  carry(from: GameState, to: GameState): void {
    const idx = this.indexes.get(from);
    if (idx) this.indexes.set(to, { ...idx, sig: '' });
  }

  private index(state: GameState): Index {
    const sig = `${state.players.length}|${worldSize(state)}|${state.nextPlayerId}|${state.clubs.length}|${state.comps.length}`;
    let idx = this.indexes.get(state);
    if (idx && idx.sig === sig) return idx;
    if (!idx) {
      idx = {
        sig, players: [], byPlayer: new Map(), clubs: [], byClub: new Map(), comps: [], reverse: new Map(), coaches: new Map(),
        playerCache: new Map(), clubCache: new Map(), clubKeys: new Map(), presentPlayers: 0, presentClubs: 0, presentComps: 0,
      };
      this.indexes.set(state, idx);
    }
    idx.sig = sig;
    idx.players = [];
    idx.byPlayer = new Map();
    idx.clubs = [];
    idx.byClub = new Map();
    idx.comps = [];
    idx.reverse = new Map();
    idx.presentPlayers = 0;
    idx.presentClubs = 0;
    idx.presentComps = 0;

    for (const p of everyPlayer(state)) {
      const fictional = `${p.first} ${p.last}`;
      let real: NamePerson | null | undefined = idx.playerCache.get(p.id);
      if (real === undefined) {
        const key = p.data?.key;
        real = key ? (this.players.get(playerKey(key)) ?? null) : null;
        idx.playerCache.set(p.id, real);
      }
      if (p.data?.key) idx.presentPlayers++;
      if (real) {
        const row: PlayerRow = { p, fictional, realFirst: real.ad, realLast: real.soyad, real: personFull(real) };
        if (real.tam !== undefined) row.tam = real.tam;
        idx.players.push(row);
        idx.byPlayer.set(p.id, row);
        add(idx.reverse, fictional, row.real);
      } else {
        add(idx.reverse, fictional, null);
      }
    }
    for (const c of state.clubs) {
      const code = state.nations[c.nation]?.code ?? '';
      const inPack = this.teams.has(`${code}|${c.name}`);
      if (inPack) idx.presentClubs++;
      let real: NameClub | null | undefined = idx.clubCache.get(c.id);
      if (real === undefined) {
        real = inPack ? (this.clubs.get(this.clubKeyOf(state, idx, c)) ?? null) : null;
        idx.clubCache.set(c.id, real);
      }
      if (real) {
        const row: ClubRow = { c, real };
        idx.clubs.push(row);
        idx.byClub.set(c.id, row);
        add(idx.reverse, c.name, real.ad);
      } else {
        add(idx.reverse, c.name, null);
      }
    }
    for (const c of state.comps) {
      if (c.kind !== 'league') continue;
      const code = state.nations[c.nation]?.code ?? '';
      const leagueKey = this.leagueKeyFor(code, c.tier);
      const inPack = this.leagueNames.get(leagueKey) === c.name;
      if (inPack) idx.presentComps++;
      const real = inPack ? this.comps.get(leagueKey) : undefined;
      if (real) {
        idx.comps.push({ c, real });
        add(idx.reverse, c.name, real.ad);
      } else {
        add(idx.reverse, c.name, null);
      }
    }
    return idx;
  }

  /** Başlangıç kulübünde görevini sürdüren menajerler (ve bir kez eşleşmiş olanlar): menajer → gerçek ad. */
  private coachRows(state: GameState, idx: Index): { m: Manager; real: NamePerson }[] {
    const out: { m: Manager; real: NamePerson }[] = [];
    for (const m of state.managers) {
      let real = idx.coaches.get(m.id);
      if (m.clubId !== null && m.since === state.meta.startDay) {
        const club = state.clubs[m.clubId];
        if (club && club.nation === m.nation && club.manager === m.id) {
          const code = state.nations[club.nation]?.code ?? '';
          if (this.teams.has(`${code}|${club.name}`)) {
            const found = this.coachTable.get(this.clubKeyOf(state, idx, club));
            if (found) {
              real = found;
              idx.coaches.set(m.id, found);
            }
          }
        }
      }
      if (real) out.push({ m, real });
    }
    return out;
  }

  /**
   * `run`ı gerçek adlar geçici olarak uygulanmış durumda çalıştırır ve (hata olsa da) her şeyi geri yazar.
   * `run` OYUN DURUMUNU DEĞİŞTİRMEMELİDİR (yalnız görünüm sorguları); yoksa gerçek ad kalıcı olurdu.
   */
  withDisplay<T>(state: GameState, run: () => T): T {
    const close = this.openDisplay(state);
    try {
      return run();
    } finally {
      close();
    }
  }

  /**
   * Gerçek adları duruma uygular ve hepsini geri yazan işlevi döndürür. Arka arkaya gelen sorgular adları bir kez uygulasın diye Worker
   * gösterimi açık tutabilir; durum DEĞİŞMEDEN, KOPYALANMADAN ya da KAYDEDİLMEDEN önce kapatmak zorundadır.
   */
  openDisplay(state: GameState): () => void {
    if (!this.applies(state)) return () => undefined;
    const idx = this.index(state);
    const rec = new Recorder();
    let open = true;
    const close = (): void => {
      if (!open) return;
      open = false;
      leaveDisplay();
      rec.restore();
    };
    try {
      this.apply(state, idx, rec);
    } catch (error) {
      close();
      throw error;
    }
    return close;
  }

  private apply(state: GameState, idx: Index, rec: Recorder): void {
    // Hoca eşleşmesi kulüp adına bakar: hiçbir ad değişmeden ÖNCE hesaplanır.
    const coachRows = this.coachRows(state, idx);
    const orig = new Map<number, string>();
    const ground = new Map<number, string>();
    const playerFull = new Map<number, string>();
    const managerFull = new Map<number, string>();
    const alias = new Map<number, readonly string[]>();
    for (const row of idx.players) {
      rec.set(row.p, 'first', row.realFirst);
      rec.set(row.p, 'last', row.realLast);
      alias.set(row.p.id, row.tam === undefined ? [row.fictional] : [row.fictional, row.tam]);
      if (row.tam !== undefined) playerFull.set(row.p.id, row.tam);
    }
    for (const row of idx.clubs) {
      orig.set(row.c.id, row.c.name);
      rec.set(row.c, 'name', row.real.ad);
      // Kısa ad / kod pakette yoksa kurgusal olan KALMAZ: kısa ad gerçek adın kendisi, kod gerçek adın ilk üç harfidir (türetme).
      rec.set(row.c, 'short', row.real.kisa ?? row.real.ad);
      rec.set(row.c, 'code', row.real.kod ?? derivedCode(row.real.ad, row.c.code, state.nations[row.c.nation]?.code === 'TUR'));
      if (row.real.stadyum !== undefined) ground.set(row.c.id, row.real.stadyum);
    }
    for (const row of idx.comps) {
      rec.set(row.c, 'name', row.real.ad);
      rec.set(row.c, 'short', row.real.kisa ?? row.real.ad);
    }
    // Hocalar: tohumdan üretilen menajerlerden yalnız başlangıç kulübünde görevini sürdürenler (ya da bir kez eşleşmiş olanlar).
    const mgr = new Map<string, string | null>();
    for (const { m, real } of coachRows) {
      add(mgr, `${m.first} ${m.last}`, personFull(real));
      rec.set(m, 'first', real.ad);
      rec.set(m, 'last', real.soyad);
      if (real.tam !== undefined) managerFull.set(m.id, real.tam);
    }
    const mapText = this.textMapper(state, idx, mgr);
    const owner = this.ownerReverse();
    // Kiralık oyuncunun dünyada olmayan sahibi (paketteki kulüp adı).
    for (const p of state.players) {
      if (p.loan?.owner) {
        const real = owner.get(p.loan.owner);
        if (real) rec.set(p.loan, 'owner', real);
      }
    }
    const clubText = (name: string): string | null => owner.get(name) ?? (idx.reverse.has(name) ? idx.reverse.get(name) ?? null : null);
    enterDisplay({ orig, ground, playerFull, managerFull, alias, clubText });

    // Durumda pişmiş metin taşıyan kayıtlar.
    const mapParams = (params: Record<string, string | number>, ref: InboxRef | null): void => {
      // Kimlikle çözüm önce: kayıt bir oyuncuya (ya da teklifin oyuncusuna) bağlıysa, o oyuncunun kurgusal adını taşıyan
      // parametre AYNI adlı başka oyuncularla karışmadan gerçek adına çevrilir (belirsiz ad havuzunda "çevrilmez" olmaz).
      const row = this.refPlayer(state, idx, ref);
      for (const key of Object.keys(params)) {
        const v = params[key];
        if (typeof v !== 'string' || v.length < 3 || NOT_A_NAME_PARAM.has(key)) continue;
        if (row !== undefined && v === row.fictional) {
          rec.set(params, key, row.real);
          continue;
        }
        const real = mapText(v);
        if (real !== null) rec.set(params, key, real);
      }
    };
    for (const item of state.inbox) mapParams(item.params, item.ref);
    for (const item of state.news) mapParams(item.params, item.ref);
    for (const t of state.transfers.history) {
      const row = idx.byPlayer.get(t.player);
      if (row && t.name === row.fictional) rec.set(t, 'name', row.real);
      else {
        const real = mapText(t.name);
        if (real !== null) rec.set(t, 'name', real);
      }
    }
    const award = (a: { player: number; name: string }, target: { name: string } = a): void => {
      const row = idx.byPlayer.get(a.player);
      if (row && a.name === row.fictional) rec.set(target, 'name', row.real);
      else {
        const real = mapText(a.name);
        if (real !== null) rec.set(target, 'name', real);
      }
    };
    // Son maç raporu: oyuncu satırlarının adı maç anında pişirilmiştir (kimlik + ad).
    for (const report of [state.lastMatch, state.intl.report]) {
      if (report) for (const rp of report.players) award({ player: rp.id, name: rp.name }, rp);
    }
    for (const season of state.archive) for (const a of season.awards) award(a);
    for (const a of state.monthAwards) award(a);
    for (const r of state.records) {
      const name = mapText(r.name);
      if (name !== null) rec.set(r, 'name', name);
      const club = mapText(r.club);
      if (club !== null) rec.set(r, 'club', club);
    }
    for (const line of state.user.history) {
      const club = idx.byClub.get(line.club);
      if (club && line.clubName === club.c.name) rec.set(line, 'clubName', club.real.ad);
      else {
        const real = mapText(line.clubName);
        if (real !== null) rec.set(line, 'clubName', real);
      }
      const comp = mapText(line.compName);
      if (comp !== null) rec.set(line, 'compName', comp);
    }
  }

  /** Oyuncuya bağlı kayıt (oyuncu ya da teklif bağı) → oyuncu satırı; yoksa ya da eşlenmemişse undefined. */
  private refPlayer(state: GameState, idx: Index, ref: InboxRef | null): PlayerRow | undefined {
    if (ref === null) return undefined;
    if (ref.t === 'player') return idx.byPlayer.get(ref.id);
    if (ref.t === 'offer') {
      const offer = state.transfers.offers.find((o) => o.id === ref.id);
      return offer === undefined ? undefined : idx.byPlayer.get(offer.player);
    }
    return undefined;
  }

  /**
   * Kurgusal metin → gerçek metin çevirici (pişmiş metin): tam eşleşme ya da ", " ile ayrılmış liste. Çeviri yalnız tek bir
   * eşlenmiş varlığa ait ad için yapılır; belirsiz (iki varlıkta ortak) ya da menajerin kendi adı çevrilmez (null).
   * `mgr`: hoca adı → gerçek ad (hiçbir ad değişmeden ÖNCE kurulur).
   */
  private textMapper(state: GameState, idx: Index, mgr: ReadonlyMap<string, string | null>): (text: string) => string | null {
    const lookup = (text: string): string | null => {
      const a = idx.reverse.get(text);
      const b = mgr.get(text);
      if (b !== undefined) return a === undefined ? b : null;
      if (a !== undefined) return a;
      // Dünyada artık olmayan (emekli) paket oyuncusu: pişmiş metindeki kurgusal ad paketten çözülür.
      return this.departedNames().get(text) ?? null;
    };
    return (text) => {
      if (text === state.meta.managerName) return null;
      const whole = lookup(text);
      if (whole !== null) return whole;
      if (text.includes(', ')) {
        const parts = text.split(', ');
        if (parts.length > MAX_LIST_PARTS) return null;
        let changed = false;
        const out = parts.map((part) => {
          const real = lookup(part);
          if (real === null) return part;
          changed = true;
          return real;
        });
        return changed ? out.join(', ') : null;
      }
      return null;
    };
  }

  /**
   * Paketteki BÜTÜN oyuncuların kurgusal adı → gerçek ad: futbolu bırakıp dünyadan çıkan oyuncunun gelen kutusu, transfer
   * geçmişi ve rekorlardaki pişmiş adı için. Yalnız dünyada bulunmayan adlar için bakılır (dünyadaki adlar `idx.reverse`).
   * Yanlış eşleşmeye karşı: pakette iki oyuncuda ortak olan ad ve ad havuzlarından ÜRETİLEBİLECEK ad (havuzdaki bir ad +
   * havuzdaki bir soyad; emekli üretilmiş bir oyuncu olabilir) çevrilmez.
   */
  private departedNames(): Map<string, string | null> {
    if (this.departedCache) return this.departedCache;
    const firsts = new Set<string>();
    const lasts = new Set<string>();
    for (const nation of this.base.nations) {
      for (const f of nation.firstNames) firsts.add(f);
      for (const l of nation.lastNames) lasts.add(l);
    }
    const generatable = (text: string): boolean => {
      for (let i = text.indexOf(' '); i >= 0; i = text.indexOf(' ', i + 1)) {
        if (firsts.has(text.slice(0, i)) && lasts.has(text.slice(i + 1))) return true;
      }
      return false;
    };
    const out = new Map<string, string | null>();
    for (const [entry, key] of packKeys(this.base)) {
      const fictional = entry.first === '' ? entry.last : `${entry.first} ${entry.last}`;
      const real = this.players.get(playerKey(key));
      add(out, fictional, real && !generatable(fictional) ? personFull(real) : null);
    }
    this.departedCache = out;
    return out;
  }

  private coachNames(state: GameState, idx: Index): Map<string, string | null> {
    const mgr = new Map<string, string | null>();
    for (const { m, real } of this.coachRows(state, idx)) add(mgr, `${m.first} ${m.last}`, personFull(real));
    return mgr;
  }

  /**
   * KOMUT SONUÇLARI için gösterim: komut oyun durumunu değiştirir ve sonucu kurgusal adla üretir (basın toplantısı tepkileri,
   * sözleşme görüşmesinin rakip kulübü...). Sonuç nesnesi kopyalanır ve içindeki adlar çevrilir; ÇAĞRI DURUMA DOKUNMAZ.
   * Oyuncu (`player` + `name`) ve kulüp (`club` + `name`) çiftleri kimlikle çözülür; geri kalan metinler `textMapper` kurallarıyla.
   * Gazeteci/personel adları pakette yoktur, dokunulmaz.
   */
  translate<T>(state: GameState, value: T): T {
    if (!this.applies(state)) return value;
    const idx = this.index(state);
    const mapText = this.textMapper(state, idx, this.coachNames(state, idx));
    const walk = (v: unknown, key: string): unknown => {
      if (typeof v === 'string') return v.length < 3 || NOT_A_NAME_PARAM.has(key) ? v : (mapText(v) ?? v);
      if (Array.isArray(v)) return v.map((x) => walk(x, key));
      if (v === null || typeof v !== 'object') return v;
      const o = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(o)) {
        const x = o[k];
        if (k === 'name' && typeof x === 'string') {
          const prow = typeof o.player === 'number' ? idx.byPlayer.get(o.player) : undefined;
          const crow = typeof o.club === 'number' ? idx.byClub.get(o.club) : undefined;
          if (prow !== undefined && x === prow.fictional) { out[k] = prow.real; continue; }
          if (crow !== undefined && typeof o.player !== 'number' && x === crow.c.name) { out[k] = crow.real.ad; continue; }
        }
        out[k] = walk(x, k);
      }
      return out;
    };
    return walk(value, '') as T;
  }

  private ownerCache: Map<string, string> | null = null;

  /** Dünyada olmayan kiralık sahibi kulüp adı → gerçek ad (yalnız paketteki TEK kulübe ait adlar). */
  private ownerReverse(): Map<string, string> {
    if (this.ownerCache) return this.ownerCache;
    const out = new Map<string, string>();
    for (const [name, real] of this.slotClubs) if (real !== null) out.set(name, real);
    this.ownerCache = out;
    return out;
  }
}
