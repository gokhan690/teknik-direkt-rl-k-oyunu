/**
 * Kayıt formatı: sürümlü zarf + parçalar (chunk).
 *
 * Motor yalnızca durum ↔ zarf dönüşümünü yapar; diske yazma (IndexedDB, gzip) Worker
 * kabuğunun işidir. Durum şekli değiştiğinde SCHEMA_VERSION artırılır ve MIGRATIONS
 * dizisine `vN → vN+1` adımı eklenir. Durum düz veridir; her üst düzey alan bir parçadır.
 */

import { coachStyle, coachTraits } from '../career/coach';
import { identFor, rankShares } from '../transfer/identity';
import { canonicalParse, canonicalStringify, hashHex, plainStringify } from '../core/hash';
import { fromYmd, toYmd, type Day } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { neutraliseSourceList, neutralisePlayers } from './neutralSources';
import { packDataInfo, packRules, packSquadTeams, renamePackSources, type DataPack, type PackRules, type PackSquadPlayer } from '../datapack/schema';
import { createTable } from '../comp/table';
import { annualIncome } from '../finance/income';
import { ownerKind } from '../finance/owner';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { ENGINE_VERSION, type GameState } from '../model/state';
import { deriveRng } from '../core/rng';
import { generateHabits } from '../player/habits';
import { bestPosition, computeCa } from '../player/rating';
import { initialKnown } from '../scout/scouting';
import { staffAttrs, staffTerm } from '../staff/staff';
import { rateOf, wageSteps } from '../world/dealCost';
import { playerDataOf } from '../world/packData';

export const SAVE_FORMAT = 'tdsave';
export const SCHEMA_VERSION = 27;
/** Açılabilen en eski şema sürümü. Daha eskisi `save.tooOld` ile reddedilir (v1 = Faz 0 iskeleti). */
export const MIN_SUPPORTED_VERSION = 2;

export type SaveChunks = Record<string, unknown>;

export interface SaveSummary {
  managerName: string;
  today: Day;
  /** Kulüp adı ve sezon (kayıt listesi için; v1 kayıtlarında yoktur). */
  club?: string;
  season?: number;
}

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: number;
  engineVersion: string;
  seed: string;
  packId: string;
  summary: SaveSummary;
  chunks: SaveChunks;
}

/**
 * Yazılmaya hazır zarf: her parça JSON metnidir. Durumun nesne kopyası çıkarılmaz; metin zaten durumdan bağımsızdır (anlık görüntü).
 * `parseChunk` ile açılan parçalar `serializeGame`in parçalarına eşittir.
 */
export interface SaveTexts extends Omit<SaveEnvelope, 'chunks'> {
  texts: Record<string, string>;
}

/** `MIGRATIONS[i]`, şema sürümü `MIN_SUPPORTED_VERSION + i` olan parçaları bir sonraki sürüme taşır. Saf fonksiyon olmalıdır. */
export type Migration = (chunks: SaveChunks) => SaveChunks;

type Raw = Record<string, unknown>;

/**
 * v2 → v3 (Faz 2 transfer modeli): sözleşmeye imza parası ve primler, oyuncuya kiralama/ön anlaşma
 * alanları, kulübe kiralık gönderilenler listesi, tekliflere anlaşma şartları, taksit ve madde listeleri.
 * Eski sözleşmenin maaşının %8'i, role göre beklenen maç sayısı üzerinden maç başı ücrete çevrilir.
 */
function v2to3(chunks: SaveChunks): SaveChunks {
  const expectedApps = [30, 26, 15, 6, 3];
  const players = (chunks.players as Raw[]).map((p) => {
    const old = p.contract as Raw | null;
    let contract: Raw | null = null;
    if (old) {
      const wage = old.wage as number;
      const role = old.role as number;
      const paid = role <= 2;
      contract = {
        ...old,
        wage: paid ? Math.round(wage * 0.92) : wage,
        signing: 0,
        appFee: paid ? Math.round((wage * 52 * 0.08) / expectedApps[role]!) : 0,
        goalBonus: 0,
      };
    }
    return { ...p, contract, forLoan: false, loan: null, pre: null };
  });
  const clubs = (chunks.clubs as Raw[]).map((c) => ({ ...c, loanedOut: [] }));
  const transfers = chunks.transfers as Raw;
  const offers = (transfers.offers as Raw[]).map((o) => {
    const deal = (fee: unknown) => ({ fee, later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 });
    const wage = o.wage as number;
    return {
      id: o.id, kind: 'transfer', player: o.player, from: o.from, to: o.to, terms: deal(o.fee),
      counter: o.status === 'countered' ? deal(o.counter) : null, rounds: 0,
      contract: wage > 0 ? { wage, years: (o.years as number) || 3, role: 2, signing: 0, appFee: 0, goalBonus: 0, clause: 0 } : null,
      talks: null, day: o.day, status: o.status,
    };
  });
  return { ...chunks, players, clubs, transfers: { ...transfers, offers, installments: [], clauses: [] } };
}

/**
 * v3 → v4 (Faz 2 finans ve tesisler): deftere faiz kalemi, kulübe bilet düzeyi, sponsor anlaşması, borç,
 * aylık kapanışlar ve tesis yatırımları. Sponsor tutarı o günkü itibardan türetilir; anlaşmalar kulüpten
 * kulübe farklı sezonlarda biter. Süren sezonda kombine yoktur (bilet geliri maç günü satışından gelir).
 */
function v3to4(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const season = sim.season as number;
  const pack = (chunks.pack as DataPack | null) ?? DEFAULT_PACK;
  const pad = (ledger: unknown) => {
    const list = [...(ledger as number[])];
    while (list.length < 13) list.push(0);
    return list;
  };
  const clubs = (chunks.clubs as Raw[]).map((c) => {
    const fin = c.fin as Raw;
    const wealth = pack.nations[c.nation as number]?.wealth ?? 1;
    const sponsor = Math.round(annualIncome(c.rep as number, wealth) * 0.3);
    return {
      ...c,
      projects: [],
      fin: {
        ...fin, ledger: pad(fin.ledger), prev: pad(fin.prev), ledgerFrom: fromYmd(season, 7, 1), ticket: 2, seasonTickets: 0,
        sponsor: { amount: sponsor, until: season + ((c.id as number) % 3), bonus: 0 }, sponsorOffers: [], debt: 0, months: [], warned: false,
      },
    };
  });
  return { ...chunks, clubs };
}

/**
 * v4 → v5 (Faz 2 antrenman, altyapı, scouting): oyuncuya bireysel odak ve bilgi düzeyi, kulübe antrenman
 * düzeni ve U19 kadrosu, lige U19 puan durumu, duruma gözlemci görevleri. Bilgi düzeyi yeni oyundaki kuralla
 * verilir. U19 kadroları boş başlar; ilk sezon devrinde kurulur.
 */
function v4to5(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const userClub = (sim.user as Raw).clubId as number;
  const rawClubs = chunks.clubs as Raw[];
  const userComp = rawClubs[userClub]!.comp as number;
  const players = (chunks.players as Raw[]).map((p) => {
    const clubId = p.clubId as number | null;
    const comp = clubId === null ? null : (rawClubs[clubId]!.comp as number);
    return { ...p, focus: 0, known: initialKnown(clubId, comp, userClub, userComp) };
  });
  const clubs = rawClubs.map((c) => ({ ...c, regime: { intensity: 1, focus: 0 }, u19: [] }));
  const comps = (chunks.comps as Raw[]).map((c) => ({ ...c, u19: { table: createTable(c.clubs as number[]), round: 0 } }));
  return { ...chunks, players, clubs, comps, scouting: { missions: [], reports: [], nextId: 1 } };
}

/** v5 → v6 (Faz 3 çok ülke): dünyanın kuruluşu; eski kayıtlarda yalnızca kullanıcının ülkesi vardır ve tam motorla oynanır. */
function v5to6(chunks: SaveChunks): SaveChunks {
  const userClub = ((chunks.sim as Raw).user as Raw).clubId as number;
  const nation = (chunks.clubs as Raw[])[userClub]!.nation as number;
  return { ...chunks, world: { active: [nation] } };
}

/**
 * v6 → v7 (Faz 3 kupalar): fikstürlere kupa alanı, ülkelere katsayı, arşive kupa özeti. Süren sezonda kupa
 * yoktur; ilk kupalar bir sonraki sezon başında kurulur.
 */
function v6to7(chunks: SaveChunks): SaveChunks {
  return {
    ...chunks,
    fixtures: (chunks.fixtures as Raw[]).map((f) => ({ ...f, cup: -1 })),
    nations: (chunks.nations as Raw[]).map((n) => ({ ...n, coef: [] })),
    archive: (chunks.archive as Raw[]).map((a) => ({ ...a, cups: [] })),
    cups: [],
  };
}

/** v7 → v8 (Faz 3 yabancı sınırı): kayıtla taşınan özel paketin ülkelerine yabancı sınırı (yok = 0). */
function v7to8(chunks: SaveChunks): SaveChunks {
  const pack = chunks.pack as Raw | null;
  if (!pack) return chunks;
  return { ...chunks, pack: { ...pack, nations: (pack.nations as Raw[]).map((n) => ({ foreignLimit: 0, ...n })) } };
}

/**
 * v8 → v9 (Faz 3 menajerler ve yönetim): kulüplere menajer ve yönetim alanı, menajer listesi, iş ilanları,
 * kullanıcının kariyer alanları. Menajerler ve beklentiler bir sonraki sezon başında oluşur.
 */
function v8to9(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const user = sim.user as Raw;
  const clubs = chunks.clubs as Raw[];
  const rep = (clubs[user.clubId as number]?.rep as number | undefined) ?? 1;
  const since = ((chunks.meta as Raw).startDay as number | undefined) ?? (sim.today as number);
  return {
    ...chunks,
    clubs: clubs.map((c) => ({ ...c, manager: null, board: { target: 0, confidence: 60, warned: false } })),
    managers: [],
    sim: { ...sim, nextManagerId: 1, jobs: [], user: { ...user, rep, since, fired: false, offers: [] } },
  };
}

/**
 * v9 → v10 (Faz 3 basın ve taktik derinliği): haber akışı, basın toplantısı, kayıtlı taktik düzenleri;
 * taktiklere oyuncu talimatları ve hücum yönü (kulüplerde ve süren maçta).
 */
function v9to10(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const tactic = (t: Raw): Raw => ({ ...t, focus: 0, slots: (t.slots as Raw[]).map((s) => ({ ...s, ins: [1, 1, 1] })) });
  const live = chunks.live as Raw | null;
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, tactic: tactic(c.tactic as Raw) })),
    live: live ? { ...live, teams: (live.teams as Raw[]).map((t) => ({ ...t, tactic: tactic(t.tactic as Raw) })) } : live,
    news: [],
    sim: { ...sim, nextNewsId: 1, press: null, user: { ...(sim.user as Raw), presets: [null, null, null] } },
  };
}

/** v10 → v11 (Faz 4 kadro dinamikleri): oyuncuda söz, son görüşme ve ayrılma isteği; takım konuşması durumu. */
function v10to11(chunks: SaveChunks): SaveChunks {
  return {
    ...chunks,
    players: (chunks.players as Raw[]).map((p) => ({ ...p, promise: null, talked: 0, wantAway: false })),
    sim: { ...(chunks.sim as Raw), talk: { fixture: -1, used: 0 } },
  };
}

/** v11 → v12 (Faz 4 personel): kulüplerde personel listesi ve boştakiler havuzu. Kadrolar ilk haftada oluşur. */
function v11to12(chunks: SaveChunks): SaveChunks {
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, staff: [] })),
    sim: { ...(chunks.sim as Raw), staffPool: [], nextStaffId: 1 },
  };
}

/**
 * v12 → v13 (Faz 4 milli takımlar ve kariyer kayıtları): oyuncuda milli maç/gol; milli takım durumu (fikstür bir
 * sonraki sezon başında çıkar), rekorlar, ayın oyuncusu ödülleri, kullanıcının kariyer geçmişi.
 */
function v12to13(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  return {
    ...chunks,
    players: (chunks.players as Raw[]).map((p) => ({ ...p, caps: 0, intGoals: 0 })),
    // U19 kadroları (v5'ten beri) da oyuncu kaydıdır: milli sayaçlar onlara da eklenir (W1b: eksik kalınca terfi eden
    // gencin `caps` alanı tanımsız kalıyor, değeri NaN oluyordu).
    clubs: (chunks.clubs as Raw[]).map((c) => (Array.isArray(c.u19) ? { ...c, u19: (c.u19 as Raw[]).map((y) => ({ ...y, caps: 0, intGoals: 0 })) } : c)),
    intl: { season: 0, table: [], fixtures: [], squads: [], history: [], called: false },
    sim: { ...sim, records: [], monthAwards: [], user: { ...(sim.user as Raw), history: [] } },
  };
}

/**
 * v13 → v14 (gerçekçilik paketi): taktiklere kontra, karşı baskı, zaman geçirme ve ofsayt tuzağı (kulüpler, kayıtlı
 * düzenler, süren maç); süren maçta el değiştirme sayacı ve antrenman odağı; oyuncuda öğrenilen mevki; haftalık
 * antrenman özeti.
 */
function v13to14(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const user = sim.user as Raw;
  const tactic = (t: Raw): Raw => ({ ...t, counter: 0, counterPress: 0, timeWasting: 1, offsideTrap: 0 });
  const live = chunks.live as Raw | null;
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({
      ...c,
      tactic: tactic(c.tactic as Raw),
      u19: (c.u19 as Raw[]).map((p) => ({ ...p, retrain: -1 })),
    })),
    players: (chunks.players as Raw[]).map((p) => ({ ...p, retrain: -1 })),
    live: live
      ? { ...live, since: 0, teams: (live.teams as Raw[]).map((t) => ({ ...t, drill: 0, tactic: tactic(t.tactic as Raw) })) }
      : live,
    sim: {
      ...sim,
      user: { ...user, trainLog: [], presets: (user.presets as (Raw | null)[]).map((t) => (t ? tactic(t) : null)) },
    },
  };
}

/**
 * v14 → v15 (penaltı atışları ve maç puanı düzeltmeleri): maç raporunda atış kaydı; süren maçta oyuncunun
 * çıkarken oynadığı mevki ve kalecinin kendi döneminde karşılaştığı beklenen gol sayacı. Süren maçta o an
 * kalede duran oyuncuya rakibin o ana kadarki beklenen golü yazılır (maçı baştan beri o oynamış sayılır);
 * daha önce çıkmış oyuncuların oynadığı mevki bilinmediği için -1 kalır (en yatkın mevkiye düşer).
 */
function v14to15(chunks: SaveChunks): SaveChunks {
  // Taktiğe "yüklenilen kanat" eklendi (yok = 0).
  const flank = (t: Raw): Raw => ({ ...t, flank: 0, guard: 0 });
  const seed = (chunks.meta as Raw).seed as string;
  const sim = chunks.sim as Raw;
  const user = sim.user as Raw;
  const live = chunks.live as Raw | null;
  const last = chunks.lastMatch as Raw | null;
  const transfers = chunks.transfers as Raw;
  let nextLive = live;
  if (live) {
    const teams = live.teams as Raw[];
    const keepers = teams.map((t) => (t.xi as number[])[0] ?? -1);
    nextLive = {
      ...live,
      players: (live.players as Raw[]).map((p, index) => {
        const c = [...(p.c as number[])];
        while (c.length < 21) c.push(0);
        const side = keepers.indexOf(index);
        if (side >= 0) c[20] = ((teams[1 - side]!.stats as Raw).xg as number) ?? 0;
        return { ...p, playedPos: -1, c };
      }),
      // Menajer karakteri ve tehlike sayaçları: süren maç yansız yardımcıyla, sayaçlar sıfırdan devam eder.
      teams: teams.map((t) => ({
        ...t, tactic: flank(t.tactic as Raw), baseFlank: 0, coach: [3, 3, 0], danger: [0, 0, 0], seen: [0, 0, 0], hole: -1,
      })),
    };
  }
  // İstatistik artık kulüp + yarışma satırlarında, kart birikimi ve ceza kapsamına göre tutulur. Eski kayıtta
  // ayrım yok: süren sezonun toplamı lig satırına, kart ve ceza lig kapsamına yazılır; geçmiş sezon satırları
  // "hepsi" (-1) olarak kalır.
  const compOfClub = new Map<number, number>();
  for (const c of chunks.clubs as Raw[]) compOfClub.set(c.id as number, c.comp as number);
  const player = (p: Raw): Raw => {
    const stats = p.stats as Raw;
    const clubId = p.clubId as number | null;
    const played = ((stats.apps as number) ?? 0) + ((stats.subs as number) ?? 0) > 0;
    return {
      ...p,
      susp: [(p.susp as number) ?? 0, 0, 0],
      yellowAcc: [(p.yellowAcc as number) ?? 0, 0, 0],
      lines: clubId !== null && played ? [{ club: clubId, scope: 0, comp: compOfClub.get(clubId) ?? 0, stats: { ...stats } }] : [],
      history: ((p.history as Raw[]) ?? []).map((h) => ({ ...h, scope: -1 })),
      // Kariyer işlem kaydı boş başlar; bundan sonraki transferler yazılır.
      deals: [],
      // Milli takım izni yeni; eski kayıtta kimse izinde değildir.
      away: 0,
      // Yorgunluk birikimi yeni; eski kayıtta kimse maçtan yeni çıkmış sayılmaz.
      played: 0,
    };
  };
  const cupYellows = [2, 2, 3, 3];
  // Veri künyesi: kariyerin paketi (kayıttaki özel paket ya da yerleşik paket) bugünkü veri sürümüyle damgalanır.
  // Paketteki adlı oyuncular kayıttaki karşılıklarıyla ad, uyruk ve doğum yılından eşleştirilir (eski kayıt
  // hangi oyuncunun paketten geldiğini tutmuyordu); eşleşmeyen oyuncu üretilmiş sayılır.
  const pack = (chunks.pack as DataPack | null) ?? DEFAULT_PACK;
  // V3: hafif kıta kulüplerinin oyuncuları da aranır (başlangıçta eski kulübünde, yani yüklü bir ligde olabilirler);
  // doğum yılı tutan kayıt, yılı bilinmeyen kayıttan önce gelir. Yılı sonradan eklenen kaydın kimliği ":0" ile biter: eski kayıtta
  // o oyuncunun yaşı uydurmaydı, bu yüzden yılı tutmasa da eşleşir.
  const named = new Map<string, PackSquadPlayer[]>();
  for (const team of packSquadTeams(pack.nations)) {
    const home = pack.nations.indexOf(team.nation);
    for (const entry of team.players) {
      const origin = entry.nat === undefined ? home : pack.nations.findIndex((n) => n.code === entry.nat);
      const key = `${entry.first}|${entry.last}|${origin}`;
      const list = named.get(key);
      if (list) list.push(entry);
      else named.set(key, [entry]);
    }
  }
  const taken = new Set<PackSquadPlayer>();
  const dataOf = (p: Raw): unknown => {
    const list = named.get(`${p.first as string}|${p.last as string}|${p.nation as number}`);
    if (!list) return null;
    const born = toYmd(p.birth as number).year;
    const free = list.filter((e) => !taken.has(e));
    const entry = free.find((e) => e.born !== undefined && Math.abs(e.born - born) <= 1) ?? free.find((e) => e.born === undefined || e.id?.endsWith(':0') === true);
    if (!entry) return null;
    taken.add(entry);
    return playerDataOf(pack, entry);
  };
  return {
    ...chunks,
    meta: { ...(chunks.meta as Raw), data: { ...packDataInfo(pack), rules: chunks.pack ? null : packRules(pack) } },
    live: nextLive,
    lastMatch: last ? { ...last, shootout: null } : last,
    players: (chunks.players as Raw[]).map((p) => ({ ...player(p), data: dataOf(p) })),
    // Kulüpler izleme listesi kazanır (boş başlar, haftalık dolar); tekliflere rakip talipler alanı eklenir.
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, tactic: flank(c.tactic as Raw), u19: (c.u19 as Raw[]).map((y) => ({ ...player(y), data: null })), watch: [], euro: [] })),
    // Emsal çarpanları nötr başlar.
    transfers: { ...transfers, offers: (transfers.offers as Raw[]).map((o) => ({ ...o, rivals: [] })), heat: [1, 1, 1, 1, 1, 1] },
    // Basın hafızası boş başlar (gazeteciler ilk toplantıda atanır); açık toplantının sorularına bağlam eklenir.
    sim: {
      ...sim,
      user: { ...user, presets: (user.presets as (Raw | null)[]).map((t) => (t ? flank(t) : null)) },
      media: { journalists: [], pledges: [], log: [], follow: [], bench: { player: -1, missed: 0, since: sim.today as number, asked: 0 } },
      press: sim.press
        ? { ...(sim.press as Raw), asks: ((sim.press as Raw).topics as number[]).map(() => ({ journalist: -1, player: -1, n: 0 })), fit: [] }
        : null,
    },
    // Menajerler kalıcı karakter kazanır (kimlikten türetilir; yeni oyundaki kuralla aynı).
    managers: (chunks.managers as Raw[]).map((m) => {
      const [risk, patience, adapt] = coachTraits(seed, m.id as number);
      return { ...m, risk, patience, adapt };
    }),
    // Süren sezon eski kurallarla biter (genel averaj, play-off yok); yeni sezonun kuralları paketten okunur.
    comps: (chunks.comps as Raw[]).map((c) => ({ ...c, rules: { ...(c.rules as Raw), yellowLimit: 4, h2h: false, playoff: 0 } })),
    // Kupalar: çift maçlı eleme, ön eleme ve lig aşaması alanları. Süren sezonun kupaları eski düzeniyle
    // (tek maçlı eleme, dörder takımlı gruplar) biter; yeni düzen sonraki sezonda kurulur.
    cups: (chunks.cups as Raw[]).map((c) => ({
      ...c,
      yellowLimit: cupYellows[c.kind as number] ?? 2,
      direct: 0,
      qual: null,
      rounds: (c.rounds as Raw[]).map((r) => ({ ...r, legs: 1, ties: (r.ties as Raw[]).map((t) => ({ ...t, second: -1, memo: [] })) })),
    })),
    // Milli takvim iki sezonluk döngüye geçti. Eski kayıttaki sezon (grup + yarı final + final) döngünün son
    // sezonu sayılır: süren turnuva olduğu gibi biter, yeni döngü sonraki sezonda başlar.
    intl: { ...(chunks.intl as Raw), cycle: (((chunks.intl as Raw).season as number) ?? 0) - 1 },
  };
}

/**
 * v15 → v16. Her iş parçası kendi bölümünü `// --- ad başlangıç ---` / `// --- ad son ---` arasında tutar.
 */
function v15to16(chunks: SaveChunks): SaveChunks {
  let next: SaveChunks = chunks;
  // --- a13 başlangıç ---
  // Oyuncu kimliği ve tahmin işaretleri: eski kayıtta adlı oyuncuların doğum günü ve özellikleri kariyer tohumundan
  // üretilmişti. Değerlere dokunulmaz (süren kariyerde yaş ve özellik değişmez); yalnızca "tahmin" işaretleri eklenir
  // ve kariyerin tahmin üretim sürümü 0 (tohumlu eski yöntem) olarak damgalanır.
  const tagged = (p: Raw): Raw => (p.data ? { ...p, data: { ...(p.data as Raw), bdEst: true, measured: [] } } : p);
  next = {
    ...next,
    meta: { ...(next.meta as Raw), data: { ...((next.meta as Raw).data as Raw), gen: 0 } },
    players: (next.players as Raw[]).map(tagged),
  };
  // --- a13 son ---
  // --- b9 başlangıç ---
  // Dünya kurulumu: arka plan ülkeleri (eski kayıtta yok) ve ilk sezonun önceki sezon kaydı (eski kayıtta boş:
  // süren kariyerin katılımcıları zaten belirlenmiştir). Lig kurallarındaki `tie` alanı isteğe bağlıdır; eski
  // kayıtlar `h2h` alanıyla aynı zinciri oynamayı sürdürür.
  next = { ...next, world: { ...(next.world as Raw), background: [], prev: [] } };
  // --- b9 son ---
  // --- b8c12 başlangıç ---
  {
    const sim = next.sim as Raw;
    const user = sim.user as Raw;
    const live = next.live as Raw | null;
    const last = next.lastMatch as Raw | null;
    // Eşleşme: uzatmada atılan goller (eski kayıtta uzatma yok). Oyuncu: sakatlıktan dönüş günü (bilinmiyor = 0).
    const round = (r: Raw | null): Raw | null => (r ? { ...r, ties: (r.ties as Raw[]).map((t) => ({ ...t, extra: [] })) } : r);
    const player = (p: Raw): Raw => ({ ...p, back: 0 });
    next = {
      ...next,
      // Süren maç: mevki süreleri sıfırdan sayılır (o ana kadar oynanan süre son mevkiye yazılır), uzatma
      // bilgisi yoktur (eski kuralla biter), kimse sakatlıktan yeni dönmüş sayılmaz.
      live: live
        ? {
          ...live,
          tieAgg: [],
          reg: [],
          players: (live.players as Raw[]).map((p) => {
            const slot = p.slot as number;
            const tactic = (live.teams as Raw[])[p.side as number]!.tactic as Raw;
            const pos = slot >= 0 ? ((tactic.slots as Raw[])[slot]!.pos as number) : -1;
            return { ...p, relapse: 1, posSec: new Array<number>(14).fill(0), stintPos: pos, stintAt: slot >= 0 ? Math.max(0, p.onAt as number) : 0 };
          }),
        }
        : live,
      lastMatch: last ? { ...last, reg: [] } : last,
      players: (next.players as Raw[]).map(player),
      clubs: (next.clubs as Raw[]).map((c) => ({ ...c, u19: (c.u19 as Raw[]).map(player) })),
      cups: (next.cups as Raw[]).map((c) => ({ ...c, qual: round(c.qual as Raw | null), rounds: (c.rounds as Raw[]).map((r) => round(r)!) })),
      // Rotasyon kaydı boş başlar.
      sim: { ...sim, user: { ...user, rotation: [] } },
    };
  }
  // --- b8c12 son ---
  // --- b7c13 başlangıç ---
  // B7 (istatistikler, ödüller, kartlar): oyuncuda kırmızı karttan gelen ceza payı (eski kayıtta ayrım yok: süren
  // cezalar sezonla biter, pay 0), geçmiş sezon satırlarında yarışma kimliği, dakika ve ilk 11 sayısı (bilinmiyor
  // = -1), sezon ödüllerinde o ligde forma giyilen kulüpler listesi (eski ödülde tek kulüp biliniyor).
  {
    const player = (p: Raw): Raw => ({
      ...p,
      suspRed: [0, 0, 0],
      history: ((p.history as Raw[]) ?? []).map((h) => ({ ...h, comp: -1, mins: -1, starts: -1 })),
    });
    next = {
      ...next,
      players: (next.players as Raw[]).map(player),
      clubs: (next.clubs as Raw[]).map((c) => ({ ...c, u19: (c.u19 as Raw[]).map(player) })),
      archive: (next.archive as Raw[]).map((a) => ({
        ...a,
        awards: ((a.awards as Raw[]) ?? []).map((w) => ({ ...w, clubs: w.club === null || w.club === undefined ? [] : [w.club] })),
      })),
    };
  }
  // C13 (basın, kaptan, yönetim): basın hafızası kayıtlarında maç, ilgili kulüp ve kapanış günü (eski kayıtta
  // bilinmiyor: maç ve kulüp -1, kapanış = kayıt günü); bekleyen "aynı muhabir sorar" kuyruğu artık sözün
  // sonucuna göre konu taşır; açık sözlerde erteleme nedeni (yok = -1); yönetimde kıta hedefi (süren sezonda
  // konmamış: -1), maaş bütçesi hedefi (bugünkü bütçe) ve güven notları (boş).
  {
    const sim = next.sim as Raw;
    const media = sim.media as Raw | undefined;
    const memory = (m: Raw): Raw => ({ ...m, fixture: -1, ref: -1, at: m.day });
    const follow = (m: Raw): Raw => {
      const pledge = m.pledge as number;
      return { ...memory(m), topic: m.topic === 6 && pledge === 1 ? 7 : m.topic === 6 && pledge === 2 ? 8 : m.topic };
    };
    next = {
      ...next,
      clubs: (next.clubs as Raw[]).map((c) => ({
        ...c,
        board: { ...(c.board as Raw), euroCup: -1, euroGoal: -1, wageGoal: ((c.fin as Raw | undefined)?.wageBudget as number) ?? 0, notes: [] },
      })),
      sim: media
        ? {
            ...sim,
            media: {
              ...media,
              log: ((media.log as Raw[]) ?? []).map(memory),
              follow: ((media.follow as Raw[]) ?? []).map(follow),
              pledges: ((media.pledges as Raw[]) ?? []).map((x) => ({ ...x, excuse: -1 })),
            },
          }
        : sim,
    };
  }
  // --- b7c13 son ---
  // --- c10c11 başlangıç ---
  // Kulüpler "sahada gösterilen oyun" geçmişi kazanır (boş başlar; oynadıkça dolar). Süren maçın takımları
  // gözlem alanlarını alır: oynanan uzun top sayısı bilinmediği için sıfırdan sayılır, hocanın kanısı boştur.
  {
    const live = next.live as Raw | null;
    next = {
      ...next,
      clubs: (next.clubs as Raw[]).map((c) => ({ ...c, shown: [] })),
      live: live ? { ...live, teams: (live.teams as Raw[]).map((t) => ({ ...t, longs: 0, read: [0, 0, 0, 0], log: [] })) } : live,
    };
  }
  // --- c10c11 son ---
  // --- a2v başlangıç ---
  // Açıklanan sözleşmenin yeni kalemleri (sezon ücretleri, garanti, maç başı/gol bonusu, menajer ücreti, bonservis,
  // bütçe maliyeti). Eski kayıtta yalnızca brüt ve kuru bilinen ücret uygulanmıştı: kalemler boş, maliyet
  // "hesaplanmadı" olarak eklenir; sözleşmenin kendisine (ücret, bitiş) dokunulmaz.
  const widened = (p: Raw): Raw => {
    const data = p.data as Raw | null | undefined;
    const deal = data?.deal as Raw | null | undefined;
    if (!data || !deal) return p;
    return {
      ...p,
      data: {
        ...data,
        deal: {
          ...deal, wages: [], per: 'year', guaranteed: null, appFee: null, goalBonus: null, agentPct: null, fee: null, feeCur: null,
          cost: null, costMethod: 'none',
        },
      },
    };
  };
  next = { ...next, players: (next.players as Raw[]).map(widened) };
  // --- a2v son ---
  // --- a45 başlangıç ---
  // A5 (süre payı): oyuncu geçen sezon oynayabileceği lig ve bütün maç sayısını taşır. Eski kayıtta bilinmiyor
  // (null): değerleme o oyuncuda geçen sezonun payını eski yoldan (geçmiş satırları ve ligin maç sayısı) tahmin eder.
  {
    const player = (p: Raw): Raw => ({ ...p, seasonAvail: null });
    next = {
      ...next,
      players: (next.players as Raw[]).map(player),
      clubs: (next.clubs as Raw[]).map((c) => ({ ...c, u19: (c.u19 as Raw[]).map(player) })),
    };
  }
  // --- a45 son ---
  // --- a6 başlangıç ---
  // A6 (kulüp maliyesi ve transfer kararları): kulübün sahip tipi yeni oyundaki kuralla (tohum, ülke, kulüp) verilir;
  // kıta kupası geliri, korunan satış kazancı, mali baskı, zorunlu satış ve sahibin son kararı boş başlar (ilk
  // sezon devrinde dolar).
  {
    const seed = (next.meta as Raw).seed as string;
    next = {
      ...next,
      clubs: (next.clubs as Raw[]).map((c) => ({
        ...c,
        fin: {
          ...(c.fin as Raw),
          owner: ownerKind(seed, c.nation as number, c.id as number),
          euro: 0, prevEuro: 0, reinvest: 0, stress: 0, mustSell: 0, ownerNote: null,
        },
      })),
    };
  }
  // --- a6 son ---
  return next;
}

/**
 * v16 → v17. Her bölüm kendi işaretleri arasındadır; bölümler birbirinin alanına dokunmaz.
 */
function v16to17(chunks: SaveChunks): SaveChunks {
  let next = chunks;
  // --- planlar başlangıç ---
  // Oyun planları ve varyantlar: taktikte varyant (0 = temel yerleşim), plan, ayna, pas riski ve kontra hedefi;
  // mevkide hareket talimatları ve kilit. Eski taktik hiçbir hazır plana zorlanmaz: plan -1 ("Özel") olur ve
  // hareket talimatları etkisiz (1) başlar, yani eski kayıttaki taktik sahada aynen oynar. Kullanıcıda geri alma
  // yığını ve tek maçlık taktik boş başlar. Süren maçta plan ölçümleri sıfırdan, değişiklik kaydı boş başlar;
  // YZ'nin dokunamayacağı taraf kullanıcının takımıdır. Son maç raporunda plan kaydı yoktur (boş).
  {
    const tactic = (t: Raw): Raw => ({
      ...t,
      variant: 0,
      plan: -1,
      mirror: 0,
      risk: 2,
      outlet: 0,
      slots: (t.slots as Raw[]).map((slot) => ({ ...slot, mv: [1, 1, 1, 1], lock: 0 })),
    });
    const sim = next.sim as Raw;
    const user = sim.user as Raw;
    const live = next.live as Raw | null;
    const last = next.lastMatch as Raw | null;
    next = {
      ...next,
      clubs: (next.clubs as Raw[]).map((c) => ({ ...c, tactic: tactic(c.tactic as Raw) })),
      live: live
        ? {
            ...live,
            hands: (live.clubs as number[]).indexOf(user.clubId as number),
            teams: (live.teams as Raw[]).map((t) => {
              const tt = t.tactic as Raw;
              return {
                ...t,
                tactic: tactic(tt),
                metric: new Array<number>(18).fill(0),
                changes: [],
                cover: 0,
                broken: 0,
                win: -1,
                winAt: 0,
                base: [
                  -1, tt.mentality, tt.tempo, tt.width, tt.pressing, tt.defLine, tt.passing, tt.focus, tt.flank, tt.counter, tt.counterPress,
                  tt.offsideTrap, 2, 0, tt.formation, 0,
                ],
                hold: [0, 0, 0, 0],
              };
            }),
          }
        : live,
      lastMatch: last ? { ...last, plans: [] } : last,
      sim: {
        ...sim,
        user: { ...user, undo: [], oneOff: null, presets: (user.presets as (Raw | null)[]).map((t) => (t ? tactic(t) : null)) },
      },
    };
  }
  // --- planlar son ---
  // --- sozlesme başlangıç ---
  // Sözleşme: sezona göre ücret tarifesi (`steps`), ücretin ait olduğu sezon (`wageSeason`), menajer payı, kulübün
  // uzatma opsiyonu ve "açıklanan sözleşmenin kendisi" işareti. Açıklanan sözleşmede kur ve kur tarihi.
  // v16 kaydında sezon sezon açıklanan ücret yalnızca künyede duruyordu; sözleşme başlangıç sezonunun ücretinde
  // kalıyordu (ikinci sezon maaş hatası). Kariyer başındaki sözleşmesi hâlâ süren (başlangıç günü ve ücreti
  // değişmemiş) oyuncuda tarife künyeden kurulur ve ücret, kaydın bulunduğu sezonun basamağına **atanır**: göç bir
  // kez çalışır, atama toplama olmadığı için yeniden yüklemek ücreti ikinci kez değiştirmez. Transfer olmuş ya da
  // yeni sözleşme imzalamış oyuncunun sözleşmesi sabit ücretli kalır. Önceki aylarda ödenmiş maaşlar düzeltilmez.
  {
    const pack = (next.pack as DataPack | null) ?? DEFAULT_PACK;
    const season = (next.sim as Raw).season as number;
    const startDay = (next.meta as Raw).startDay as number;
    const player = (p: Raw): Raw => {
      const data = p.data as Raw | null | undefined;
      const deal = data?.deal as Raw | null | undefined;
      const contract = p.contract as Raw | null | undefined;
      let nextData = data;
      if (data && deal) {
        const cur = deal.cur as string;
        nextData = { ...data, deal: { ...deal, rate: rateOf(pack.rates, cur) ?? null, rateDate: cur === 'EUR' ? null : (pack.ratesDate ?? null) } };
      }
      // Gerçekleşen işlem kaydına anlaşmanın kalemleri eklendi; eski kayıtta bilinmez (0: tamamı peşin sayılır).
      const deals = ((p.deals as Raw[] | undefined) ?? []).map((d) => ({ ...d, later: 0, months: 0, bonus: 0, sellOn: 0 }));
      if (!contract) return { ...p, data: nextData, deals };
      let nextContract: Raw = { ...contract, steps: [], wageSeason: season, agentBp: 0, option: 0, disclosed: false };
      // Kariyer başındaki sözleşme hâlâ sürüyor mu: başlangıç günü aynı ve künyede doğrulanmış açıklama var.
      const initial = deal !== null && deal !== undefined && contract.start === startDay && deal.verified === true;
      // Ücreti açıklamadan mı geliyor: açıklanan tutar çevrilebilmiş ve sözleşme hâlâ o ücrette.
      const priced = initial && typeof deal.cost === 'number' && contract.wage === deal.cost;
      if (deal && initial && (priced || deal.cost === null)) {
        // Menajer payı ve uzatma opsiyonu, ücret açıklanmamış olsa da sözleşmenin şartıdır (dünya kurulumuyla aynı).
        nextContract = {
          ...nextContract, disclosed: true,
          agentBp: typeof deal.agentPct === 'number' ? Math.round(deal.agentPct * 100) : 0,
          option: typeof deal.option === 'number' ? deal.option : 0,
        };
      }
      if (deal && priced) {
        const steps = wageSteps(pack.rates, {
          wages: deal.wages as { season: number; wage: number }[], per: deal.per as 'year' | 'week', cur: deal.cur as string,
          net: deal.net as boolean | null,
        });
        let wage = contract.wage as number;
        if (steps.length > 0) {
          wage = steps[0]!.wage;
          for (const step of steps) if (step.season <= season) wage = step.wage;
        }
        nextContract = { ...nextContract, wage, steps };
      }
      return { ...p, data: nextData, deals, contract: nextContract };
    };
    // Gider defterine "menajer ücretleri" kalemi eklendi (sona): bu sezonun ve geçen sezonun defterleri 0 ile uzar.
    // Sahibin kararı (`ownerNote`) taksit konumunu (`owed`, `due`) taşır.
    const pad = (ledger: unknown): number[] => {
      const list = [...(ledger as number[])];
      while (list.length < 14) list.push(0);
      return list;
    };
    next = {
      ...next,
      players: (next.players as Raw[]).map(player),
      clubs: (next.clubs as Raw[]).map((c) => {
        const fin = c.fin as Raw;
        // Sahibin son kararına taksit konumu eklendi; eski kararda bilinmez (0).
        const note = fin.ownerNote as Raw | null;
        return {
          ...c, u19: (c.u19 as Raw[]).map(player),
          fin: { ...fin, ledger: pad(fin.ledger), prev: pad(fin.prev), ownerNote: note ? { ...note, owed: 0, due: 0 } : null },
        };
      }),
    };
  }
  // --- sozlesme son ---
  // --- ligler başlangıç ---
  // Dünya kurulumu: hafif kıta ülkeleri (kıta havuzu). Eski kayıtta havuz yoktur; kıta kupaları eski erişim
  // tablosuyla (yüklü ülkelere ölçekli) kurulmayı sürdürür.
  next = { ...next, world: { ...(next.world as Raw), light: [] } };
  // --- ligler son ---
  // --- oduller başlangıç ---
  // Kart kuralları yarışmayla birlikte saklanır (lig kuralı ve kupa): kırmızı kart cezası, taşınma, sıfırlanma. Eski
  // kayıtta bunlar oyun genelinde sabitti; süren sezonun yarışmalarına o sabitler yazılır (kıta kupaları ön eleme ve
  // çeyrek finalden sonra tek sarıları siler). Oyuncuda hastalıktan dönüş günü (eski kayıtta hastalık yok = 0).
  {
    const cards = (continental: boolean): Raw => ({
      redBan: [1, 2], carryRed: true, wipeAfterTies: continental ? 4 : 0, wipeAfterQual: continental,
    });
    const player = (p: Raw): Raw => ({ ...p, ill: 0 });
    next = {
      ...next,
      comps: (next.comps as Raw[]).map((c) => ({ ...c, rules: { ...(c.rules as Raw), cards: cards(false) } })),
      cups: (next.cups as Raw[]).map((c) => ({ ...c, cards: cards((c.kind as number) >= 2 && (c.kind as number) <= 4) })),
      players: (next.players as Raw[]).map(player),
      clubs: (next.clubs as Raw[]).map((c) => ({ ...c, u19: (c.u19 as Raw[]).map(player) })),
    };
  }
  // --- oduller son ---
  // --- veri başlangıç ---
  // Kiralık kaydına sahibin adı eklendi (`Loan.owner`): sahibi dünyada olmayan kiralıkta paketteki adı tutar. Eski
  // kayıttaki bütün kiralıkların sahibi dünyadadır (`from` geçerli bir kulüptür), ad boştur. Oyuncunun veri künyesine
  // eklenen kaynak kimliği, bağlantı ve kaynak türü alanları isteğe bağlıdır: eski kayıtta yoktur, eklenmez (süren
  // kariyerin künyesi başladığı paketin bilgisidir; paket güncellemesi kariyerdeki oyuncuya geri yazılmaz).
  next = {
    ...next,
    players: (next.players as Raw[]).map((p) => (p.loan ? { ...p, loan: { ...(p.loan as Raw), owner: null } } : p)),
  };
  // --- veri son ---
  return next;
}

/**
 * v17 → v18 (V3): 54 özellik, kişilik ve alışkanlıklar.
 * - Özellik dizisi 29'dan 53'e uzar (sakatlığa yatkınlık gizli özellikten gösterilir). Yeni özellik dayandığı eski
 *   özelliklerin ortalamasına oyuncunun kendi akışından küçük bir sapma eklenerek bulunur (aşağıdaki sabit tablo:
 *   göç sonradan değişen üretim kodundan bağımsızdır). Mevcut yetenek yeni ağırlıklarla yeniden hesaplanır.
 * - Gizli özelliklere altı kişilik özelliği eklenir (sportmenlik, adaptasyon, medya, uyum, yedek kalmaya tolerans,
 *   para önceliği), aynı akıştan ve ilgili eski özelliğe hafif bağlı.
 * - Alışkanlıklar oyuncunun özellik, mevki, ayak, boy ve kişiliğinden çıkarılır; alışkanlık antrenmanı boştur.
 * - Süren maçtaki oyuncu kopyaları oyuncunun yeni değerlerini alır.
 */
function v17to18(chunks: SaveChunks): SaveChunks {
  const seed = (chunks.meta as Raw).seed as string;
  // Yeni özellik indeksi → dayandığı (şema 17) özellikler.
  const parents: readonly (readonly [number, readonly number[]])[] = [
    [29, [1, 0, 21]], [30, [5, 4]], [31, [2, 14]], [32, [2, 14]], [33, [0, 11]], [34, [3, 9]], [35, [6, 17]], [36, [5, 4, 2]],
    [37, [23, 21]], [38, [20]], [39, [21, 17]],
    [40, [10, 12]], [41, [16, 10]], [42, [4, 14]], [43, [17, 8]], [44, [12, 10]], [45, [15]], [46, [16, 12]], [47, [11]],
    [48, [27, 25]], [49, [24, 25]], [50, [26, 24]], [51, [28]], [52, [24, 26]],
  ];
  // Yalnızca eksik olan alanlar eklenir (zaten 18 biçimindeki parça değişmez).
  const lift = (p: Raw): Raw => (typeof p.weight === 'number' ? grow(p) : withWeight(grow(p)));
  // Kilo boydan, oyuncuya özgü ayrı akıştan (özellik akışını kaydırmaz).
  const withWeight = (p: Raw): Raw => {
    const height = p.height as number;
    const natural = (p.pos as number[]).indexOf(Math.max(...(p.pos as number[])));
    const heavy = natural === 0 || natural === 2 ? 1.5 : 0;
    const noise = deriveRng(seed, 'v18-kilo', p.id as number).normal(0, 3.5);
    return { ...p, weight: Math.max(52, Math.min(110, Math.round(height - 105 + heavy + noise))) };
  };
  const grow = (p: Raw): Raw => {
    if ((p.attrs as number[]).length >= 53 && (p.hidden as number[]).length >= 14 && Array.isArray(p.habits)) return p;
    const rng = deriveRng(seed, 'v18', p.id as number);
    const attrs = (p.attrs as number[]).slice(0, 29);
    for (const [index, from] of parents) {
      let mean = 0;
      for (const j of from) mean += attrs[j]!;
      attrs[index] = Math.max(10, Math.min(200, Math.round(mean / from.length + rng.normal(0, 8))));
    }
    const hidden = (p.hidden as number[]).slice(0, 8);
    const around = (shift: number) => Math.max(1, Math.min(20, Math.round(rng.normal(11, 3.4) + shift)));
    hidden.push(
      around((hidden[6]! - 11) * 0.3), around((hidden[7]! - 11) * 0.2), around(0), around((hidden[3]! - 11) * 0.25),
      around(-(hidden[4]! - 11) * 0.35), around(-(hidden[5]! - 11) * 0.3 - 1),
    );
    const posFam = p.pos as number[];
    const ca = computeCa(attrs, posFam);
    const habits = generateHabits(rng.fork('aliskanlik'), {
      attrs, hidden, pos: bestPosition(attrs, posFam), foot: p.foot as number, height: p.height as number,
    });
    return { ...p, attrs, hidden, ca, pa: Math.max(p.pa as number, ca), habits, habitTrain: null };
  };
  const players = (chunks.players as Raw[]).map(lift);
  const clubs = (chunks.clubs as Raw[]).map((c) => ({ ...c, u19: (c.u19 as Raw[]).map(lift) }));
  const byId = new Map<number, Raw>();
  for (const p of players) byId.set(p.id as number, p);
  const live = chunks.live as Raw | null;
  return {
    ...chunks,
    players,
    clubs,
    live: live
      ? {
          ...live,
          players: (live.players as Raw[]).map((mp) => {
            const p = byId.get(mp.id as number);
            if (Array.isArray(mp.habits)) return mp;
            const attrs = [...(mp.attrs as number[])];
            if (p) for (let i = attrs.length; i < (p.attrs as number[]).length; i++) attrs.push((p.attrs as number[])[i]!);
            return { ...mp, attrs, sport: p ? (p.hidden as number[])[8]! : 11, habits: p ? [...(p.habits as number[])] : [] };
          }),
        }
      : live,
  };
}

/**
 * v18 → v19 (V4): planlı geçişler (`transfers.moves`, boş başlar), gerçek takvim seçeneği (`meta.realCalendar`; eski
 * kariyerde kapalıdır: başlangıçtan sonraki gerçek geçişler süren kariyere sonradan dayatılmaz). Oyuncular,
 * alışkanlıklar, kişilikler, sözleşmeler ve transfer geçmişi olduğu gibi kalır; hiçbiri yeniden üretilmez.
 * Kayıttaki paketin eski kaynak kimlikleri nötr kimliklere eşlenir.
 */
function v18to19(chunks: SaveChunks): SaveChunks {
  const meta = chunks.meta as Raw;
  const counted = intlCountsV19(chunks);
  const transfers = chunks.transfers as Raw;
  // Kendi paketini taşıyan kariyer: V2'den kalan, kişi ya da kulüp adı taşıyan kaynak kimlikleri nötr karşılıklarına çevrilir
  // (`PACK_SOURCE_ALIASES`). Kayıtların kaynağa bağı korunur; oyuncuların kalıcı kimliği (`data.key`) değişmez.
  let pack = chunks.pack;
  if (isRecord(pack)) {
    pack = deepCopy(pack);
    renamePackSources(pack);
    neutraliseSourceList(pack);
  }
  // Süren maç: oyuncu sayaçlarına V4'ün dört sayacı (arkaya koşu, koşuda top alma, ceza sahasında pas alma, kaleci çıkışı)
  // sıfırdan eklenir; oynanmış bölümde sayılmadıkları için geriye dönük doldurulmaz.
  const live = chunks.live as Raw | null;
  const padded = live && Array.isArray(live.players)
    ? {
        ...live,
        players: (live.players as Raw[]).map((p) => {
          const c = Array.isArray(p.c) ? (p.c as number[]).slice() : [];
          while (c.length < 25) c.push(0);
          return { ...p, c };
        }),
      }
    : live;
  return {
    ...chunks,
    pack,
    live: padded,
    meta: { ...meta, realCalendar: meta.realCalendar === true },
    transfers: {
      ...transfers, moves: Array.isArray(transfers.moves) ? transfers.moves : [], nextMoveId: typeof transfers.nextMoveId === 'number' ? transfers.nextMoveId : 1,
      light: Array.isArray(transfers.light) ? transfers.light : [],
      // B4: eski kariyerin emsal çarpanı birikmiş emsallerle kurulmuştur; sayısı bilinmez, olgun piyasa sayılır (yeni
      // emsal ağırlığı düşük kalır, değerler devirde sıçramaz). Ödeme defteri boş başlar.
      heatN: Array.isArray(transfers.heatN) ? transfers.heatN : ((transfers.heat as number[] | undefined) ?? [1, 1, 1, 1, 1, 1]).map(() => 30),
      book: Array.isArray(transfers.book) ? transfers.book : [],
      // T1: hafif lig dışarıdan alım bedeli sayacı boş başlar; kulüplerin üç sezonluk alım-satım özeti (`club.trade`)
      // isteğe bağlıdır, yoksa boş sayılır.
      lightFee: Array.isArray(transfers.lightFee) ? transfers.lightFee : [],
      // T2: YZ transfer gerekçeleri boş başlar (eski işlemlerin gerekçesi bilinmez, üretilmez).
      why: Array.isArray(transfers.why) ? transfers.why : [],
    },
    sim: pressDeskV19(chunks.sim as Raw),
    // K1: künyedeki kaynak bağlantıları nötr kayda çevrilir (`neutralSources.ts`).
    // EKONOMI-2: eski kariyerde mevcut sözleşmelerde küme düşme maddesi yoktur (0); yeni imzalarla gelir.
    players: padRelCut(neutralisePlayers(counted.players as Raw[])),
    ...withReserve(padU19RelCut(coachAndClubV19(counted, meta.seed as string))),
  };
}

/**
 * v19 küme düşme maddesi (`Contract.relCut`): sözleşme satırına ya da nesnesine 0 (madde yok) eklenir. Anahtarsız satırda
 * (dizi, `CONTRACT_KEYS` sırası) madde son alandır; zaten tamamsa dokunulmaz. U19 kadrolarının sözleşmesi de aynı.
 */
function padRelCut(players: Raw[]): Raw[] {
  const fixContract = (c: unknown): unknown => {
    if (Array.isArray(c)) return c.length === CONTRACT_KEYS.length - 1 ? [...c, 0] : c;
    return isRecord(c) && typeof c.relCut !== 'number' ? { ...c, relCut: 0 } : c;
  };
  const fix = (p: Raw): Raw => {
    if (Array.isArray(p)) {
      // Anahtarsız oyuncu satırı: sözleşme `PLAYER_KEYS` içindeki yerindedir.
      const at = PLAYER_KEYS.indexOf('contract');
      const copy = p.slice();
      copy[at] = fixContract(copy[at]);
      return copy as unknown as Raw;
    }
    return isRecord(p) && p.contract !== undefined ? { ...p, contract: fixContract(p.contract) } : p;
  };
  return players.map(fix);
}

/** v19 rezerv listesi (`club.reserve`): eski kayıtta boş başlar (yeni alan; var olan kayıt aynen kalır). */
function withReserve(parts: { managers: unknown; clubs: unknown }): { managers: unknown; clubs: unknown } {
  return { ...parts, clubs: (parts.clubs as Raw[]).map((c) => (Array.isArray(c.reserve) ? c : { ...c, reserve: [] })) };
}

function padU19RelCut(parts: { managers: unknown; clubs: unknown }): { managers: unknown; clubs: unknown } {
  if (!Array.isArray(parts.clubs)) return parts;
  return { ...parts, clubs: (parts.clubs as Raw[]).map((c) => (Array.isArray(c.u19) ? { ...c, u19: padRelCut(c.u19 as Raw[]) } : c)) };
}

/**
 * W1b onarımı: v13 göçü eskiden U19 kadrolarına milli maç/gol sayacı eklemiyordu; o sürümlerden kaydedilmiş kariyerde
 * U19'dan (ya da oradan terfi etmiş) oyuncunun `caps`/`intGoals` alanı eksik olabilir. Eksik sayaç 0 olur.
 */
function intlCountsV19(chunks: SaveChunks): SaveChunks {
  // Anahtarsız satır (dizi) yalnız listedeki her alan tanımlıyken yazılır: sayaçları zaten vardır, olduğu gibi kalır.
  const fix = (p: Raw): Raw => (Array.isArray(p) || !isRecord(p) || (typeof p.caps === 'number' && typeof p.intGoals === 'number')
    ? p
    : { ...p, caps: typeof p.caps === 'number' ? p.caps : 0, intGoals: typeof p.intGoals === 'number' ? p.intGoals : 0 });
  return {
    ...chunks,
    players: (chunks.players as Raw[]).map(fix),
    clubs: (chunks.clubs as Raw[]).map((c) => (Array.isArray(c.u19) ? { ...c, u19: (c.u19 as Raw[]).map(fix) } : c)),
  };
}

/**
 * v19 hoca anlayışı (C6) ve kulüp kimliği (C8): eski kayıttaki menajer, yeni menajerle aynı kuralla (kimliğinden ve
 * kendi adlandırılmış akışından) ikinci diziliş ailesi, hat, gençlere güven, rotasyon ve değişiklik eğilimi alır; hafızası
 * ve değişiklik geçmişi boş başlar. Kulüp kimliği ligdeki itibar sırasından ve altyapı tesisinden türetilir.
 */
function coachAndClubV19(chunks: SaveChunks, seed: string): { managers: unknown; clubs: unknown } {
  const managers = Array.isArray(chunks.managers)
    ? (chunks.managers as Raw[]).map((m) => {
        if (typeof m.subs === 'number' && Array.isArray(m.memo)) return m;
        return { ...m, ...coachStyle(seed, m.id as number, m.formation as number), memo: [], subMins: [] };
      })
    : chunks.managers;
  const raw = Array.isArray(chunks.clubs) ? (chunks.clubs as Raw[]) : [];
  const shares = rankShares(raw.map((c) => ({ id: c.id as number, comp: c.comp as number, rep: c.rep as number })));
  const clubs = Array.isArray(chunks.clubs)
    ? raw.map((c) => (isRecord(c.ident) ? c : { ...c, ident: identFor(seed, c.id as number, shares.get(c.id as number) ?? 0.5, c.youth as number) }))
    : chunks.clubs;
  return { managers, clubs };
}

/**
 * v19 basın masası (D10): gazetecilere uzmanlık (çalıştığı yerden: yerel → kulüp muhabiri, ulusal → ulusal gazeteci,
 * televizyon → transfer takipçisi), yakın olduğu kulüp (yerel muhabirde izlediği kulüp; ötekilerde ilk toplantıda
 * atanır) ve boş iddia sayaçları; transfer haberleri ve açık sözler boş başlar. Var olan güven, sözler ve hafıza
 * olduğu gibi kalır.
 */
function pressDeskV19(sim: Raw): Raw {
  const media = sim.media as Raw | undefined;
  if (!media) return sim;
  const beats = [0, 3, 1, 2];
  const journalists = ((media.journalists as Raw[]) ?? []).map((j) => ({
    ...j,
    beat: typeof j.beat === 'number' ? j.beat : beats[j.outlet as number] ?? 3,
    near: typeof j.near === 'number' ? j.near : j.outlet === 0 ? (j.club as number) : -1,
    claims: typeof j.claims === 'number' ? j.claims : 0,
    hits: typeof j.hits === 'number' ? j.hits : 0,
  }));
  return {
    ...sim,
    media: {
      ...media, journalists,
      stories: Array.isArray(media.stories) ? media.stories : [],
      vows: Array.isArray(media.vows) ? media.vows : [],
      nextDeskId: typeof media.nextDeskId === 'number' ? media.nextDeskId : 1,
    },
  };
}

/**
 * v19 → v20: kulübün uzun vadeli borcu (`fin.longDebt`) ve sahibin son kararındaki borca yatırılan tutar (`ownerNote.repaid`).
 * Eski kariyerde ikisi de 0'dır: paketteki gerçek borç yalnız yeni kariyerin başında yüklenir, süren kariyere yazılmaz.
 * Defterler iki kalem uzar (borç anaparası, çekilen kredi): geçmiş ödemeler bilinmediği için 0 gelir, var olan tutarlar kalır.
 * Transfer bütçesinden maaşa kaydırılan haftalık tutar (`fin.wageShift`, aşımı kapatan kısmı `fin.shiftCovered`) 0 gelir: eski
 * kariyerde kaydırma yapılmamıştır. Süren sezonun hedefi (`board.target`) tehlike bölgesinin içindeyse hemen üstüne çekilir: v20'de
 * yönetim bu bölgeyi her kulüpte cezalandırır, "en az 18. sıra" hedefi onunla çelişirdi (bölge ölçüsü: düşen yer sayısı, düşme yoksa 3).
 */
function v19to20(chunks: SaveChunks): SaveChunks {
  const pad = (ledger: unknown): number[] => {
    const list = [...(ledger as number[])];
    while (list.length < 16) list.push(0);
    return list;
  };
  const comps = chunks.comps as Raw[];
  /** Müsabaka → tehlike bölgesinin hemen üstündeki sıra. */
  const lines = new Map<unknown, number>();
  for (const comp of comps) {
    const size = (comp.clubs as number[]).length;
    const lower = comps.find((x) => x.nation === comp.nation && x.tier === (comp.tier as number) + 1);
    const down = lower ? Math.min((comp.rules as Raw).relegated as number, (lower.rules as Raw).promoted as number) : 0;
    lines.set(comp.id, Math.max(1, size - (down > 0 ? down : Math.min(3, Math.floor(size / 4)))));
  }
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => {
      const fin = c.fin as Raw;
      const note = fin.ownerNote;
      const board = c.board as Raw;
      return { ...c, board: { ...board, target: Math.min(board.target as number, lines.get(c.comp) ?? Infinity) }, fin: { ...fin, ledger: pad(fin.ledger), prev: pad(fin.prev), longDebt: 0, wageShift: 0, shiftCovered: 0, ownerNote: isRecord(note) ? { ...note, repaid: 0 } : note } };
    }),
    // Hazırlık maçları: eski kayıtta yoktur; sonraki sezonun başında kurulur (süren sezona geriye dönük maç eklenmez).
    friendlies: [],
  };
}

/**
 * v20 → v21 (gerçek piyasa değerleri): oyuncuya isteğe bağlı kendi piyasa payı (`Player.worth`) ve dünyaya lig piyasa payı işareti
 * (`transfers.leagues`) eklendi. İkisi de yalnız kariyer kurulurken yazılır: süren kariyerde alanlar yok kalır, lig payı uygulanmaz.
 * Yaş eğrisi ve mevki çarpanı (`balance.ts`) ise bütün kariyerlerde yenidir: eski kayıtta değerler ilk haftalık güncellemede yeni eğriye
 * geçer (yarım sezonluk bir kariyerde ölçülen ortanca: 33 yaş ve üstünde +%43, 27–29 yaşta −%8, 23 yaş ve altında aynı).
 */
function v20to21(chunks: Record<string, unknown>): Record<string, unknown> {
  return chunks;
}

/**
 * v21 → v22. İki diziliş: bütün taktiklerde (kulüp, kayıtlı düzen, geri alma yığını, tek maçlık plan, süren maç) `defShape` null
 * gelir, yani takım eskisi gibi tek dizilişle oynar. Antrenman: kulübün günlük programı (`regime.week`) boş gelir ve "Yardımcıya
 * bırak" kapalıdır; boş program eski haftalık yoğunluk ve odakla aynı işler.
 */
function v21to22(chunks: SaveChunks): SaveChunks {
  const tactic = (t: Raw): Raw => ({ ...t, defShape: null });
  const maybe = (t: unknown): unknown => (isRecord(t) ? tactic(t as Raw) : t);
  const sim = chunks.sim as Raw;
  const user = sim.user as Raw;
  const live = chunks.live as Raw | null;
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, tactic: tactic(c.tactic as Raw), regime: { ...(c.regime as Raw), week: [], assist: false, done: [] } })),
    live: live ? { ...live, teams: (live.teams as Raw[]).map((t) => ({ ...t, tactic: tactic(t.tactic as Raw) })) } : live,
    sim: {
      ...sim,
      user: {
        ...user,
        undo: (user.undo as unknown[]).map(maybe),
        oneOff: maybe(user.oneOff),
        presets: (user.presets as unknown[]).map(maybe),
      },
    },
  };
}

/**
 * v22 → v23. Rakibe özel talimat (`Tactic.watch`) boş, duran top düzeni (`Tactic.pieces`) karışık gelir: ikisi de eski davranıştır. Alanlar
 * v22'deki `defShape` ile aynı yerlere eklenir. Süren maçta hava (`live.weather`) ve video hakem (`live.varRng`) yoktur: maç açık havada
 * ve VAR'sız biter; ikisi de isteğe bağlı alandır, sonraki maçtan itibaren yazılır.
 */
function v22to23(chunks: SaveChunks): SaveChunks {
  const tactic = (t: Raw): Raw => ({ ...t, watch: [], pieces: { att: 0, def: 0, men: 0, fk: 0 } });
  const maybe = (t: unknown): unknown => (isRecord(t) ? tactic(t as Raw) : t);
  const sim = chunks.sim as Raw;
  const user = sim.user as Raw;
  const live = chunks.live as Raw | null;
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, tactic: tactic(c.tactic as Raw) })),
    live: live ? { ...live, teams: (live.teams as Raw[]).map((t) => ({ ...t, tactic: tactic(t.tactic as Raw) })) } : live,
    sim: {
      ...sim,
      user: {
        ...user,
        undo: (user.undo as unknown[]).map(maybe),
        oneOff: maybe(user.oneOff),
        presets: (user.presets as unknown[]).map(maybe),
      },
    },
  };
}

/**
 * v23 → v24 (Paket 3: kulüp). Çalışanlar üç ayrı nitelik (genel niteliğin çevresinde, kimlikten), sözleşme ve ayrılma işareti alır; sportif
 * direktör adayları ilk hafta havuza gelir (`staff.ts refreshPool`). Gözlem görevleri ve raporları süzgeç alanı alır (null: süzgeçsiz).
 * Geçen sezon maaş kuralını aşan kulüp (`warned`) cezanın birinci basamağından sürer; yasak ve puan silme geriye dönük kesilmez.
 */
function v23to24(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const seed = String((chunks.meta as Raw).seed);
  const season = sim.season as number;
  const scouting = chunks.scouting as Raw;
  const open = (r: Raw): Raw => ({ ...r, filter: null });
  const person = (hired: boolean) => (raw: unknown): unknown => {
    const s = raw as Raw;
    const id = s.id as number;
    return { ...s, attrs: staffAttrs(seed, id, s.skill as number), until: hired ? staffTerm(seed, id, season) : 0, leaving: false, since: 0 };
  };
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, staff: (c.staff as unknown[]).map(person(true)), fin: { ...(c.fin as Raw), longPlan: 0, planSeason: 0, breach: (c.fin as Raw).warned === true ? 1 : 0, ban: 0, points: 0 } })),
    sim: { ...sim, staffPool: (sim.staffPool as unknown[]).map(person(false)), staffBids: [] },
    scouting: { ...scouting, missions: (scouting.missions as Raw[]).map(open), reports: (scouting.reports as Raw[]).map(open) },
  };
}

/**
 * v24 → v25 (Paket 4: dünya). Milli takım hocalığının alanları boş gelir: görev, teklif ve geçmiş yoktur, ilk teklif sonraki uygun ayda
 * itibara göre gelebilir. Süren kıta kupaları kurulduğu düzenle biter; üçüncü ön eleme turu sonraki sezonun kurasında başlar.
 */
function v24to25(chunks: SaveChunks): SaveChunks {
  return { ...chunks, intl: { ...(chunks.intl as Raw), job: null, offer: null, quiet: 0, past: [], report: null } };
}

/** v25 → v26 (Paket 5: yeni ligler). Süren kariyerde Avrupa dışı lig yoktur: alan boş gelir, dünya olduğu gibi sürer. */
function v25to26(chunks: SaveChunks): SaveChunks {
  return { ...chunks, world: { ...(chunks.world as Raw), outer: [] } };
}

/**
 * v26 → v27 (Paket 8: kıta kupaları). Durumun biçimi aynıdır; yeni olan, Avrupa dışı kıta kupalarının türleri (7–9), istatistik satırındaki
 * kapsamları (8–10) ve `world.outer` içindeki havuz ülkeleridir. Süren kariyerde o ülkeler yoktur: kupa da kulüp de eklenmez.
 */
function v26to27(chunks: SaveChunks): SaveChunks {
  return { ...chunks };
}

export const MIGRATIONS: readonly Migration[] = [v2to3, v3to4, v4to5, v5to6, v6to7, v7to8, v8to9, v9to10, v10to11, v11to12, v12to13, v13to14, v14to15, v15to16, v16to17, v17to18, v18to19, v19to20, v20to21, v21to22, v22to23, v23to24, v24to25, v25to26, v26to27];

function deepCopy<T>(value: T): T {
  return canonicalParse(canonicalStringify(value)) as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Durumun parçalara ayrıldığı alanlar. `sim` küçük sayaçları ve kuyruğu bir arada tutar. */
const ARRAY_CHUNKS = ['inbox', 'nations', 'clubs', 'players', 'comps', 'fixtures', 'friendlies', 'archive', 'cups', 'managers', 'news'] as const;

/**
 * Oyuncu sezon geçmişi (`PlayerSeasonLine`) kayıtta anahtarsız dizi olarak yazılır: geçmiş satırları kaydın en büyük
 * parçasıdır (on sezonda yarıdan fazlası) ve alan adları satırın üçte ikisini tutar. Sıra bu listedir; okurken iki
 * biçim de kabul edilir (göçlerden nesne biçimi gelir).
 */
const HISTORY_KEYS = ['season', 'clubId', 'scope', 'apps', 'goals', 'assists', 'avg', 'comp', 'mins', 'starts'] as const;

/**
 * Her oyuncuda tekrarlanan öbür küçük kayıtlar da (sezon istatistiği ve yarışma kırılımı, sözleşme ve ücret tarifesi,
 * süre paydası, kulüp değişiklikleri) aynı nedenle anahtarsız yazılır: şema 18'de (54 özellik, alışkanlık, kilo)
 * büyüyen havuzlu dünyanın on sezonluk kaydı alan adlarıyla 21,7 MB'tı (bütçe 20 MB). Okurken iki biçim de kabul edilir.
 */
const STATS_KEYS = ['apps', 'subs', 'mins', 'goals', 'assists', 'yellows', 'reds', 'ratingSum', 'rated', 'motm', 'cleanSheets', 'shots'] as const;
const LINE_KEYS = ['club', 'scope', 'comp', 'stats'] as const;
const CONTRACT_KEYS = [
  'wage', 'start', 'end', 'role', 'clause', 'signing', 'appFee', 'goalBonus', 'steps', 'wageSeason', 'agentBp', 'option', 'disclosed', 'relCut',
] as const;
const STEP_KEYS = ['season', 'wage'] as const;
const AVAIL_KEYS = ['season', 'league', 'all', 'rated', 'ratingSum'] as const;
const DEAL_KEYS = ['day', 'from', 'to', 'fee', 'kind', 'value', 'later', 'months', 'bonus', 'sellOn'] as const;

/**
 * Oyuncu kaydının kendisi de anahtarsız yazılır (şema 19, kodlama değişikliği; durum şekli aynı): 49 alan adı oyuncu
 * başına ~500 bayt tutuyordu ve havuzlu dünyanın sezon sonu kaydı 20 MB bütçesini aşıyordu. Satır bu listenin
 * sırasıyla değerlerdir; listede olmayan alanlar (ör. isteğe bağlı `eligible`) varsa satırın son öğesi onları taşıyan
 * nesnedir. Listedeki bir alanı eksik oyuncu (yalnızca bozuk ya da çok eski durumda olur) nesne olarak kalır, böylece
 * açılan durum yazılanla birebir aynıdır. Okurken iki biçim de kabul edilir (v19'un önceki kayıtları ve göçler nesne).
 */
const PLAYER_KEYS = [
  'id', 'first', 'last', 'nation', 'birth', 'foot', 'height', 'weight', 'attrs', 'pos', 'hidden', 'ca', 'pa', 'cond', 'sharp',
  'played', 'away', 'back', 'ill', 'morale', 'form', 'injury', 'susp', 'yellowAcc', 'suspRed', 'clubId', 'contract', 'joined',
  'value', 'listed', 'forLoan', 'loan', 'pre', 'focus', 'retrain', 'known', 'promise', 'talked', 'wantAway', 'caps', 'intGoals',
  'stats', 'lines', 'history', 'seasonAvail', 'deals', 'data', 'habits', 'habitTrain',
] as const;
const PLAYER_KEY_SET: ReadonlySet<string> = new Set(PLAYER_KEYS);

function toPlayerRow(p: Raw): unknown {
  for (const k of PLAYER_KEYS) if (p[k] === undefined) return p;
  const row: unknown[] = PLAYER_KEYS.map((k) => p[k]);
  const extra: Raw = {};
  let extras = 0;
  for (const k of Object.keys(p).sort()) {
    if (PLAYER_KEY_SET.has(k) || p[k] === undefined) continue;
    extra[k] = p[k];
    extras++;
  }
  if (extras > 0) row.push(extra);
  return row;
}

function fromPlayerRow(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  const n = PLAYER_KEYS.length;
  if (value.length !== n && value.length !== n + 1) corrupt('players.row');
  const out: Raw = {};
  if (value.length === n + 1) {
    const extra = value[n] as unknown;
    if (!isRecord(extra)) corrupt('players.row');
    for (const k of Object.keys(extra)) {
      if (PLAYER_KEY_SET.has(k)) corrupt('players.row');
      out[k] = extra[k];
    }
  }
  PLAYER_KEYS.forEach((k, i) => { out[k] = value[i]; });
  return out;
}

/** Nesneyi anahtar listesinin sırasıyla diziye çevirir (eksik alan null); nesne değilse olduğu gibi bırakır. */
function toRow(keys: readonly string[], value: unknown): unknown {
  return isRecord(value) ? keys.map((k) => value[k] ?? null) : value;
}

/** `toRow`un tersi: dizi değilse olduğu gibi bırakır; uzunluğu tutmayan dizi bozuk kayıttır. */
function fromRow(keys: readonly string[], value: unknown, path: string, legacyTail = false): unknown {
  if (!Array.isArray(value)) return value;
  // `legacyTail` (yalnız eski sürüm örneklerini açan test yardımcısı): son alan sonradan eklenmiştir, eksikse 0 sayılır.
  if (value.length !== keys.length && !(legacyTail && value.length === keys.length - 1)) corrupt(path);
  const out: Raw = {};
  keys.forEach((k, i) => { out[k] = i < value.length ? value[i] : 0; });
  return out;
}

const mapList = (value: unknown, fn: (item: unknown) => unknown): unknown => (Array.isArray(value) ? value.map(fn) : value);

/** Oyuncu listeleri: `players` parçası ve kulüplerin U19 kadroları (aynı oyuncu kaydı). */
function eachPlayerList(chunks: Record<string, unknown>, fn: (players: unknown) => void): void {
  fn(chunks.players);
  if (Array.isArray(chunks.clubs)) for (const c of chunks.clubs as unknown[]) if (isRecord(c)) { fn(c.u19); fn(c.reserve); }
}

/**
 * Parçalardaki anahtarsız oyuncu alt kayıtlarını nesne biçimine açılmış bir kopya (göç testleri eski sürüm kaydını
 * güncel kayıttan bununla kurar).
 */
export function expandPlayerRows(chunks: SaveEnvelope['chunks']): SaveEnvelope['chunks'] {
  const copy = deepCopy<SaveEnvelope['chunks']>(chunks);
  eachPlayerList(copy as Record<string, unknown>, (players) => unpackPlayers(players, true));
  return copy;
}

/**
 * Oyuncunun sayı listeleri (54 özellik, 14 mevki, 14 gizli özellik) kayıtta kısa metin olarak durur (şema 26, kodlama
 * değişikliği; durum şekli aynı): üç yeni lig açıkken on sezonluk kayıt bu listelerle 21,2 MB'tı (bütçe 20 MB = 20,97 milyon bayt).
 * `packBytes` 0..255 arası tam sayıları üçerli kümeyle dört harfe, `packSmall` 0..63 arası sayıları birer harfe yazar. Aralığın
 * dışında sayı varsa liste olduğu gibi kalır. Rakamlarda küçük harf yoktur: rastgele bir dizi kayıtta oyuncu ya da kulüp adına benzemez. Okurken iki biçim de kabul edilir (göçlerden ve eski kayıtlardan liste gelir).
 */
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&()*+,-./:;<=>?@[]^_{|}~';
const DIGIT_OF: ReadonlyMap<string, number> = new Map([...DIGITS].map((c, i) => [c, i]));

function within(list: unknown, max: number): list is number[] {
  if (!Array.isArray(list) || list.length === 0) return false;
  for (const v of list as unknown[]) if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > max) return false;
  return true;
}

export function packBytes(list: unknown): unknown {
  if (!within(list, 255)) return list;
  let out = '';
  for (let i = 0; i < list.length; i += 3) {
    const left = list.length - i;
    const n = list[i]! * 65536 + (left > 1 ? list[i + 1]! : 0) * 256 + (left > 2 ? list[i + 2]! : 0);
    out += DIGITS[n >> 18]! + DIGITS[(n >> 12) & 63]!;
    if (left > 1) out += DIGITS[(n >> 6) & 63]!;
    if (left > 2) out += DIGITS[n & 63]!;
  }
  return out;
}

export function packSmall(list: unknown): unknown {
  if (!within(list, 63)) return list;
  let out = '';
  for (const v of list) out += DIGITS[v]!;
  return out;
}

function digit(text: string, i: number, path: string): number {
  const v = DIGIT_OF.get(text[i]!);
  if (v === undefined) corrupt(path);
  return v;
}

export function unpackBytes(text: unknown, path: string): unknown {
  if (typeof text !== 'string') return text;
  if (text.length === 0 || text.length % 4 === 1) corrupt(path);
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 4) {
    const left = Math.min(4, text.length - i);
    const n = digit(text, i, path) * 262144 + digit(text, i + 1, path) * 4096 + (left > 2 ? digit(text, i + 2, path) : 0) * 64 + (left > 3 ? digit(text, i + 3, path) : 0);
    out.push(n >> 16);
    if (left > 2) out.push((n >> 8) & 255);
    if (left > 3) out.push(n & 255);
  }
  return out;
}

export function unpackSmall(text: unknown, path: string): unknown {
  if (typeof text !== 'string') return text;
  if (text.length === 0) corrupt(path);
  return Array.from(text, (_, i) => digit(text, i, path));
}

/** Oyuncunun kayıt satırı. Girdi değişmez; satır oyuncunun dizilerine (özellikler vb.) başvurur. */
function packPlayer(p: Raw): unknown {
  return toPlayerRow({
    ...p,
    attrs: packBytes(p.attrs),
    pos: packSmall(p.pos),
    hidden: packSmall(p.hidden),
    history: mapList(p.history, (h) => toRow(HISTORY_KEYS, h)),
    stats: toRow(STATS_KEYS, p.stats),
    lines: mapList(p.lines, (l) => (isRecord(l) ? toRow(LINE_KEYS, { ...l, stats: toRow(STATS_KEYS, l.stats) }) : l)),
    contract: isRecord(p.contract) ? toRow(CONTRACT_KEYS, { ...p.contract, steps: mapList(p.contract.steps, (s) => toRow(STEP_KEYS, s)) }) : p.contract,
    seasonAvail: toRow(AVAIL_KEYS, p.seasonAvail),
    deals: mapList(p.deals, (d) => toRow(DEAL_KEYS, d)),
  });
}

const packAny = (p: unknown): unknown => (isRecord(p) ? packPlayer(p) : p);
const packList = (players: unknown): unknown => mapList(players, packAny);

/** Oyuncu kayıtlarını satırdan nesneye açar (alt kayıtlar olduğu gibi kalır). */
function unpackPlayerRecords(players: unknown): void {
  if (!Array.isArray(players)) return;
  const list = players as unknown[];
  for (let i = 0; i < list.length; i++) list[i] = fromPlayerRow(list[i]);
}

/**
 * Parçaların, oyuncu kayıtları nesneye açılmış (alt kayıtları anahtarsız kalmış) bir kopyası: alt kayıt biçimini
 * sınayan testler içindir.
 */
export function expandPlayerRecords(chunks: SaveEnvelope['chunks']): SaveEnvelope['chunks'] {
  const copy = deepCopy<SaveEnvelope['chunks']>(chunks);
  eachPlayerList(copy as Record<string, unknown>, unpackPlayerRecords);
  return copy;
}

function unpackPlayers(players: unknown, legacy = false): void {
  if (!Array.isArray(players)) return;
  unpackPlayerRecords(players);
  for (const p of players as Raw[]) {
    if (!isRecord(p)) continue;
    p.attrs = unpackBytes(p.attrs, 'players.attrs');
    p.pos = unpackSmall(p.pos, 'players.pos');
    p.hidden = unpackSmall(p.hidden, 'players.hidden');
    p.history = mapList(p.history, (h) => fromRow(HISTORY_KEYS, h, 'players.history'));
    p.stats = fromRow(STATS_KEYS, p.stats, 'players.stats');
    p.lines = mapList(p.lines, (raw) => {
      const l = fromRow(LINE_KEYS, raw, 'players.lines');
      return isRecord(l) ? { ...l, stats: fromRow(STATS_KEYS, l.stats, 'players.lines.stats') } : l;
    });
    const c = fromRow(CONTRACT_KEYS, p.contract, 'players.contract', legacy);
    p.contract = isRecord(c)
      ? { ...c, steps: mapList(c.steps, (s) => fromRow(STEP_KEYS, s, 'players.contract.steps')), relCut: typeof c.relCut === 'number' ? c.relCut : 0 }
      : c;
    p.seasonAvail = fromRow(AVAIL_KEYS, p.seasonAvail, 'players.seasonAvail');
    p.deals = mapList(p.deals, (d) => fromRow(DEAL_KEYS, d, 'players.deals'));
  }
}

/** Durumun kayıt zarfı. Dönen değer durumdan bağımsız bir kopyadır. */
export function serializeGame(state: GameState): SaveEnvelope {
  return deepCopy<SaveEnvelope>(envelopeView(state));
}

/** Dilim başına metne çevrilen liste kaydı (oyuncu, kulüp, fikstür…): ağır parçalar böyle bölünür. */
const SLICE_ROWS = 400;

/**
 * Yazılmaya hazır zarf (otomatik ve elle kayıt). `serializeGame` ile aynı içeriktedir, onlarca kat hızlıdır.
 */
export function saveTexts(state: GameState): SaveTexts {
  const work = saveSlices(state);
  for (;;) {
    const step = work.next();
    if (step.done === true) return step.value;
  }
}

/**
 * `saveTexts`in dilimli hâli: her `yield`de çağıran ara verebilir (Worker araya giren dokunuşu yanıtlar). Bitene kadar durum DEĞİŞMEMELİDİR;
 * değişirse yarım kalan metin atılır.
 */
export function* saveSlices(state: GameState): Generator<undefined, SaveTexts, undefined> {
  const { chunks, ...head } = envelopeView(state, false);
  const texts: Record<string, string> = {};
  for (const key of Object.keys(chunks).sort()) {
    const value = chunks[key];
    const row = key === 'players' ? packAny : key === 'clubs' ? clubRow : null;
    if (!Array.isArray(value) || (row === null && value.length <= SLICE_ROWS)) {
      texts[key] = plainStringify(value);
      yield undefined;
      continue;
    }
    const parts: string[] = [];
    // Kulüp satırı onlarca genç oyuncu taşır: dilimi oyuncuya göre küçüktür.
    const size = key === 'clubs' ? SLICE_ROWS / 10 : SLICE_ROWS;
    for (let i = 0; i < value.length; i += size) {
      const slice = value.slice(i, i + size) as unknown[];
      parts.push(plainStringify(row === null ? slice : slice.map(row)).slice(1, -1));
      yield undefined;
    }
    texts[key] = `[${parts.join(',')}]`;
  }
  return { ...head, summary: { ...head.summary }, texts };
}

/** Var olan zarfın yazılmaya hazır biçimi (içe aktarılan kayıt, testler). */
export function envelopeTexts(envelope: SaveEnvelope): SaveTexts {
  const { chunks, ...head } = envelope;
  const texts: Record<string, string> = {};
  for (const key of Object.keys(chunks).sort()) texts[key] = plainStringify(chunks[key]);
  return { ...head, summary: { ...head.summary }, texts };
}

/** `SaveTexts` parçasının değeri. */
export function parseChunk(text: string): unknown {
  return canonicalParse(text);
}

/** Kulübün kayıt satırı: genç ve yedek kadrolar da oyuncu satırıdır. */
const clubRow = (c: unknown): unknown => (isRecord(c) ? { ...c, u19: packList(c.u19), reserve: packList(c.reserve) } : c);

/**
 * Durumun zarf görünümü: kopya değildir, durumun kendi nesnelerine başvurur. Hemen kopyalanır ya da metne çevrilir; değiştirilmez.
 * `packed` değilse oyuncu ve kulüp satırları kurulmaz (dilimli yazım onları kendisi, parça parça kurar).
 */
function envelopeView(state: GameState, packed = true): SaveEnvelope {
  return {
    format: SAVE_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION,
    seed: state.meta.seed,
    packId: state.meta.packId,
    summary: {
      managerName: state.meta.managerName,
      today: state.today,
      club: state.clubs[state.user.clubId]?.name ?? '',
      season: state.season,
    },
    chunks: {
      meta: state.meta,
      pack: state.pack,
      sim: {
        today: state.today, season: state.season, nextSeq: state.nextSeq, nextInboxId: state.nextInboxId,
        nextPlayerId: state.nextPlayerId, queue: state.queue, pending: state.pending, user: state.user,
        nextManagerId: state.nextManagerId, jobs: state.jobs, nextNewsId: state.nextNewsId, press: state.press, media: state.media, talk: state.talk,
        staffPool: state.staffPool, staffBids: state.staffBids, nextStaffId: state.nextStaffId, records: state.records, monthAwards: state.monthAwards,
      },
      inbox: state.inbox,
      nations: state.nations,
      clubs: packed ? state.clubs.map(clubRow) : state.clubs,
      players: packed ? packList(state.players) : state.players,
      comps: state.comps,
      fixtures: state.fixtures,
      friendlies: state.friendlies,
      transfers: state.transfers,
      live: state.live,
      lastMatch: state.lastMatch,
      archive: state.archive,
      scouting: state.scouting,
      world: state.world,
      cups: state.cups,
      managers: state.managers,
      intl: state.intl,
      news: state.news,
    },
  };
}

/** Bilinmeyen bir değerin zarf biçiminde olduğunu doğrular (içeriği taşımaz, kopyalamaz). */
export function assertEnvelope(value: unknown): asserts value is SaveEnvelope {
  if (!isRecord(value) || value.format !== SAVE_FORMAT) throw new EngineError('save.badFormat');
  const v = value.schemaVersion;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new EngineError('save.badFormat');
  if (!isRecord(value.chunks) || !isRecord(value.summary)) throw new EngineError('save.corrupt');
  if (typeof value.seed !== 'string' || typeof value.packId !== 'string') throw new EngineError('save.corrupt');
  if (typeof value.summary.managerName !== 'string' || typeof value.summary.today !== 'number') {
    throw new EngineError('save.corrupt');
  }
}

/** Zarfı hedef şema sürümüne taşır. Girdi değiştirilmez. */
export function migrateEnvelope(
  envelope: SaveEnvelope,
  migrations: readonly Migration[] = MIGRATIONS,
  target: number = SCHEMA_VERSION,
  oldest: number = MIN_SUPPORTED_VERSION,
): SaveEnvelope {
  if (envelope.schemaVersion > target) {
    throw new EngineError('save.tooNew', { version: envelope.schemaVersion, supported: target });
  }
  if (envelope.schemaVersion < oldest) {
    throw new EngineError('save.tooOld', { version: envelope.schemaVersion, supported: oldest });
  }
  let chunks = deepCopy(envelope.chunks);
  for (let version = envelope.schemaVersion; version < target; version++) {
    const step = migrations[version - oldest];
    if (!step) throw new EngineError('save.migrationMissing', { version });
    chunks = step(chunks);
  }
  return { ...envelope, summary: { ...envelope.summary }, schemaVersion: target, chunks };
}

function corrupt(path: string): never {
  throw new EngineError('save.corrupt', {}, path);
}

function num(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) corrupt(path);
  return value;
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') corrupt(path);
  return value;
}

function rec(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) corrupt(path);
  return value;
}

function arr(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) corrupt(path);
  return value;
}

function nullableRec(value: unknown, path: string): Record<string, unknown> | null {
  return value === null || value === undefined ? null : rec(value, path);
}

/**
 * Zarftan oyun durumunu kurar: biçimi doğrular, gerekirse eski sürümden taşır. Parçaların genel şekli
 * ve çapraz başvurular denetlenir; tek tek alanların türü, zarfı yalnızca motor ürettiği için ayrıca
 * doğrulanmaz.
 */
export function deserializeGame(input: unknown): GameState {
  assertEnvelope(input);
  const { chunks } = migrateEnvelope(input);
  // Rezerv listesi sonradan eklenmiş isteğe bağlı alandır: yoksa (şema 19'un önceki yapıları) boş sayılır.
  if (Array.isArray(chunks.clubs)) for (const c of chunks.clubs as unknown[]) if (isRecord(c) && !Array.isArray(c.reserve)) c.reserve = [];
  eachPlayerList(chunks, unpackPlayers);

  const meta = rec(chunks.meta, 'meta');
  const sim = rec(chunks.sim, 'sim');
  const user = rec(sim.user, 'sim.user');
  const transfers = rec(chunks.transfers, 'transfers');
  for (const key of ARRAY_CHUNKS) {
    for (const [i, item] of arr(chunks[key], key).entries()) rec(item, `${key}[${i}]`);
  }
  for (const [i, raw] of arr(sim.queue, 'sim.queue').entries()) {
    const e = rec(raw, `sim.queue[${i}]`);
    num(e.day, 'queue.day');
    num(e.priority, 'queue.priority');
    num(e.seq, 'queue.seq');
    num(e.arg, 'queue.arg');
    str(e.type, 'queue.type');
  }
  for (const [i, raw] of (chunks.inbox as unknown[]).entries()) {
    const item = rec(raw, `inbox[${i}]`);
    num(item.id, 'inbox.id');
    str(item.key, 'inbox.key');
    const params = rec(item.params, `inbox[${i}].params`);
    for (const key of Object.keys(params)) {
      const v = params[key];
      if (typeof v !== 'string' && typeof v !== 'number') corrupt(`inbox[${i}].params`);
    }
  }
  arr(transfers.offers, 'transfers.offers');
  arr(transfers.history, 'transfers.history');
  arr(transfers.shortlist, 'transfers.shortlist');
  arr(transfers.installments, 'transfers.installments');
  arr(transfers.clauses, 'transfers.clauses');
  const scouting = rec(chunks.scouting, 'scouting');
  arr(scouting.missions, 'scouting.missions');
  arr(scouting.reports, 'scouting.reports');
  num(scouting.nextId, 'scouting.nextId');
  const world = rec(chunks.world, 'world');
  arr(world.active, 'world.active');
  arr(world.background, 'world.background');
  arr(world.light, 'world.light');
  arr(world.prev, 'world.prev');
  arr(world.outer, 'world.outer');

  const state = {
    meta: {
      seed: str(meta.seed, 'meta.seed'),
      packId: str(meta.packId, 'meta.packId'),
      managerName: str(meta.managerName, 'meta.managerName'),
      startDay: num(meta.startDay, 'meta.startDay'),
      realCalendar: meta.realCalendar === true,
      data: {
        version: str(rec(meta.data, 'meta.data').version, 'meta.data.version'),
        date: typeof rec(meta.data, 'meta.data').date === 'string' ? (rec(meta.data, 'meta.data').date as string) : '',
        gen: num(rec(meta.data, 'meta.data').gen, 'meta.data.gen'),
        rules: Array.isArray(rec(meta.data, 'meta.data').rules) ? (rec(meta.data, 'meta.data').rules as PackRules[]) : null,
      },
      // Yerel kalibrasyon katmanıyla kurulan kariyerin kipi ve özeti (isteğe bağlı; eski ve katmansız kayıtta yoktur).
      ...(isRecord(meta.calib) && typeof meta.calib.kip === 'string' && typeof meta.calib.digest === 'string' ? { calib: { kip: meta.calib.kip, digest: meta.calib.digest } } : {}),
    },
    pack: nullableRec(chunks.pack, 'pack'),
    today: num(sim.today, 'sim.today'),
    season: num(sim.season, 'sim.season'),
    nextSeq: num(sim.nextSeq, 'sim.nextSeq'),
    nextInboxId: num(sim.nextInboxId, 'sim.nextInboxId'),
    nextPlayerId: num(sim.nextPlayerId, 'sim.nextPlayerId'),
    queue: sim.queue,
    inbox: chunks.inbox,
    nations: chunks.nations,
    clubs: chunks.clubs,
    players: chunks.players,
    comps: chunks.comps,
    fixtures: chunks.fixtures,
    friendlies: chunks.friendlies,
    transfers,
    user: {
      clubId: num(user.clubId, 'sim.user.clubId'),
      rep: num(user.rep, 'sim.user.rep'),
      since: num(user.since, 'sim.user.since'),
      fired: user.fired === true,
      offers: arr(user.offers, 'sim.user.offers'),
      presets: arr(user.presets, 'sim.user.presets'),
      undo: arr(user.undo, 'sim.user.undo'),
      oneOff: nullableRec(user.oneOff, 'sim.user.oneOff'),
      history: arr(user.history, 'sim.user.history'),
      trainLog: arr(user.trainLog, 'sim.user.trainLog'),
      rotation: arr(user.rotation, 'sim.user.rotation'),
    },
    managers: chunks.managers,
    nextManagerId: num(sim.nextManagerId, 'sim.nextManagerId'),
    jobs: arr(sim.jobs, 'sim.jobs'),
    news: chunks.news,
    nextNewsId: num(sim.nextNewsId, 'sim.nextNewsId'),
    press: nullableRec(sim.press, 'sim.press'),
    media: rec(sim.media, 'sim.media'),
    talk: rec(sim.talk, 'sim.talk'),
    staffPool: arr(sim.staffPool, 'sim.staffPool'),
    staffBids: arr(sim.staffBids, 'sim.staffBids'),
    nextStaffId: num(sim.nextStaffId, 'sim.nextStaffId'),
    intl: rec(chunks.intl, 'intl'),
    records: arr(sim.records, 'sim.records'),
    monthAwards: arr(sim.monthAwards, 'sim.monthAwards'),
    pending: nullableRec(sim.pending, 'sim.pending'),
    live: nullableRec(chunks.live, 'live'),
    lastMatch: nullableRec(chunks.lastMatch, 'lastMatch'),
    archive: chunks.archive,
    cups: chunks.cups,
    scouting,
    world,
  } as unknown as GameState;

  let problems: string[];
  try {
    problems = stateProblems(state, 1);
  } catch {
    corrupt('state');
  }
  if (problems.length > 0) corrupt(problems[0]!);
  return state;
}

/** Zarfın dosya metni (kanonik JSON; ikili diziler base64). */
export function encodeSaveFile(envelope: SaveEnvelope): string {
  return canonicalStringify(envelope);
}

/** Dosya metninden zarf. Biçim doğrulanır; sürüm taşıma `deserializeGame` içinde yapılır. */
export function decodeSaveFile(text: string): SaveEnvelope {
  let parsed: unknown;
  try {
    parsed = canonicalParse(text);
  } catch {
    throw new EngineError('save.badFormat');
  }
  assertEnvelope(parsed);
  return parsed;
}

/** Parça metninin özeti ve boyutu; kabuk, değişmeyen parçaları yeniden yazmamak için kullanır. */
export function digestChunk(text: string): { hash: string; size: number } {
  return { hash: hashHex(text), size: text.length };
}
