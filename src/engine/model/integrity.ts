/**
 * Durum bütünlüğü denetimi: kimlik ↔ indeks eşleşmeleri ve çapraz başvurular. Kayıt yüklenirken bozuk
 * dosyayı yakalamak ve testlerde simülasyonun durumu tutarlı bıraktığını doğrulamak için kullanılır.
 */

import { LONG_PLANS } from '../finance/longDebt';
import { BALANCE } from '../balance';
import { SCOPE_COUNT } from '../player/stats';
import { tacticProblems } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { intlNationCount } from '../world/pack';
import { ATTR_COUNT, HIDDEN_COUNT } from './attrs';
import { FRIENDLY_ID, fixtureById, isFriendly } from './friendly';
import { HABIT_COUNT, HABIT_MAX, habitsConflict } from './habits';
import { EXTERNAL_OWNER, MAX_BOARD_NOTES, type GameState, type Player, type Staff } from './state';

/** Bulunan sorunların listesi (boş = tutarlı). En fazla `limit` sorun döner. */
export function stateProblems(state: GameState, limit = 20): string[] {
  const out: string[] = [];
  const add = (text: string) => {
    if (out.length < limit) out.push(text);
  };
  const clubCount = state.clubs.length;
  const players = new Map<number, number | null>();
  const byId = new Map<number, Player>();
  let last = 0;
  for (const p of state.players) {
    byId.set(p.id, p);
    if (p.loan && (p.clubId === null || (p.loan.from !== EXTERNAL_OWNER && !state.clubs[p.loan.from]?.loanedOut.includes(p.id)))) add(`oyuncu ${p.id}: kiralama kaydı`);
    if (!Number.isInteger(p.id) || p.id <= last) add(`oyuncu sırası: ${p.id}`);
    last = p.id;
    if (p.clubId !== null && (p.clubId < 0 || p.clubId >= clubCount)) add(`oyuncu ${p.id}: kulüp ${p.clubId}`);
    if ((p.clubId === null) !== (p.contract === null)) add(`oyuncu ${p.id}: sözleşme/kulüp uyumsuz`);
    if (!Array.isArray(p.deals)) add(`oyuncu ${p.id}: işlem kaydı`);
    if (p.data !== null && (typeof p.data !== 'object' || typeof p.data.key !== 'string' || p.data.key.length === 0 || !Array.isArray(p.data.facts) || typeof p.data.bdEst !== 'boolean' || !Array.isArray(p.data.measured))) {
      add(`oyuncu ${p.id}: veri künyesi`);
    }
    players.set(p.id, p.clubId);
  }
  if (last >= state.nextPlayerId) add('nextPlayerId');
  const seen = new Set<number>();
  state.clubs.forEach((club, i) => {
    if (club.id !== i) add(`kulüp kimliği: ${club.id}`);
    const comp = state.comps[club.comp];
    if (!comp || !comp.clubs.includes(club.id)) add(`kulüp ${i}: müsabaka`);
    for (const id of club.squad) {
      if (players.get(id) !== i) add(`kulüp ${i}: kadrodaki oyuncu ${id}`);
      if (seen.has(id)) add(`oyuncu ${id} iki kadroda`);
      seen.add(id);
    }
    const fin = club.fin;
    if (fin.debt < 0 || !Number.isInteger(fin.longDebt) || fin.longDebt < 0 || LONG_PLANS[fin.longPlan] === undefined || !Number.isInteger(fin.planSeason) || !Number.isInteger(fin.breach) || fin.breach < 0 || !Number.isInteger(fin.ban) || fin.ban < 0 || !Number.isInteger(fin.points) || fin.points < 0 || !Number.isInteger(fin.wageShift) || fin.wageShift < 0 || !Number.isInteger(fin.shiftCovered) || fin.shiftCovered < 0 || fin.shiftCovered > fin.wageShift || fin.seasonTickets < 0 || fin.seasonTickets > club.stadium || fin.ledger.length !== fin.prev.length) add(`kulüp ${i}: finans`);
    if (fin.ticket < 0 || fin.ticket > 4 || fin.sponsor.amount < 0) add(`kulüp ${i}: bilet/sponsor`);
    if (club.training < 1 || club.training > 10 || club.youth < 1 || club.youth > 10 || club.projects.length > 3) add(`kulüp ${i}: tesis`);
    const r = club.regime;
    if (r.intensity < 0 || r.intensity > 2 || r.focus < 0 || r.focus > 7 || (r.week.length !== 0 && r.week.length !== 7) || r.done.length > 7) add(`kulüp ${i}: antrenman`);
    for (const y of club.u19) {
      if (y.clubId !== i || y.contract !== null || byId.has(y.id) || y.id >= state.nextPlayerId) add(`kulüp ${i}: altyapı oyuncusu ${y.id}`);
    }
    for (const y of club.reserve) {
      if (y.clubId !== i || y.contract === null || y.loan !== null || byId.has(y.id) || y.id >= state.nextPlayerId) add(`kulüp ${i}: rezerv oyuncusu ${y.id}`);
    }
    for (const id of club.loanedOut) {
      const p = byId.get(id);
      if (!p || !p.loan || p.loan.from !== i || p.clubId === i) add(`kulüp ${i}: kiralık oyuncu ${id}`);
    }
    const inTactic = new Set<number>();
    for (const slot of club.tactic.slots) {
      if (slot.player === null) continue;
      if (players.get(slot.player) !== i || inTactic.has(slot.player)) add(`kulüp ${i}: taktikteki oyuncu ${slot.player}`);
      inTactic.add(slot.player);
    }
    for (const id of club.tactic.bench) {
      if (players.get(id) !== i || inTactic.has(id)) add(`kulüp ${i}: yedekteki oyuncu ${id}`);
      inTactic.add(id);
    }
  });
  for (const [id, clubId] of players) {
    if (clubId !== null && !seen.has(id)) add(`oyuncu ${id}: kadroda değil`);
  }
  state.comps.forEach((comp, i) => {
    if (comp.id !== i) add(`müsabaka kimliği: ${comp.id}`);
    if (comp.table.length !== comp.clubs.length || comp.u19.table.length !== comp.clubs.length) add(`müsabaka ${i}: tablo`);
    for (const id of comp.clubs) if (state.clubs[id]?.comp !== i) add(`müsabaka ${i}: kulüp ${id}`);
  });
  // Avrupa dışı ülkeler (`datapack/outer.ts`): ligi yüklü ya da hafif kayıtlı (havuz) ülkelerdir; konferanslar ligin bütün kulüplerini bir kez taşır.
  for (const n of state.world.outer) if (!state.comps.some((c) => c.nation === n) || (state.world.background.includes(n) && !state.world.light.includes(n))) add(`Avrupa dışı ülke ${n}: lig düzeni`);
  state.comps.forEach((comp, i) => {
    if (comp.conf && [...comp.conf.flat()].sort((a, b) => a - b).join() !== [...comp.clubs].sort((a, b) => a - b).join()) add(`müsabaka ${i}: konferanslar`);
  });
  const userNation = state.clubs[state.user.clubId]?.nation;
  if (userNation === undefined || !state.world.active.includes(userNation)) add('etkin ülkeler: kullanıcının ülkesi yok');
  for (const n of state.world.active) if (!state.comps.some((c) => c.nation === n)) add(`etkin ülke ${n}: lig yok`);
  for (const n of state.world.background) {
    if (state.world.active.includes(n) || state.comps.filter((c) => c.nation === n).length !== 1) add(`arka plan ülkesi ${n}: lig düzeni`);
  }
  for (const m of state.scouting.missions) {
    if (m.id >= state.scouting.nextId || m.kind < 0 || m.kind > 4 || m.until < m.start || (m.kind === 4) !== (m.filter !== null)) add(`gözlem görevi ${m.id}`);
  }
  state.cups.forEach((cup, i) => {
    if (cup.id !== i) add(`kupa kimliği: ${cup.id}`);
    for (const group of cup.groups) if (group.table.length !== group.clubs.length) add(`kupa ${i}: grup tablosu`);
    if (cup.groupRounds > 0 && cup.direct > 0 && cup.groups.length > 1) add(`kupa ${i}: lig aşaması tek tablodur`);
    // Ön eleme (varsa) ve eleme turları: çift maçlı turda rövanş ilk maçın tersidir, sonuç rövanşla belli olur.
    const rounds = [...(cup.pre ?? []), ...(cup.qual ? [cup.qual] : []), ...cup.rounds];
    rounds.forEach((round, r) => {
      if (round.legs !== 1 && round.legs !== 2) add(`kupa ${i} tur ${r}: maç sayısı`);
      if (round.ties.length !== 0 && round.ties.length * round.legs !== round.fixtures.length) add(`kupa ${i} tur ${r}: eşleşme sayısı`);
      for (const tie of round.ties) {
        const f = state.fixtures[tie.fixture];
        if (!f || f.cup !== i || f.home !== tie.home || f.away !== tie.away) add(`kupa ${i} tur ${r}: fikstür`);
        else if (round.legs === 1) {
          if (tie.second !== -1) add(`kupa ${i} tur ${r}: rövanş`);
          if (f.played !== tie.winner >= 0) add(`kupa ${i} tur ${r}: sonuç`);
        } else {
          const s = state.fixtures[tie.second];
          if (!s || s.cup !== i || s.home !== tie.away || s.away !== tie.home || s.day <= f.day) add(`kupa ${i} tur ${r}: rövanş`);
          else if (s.played !== tie.winner >= 0 || (s.played && !f.played)) add(`kupa ${i} tur ${r}: sonuç`);
        }
        if (tie.winner >= 0 && tie.winner !== tie.home && tie.winner !== tie.away) add(`kupa ${i} tur ${r}: tur atlayan`);
        if (tie.memo.length !== 0 && (tie.memo.length !== 6 || round.legs !== 2 || !f?.played)) add(`kupa ${i} tur ${r}: ilk maç dersi`);
      }
    });
  });
  let day = 0;
  state.fixtures.forEach((f, i) => {
    if (f.id !== i) add(`fikstür kimliği: ${f.id}`);
    if (f.day < day) add(`fikstür sırası: ${i}`);
    day = f.day;
    if (f.cup < 0) {
      if (!state.clubs[f.home] || !state.clubs[f.away] || !state.comps[f.comp]) add(`fikstür ${i}: başvuru`);
    } else {
      const cup = state.cups[f.cup];
      const undrawn = f.home === -1 && f.away === -1 && !f.played;
      if (!cup || f.comp !== -1 || (!undrawn && (!state.clubs[f.home] || !state.clubs[f.away]))) add(`kupa fikstürü ${i}: başvuru`);
      else if (!undrawn && (!cup.clubs.includes(f.home) || !cup.clubs.includes(f.away))) add(`kupa fikstürü ${i}: katılımcı değil`);
    }
  });
  let friendlyDay = 0;
  state.friendlies.forEach((f, i) => {
    if (f.id !== FRIENDLY_ID + i || !isFriendly(f)) add(`hazırlık maçı kimliği: ${f.id}`);
    if (f.day < friendlyDay) add(`hazırlık maçı sırası: ${i}`);
    friendlyDay = f.day;
    if (!state.clubs[f.home] || !state.clubs[f.away] || f.home === f.away) add(`hazırlık maçı ${i}: başvuru`);
  });
  const seats = new Set<number>();
  for (const m of state.managers) {
    if (m.id >= state.nextManagerId) add(`menajer kimliği: ${m.id}`);
    if (![m.risk, m.patience, m.adapt].every((v) => Number.isInteger(v) && v >= 1 && v <= 5)) add(`menajer ${m.id}: karakter`);
    if (m.clubId === null) continue;
    if (state.clubs[m.clubId]?.manager !== m.id || seats.has(m.clubId)) add(`menajer ${m.id}: kulüp`);
    seats.add(m.clubId);
  }
  for (const club of state.clubs) {
    if (club.manager !== null && !seats.has(club.id)) add(`kulüp ${club.id}: menajer`);
    if (club.id === state.user.clubId && club.manager !== null) add('kullanıcı kulübünde menajer');
  }
  const staffIds = new Set<number>();
  const checkStaff = (list: readonly Staff[], where: string) => {
    for (const st of list) {
      if (st.id >= state.nextStaffId || staffIds.has(st.id)) add(`personel kimliği: ${st.id} (${where})`);
      if (st.role < 0 || st.role > 4 || st.skill < 1 || st.skill > 20) add(`personel ${st.id}: görev/nitelik`);
      if (!Array.isArray(st.attrs) || st.attrs.length !== 3 || st.attrs.some((v) => !Number.isInteger(v) || v < 1 || v > 20)) add(`personel ${st.id}: ayrı nitelikler`);
      if (!Number.isInteger(st.until) || st.until < 0 || !Number.isInteger(st.since) || st.since < 0 || st.since > state.today) add(`personel ${st.id}: sözleşme`);
      staffIds.add(st.id);
    }
  };
  for (const club of state.clubs) checkStaff(club.staff, `kulüp ${club.id}`);
  for (const club of state.clubs) {
    if (!Array.isArray(club.watch)) add(`kulüp ${club.id}: izleme listesi`);
    else for (const w of club.watch) if (!Number.isInteger(w.know) || w.know < 0 || w.know > 100) add(`kulüp ${club.id}: izleme bilgisi`);
  }
  const heat = state.transfers.heat;
  if (!Array.isArray(heat) || heat.length !== 6 || heat.some((h) => !(h >= 0.5 && h <= 2))) add('transfer: emsal çarpanları');
  for (const offer of state.transfers.offers) {
    if (!Array.isArray(offer.rivals)) add(`teklif ${offer.id}: rakipler`);
    else for (const r of offer.rivals) if (!state.clubs[r.club] || r.club === offer.from) add(`teklif ${offer.id}: rakip kulüp`);
  }
  checkStaff(state.staffPool, 'havuz');
  if (!Array.isArray(state.staffBids)) add('personel teklifleri');
  else for (const b of state.staffBids) {
    if (!state.clubs[b.club] || !state.clubs[state.user.clubId]?.staff.some((st) => st.id === b.staff)) add(`personel teklifi: ${b.staff}`);
  }
  for (const f of state.intl.fixtures) {
    if (f.stage === 0 && (!state.nations[f.home] || !state.nations[f.away] || f.home === f.away)) add(`milli maç: ${f.id}`);
    if (f.played && (f.home < 0 || f.away < 0)) add(`milli maç oynandı ama takımı yok: ${f.id}`);
  }
  if (state.intl.fixtures.length > 0 && state.intl.table.length !== intlNationCount(state)) add('milli tablo');
  if (!Number.isInteger(state.intl.cycle) || state.intl.cycle > state.intl.season) add('milli döngü');
  // V3 (şema 18): 53 özellik, 14 gizli özellik, kilo, geçerli ve çelişmeyen en çok `HABIT_MAX` alışkanlık.
  const shapeOk = (p: Player): boolean =>
    Number.isInteger(p.weight) && p.weight >= 40 && p.weight <= 130 && p.attrs.length === ATTR_COUNT && p.hidden.length === HIDDEN_COUNT && Array.isArray(p.habits) && p.habits.length <= HABIT_MAX &&
    p.habits.every((h, i) => Number.isInteger(h) && h >= 0 && h < HABIT_COUNT && (i === 0 || h > p.habits[i - 1]!)) &&
    p.habits.every((h) => p.habits.every((g) => !habitsConflict(h, g))) &&
    (p.habitTrain === null || (p.habitTrain.habit >= 0 && p.habitTrain.habit < HABIT_COUNT && p.habitTrain.progress >= 0 && p.habitTrain.progress <= 100));
  for (const p of state.players) if (!shapeOk(p)) add(`oyuncu ${p.id}: özellik/kilo/alışkanlık`);
  for (const c of state.clubs) for (const p of [...c.u19, ...c.reserve]) if (!shapeOk(p)) add(`genç ${p.id}: özellik/kilo/alışkanlık`);
  for (const p of state.players) if (p.caps < 0 || p.intGoals < 0) add(`oyuncu ${p.id}: milli sayaç`);
  for (const p of state.players) if (!(p.away >= 0)) add(`oyuncu ${p.id}: milli izin`);
  // Şema 20: "satılık değil" işareti yalnız doğru değeriyle durur, satış listesiyle birlikte olmaz.
  for (const p of state.players) if (p.keep !== undefined && ((p.keep as unknown) !== true || p.listed)) add(`oyuncu ${p.id}: satılık değil işareti`);
  // Kart kuralları her yarışmanın (lig / kupa) o sezonki kuralıdır: eksik ya da bozuk olamaz.
  const badCards = (c: { redBan: number[]; wipeAfterTies: number } | undefined): boolean =>
    !c || c.redBan.length !== 2 || c.redBan.some((n) => !Number.isInteger(n) || n < 1) || !(c.wipeAfterTies >= 0);
  for (const comp of state.comps) if (badCards(comp.rules.cards)) add(`lig ${comp.id}: kart kuralları`);
  for (const cup of state.cups) if (badCards(cup.cards)) add(`kupa ${cup.id}: kart kuralları`);
  for (const p of state.players) {
    if (p.susp.length !== 3 || p.yellowAcc.length !== 3 || p.susp.some((n) => n < 0) || p.yellowAcc.some((n) => n < 0)) add(`oyuncu ${p.id}: ceza kapsamı`);
    if (p.suspRed.length !== 3 || p.suspRed.some((n, d) => n < 0 || n > p.susp[d]!)) add(`oyuncu ${p.id}: kırmızı kart cezası payı`);
    if (!Number.isInteger(p.ill) || p.ill < 0 || p.ill > state.today) add(`oyuncu ${p.id}: hastalık dönüşü`);
    // Yarışma satırlarının toplamı sezon toplamını verir (dakika ve gol üzerinden denetlenir).
    let mins = 0;
    let goals = 0;
    for (const line of p.lines) {
      mins += line.stats.mins;
      goals += line.stats.goals;
      if (!state.clubs[line.club] || line.scope < 0 || line.scope >= SCOPE_COUNT) add(`oyuncu ${p.id}: yarışma satırı`);
    }
    if (p.lines.length > 0 && (mins !== p.stats.mins || goals !== p.stats.goals)) add(`oyuncu ${p.id}: satır toplamı`);
  }
  for (const r of state.records) if (r.value <= 0) add(`rekor: ${r.key}`);
  for (const job of state.jobs) if (!state.clubs[job.club] || state.clubs[job.club]!.manager !== null) add(`iş ilanı: ${job.club}`);
  for (const id of state.user.offers) if (!state.clubs[id]) add(`iş teklifi: ${id}`);
  if (!state.clubs[state.user.clubId]) add('kullanıcı kulübü');
  if (state.pending?.kind === 'match' && !fixtureById(state, state.pending.fixture)) add('bekleyen maç');
  if (state.pending?.kind === 'intl' && (!state.intl.job || !fixtureById(state, state.pending.fixture))) add('bekleyen milli maç');
  if (state.live !== null && state.pending?.kind !== 'match' && state.pending?.kind !== 'intl') add('canlı maç bekleyen maç olmadan');
  const job = state.intl.job;
  if (job) {
    if (!state.nations[job.nation] || !(job.confidence >= 0 && job.confidence <= 100)) add('milli görev');
    if (job.squad.length !== BALANCE.intl.squad || new Set(job.squad).size !== job.squad.length) add('milli görev: kadro');
    if (job.cover.some((x) => !job.squad.includes(x.into) || job.squad.includes(x.out))) add('milli görev: sakatın yerine gelen');
    // Aradaki aylarda futbolu bırakan ya da kulüpsüz kalan oyuncu kadroda durabilir: maç durağında yerine yenisi gelir.
    if (state.pending?.kind === 'intl' && job.squad.some((id) => findPlayer(state, id)?.nation !== job.nation)) add('milli görev: kadro oyuncusu');
    for (const problem of tacticProblems(job.tactic)) if (problem !== 'empty') add(`milli görev: taktik ${problem}`);
    if (job.p !== job.w + job.d + job.l) add('milli görev: karne');
  }
  if (state.intl.offer && !state.nations[state.intl.offer.nation]) add('milli teklif');
  // Basın: gazeteci kimlikleri sıralı; sözler ve sorular var olan gazeteciye bağlı.
  const media = state.media;
  media.journalists.forEach((j, i) => {
    if (j.id !== i || j.trust < 0 || j.trust > 100) add(`gazeteci ${i}`);
  });
  for (const x of media.pledges) if (!media.journalists[x.journalist] || x.due < x.made || !(x.excuse >= -1 && x.excuse <= 2)) add(`basın sözü: oyuncu ${x.player}`);
  for (const m of [...media.log, ...media.follow]) if (!Number.isInteger(m.fixture) || !Number.isInteger(m.ref) || !(m.at >= m.day)) add(`basın hafızası: kayıt ${m.day}`);
  // Basın masası (şema 19): gazetecinin uzmanlığı ve isabeti; haberler ve açık sözler var olan gazeteciye bağlı.
  for (const j of media.journalists) if (!(j.beat >= 0 && j.beat <= 3) || !(j.hits >= 0 && j.hits <= j.claims)) add(`gazeteci uzmanlığı ${j.id}`);
  for (const s of media.stories) if (!media.journalists[s.journalist] || !(s.stage >= 0 && s.stage <= 7) || s.at < s.day || (s.closed >= 0) !== (s.stage >= 6)) add(`transfer haberi ${s.id}`);
  for (const v of media.vows) if (!media.journalists[v.journalist] || !(v.state >= 0 && v.state <= 4) || (v.state === 0 && v.settled >= 0)) add(`açık söz ${v.id}`);
  // Yönetim: kıta hedefi kupasıyla birlikte konur; gerekçe kaydı sınırlıdır.
  for (const club of state.clubs) {
    const board = club.board;
    if ((board.euroCup < 0) !== (board.euroGoal < 0) || !(board.wageGoal >= 0) || board.notes.length > MAX_BOARD_NOTES) add(`yönetim: kulüp ${club.id}`);
  }
  for (const m of [...media.log, ...media.follow]) if (!media.journalists[m.journalist]) add(`basın hafızası: gazeteci ${m.journalist}`);
  if (state.press !== null) {
    if (state.press.asks.length !== state.press.topics.length) add('basın toplantısı: soru bağlamı');
    for (const ask of state.press.asks) if (ask.journalist >= media.journalists.length) add('basın toplantısı: gazeteci');
  }
  return out;
}
