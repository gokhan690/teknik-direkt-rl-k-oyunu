/**
 * Kariyer başlangıcının kadroları. Paket kadroları kaynağın okunduğu günü gösterir; oyuncunun bu kulübe gelişi
 * (`move`) başlangıçtan sonraysa başlangıçta orada gösterilmez:
 * - eski kulübü paketteyse orada başlar (kadro planını aşan adlı oyuncuları dünya üretimi `worldRoster` ile keser),
 * - serbest geldiyse kendi ülkesinin serbest oyuncularına girer,
 * - eski kulübü pakette değilse (yurt dışındaki yüklenmemiş bir kulüp) başlangıç dünyasında yer almaz.
 * Başlangıçta yürüyen kiralık (`loan`, açıklandığı gün başlangıçtan önce ve bitişi sonra) sahibi kulübe bağlanır. Güncel kadro kipinde kadro
 * kaynağın okunduğu günün kadrosudur: paketteki kulübünde başlayan oyuncunun sözleşme ve kiralık kaydı da o güne kadar geçerlidir (`recordDay`).
 */

import { fromYmd, toYmd } from '../core/gameDate';
import { packJoin, packSquadTeams, type DataPack, type PackLoan, type PackSquadPlayer } from '../datapack/schema';
import { playerKey, type LocalCalibration } from '../datapack/localCalibration';
import type { NamedPlayer } from './packPlayer';
import type { Day } from '../core/gameDate';
import { EXTERNAL_OWNER, type Club, type Player } from '../model/state';
import { roundMoney } from '../player/value';
import { toGameMoney } from './packData';

export interface PendingLoan {
  player: number;
  loan: PackLoan;
}

export interface StartRoster {
  /** Başlangıç günü (YYYY-AA-GG). */
  asOf: string;
  /** `ülke|kulüp` → başlangıçtaki adlı kadro. */
  squads: Map<string, PackSquadPlayer[]>;
  /** Serbest başlayan adlı oyuncular ve geldikleri kulübün ülkesi (paket indeksi). */
  free: { nation: number; entry: PackSquadPlayer }[];
  /** Başlangıç dünyasında yer almayan (eski kulübü pakette olmayan) oyuncu sayısı. */
  absent: number;
  /**
   * `ülke|kulüp` → paket kadrosunda olup başlangıçtan sonra gelen (başlangıçta orada olmayan) oyuncular. 1 Temmuz'da
   * kulübün kadrosunda onların yerinde, sonradan ayrılan (paketin okunduğu gün kadroda olmayan) oyuncular vardı:
   * dünya üretimi bu yuvaları kulübün kadro kademesine göre üretilmiş oyuncularla doldurur.
   */
  late: Map<string, PackSquadPlayer[]>;
  /** Üretim sırasında toplanan, başlangıçta yürüyen kiralıklar. */
  loans: PendingLoan[];
  /** Kadro planı dolu olduğu için başlangıç dünyasına alınmayan adlı oyuncular (`pickNamed`). */
  capped: number;
  /** Kesilen her kayıt ve kesildiği kadro (`ülke|kulüp`); denetim için (`startStatus`). */
  cut: Map<PackSquadPlayer, string>;
  /**
   * Kadro planına sığmayan ama kulübünün gerçek oyuncusu olarak yedek (kadro dışı) listede başlayanlar ve kulüpleri
   * (`BALANCE.world.startReserve` açıkken `cut` yerine; `worldRoster`). `squads` listesinde DEĞİLDİR: kulübün `reserve` listesinde
   * (`club.reserve`, `placeReserve`) üretilir.
   */
  reserve: Map<PackSquadPlayer, string>;
  /**
   * `ülke|kulüp` → kadro planına sığmayıp kulübün U19 kadrosunda başlayan adlı gençler (`worldRoster`). Bunlar
   * `cut`/`capped` içinde sayılmaz; U19'a o kadar az genç üretilir (`seedU19`).
   */
  youth: Map<string, PackSquadPlayer[]>;
  /** Yerel kalibrasyon katmanı (yalnız yeni oyun kurulurken; `datapack/localCalibration.ts`). Yoksa dünya üretimi değişmez. */
  calibration?: LocalCalibration;
  /**
   * Kadro günü bilinen güncel kipte (`LocalCalibration.asOf`): o gün, paketteki kulübünde başlayan oyuncular ve kulüp anahtarı → paket kulübünün
   * adı (`localRoster.ts` doldurur). Yoksa kayıtlar başlangıç gününe göre okunur.
   */
  current?: { asOf: string; home: ReadonlySet<PackSquadPlayer>; clubs: ReadonlyMap<string, string> };
  /**
   * Güncel kadro kipinde kadro kesiminden önce üretilmiş adlı oyuncular (`worldgen.ts worldRoster`): kesim ve kadro sırası paket gücüne göre değil,
   * katmanla düzeltilmiş son güce göredir. Dünya üretimi aynı nesneyi kullanır (iki kez üretilmez); `market` üretildiği pazar düzeyidir.
   */
  made?: Map<PackSquadPlayer, { named: NamedPlayer; market: number }>;
}

export function isoDay(day: Day): string {
  const { year, month, day: d } = toYmd(day);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function startRoster(pack: DataPack, startDay: Day): StartRoster {
  const asOf = isoDay(startDay);
  const startYear = toYmd(startDay).year;
  const squads = new Map<string, PackSquadPlayer[]>();
  const late = new Map<string, PackSquadPlayer[]>();
  const where = new Map<string, string>();
  const free: StartRoster['free'] = [];
  const moved: { entry: PackSquadPlayer; from: string }[] = [];
  let absent = 0;
  const index = new Map(pack.nations.map((n, i) => [n, i] as const));
  // Ligdeki hazır kulüpler ve (V3) hafif kıta ülkelerinin kulüpleri; hafif kulüp yalnızca o ülke yüklenince dünyadadır.
  for (const team of packSquadTeams(pack.nations)) {
    const key = `${team.nation.code}|${team.name}`;
    if (!where.has(team.name)) where.set(team.name, key);
    const list: PackSquadPlayer[] = [];
    const after: PackSquadPlayer[] = [];
    for (const entry of team.players) {
      // Katılış günü: açık geliş kaydı ya da tam tarihli `since`. Günü bilinmeyen (yalnız yıl) kayıt başlangıçta
      // kulübünde sayılır (tahmin; `packJoin().est`). Geliş kaydı olmadan başlangıçtan sonra katılanın eski kulübü
      // bilinmez: başlangıç dünyasında yer almaz.
      const join = packJoin(entry, startYear).date;
      if (join === null || join <= asOf) {
        list.push(entry);
        continue;
      }
      after.push(entry);
      const move = entry.move;
      if (move?.from !== undefined) moved.push({ entry, from: move.from });
      else if (move?.free) free.push({ nation: index.get(team.nation)!, entry });
      else absent++;
    }
    squads.set(key, list);
    late.set(key, after);
  }
  for (const { entry, from } of moved) {
    const key = where.get(from);
    if (key === undefined) absent++;
    else squads.get(key)!.push(entry);
  }
  return { asOf, squads, free, absent, late, loans: [], capped: 0, cut: new Map(), reserve: new Map(), youth: new Map() };
}

/** Başlangıçta yürüyen kiralığın kaydı (oyuncu kiralayan kulüpte üretildikten sonra çağrılır). */
export function startLoanActive(loan: PackLoan | undefined, asOf: string, today: Day): boolean {
  return loan !== undefined && loan.date <= asOf && fromYmd(loan.until, 6, 30) > today;
}

/**
 * Oyuncunun paketteki sözleşme ve kiralık kaydının hangi güne kadar açıklanmışsa sayılacağı. Kadro günü bilinen güncel kipte o gün; oyuncu orada
 * paketteki kulübünden başka kulüpteyse kayıt o kulübe ait değildir (boş metin: hiçbir kayıt sayılmaz). Öteki kiplerde kariyerin ilk günü.
 */
export function recordDay(roster: StartRoster, entry: PackSquadPlayer): string {
  if (!roster.current) return roster.asOf;
  return roster.current.home.has(entry) ? roster.current.asOf : '';
}

/**
 * Oyuncunun kariyer başında yürüyen kiralığı (`packId`: paket kimliği); yoksa null. Paketin geçerli kaydı (`recordDay`) önce gelir, çünkü bedelini ve
 * satın alma opsiyonunu da taşır; sahibi yazmıyorsa katmandaki sahip eklenir. Paket kaydı yoksa katmanın kiralığı (`LocalCalibration.loans`) geçerlidir.
 */
export function startLoanOf(roster: StartRoster, entry: PackSquadPlayer, packId: string, today: Day): PackLoan | null {
  const own = startLoanActive(entry.loan, recordDay(roster, entry), today) ? entry.loan! : null;
  const layer = roster.current ? roster.calibration?.loans?.get(playerKey(packId)) : undefined;
  if (layer === undefined || fromYmd(layer.until, 6, 30) <= today) return own;
  const owner = layer.owner === null ? undefined : roster.current!.clubs.get(layer.owner);
  if (own) return own.owner === undefined && owner !== undefined ? { ...own, owner } : own;
  return { until: layer.until, ...(owner === undefined ? {} : { owner }), src: 'kadro', date: roster.current!.asOf };
}

/**
 * Toplanan kiralıkları sahibi kulübe bağlar. Sahibi yüklenmemiş kulüpse (yurt dışı ya da açılmamış lig) oyuncu yine
 * kiralıktır: bonservisi kiralayan kulübe geçmez, kiralama bitince dünyadan ayrılır (`EXTERNAL_OWNER`).
 */
export function applyStartLoans(pack: DataPack, world: { clubs: Club[]; players: Player[] }, loans: readonly PendingLoan[]): void {
  for (const { player: id, loan } of loans) {
    const player = world.players.find((p) => p.id === id);
    if (!player || player.clubId === null) continue;
    const owner = loan.owner === undefined ? undefined : world.clubs.find((c) => c.name === loan.owner && c.id !== player.clubId);
    const buy = loan.buy === undefined ? null : toGameMoney(pack, { cur: loan.cur ?? 'EUR', src: loan.src, date: loan.date }, loan.buy);
    player.loan = {
      from: owner ? owner.id : EXTERNAL_OWNER, owner: owner ? null : (loan.owner ?? null), until: fromYmd(loan.until, 6, 30),
      share: loan.share ?? 100, option: buy === null ? 0 : roundMoney(buy),
    };
    if (owner) owner.loanedOut.push(player.id);
    // Sahibi dünyada olmayan kiralığın sözleşmesi sahibiyledir; kiralama bitmeden sona eremez (yoksa kiralayan kulüp
    // sezon sonunda oyuncuyu kendi oyuncusu gibi yeniler ya da serbest bırakırdı).
    else if (player.contract && player.contract.end < player.loan.until) player.contract.end = player.loan.until;
  }
}
