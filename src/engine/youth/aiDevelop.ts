/**
 * YZ kulüplerinin genç oyuncu yönetimi (V4.1 / T2, C8.3). Kullanıcının gençlerine yapabildiği kararları YZ de verir:
 *
 *  - Bireysel antrenman odağı: oyuncunun öngörülen mevkisinin (öğrendiği mevki ya da en iyi mevkisi) ağırlıklı
 *    özelliklerinde en zayıf olduğu grup (teknik / zihinsel / fiziksel).
 *  - Mevki eğitimi: kadro planında sayıca eksik bir mevki grubuna, aynı hattaki ve biraz yatkın olduğu bir mevkiden
 *    geçebilecek genç (kulüp başına bir genç).
 *  - Süre hedefi: plandaki role ve kulübün altyapıya güvenine göre (`squadPlan.ts minutesTarget`); hedefin gerisindeki
 *    genç kadro seçiminde biraz öne alınır (`youthLens` tam motorlu maç, `youthBoosts` hızlı sonuç).
 *  - Kiralık: kadroda süre bulamayacak gelecek vaat eden genç, gerçekten oynayacağı (ilk 11'ine gireceği) ve düzeyi
 *    gencin düzeyine yakın, oyun anlayışı gence uyan bir kulübe gider (`aiYouthLoan`).
 *  - Geri çağırma (kış dönemi): kiralıktaki genç süre hedefinin gerisinde kaldıysa ya da ana kulübün o mevkide sağlam
 *    oyuncusu dizilişin istediğinden azsa (sakatlık krizi) geri çağrılır; sonraki dönemde yeni kulüp aranır. Aynı kış
 *    kiraya verilen oyuncu yalnız krizde çağrılır, kira bedeli geri ödenir (`market.ts recallFromLoan`).
 *  - Altyapıdan A takıma çıkarma: planda eksiği olan mevkideki genç öne alınır (`promotionTalent`).
 *
 * Bütün kararlar kulübün potansiyel TAHMİNİNİ (`insight.ts aiUpside`: algılanan potansiyelin belirsizlik payı düşülmüş açığı) kullanır, gizli gerçek potansiyeli okumaz.
 * Kendi kadrosunun özelliklerini kulüp görür (kendi oyuncusu).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i, fromYmd as fromYmd_i, toYmd as toYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import { ATTR_COUNT as ATTR_COUNT_i, POS_LINE as POS_LINE_i, POS_NATURAL as POS_NATURAL_i, POS_WEIGHTS as POS_WEIGHTS_i } from '../model/attrs';
import type { Club, GameState, Player } from '../model/state';
import { focusGroup as focusGroup_i } from '../player/develop';
import { GROUP_MIN as GROUP_MIN_i, GROUP_OF_POS as GROUP_OF_POS_i, groupCounts as groupCounts_i, groupOf as groupOf_i, rankInSquad as rankInSquad_i } from '../player/groups';
import { bestPosition as bestPosition_i } from '../player/rating';
import { findPlayer as findPlayer_i, squadOf as squadOf_i } from '../world/lookup';
import { marketTenure as marketTenure_i } from '../player/deals';
import { styleFit as styleFit_i } from '../transfer/fit';
import { homegrownAt as homegrownAt_i, identOf as identOf_i } from '../transfer/identity';
import { aiUpside as aiUpside_i } from '../transfer/insight';
import { wageBill as wageBill_i } from '../finance/finance';
import { loanPackage as loanPackage_i } from '../transfer/loanTerms';
import { hasForeignRoom as hasForeignRoom_i, isWindowOpen as isWindowOpen_i, loansIn as loansIn_i, signRenewal as signRenewal_i, recallFromLoan as recallFromLoan_i, startLoan as startLoan_i, winterLoan as winterLoan_i } from '../transfer/market';
import { promoteReserve as promoteReserve_i } from './reserve';
import { isPlanned as isPlanned_i } from '../transfer/planned';
import { aiRenewal as aiRenewal_i } from '../transfer/renewal';
import { yearsFor as yearsFor_i } from '../transfer/policy';
import { minutesTarget as minutesTarget_i, noteWhy as noteWhy_i, ROLE as ROLE_i, squadPlan as squadPlan_i, WHY as WHY_i, type SquadPlan } from '../transfer/squadPlan';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const deriveRng = deriveRng_i;
const ATTR_COUNT = ATTR_COUNT_i;
const POS_LINE = POS_LINE_i;
const POS_NATURAL = POS_NATURAL_i;
const POS_WEIGHTS = POS_WEIGHTS_i;
const focusGroup = focusGroup_i;
const GROUP_MIN = GROUP_MIN_i;
const GROUP_OF_POS = GROUP_OF_POS_i;
const groupCounts = groupCounts_i;
const groupOf = groupOf_i;
const rankInSquad = rankInSquad_i;
const bestPosition = bestPosition_i;
const findPlayer = findPlayer_i;
const squadOf = squadOf_i;
const marketTenure = marketTenure_i;
const styleFit = styleFit_i;
const homegrownAt = homegrownAt_i;
const identOf = identOf_i;
const aiUpside = aiUpside_i;
const recallFromLoan = recallFromLoan_i;
const winterLoan = winterLoan_i;
const hasForeignRoom = hasForeignRoom_i;
const isWindowOpen = isWindowOpen_i;
const loansIn = loansIn_i;
const wageBill = wageBill_i;
const loanPackage = loanPackage_i;
const signRenewal = signRenewal_i;
const startLoan = startLoan_i;
const promoteReserve = promoteReserve_i;
const isPlanned = isPlanned_i;
const aiRenewal = aiRenewal_i;
const yearsFor = yearsFor_i;
const minutesTarget = minutesTarget_i;
const noteWhy = noteWhy_i;
const ROLE = ROLE_i;
const squadPlan = squadPlan_i;
const WHY = WHY_i;

const YC = BALANCE.youthCare;
const SP = BALANCE.squadPlan;
const T = BALANCE.transfer;

/** Kadrodaki en çok oynayan oyuncunun dakikası / 90: kulübün bu sezon oynadığı maç sayısının yaklaşığı. */
export function clubGames(squad: readonly Player[], clubId?: number): number {
  let top = 0;
  for (const p of squad) top = Math.max(top, clubId === undefined ? p.stats.mins : minsAt(p, clubId));
  return top / 90;
}

/** Oyuncunun bu sezon `clubId` formasıyla oynadığı dakika. */
export function minsAt(p: Player, clubId: number): number {
  let mins = 0;
  for (const line of p.lines) if (line.club === clubId) mins += line.stats.mins;
  return mins;
}

/** Gencin kulübün gözündeki rolü (kadro planındaki gibi, ama planı kurmadan; kadro seçimi için ucuz). */
function quickRole(state: GameState, club: Club, p: Player, rank: number): number {
  if (rank < 11) return ROLE.first;
  if (rank < 16) return ROLE.rotation;
  if (aiUpside(state, club, p) >= SP.prospectUpside) return ROLE.prospect;
  return ROLE.backup;
}

/**
 * Süre hedefinin gerisindeki gence verilen kondisyon payı (kadro seçiminde; oyuncunun kendisi değişmez). Kulüp yeterince
 * maç oynamadıysa, oyuncu `lensAge` yaşından büyükse ya da kullanıcının kulübündeyse 0.
 */
function lensBonus(state: GameState, club: Club, p: Player, squad: readonly Player[], games: number): number {
  if (ageOn(p.birth, state.today) > YC.lensAge || p.loan !== null) return 0;
  // Kimlik (C8): kulübün altyapıya güveni kendi yetiştirdiği gence süre payını belirler. Güveni düşük kulüp (yıldız alan)
  // hazır oyuncuyu öne koyar, kendi gencini biraz geri çeker; güveni yüksek kulüp ona daha büyük süre hedefi ve daha
  // güçlü itiş verir. Altyapıdan gelmeyen gence olağan süre hedefi uygulanır.
  const trust = Math.max(1, Math.min(5, identOf(club).youth)) - 1;
  const home = homegrownAt(p, club.id);
  if (home && YC.academyHold[trust]! > 0) return -YC.academyHold[trust]!;
  let target = minutesTarget(club, quickRole(state, club, p, rankInSquad(squad, p)));
  const mul = home ? YC.academyPush[trust]! : 1;
  if (home) target = Math.max(target, YC.academyMinutes[trust]!);
  // Kulüp yeterince maç oynamadan süre payı okunmaz (sezon başında her genç geride sayılmasın).
  if (games < YC.lensGames) return 0;
  const share = p.stats.mins / (games * 90);
  return Math.max(0, Math.min(YC.lensCap * mul, (target - share) * YC.lensK * mul));
}

/** Tam motorlu maç: süre hedefinin gerisindeki genç biraz daha dinç sayılır (kopya; `coachLens` ile aynı yöntem). */
export function youthLens(state: GameState, club: Club, squad: readonly Player[], domesticCup = false): readonly Player[] {
  if (!YC.on || club.id === state.user.clubId) return squad;
  const games = clubGames(squad);
  // Ülke kupası (kıta kupası değil): altyapıya güvenen kulüp burada kendi gençlerine forma verir (kimlik, C8).
  const cupPush = domesticCup ? YC.academyCup[Math.max(1, Math.min(5, identOf(club).youth)) - 1]! : 0;
  return squad.map((p) => {
    let bonus = Math.round(lensBonus(state, club, p, squad, games));
    if (cupPush > 0 && ageOn(p.birth, state.today) <= YC.lensAge && p.loan === null && homegrownAt(p, club.id)) bonus += cupPush;
    // Üst sınır yok (`coachLens` gibi): hocanın gençlere güven payının üstüne eklenir, onu silmez.
    return bonus !== 0 ? { ...p, cond: Math.max(0, p.cond + bonus) } : p;
  });
}

/** Hızlı sonuç: oyuncu başına kondisyon payı (yoksa null; dizi `squad` sırasıyla). */
export function youthBoosts(state: GameState, club: Club, squad: readonly Player[]): number[] | null {
  if (!YC.on || club.id === state.user.clubId) return null;
  const games = clubGames(squad);
  let any = false;
  const out = squad.map((p) => {
    const b = Math.round(lensBonus(state, club, p, squad, games));
    if (b !== 0) any = true;
    return b;
  });
  return any ? out : null;
}

/** Kondisyon payının seçim puanına çarpanı (`tactics/select.ts selectionScore` kondisyon terimiyle aynı). */
export function boostFactor(cond: number, bonus: number): number {
  if (bonus === 0) return 1;
  return (0.75 + (0.25 * Math.max(0, cond + bonus)) / 100) / (0.75 + (0.25 * cond) / 100);
}

/** Öngörülen mevkinin ağırlıklı özelliklerinde en zayıf grup (1 teknik, 2 zihinsel, 3 fiziksel). */
/** Mevki başına ağırlıklı özellikler (indeks, ağırlık, odak grubu) ve grup ağırlık toplamları; ilk kullanımda kurulur. */
let FOCUS_TERMS: { idx: number[]; w: number[]; g: number[]; total: number[] }[] | null = null;

function focusTerms(pos: number): { idx: number[]; w: number[]; g: number[]; total: number[] } {
  if (!FOCUS_TERMS) {
    FOCUS_TERMS = POS_WEIGHTS.map((w) => {
      const out = { idx: [] as number[], w: [] as number[], g: [] as number[], total: [0, 0, 0, 0] };
      for (let i = 0; i < ATTR_COUNT; i++) {
        if (w[i]! <= 0) continue;
        const g = focusGroup(i);
        out.idx.push(i);
        out.w.push(w[i]!);
        out.g.push(g);
        out.total[g]! += w[i]!;
      }
      return out;
    });
  }
  return FOCUS_TERMS[pos]!;
}

export function weakestFocus(p: Player): number {
  const pos = p.retrain >= 0 ? p.retrain : bestPosition(p.attrs, p.pos);
  const terms = focusTerms(pos);
  const sum = [0, 0, 0, 0];
  const weight = terms.total;
  for (let k = 0; k < terms.idx.length; k++) sum[terms.g[k]!]! += terms.w[k]! * p.attrs[terms.idx[k]!]!;
  let best = 1;
  let low = Infinity;
  for (let g = 1; g <= 3; g++) {
    if (weight[g]! <= 0) continue;
    const mean = sum[g]! / weight[g]!;
    if (mean < low) {
      low = mean;
      best = g;
    }
  }
  return best;
}

/** Gencin öğrenebileceği, planın eksik grubundaki aynı hattan mevki (yoksa −1). */
function retrainTarget(p: Player, plan: SquadPlan): number {
  const own = bestPosition(p.attrs, p.pos);
  const line = POS_LINE[own]!;
  const short = new Set(plan.needs.filter((n) => n.why === WHY.noCover || n.why === WHY.shortage || n.why === WHY.coach).map((n) => n.group));
  if (short.size === 0) return -1;
  let best = -1;
  let top = 0;
  for (let pos = 1; pos < p.pos.length; pos++) {
    if (pos === own || POS_LINE[pos] !== line || !short.has(GROUP_OF_POS[pos]!)) continue;
    const fam = p.pos[pos]!;
    if (fam < 8 || fam >= POS_NATURAL) continue;
    if (fam > top) {
      top = fam;
      best = pos;
    }
  }
  return best;
}

/**
 * Haftalık çağrılır: ayın ilk haftasında YZ kulüplerinin gençlerine odak ve mevki eğitimi, bahar aylarında planın
 * tuttuğu oyuncuların sözleşme yenilemesi; kış dönemi açıkken her hafta kiralıktakilerin geri çağrılması.
 */
export function youthCareWeek(state: GameState): void {
  if (!YC.on) return;
  const ymd = toYmd(state.today);
  // Odak, mevki eğitimi ve yenileme ayın ilk haftasında gözden geçirilir (haftalık hesap gereksiz yere pahalı); geri
  // çağırma kış dönemi açıkken her hafta.
  const monthly = ymd.day <= 7;
  const recallOpen = isWindowOpen(state) && state.transfers.window === 2;
  if (!monthly && !recallOpen) return;
  const renewing = monthly && ymd.month >= SP.renewMonths[0]! && ymd.month <= SP.renewMonths[1]!;
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    const squad = squadOf(state, club);
    if (squad.length === 0) continue;
    const plan = squadPlan(state, club, squad);
    if (recallOpen) recallLoans(state, club, plan, squad);
    if (!monthly) continue;
    let retraining = squad.some((p) => p.retrain >= 0);
    for (const p of squad) {
      if (p.loan !== null || ageOn(p.birth, state.today) > YC.age) continue;
      if (!retraining && p.retrain < 0) {
        const pos = retrainTarget(p, plan);
        if (pos >= 0) {
          p.retrain = pos;
          retraining = true;
        }
      }
      // Odak, öğrenmekte olduğu mevki dahil öngörülen rolün en zayıf yanına.
      p.focus = weakestFocus(p);
    }
    // Kiralıktaki gençlerin odağı da ana kulübün kararıdır.
    for (const id of club.loanedOut) {
      const p = findPlayer(state, id);
      if (p && p.loan?.from === club.id && ageOn(p.birth, state.today) <= YC.age) p.focus = weakestFocus(p);
    }
    if (renewing) planRenewals(state, club, plan, squad);
  }
}

/** Geri çağırma nedeni: ana kulüpte o mevkide kriz ya da kiralıkta az süre. */
export type RecallReason = 'crisis' | 'minutes';

/** Kiradaki oyuncu geri çağrılabilir mi (kullanıcı ve YZ aynı kuralı kullanır)? Neden yoksa null. */
export function recallReason(state: GameState, p: Player, plan: SquadPlan, squad: readonly Player[]): RecallReason | null {
  if (p.clubId === null) return null;
  const g = groupOf(p);
  // Ana kulüpte o mevkide oynayabilir (sakat ya da izinli olmayan) oyuncu dizilişin istediğinden az: kriz.
  let fit = 0;
  for (const q of squad) if (groupOf(q) === g && q.injury === null && q.away <= state.today) fit++;
  if (fit < Math.max(1, plan.slots[g]!)) return 'crisis';
  // Bu kış giden oyuncunun yeni kulübünün sonbahar maçları süresine sayılamaz.
  if (winterLoan(state, p) !== null) return null;
  // Gerçekten oynasın diye gönderildi: beklenen süre rotasyon oyuncusununkidir.
  const borrower = state.clubs[p.clubId]!;
  const games = clubGames(squadOf(state, borrower), borrower.id);
  return games >= YC.recallGames && minsAt(p, borrower.id) / (games * 90) < SP.minutes[1]! * YC.recallShare ? 'minutes' : null;
}

/** Kış dönemi geri çağırma (yukarıdaki açıklama). */
function recallLoans(state: GameState, club: Club, plan: SquadPlan, squad: readonly Player[]): void {
  for (const id of [...club.loanedOut]) {
    const p = findPlayer(state, id);
    if (!p || p.loan === null || p.loan.from !== club.id || p.clubId === null) continue;
    const reason = recallReason(state, p, plan, squad);
    if (reason === null || squad.length >= T.squadMax) continue;
    const borrower = p.clubId;
    recallFromLoan(state, p);
    noteWhy(state, p.id, borrower, club.id, WHY.recall, reason === 'crisis' ? 1 : 0, 0);
  }
}

/**
 * Planın tuttuğu (ilk 11, rotasyon `renewAge` yaşın altında; gelecek vaat eden) oyuncunun bu sezon biten sözleşmesi
 * baharda yenilenir; ücret maaş bütçesine sığmalıdır. Fazlalık yenilenmez (sezon sonundaki genel kural ayrıca işler).
 * İlk 11 oyuncusu sözleşmesinin son yılına bırakılmaz: bitişe `renewAhead` sezon daha varken de aynı kararla yenilenir,
 * yeter ki yeni sözleşme eskisini uzatsın ve ücreti düşürmesin (süren iyi sözleşmesini oyuncu daha azına bırakmaz).
 */
function planRenewals(state: GameState, club: Club, plan: SquadPlan, squad: readonly Player[]): void {
  const end = fromYmd(state.season + 1, 6, 30);
  const ahead = fromYmd(state.season + 1 + SP.renewAhead, 6, 30);
  let level: number | undefined;
  for (const p of squad) {
    // Ayrılmak isteyen oyuncu da (`transfer/outgrow.ts`) atlanmaz: karar sezon sonu yenilemesiyle aynı `aiRenewal`
    // içindedir (oyuncunun tarafı orada ret verir); atlanırsa yenilenebilecek yıldız sözleşme çarpanıyla ezilmiş girer.
    if (!p.contract || p.loan !== null || p.pre !== null || isPlanned(state, p.id)) continue;
    const role = plan.roles.get(p.id);
    const early = p.contract.end > end;
    if (early && (p.contract.end > ahead || role !== ROLE.first)) continue;
    const age = ageOn(p.birth, state.today);
    const keep = role === ROLE.prospect || ((role === ROLE.first || role === ROLE.rotation) && age < SP.renewAge);
    if (!keep || p.contract.option > 0) continue;
    const [lo, hi] = yearsFor(age);
    const years = deriveRng(state.meta.seed, 'plan-yenileme', state.season, p.id).int(lo, hi);
    // V4.1 / P1c: sezon sonu yenilemesiyle aynı karar (oyuncunun tarafı, veteran ücreti; ücret bütçeye sığmalı).
    level ??= levelOf(squad);
    const decision = aiRenewal(state, club, p, { wanted: true, years, budgetAlways: true, level, allowOption: false });
    if (!decision.terms) continue;
    // Bu sezonun baharında imzalanan sözleşme `years` + 1. haziranda biter (`signRenewal`): bir yıllık teklif süreyi uzatmaz.
    if (early && (years <= SP.renewAhead || decision.terms.wage < p.contract.wage)) continue;
    signRenewal(state, p, club, decision.terms, false);
  }
}

/** Kulübün ilk 16'sının yetenek ortalaması. */
function levelOf(squad: readonly Player[]): number {
  const top = [...squad].sort((a, b) => b.ca - a.ca).slice(0, 16);
  return top.length === 0 ? 0 : top.reduce((s, p) => s + p.ca, 0) / top.length;
}

/** Kiralık adayı: kadrodaki ya da rezervdeki genç (rezervdekinin kulüpte oynama şansı yoktur). */
interface LoanCandidate {
  player: Player;
  upside: number;
  reserve: boolean;
}

/**
 * `player` için kiralık hedefi: bütün kulüpler sırayla (adlandırılmış akıştan başlangıç noktasıyla) taranır; ucuz süzgeçler
 * (itibar bandı, kadro/yabancı/kiralık sınırı) önce, ilk 11'e girme ve maaş odası sonra denenir. En iyi puanlı kulüp seçilir.
 * Eskiden 20 rastgele çekilişle tek hedef seçilir, hiçbiri uymazsa kulüp o dönemde bir daha denemezdi (`docs`: kiralık sayısı
 * aralığın altında kalırdı).
 */
function loanDestination(state: GameState, club: Club, player: Player, wage: number): { dest: Club; rank: number } | null {
  const n = state.clubs.length;
  const start = deriveRng(state.meta.seed, 'kiralik-hedef', state.today, club.id).int(0, n - 1);
  let dest: Club | null = null;
  let destScore = -Infinity;
  let destRank = 99;
  let looked = 0;
  for (let k = 0; k < n && looked < YC.loanLook; k++) {
    const to = state.clubs[(start + k) % n]!;
    if (to.id === club.id || to.id === state.user.clubId) continue;
    if (to.rep > club.rep * YC.loanRep[1]! || to.rep < club.rep * YC.loanRep[0]!) continue;
    if (to.squad.length >= T.squadMax || to.fin.ban > 0 || loansIn(state, to) >= T.loansIn || !hasForeignRoom(state, to, player)) continue;
    looked++;
    const theirs = squadOf(state, to);
    const rank = rankInSquad(theirs, player);
    if (rank >= 14) continue;
    // Maaş odası da hedef seçiminin parçasıdır: ücretin en az `loanMinShare` payını bütçesine sığdıramayan kulüp aday olmaz.
    if (wageBill(state, to) + Math.round((wage * T.loanMinShare) / 100) > to.fin.wageBudget) continue;
    const score = (rank < 11 ? 10 : 4) - Math.abs(levelOf(theirs) - player.ca) * YC.loanLevel + styleFit(to, player) * YC.loanFit;
    if (score > destScore) {
      destScore = score;
      dest = to;
      destRank = rank;
    }
  }
  return dest ? { dest, rank: destRank } : null;
}

/**
 * Gelecek vaat eden genci kiralığa gönderir: kadroda `loanRank` sırasının gerisindeyse (süre bulamayacak), süre hedefinin
 * belirgin gerisindeyse ya da rezervdeyse (kadro dışı: hiç oynayamaz). Kulüp, adayları potansiyel payına göre sıralar
 * (en çok `loanTries`); her aday için bütün kulüplere bakar (`loanDestination`) ve gencin ilk 11'ine gireceği, düzeyi gence
 * yakın, oyun anlayışı uyan, ücret payını bütçesine sığdırabilen kulübü seçer. İlk uygun hedefi bulan adayı gönderir.
 * Rezervdeki genç ancak kiralık kesinleşince dünyaya alınır (`promoteReserve`). Gönderdiyse true.
 */
export function aiYouthLoan(state: GameState, rng: Rng, club: Club): boolean {
  if (club.loanedOut.length >= T.loansOut) return false;
  const squad = squadOf(state, club);
  if (squad.length <= T.squadMin + 1) return false;
  const plan = squadPlan(state, club, squad);
  const counts = groupCounts(squad);
  const games = clubGames(squad);
  const academy = identOf(club).youth >= 4;
  const found: LoanCandidate[] = [];
  const free = (p: Player) => p.loan === null && p.pre === null && p.injury === null && !isPlanned(state, p.id);
  for (const p of squad) {
    if (!free(p) || marketTenure(state, p) < 60) continue;
    if (ageOn(p.birth, state.today) > SP.prospectAge + 1) continue;
    const upside = aiUpside(state, club, p);
    if (upside < SP.prospectUpside || counts[groupOf(p)]! <= GROUP_MIN[groupOf(p)]!) continue;
    const rank = rankInSquad(squad, p);
    const behind = games >= YC.lensGames && p.stats.mins / (games * 90) < minutesTarget(club, plan.roles.get(p.id) ?? ROLE.prospect) * YC.recallShare;
    // Altyapıya güvenen kulüp (kimlik güveni ≥ 4) genci evde oynatmayı yeğler: yalnız kadronun çok gerisindekini gönderir.
    if (academy ? rank < YC.loanRank + YC.loanRankAcademy : rank < YC.loanRank && !behind) continue;
    found.push({ player: p, upside, reserve: false });
  }
  for (const p of club.reserve) {
    if (!free(p) || ageOn(p.birth, state.today) > SP.prospectAge + 1) continue;
    const upside = aiUpside(state, club, p);
    if (upside >= SP.prospectUpside) found.push({ player: p, upside, reserve: true });
  }
  found.sort((a, b) => b.upside - a.upside || a.player.id - b.player.id);
  for (const cand of found.slice(0, YC.loanTries)) {
    const player = cand.player;
    const wage = player.contract?.wage ?? 0;
    const pick = loanDestination(state, club, player, wage);
    if (!pick) continue;
    const deal = loanPackage(state, player, club, pick.dest, rng.int(5, 10) * 10);
    if (!deal) continue;
    const loaned = cand.reserve ? promoteReserve(state, club, player) : player;
    startLoan(state, loaned, pick.dest, deal);
    noteWhy(state, loaned.id, club.id, pick.dest.id, WHY.loan, pick.rank < 11 ? 0 : 1, 0);
    return true;
  }
  return false;
}

/**
 * Altyapıdan A takıma çıkarma sırası için genç başına ek puan: kadro planında sayıca eksik (ya da asgarinin altında)
 * olan mevki grubundaki genç öne alınır. Grup → ek puan.
 */
export function promotionNeeds(state: GameState, club: Club): number[] {
  const out = [0, 0, 0, 0, 0, 0];
  if (!YC.on) return out;
  const plan = squadPlan(state, club);
  for (const n of plan.needs) {
    if (n.why === WHY.noCover || n.why === WHY.shortage || n.why === WHY.coach) out[n.group] = Math.max(out[n.group]!, n.why === WHY.noCover ? 12 : 8);
  }
  return out;
}
