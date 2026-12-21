/**
 * Katmandaki DOĞRULANMIŞ tarihli transferleri (`LocalCalibration.moves`, katman alanı `tarihliIslemler`) kariyerde kendi gününde işleyen
 * planlı geçişler olarak kurar (V8). Yalnız gerçek takvim açıkken (`meta.realCalendar`) ve yalnız `temmuz-2026` katmanında çalışır.
 *
 * Kurallar:
 * - Başlangıç gününe KADAR (dahil) olan işlem başlangıç kadrosunda zaten uygulanmıştır: kurulmaz. Güncel kadro katmanında (`guncel-2026-27`) katman
 *   işlemleri hiç okunmaz (`parseLocalLayer`), ayrıca kadro tablosunda olan oyuncu için paketin tarihli gelişi de kurulmaz (`layerSkipKeys`):
 *   güncel kadroya yansımış geçiş ikinci kez uygulanmaz.
 * - Geçiş günü sabahı, o günün maçlarından önce, tam bir kez (`runPlannedMoves`): oyuncu kulüp değiştirir, bedel iki kulübün defterine/kasasına,
 *   sözleşme ve kayıt listesi olağan `executeTransfer`/`startLoan` yolundan geçer. Önceki gün oyuncu eski kulübündedir.
 * - Bedel kaynakta açık yazılıysa odur; yoksa işlem günü oyuncunun piyasa değerinden TAHMİN edilir (`est`). Maaş: pakette kaynaklı ve başlangıçtan sonra
 *   açıklanmış sözleşme varsa o (`sourcedTerms`), yoksa motorun tahmini (`standardTerms`).
 * - Kiralık + sonradan gelen "kiralıktan dönüş" aynı çift için tek kiralamaya birleşir (bitiş = dönüş gününden bir önceki gün). Tek başına dönüş, oyuncu
 *   o sırada gerçekten o kiralamadaysa kurulur.
 * - Aynı oyuncunun zinciri (ör. kalıcı geçiş, sonra kiralama) birden çok planlı geçiş olarak kurulur; her biri kendi gününde sahibini yeniden doğrular.
 * - Kullanıcının kulübü alıcıysa geçiş dayatılmaz; satıcıysa alıcının teklifi olarak gelir (`runPlannedMoves`, mevcut gerçek takvim kuralı). Dönüş /
 *   dünyadan ayrılış / serbest kalma kullanıcının kulübünü ilgilendiriyorsa kurulmaz (yalnız sayılır).
 * - Kadro doluysa oyuncu kaybolmaz: kadroya girer, kayıt listesi ve sezon devri kadro sınırlarını olağan yoldan uygular.
 * Kaynağı olmayan (doğrulanmamış, çelişkili, tarihi doğrulanamayan) kayıt katmana hiç yazılmaz; motor yalnız bu alanı okur.
 */

import { fromYmd, toYmd, type Day } from '../core/gameDate';
import { clubKey, playerKey, type LayerMove, type LocalCalibration } from '../datapack/localCalibration';
import { isVerifiedSource, packKeys, packSquadTeams, type PackSquadPlayer } from '../datapack/schema';
import type { Club, GameState, Player, PlannedMove } from '../model/state';
import { promoteReserve } from '../youth/reserve';
import { dealCost } from '../world/dealCost';
import { packOf } from '../world/pack';
import { isoDay } from '../world/startRoster';
import { standardTerms } from './contract';
import { cashDeal } from './deal';
import { ownerOf } from './owner';

export interface LayerMoveReport {
  /** Kurulan planlı geçiş sayısı (tür kırılımı aşağıda). */
  planned: number;
  transfer: number;
  loan: number;
  loanReturn: number;
  exit: number;
  release: number;
  /** Kiralık + dönüş çiftinin tek kiralamaya birleştirilmesi. */
  folded: number;
  /** Başlangıç gününe kadar olan işlem (başlangıç kadrosunda zaten uygulanmış). */
  beforeStart: number;
  /** Atlananlar: neden → adet. */
  skipped: Record<string, number>;
}

const SKIP_REASONS = ['noPlayer', 'clubNotInWorld', 'ownerMismatch', 'toUser', 'userInvolved', 'noLoanToReturn', 'outsideLoan', 'badLoanSpan', 'sameClub'] as const;

function emptyReport(): LayerMoveReport {
  const skipped: Record<string, number> = {};
  for (const r of SKIP_REASONS) skipped[r] = 0;
  return { planned: 0, transfer: 0, loan: 0, loanReturn: 0, exit: 0, release: 0, folded: 0, beforeStart: 0, skipped };
}

function dayOf(iso: string): Day {
  return fromYmd(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), Number(iso.slice(8, 10)));
}

/** Kiralamanın varsayılan bitişi: işlem gününden sonra gelen ilk 30 Haziran. */
function seasonEnd(join: Day): Day {
  const { year, month } = toYmd(join);
  return fromYmd(month >= 7 ? year + 1 : year, 6, 30);
}

/**
 * Pakette kaynaklı, başlangıçtan SONRA açıklanmış sözleşmenin şartları (ücret kuru biliniyorsa); yoksa null (olağan tahmin).
 * Başlangıçtan önce açıklanmış sözleşme başlangıç kulübünde zaten uygulanmıştır, yeni kulüpte yeniden uygulanmaz.
 */
export function sourcedTerms(state: GameState, entry: PackSquadPlayer | undefined, player: Player, to: Club): ReturnType<typeof standardTerms> | null {
  const d = entry?.deal;
  if (!d) return null;
  const pack = packOf(state);
  if (d.date <= isoDay(state.meta.startDay) || !isVerifiedSource(pack, d.src)) return null;
  const cost = dealCost(pack, d, state.season);
  if (cost.weekly === null) return null;
  const years = d.until !== undefined && d.until > state.season ? Math.min(6, d.until - state.season) : 3;
  const base = standardTerms(state, player, to, years);
  return { ...base, wage: cost.weekly, ...(cost.signing === null ? {} : { signing: cost.signing }) };
}

interface Index {
  byKey: Map<string, Player>;
  reserve: Map<string, Club>;
  clubs: Map<string, Club>;
  entries: Map<string, PackSquadPlayer>;
}

function indexState(state: GameState): Index {
  const byKey = new Map<string, Player>();
  for (const p of state.players) if (p.data) byKey.set(playerKey(p.data.key), p);
  const reserve = new Map<string, Club>();
  for (const c of state.clubs) for (const p of c.reserve) if (p.data) { const k = playerKey(p.data.key); byKey.set(k, p); reserve.set(k, c); }
  const clubs = new Map<string, Club>();
  for (const c of state.clubs) {
    const code = state.nations[c.nation]!.code;
    clubs.set(`${code}|${c.name}`, c);
    clubs.set(clubKey(code, c.name), c);
  }
  const entries = new Map<string, PackSquadPlayer>();
  const pack = packOf(state);
  const keys = packKeys(pack);
  for (const team of packSquadTeams(pack.nations)) for (const e of team.players) entries.set(playerKey(keys.get(e) ?? ''), e);
  return { byKey, reserve, clubs, entries };
}

/**
 * Paketin tarihli gelişi kurulmayacak oyuncular (paket kimliği): katmanın doğrulanmış işlemi olanlar ve güncel kadro tablosunda olanlar.
 * Katman yoksa boş küme.
 */
export function layerSkipKeys(state: GameState, cal: LocalCalibration | undefined): Set<string> {
  const out = new Set<string>();
  if (!cal) return out;
  const pack = packOf(state);
  const keys = packKeys(pack);
  const layerPlayers = new Set<string>(cal.moves?.map((m) => m.player) ?? []);
  for (const team of packSquadTeams(pack.nations)) {
    for (const e of team.players) {
      const id = keys.get(e) ?? '';
      const lk = playerKey(id);
      if (layerPlayers.has(lk) || (cal.squad !== null && cal.squad.has(lk))) out.add(id);
    }
  }
  return out;
}

export function seedLayerMoves(state: GameState, cal: LocalCalibration | undefined): LayerMoveReport {
  const report = emptyReport();
  if (!cal || cal.moves === null || cal.moves.length === 0 || !state.meta.realCalendar) return report;
  const asOf = isoDay(state.meta.startDay);
  const startDay = state.meta.startDay;
  const user = state.user.clubId;
  const idx = indexState(state);

  // Oyuncu başına işlem listesi (katman sırası zaten gün, oyuncu anahtarı sıralıdır).
  const perPlayer = new Map<string, LayerMove[]>();
  for (const m of cal.moves) {
    if (m.day <= asOf) { report.beforeStart++; continue; }
    const l = perPlayer.get(m.player) ?? [];
    l.push(m);
    perPlayer.set(m.player, l);
  }
  const order = [...perPlayer.keys()].sort();
  const skip = (reason: (typeof SKIP_REASONS)[number]) => { report.skipped[reason] = (report.skipped[reason] ?? 0) + 1; };

  // Kurulum sırası: önce tüm oyuncuların ilk işlemi gününe göre değil, (gün, oyuncu) sırasıyla sabit olsun diye önce toplanır.
  interface Pending { day: Day; key: string; move: Omit<PlannedMove, 'id'>; promote: boolean }
  const pending: Pending[] = [];

  for (const key of order) {
    const list = perPlayer.get(key)!;
    const player = idx.byKey.get(key);
    if (!player) { list.forEach(() => skip('noPlayer')); continue; }
    const resolve = (ref: string | null): { club: Club | null; known: boolean } => {
      if (ref === null) return { club: null, known: true };
      const c = idx.clubs.get(ref);
      return c ? { club: c, known: true } : { club: null, known: false };
    };
    // Bu oyuncunun beklenen sahibi (zincirde önceki işleme göre ilerler); ilk işlemde gerçek durumla karşılaştırılır.
    let owner: number | null = ownerOf(player);
    let first = true;
    const used = new Set<number>(); // birleştirilmiş (kiralık + dönüş) işlemlerin dizinleri
    for (let i = 0; i < list.length; i++) {
      if (used.has(i)) continue;
      const m = list[i]!;
      const from = resolve(m.from);
      const to = resolve(m.to);
      const fromId = from.club ? from.club.id : null;
      if (!from.known) { skip('clubNotInWorld'); break; }
      // Dönüşte `from` kiralayan (oynadığı) kulüptür, sahibi değildir: sahiplik denetimi aşağıda kiralamanın kendisiyle yapılır.
      if (m.kind !== 'kiralik-donus' && (fromId !== owner || (m.from === null && owner !== null))) { skip('ownerMismatch'); break; }
      if (fromId !== null && fromId === (to.club?.id ?? -1)) { skip('sameClub'); continue; }
      const join = dayOf(m.day);
      const base = { player: player.id, from: fromId, agreed: startDay, join, eligible: join, reserved: 0, origin: 1 } as const;
      const feeKnown = m.fee !== null;
      const involvesUser = fromId === user || to.club?.id === user;

      if (m.kind === 'kiralik-donus') {
        // Tek başına dönüş: oyuncu şu an gerçekten bu kiralamada olmalı (ilk işlem) — zincirde önceki kiralamayla birleşmemişse kurulamaz.
        if (!first || player.loan === null || player.clubId !== fromId || to.club === null || player.loan.from !== to.club.id) { skip('noLoanToReturn'); continue; }
        if (involvesUser) { skip('userInvolved'); continue; }
        pending.push({ day: join, key, promote: false, move: { ...base, from: fromId, to: to.club.id, kind: 'loan', deal: cashDeal(0), terms: null, feeAtJoin: false, until: 0, est: false, act: 'return' } });
        report.loanReturn++;
        first = false;
        continue;
      }
      if (m.kind === 'serbest') {
        if (fromId === null) { skip('ownerMismatch'); break; }
        if (involvesUser) { skip('userInvolved'); continue; }
        pending.push({ day: join, key, promote: idx.reserve.has(key), move: { ...base, from: fromId, to: fromId, kind: 'transfer', deal: cashDeal(0), terms: null, feeAtJoin: false, until: 0, est: false, act: 'release' } });
        report.release++;
        break; // serbest kalan oyuncunun sonraki işlemi bu kulübe bağlı değildir
      }
      if (m.kind === 'kiralik') {
        if (fromId === null || to.club === null) { skip(to.club === null ? 'outsideLoan' : 'ownerMismatch'); continue; }
        if (to.club.id === user) { skip('toUser'); continue; }
        // Aynı çiftin sonraki "kiralıktan dönüş" kaydı kiralamanın bitişidir.
        let until = seasonEnd(join);
        let folded: Day | null = null;
        for (let j = i + 1; j < list.length; j++) {
          const r = list[j]!;
          if (used.has(j) || r.kind !== 'kiralik-donus' || r.from !== m.to || r.to !== m.from) continue;
          const back = dayOf(r.day);
          if (back <= join) { skip('badLoanSpan'); break; }
          until = back - 1;
          folded = back;
          used.add(j);
          report.folded++;
          break;
        }
        if (until < join) { skip('badLoanSpan'); continue; }
        pending.push({ day: join, key, promote: idx.reserve.has(key), move: { ...base, from: fromId, to: to.club.id, kind: 'loan', deal: { ...cashDeal(0), share: 100, option: 0 }, terms: null, feeAtJoin: false, until, est: false } });
        report.loan++;
        // Bitiş sezon ortasındaysa kiralama kendiliğinden bitmez (süresi dolanlar yalnız sezon devrinde döner): dönüş kendi gününde ayrıca işler.
        if (folded !== null && !involvesUser) {
          pending.push({ day: folded, key, promote: false, move: { ...base, from: to.club.id, to: fromId, join: folded, eligible: folded, kind: 'loan', deal: cashDeal(0), terms: null, feeAtJoin: false, until: 0, est: false, act: 'return' } });
          report.loanReturn++;
        }
        first = false;
        continue;
      }
      // kalıcı
      if (to.club !== null && to.club.id === user) { skip('toUser'); continue; }
      if (to.club === null) {
        // Oyun dünyasının dışındaki kulübe satış: oyuncu dünyadan ayrılır; bedel satan kulübe yazılır.
        if (fromId === null) { skip('ownerMismatch'); break; }
        if (involvesUser) { skip('userInvolved'); continue; }
        pending.push({ day: join, key, promote: idx.reserve.has(key), move: { ...base, from: fromId, to: fromId, kind: 'transfer', deal: cashDeal(feeKnown ? m.fee! : 0), terms: null, feeAtJoin: !feeKnown, until: 0, est: !feeKnown, act: 'exit' } });
        report.exit++;
        break;
      }
      pending.push({
        day: join, key, promote: idx.reserve.has(key),
        move: { ...base, from: fromId, to: to.club.id, kind: 'transfer', deal: cashDeal(feeKnown ? m.fee! : 0), terms: null, feeAtJoin: !feeKnown && fromId !== null, until: 0, est: !feeKnown && fromId !== null },
      });
      report.transfer++;
      owner = to.club.id;
      first = false;
    }
  }

  // Kimlik ataması (id artan): (gün, oyuncu anahtarı) sırasıyla; rezervdeki oyuncu önce A takıma alınır (yeni kimlik).
  pending.sort((a, b) => a.day - b.day || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  for (const p of pending) {
    let player = idx.byKey.get(p.key)!;
    const held = idx.reserve.get(p.key);
    if (p.promote && held && held.reserve.includes(player)) player = promoteReserve(state, held, player);
    const to = state.clubs[p.move.to]!;
    const terms = p.move.act === undefined && p.move.kind === 'transfer' ? sourcedTerms(state, idx.entries.get(p.key), player, to) : null;
    state.transfers.moves.push({ ...p.move, id: state.transfers.nextMoveId++, player: player.id, terms });
    report.planned++;
  }
  return report;
}
