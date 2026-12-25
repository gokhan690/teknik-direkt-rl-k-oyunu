import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { clubKey, parseLocalLayer, playerKey } from '../datapack/localCalibration';
import { fromYmd } from '../core/gameDate';
import { packKeys, packSquadTeams } from '../datapack/schema';
import { stateProblems } from '../model/integrity';
import { EXTERNAL_OWNER, type GameState } from '../model/state';
import { hashGame } from '../sim/queries';
import { createGame, START_YEAR } from '../sim/newGame';
import { recordDay, startRoster } from './startRoster';

// Katman UYDURMA: gerçek paket kimliklerinden test anında kurulur; ad ve gerçek veri yok.
function squadLayer(kip: string, kadro: Record<string, string | null>, order: 'asc' | 'desc' = 'asc'): Record<string, unknown> {
  const keys = Object.keys(kadro).sort();
  if (order === 'desc') keys.reverse();
  return {
    surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: START_YEAR, kip, oyuncular: {},
    kadro: Object.fromEntries(keys.map((id) => [playerKey(id), { kulup: kadro[id] }])),
  };
}
const make = (calibration?: unknown): GameState => createGame({ seed: 'kadro-1', managerName: 'Test Menajer', clubId: 0, ...(calibration === undefined ? {} : { calibration }) });

const g0 = make();
const code = (g: GameState, clubId: number): string => g.nations[g.clubs[clubId]!.nation]!.code;
/** Kulübün adlı (paket) oyuncuları, güçlüden zayıfa. */
const namedOf = (g: GameState, clubId: number) => g.clubs[clubId]!.squad.map((id) => g.players.find((p) => p.id === id)!).filter((p) => p.data?.key).sort((a, b) => b.ca - a.ca);

describe('güncel kadro kipi (kadro tablosu)', () => {
  const src = 3;
  const dst = 5;
  const mover = namedOf(g0, src)[0]!;
  const leaver = namedOf(g0, src)[1]!;
  const stayer = namedOf(g0, src)[2]!;
  const raw = squadLayer('guncel-2026-27', {
    [mover.data!.key]: clubKey(code(g0, dst), g0.clubs[dst]!.name),
    [leaver.data!.key]: null,
  });
  const g1 = make(raw);
  /** Tablodaki tek satır oyuncuyu bulunduğu kulüpte gösterir: geri kalan herkes için paketin kendi kaydı geçerlidir. */
  const gn = make(squadLayer('guncel-2026-27', { [stayer.data!.key]: clubKey(code(g0, src), g0.clubs[src]!.name) }));

  it('eşleşen oyuncu yeni kulübüne geçer; null olan oyun dünyasından çıkar; öteki aynı kalır', () => {
    const moved = g1.players.find((p) => p.data?.key === mover.data!.key)!;
    expect(moved.clubId).toBe(dst);
    expect(g1.clubs[dst]!.squad).toContain(moved.id);
    expect(g1.clubs[src]!.squad).not.toContain(moved.id);
    expect(g1.players.find((p) => p.data?.key === leaver.data!.key)).toBeUndefined();
    expect(g1.players.find((p) => p.data?.key === stayer.data!.key)!.clubId).toBe(src);
    expect(g1.meta.calib?.kip).toBe('guncel-2026-27');
  });

  it('boşalan yer tohumdan üretilen oyuncuyla dolar: kulüp kadro boyu korunur, hedef kulüp planı aşmaz', () => {
    // Boşalan yuva tohumdan üretilen oyuncuyla dolar; kadro planı üstündeki yedekler (V4.1) boşalan yuvayı kapatır, plan altına inilmez.
    expect(g1.clubs[src]!.squad).toHaveLength(Math.max(BALANCE.world.squadSize, g0.clubs[src]!.squad.length - 2));
    expect(g1.clubs[dst]!.squad.length).toBeLessThanOrEqual(Math.max(g0.clubs[dst]!.squad.length, BALANCE.world.squadSize) + 1);
    expect(stateProblems(g1)).toEqual([]);
    // Başka kulüplerin adlı oyuncuları yerinde (ölçü: hiçbir oyuncuyu taşımayan bir tabloyla kurulan aynı güncel dünya).
    for (const c of gn.clubs) {
      if (c.id === src || c.id === dst) continue;
      expect(namedOf(g1, c.id).map((p) => p.data!.key)).toEqual(namedOf(gn, c.id).map((p) => p.data!.key));
    }
  });

  it('deterministik: aynı katman = aynı özet; JSON sırası önemsiz; kip temmuz ise kadro yok sayılır', () => {
    expect(hashGame(make(squadLayer('guncel-2026-27', JSON.parse(JSON.stringify(Object.fromEntries(Object.entries({ [mover.data!.key]: clubKey(code(g0, dst), g0.clubs[dst]!.name), [leaver.data!.key]: null })))), 'desc')))).toBe(hashGame(g1));
    const asJuly = make({ ...raw, kip: 'temmuz-2026' });
    expect(asJuly.players.find((p) => p.data?.key === mover.data!.key)!.clubId).toBe(src);
    expect(asJuly.players.find((p) => p.data?.key === leaver.data!.key)).toBeDefined();
  });

  it('çözülemeyen kulüp başvurusu oyuncuyu yerinde bırakır (atlanır)', () => {
    const g = make(squadLayer('guncel-2026-27', { [mover.data!.key]: 'k0000000000000000' }));
    expect(g.players.find((p) => p.data?.key === mover.data!.key)!.clubId).toBe(src);
    // Atlanan satır dünyanın geri kalanını etkilemez: taşınmasız güncel dünyayla aynı oyuncular.
    expect(g.players.map((p) => p.data?.key ?? null)).toEqual(gn.players.map((p) => p.data?.key ?? null));
  });

  it('düz "ülke|kulüp" başvurusu da kabul edilir', () => {
    const g = make(squadLayer('guncel-2026-27', { [mover.data!.key]: `${code(g0, dst)}|${g0.clubs[dst]!.name}` }));
    expect(g.players.find((p) => p.data?.key === mover.data!.key)!.clubId).toBe(dst);
  });

  describe('tabloda satırı olmayan oyuncu: paketin kendi kaydı', () => {
    const keys = packKeys(DEFAULT_PACK);
    const entries = packSquadTeams(DEFAULT_PACK.nations).flatMap((t) => t.players.map((p) => ({ p, key: keys.get(p)!, club: t.name })));
    const clubOf = (g: GameState): Map<string, string> => {
      const out = new Map<string, string>();
      for (const c of g.clubs) for (const p of [...namedOf(g, c.id), ...c.reserve]) if (p.data?.key) out.set(p.data.key, c.name);
      return out;
    };
    const july = clubOf(g0);
    const now = clubOf(gn);

    it('kulübünden ayrılmış (`left`) oyuncu güncel dünyada yoktur; 1 Temmuz dünyasında kulübündedir', () => {
      const gone = entries.filter((x) => x.p.left !== undefined && july.has(x.key));
      expect(gone.length).toBeGreaterThan(5); // yalnız Türkiye yüklü
      expect(gone.filter((x) => now.has(x.key))).toEqual([]);
      expect(gn.players.filter((p) => gone.some((x) => x.key === p.data?.key))).toEqual([]);
    });

    it('1 Temmuz sonrası gelen (`move`) oyuncu eski kulübünde değil paketteki kulübünde başlar', () => {
      const came = entries.filter((x) => x.p.move !== undefined && !x.p.left && !x.p.loan && july.has(x.key) && july.get(x.key) !== x.club && now.has(x.key));
      expect(came.length).toBeGreaterThan(20);
      expect(came.filter((x) => now.get(x.key) !== x.club).map((x) => x.key)).toEqual([]);
    });

    it('tabloda satırı varsa tablo geçerlidir: `left` kaydı olan oyuncu satırındaki kulüpte kalır', () => {
      const x = entries.find((e) => e.p.left !== undefined && july.get(e.key) === e.club)!;
      const team = packSquadTeams(DEFAULT_PACK.nations).find((t) => t.players.includes(x.p))!;
      const g = make(squadLayer('guncel-2026-27', { [x.key]: clubKey(team.nation.code, team.name) }));
      expect(clubOf(g).get(x.key)).toBe(x.club);
    });

    it('dolgu oyuncusu kulübün paketteki 18. gerçek oyuncusunun başlangıç düzeyini aşmaz; kadro bütünlüğü bozulmaz', () => {
      let fill = 0;
      for (const c of gn.clubs) {
        const named = namedOf(gn, c.id);
        if (named.length < 11) continue;
        const cap = named[Math.min(BALANCE.world.fillRankCurrent, named.length) - 1]!.ca;
        for (const id of c.squad) {
          const p = gn.players.find((x) => x.id === id)!;
          if (p.data?.key) continue;
          fill++;
          expect(p.ca, `${c.name} ${p.ca}/${cap}`).toBeLessThanOrEqual(cap + 1);
        }
      }
      expect(fill).toBeGreaterThan(0);
      expect(stateProblems(gn)).toEqual([]);
    });
  });

  it('yabancı sınırı: bu sezon düzenli oynayan yabancı A takımdadır; rezerve, ilk 11 dışında kalan ve hiç oynamamış yabancı gider', () => {
    const limit = DEFAULT_PACK.nations[0]!.foreignLimit;
    const entries = new Map(packSquadTeams(DEFAULT_PACK.nations).flatMap((t) => t.players).map((p) => [packKeys(DEFAULT_PACK).get(p)!, p] as const));
    const yabanci = (key: string | undefined): boolean => key !== undefined && (entries.get(key)?.nat ?? 'TUR') !== 'TUR' && !entries.get(key)!.loan;
    let sinanan = 0;
    for (const c of gn.clubs) {
      const takim = namedOf(gn, c.id);
      const disarida = c.reserve.filter((p) => yabanci(p.data?.key)).sort((x, y) => y.ca - x.ca)[0];
      const yedek = takim.slice(BALANCE.world.regularCore).filter((p) => yabanci(p.data!.key));
      if (!disarida || yedek.length === 0 || takim.filter((p) => p.nation !== c.nation).length < limit) continue;
      if (disarida.ca < yedek.at(-1)!.ca - 10) continue; // çok zayıfsa oynadığı maç da yetmez (`regulars.ts` güç sınırı)
      sinanan++;
      const mac = { [playerKey(disarida.data!.key)]: 15, ...Object.fromEntries(yedek.map((p) => [playerKey(p.data!.key), 0])) };
      const g = make({ ...squadLayer('guncel-2026-27', { [stayer.data!.key]: clubKey(code(g0, src), g0.clubs[src]!.name) }), mac });
      const simdi = namedOf(g, c.id);
      expect(simdi.map((p) => p.data!.key), c.name).toContain(disarida.data!.key);
      expect(simdi.filter((p) => p.nation !== c.nation).length).toBeLessThanOrEqual(limit);
      const giden = g.clubs[c.id]!.reserve.filter((p) => takim.some((q) => q.data!.key === p.data?.key));
      expect(giden.every((p) => yedek.some((q) => q.data!.key === p.data!.key)), c.name).toBe(true);
    }
    expect(sinanan).toBeGreaterThan(0);
  });

  describe('kadro günü bilinen katman (`gun`): sözleşme bitişi, kiralık, ayak ve boy', () => {
    const GUN = `${START_YEAR}-12-24`;
    const keys = packKeys(DEFAULT_PACK);
    const teams = packSquadTeams(DEFAULT_PACK.nations);
    const entries = teams.flatMap((t) => t.players.map((p) => ({ p, key: keys.get(p)!, club: t.name })));
    const byId = new Map(entries.map((e) => [e.key, e]));
    // İki dünyada da (1 Temmuz ve güncel) paketteki kulübünde duran, kiralık olmayan oyuncular.
    const temmuzda = new Set(namedOf(g0, dst).map((p) => p.data!.key));
    const [uzayan, kiralik, disaridan, kalan] = namedOf(gn, dst)
      .filter((p) => temmuzda.has(p.data!.key) && byId.get(p.data!.key)!.club === g0.clubs[dst]!.name && !byId.get(p.data!.key)!.p.loan);
    const son = (y: number) => fromYmd(y, 6, 30);
    const sahip = g0.clubs[src]!;
    const layer = {
      ...squadLayer('guncel-2026-27', { [stayer.data!.key]: clubKey(code(g0, src), sahip.name) }),
      gun: GUN,
      sozlesme: { [playerKey(uzayan!.data!.key)]: START_YEAR + 5, [playerKey(kiralik!.data!.key)]: START_YEAR + 4 },
      kira: { [playerKey(kiralik!.data!.key)]: [clubKey(code(g0, src), sahip.name), START_YEAR + 1], [playerKey(disaridan!.data!.key)]: [null, START_YEAR + 1] },
      beden: { [playerKey(uzayan!.data!.key)]: 'B' },
    };
    const ayak = parseLocalLayer(layer, START_YEAR).body!.get(playerKey(uzayan!.data!.key))!.foot;
    const g = make(layer);
    const oku = (w: GameState, id: string) => w.players.find((p) => p.data?.key === id)!;

    it('bitişi bilinen sözleşme o yılın 30 Haziran\'ında biter; ayağı bilinen oyuncu o ayaklıdır', () => {
      const p = oku(g, uzayan!.data!.key);
      expect(p.contract!.end).toBe(son(START_YEAR + 5));
      expect(p.foot).toBe(ayak);
      expect(p.foot).not.toBe(uzayan!.foot);
      expect(p.contract!.wage).toBeGreaterThan(0);
    });

    it('kiralık, sahibine bağlı başlar ve sözleşmesi sahibiyledir; sahibi oyunda olmayanın sözleşmesi kiralık dönemden önce bitmez', () => {
      const a = oku(g, kiralik!.data!.key);
      expect(a.clubId).toBe(dst);
      expect(a.loan).toMatchObject({ from: src, owner: null, until: son(START_YEAR + 1), option: 0 });
      expect(g.clubs[src]!.loanedOut).toContain(a.id);
      expect(a.contract!.end).toBe(son(START_YEAR + 4));
      const b = oku(g, disaridan!.data!.key);
      expect(b.loan).toMatchObject({ from: EXTERNAL_OWNER, until: son(START_YEAR + 1) });
      expect(b.contract!.end).toBeGreaterThanOrEqual(son(START_YEAR + 2));
      expect(stateProblems(g)).toEqual([]);
    });

    it('katmanda satırı olmayan oyuncunun sözleşmesi, ayağı ve kulübü değişmez; `gun` yoksa bölümler sayılmaz', () => {
      const p = oku(g, kalan!.data!.key);
      const q = oku(gn, kalan!.data!.key);
      expect([p.clubId, p.foot, p.loan, p.contract!.end]).toEqual([q.clubId, q.foot, q.loan, q.contract!.end]);
      const temmuz = make({ ...layer, kip: 'temmuz-2026' });
      const r = oku(temmuz, kiralik!.data!.key);
      expect(r.loan).toBeNull();
      expect(oku(temmuz, uzayan!.data!.key).contract!.end).toBe(oku(g0, uzayan!.data!.key).contract!.end);
    });

    it('paketin kendi kiralık kaydı geçerlidir; sahibi yazmıyorsa katmandaki sahip eklenir', () => {
      const e = entries.find((x) => x.p.loan && x.p.loan.owner === undefined && x.p.loan.until > START_YEAR && g0.clubs.some((c) => c.nation === 0 && c.name === x.club && c.id !== src))!;
      expect(e).toBeDefined();
      const row = { [playerKey(e.key)]: { kulup: clubKey('TUR', e.club) } };
      const once = make({ ...layer, kadro: row, kira: {} });
      const sonra = make({ ...layer, kadro: row, kira: { [playerKey(e.key)]: [clubKey(code(g0, src), sahip.name), e.p.loan!.until] } });
      expect(oku(once, e.key).loan!.from).toBe(EXTERNAL_OWNER);
      expect(oku(sonra, e.key).loan).toMatchObject({ from: src, until: son(e.p.loan!.until), option: oku(once, e.key).loan!.option });
    });

    it('sözleşme kaydı, oyuncu paketteki kulübündeyse kadro gününe, başka kulüpteyse hiçbir güne, öteki kiplerde kariyerin ilk gününe göre okunur', () => {
      const roster = startRoster(DEFAULT_PACK, fromYmd(START_YEAR, 7, 1));
      const [x, y] = entries;
      expect(recordDay(roster, x!.p)).toBe(`${START_YEAR}-07-01`);
      roster.current = { asOf: GUN, home: new Set([x!.p]), clubs: new Map() };
      expect(recordDay(roster, x!.p)).toBe(GUN);
      expect(recordDay(roster, y!.p)).toBe('');
    });
  });
});
