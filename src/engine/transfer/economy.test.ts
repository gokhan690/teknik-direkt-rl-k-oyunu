import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { expectedIncome } from '../finance/finance';
import { L } from '../finance/ledger';
import type { GameState } from '../model/state';
import { leagueShiftCa, lightShiftCa } from '../player/levelStep';
import { createGame } from '../sim/newGame';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { applyCeilings, driftIdentities, lightImport, lightNeed, netSales, noteSeasonTrade, singleCeiling, spendCeiling, willingToPay } from './economy';
import { POLICY } from './policy';
import { lightIntake, TRANSFER_ID } from './identity';
import { releasePlayer } from './market';

const CI = BALANCE.clubIdent;

function clone(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}

describe('transfer ekonomisi: harcama tavanı (V4.1)', () => {
  it('üç sezonluk alım-satım özeti: en yeni başta, üç sezonla sınırlı; net satış bu sezonu isteğe bağlı katar', () => {
    const g = newGame('t1-tavan');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    for (const [sales, buys] of [[10, 4], [3, 9], [7, 7], [20, 0]] as const) {
      club.fin.ledger[L.sales] = sales;
      club.fin.ledger[L.purchases] = buys;
      noteSeasonTrade(club);
    }
    expect(club.trade).toEqual([20, 0, 7, 7, 3, 9]);
    club.fin.ledger[L.sales] = 5;
    club.fin.ledger[L.purchases] = 1;
    expect(netSales(club)).toBe(14);
    expect(netSales(club, true)).toBe(18);
  });

  it('tavan gelirden, net satıştan, kimlikten ve mali durumdan çıkar; sabit bonservis sınırı yoktur', () => {
    const g = newGame('t1-tavan');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    club.fin.stress = 0;
    club.trade = [];
    const income = expectedIncome(g, club);
    const at = (transfer: number, youth = 2) => {
      club.ident = { transfer, youth, profile: 0 };
      return spendCeiling(g, club);
    };
    // Gelir payı kimliğe göre: yıldız kulübü en çok, düşük bütçeli kulüp en az ayırır.
    expect(at(TRANSFER_ID.star)).toBeGreaterThan(at(TRANSFER_ID.develop));
    expect(at(TRANSFER_ID.develop)).toBeGreaterThan(at(TRANSFER_ID.frugal));
    expect(Math.abs(at(TRANSFER_ID.develop) - income * CI.incomeShare[TRANSFER_ID.develop]!)).toBeLessThan(income * 0.01);
    // Net satıcı satışını yeniden yatırır; net alıcı geçmiş alımını geri öder.
    const base = at(TRANSFER_ID.develop);
    club.trade = [income, 0];
    const seller = at(TRANSFER_ID.develop);
    club.trade = [0, income * 0.2];
    const buyer = at(TRANSFER_ID.develop);
    expect(seller).toBeGreaterThan(base);
    expect(buyer).toBeLessThan(base);
    club.trade = [];
    // Altyapı kulübü daha az harcar; krizdeki kulübün tavanı sıfırdır.
    expect(at(TRANSFER_ID.develop, 5)).toBeLessThan(at(TRANSFER_ID.develop, 2));
    club.fin.stress = 2;
    expect(at(TRANSFER_ID.star)).toBe(0);
    club.fin.stress = 0;
    // Tek alım tavanın (ya da verilen bütçenin) kimlik payı kadardır.
    club.ident = { transfer: TRANSFER_ID.develop, youth: 2, profile: 0 };
    club.fin.transferBudget = 0;
    expect(singleCeiling(g, club)).toBeLessThanOrEqual(Math.ceil(spendCeiling(g, club, true) * CI.single[TRANSFER_ID.develop]! * 1.03));
  });

  it('sezon devrinde YZ kulüplerinin transfer bütçesi tavana iner; kullanıcının bütçesine dokunulmaz', () => {
    const g = newGame('t1-tavan');
    for (const c of g.clubs) c.fin.transferBudget = 10_000_000_000;
    applyCeilings(g);
    for (const c of g.clubs) {
      if (c.id === g.user.clubId) expect(c.fin.transferBudget).toBe(10_000_000_000);
      else expect(c.fin.transferBudget).toBe(spendCeiling(g, c));
    }
  });
});

describe('kimliğin yavaş kayması (C8.1)', () => {
  it('kriz kulübü yıldız almayı bırakır; kayma kulübün kendi akışından, kararlı; kullanıcının kulübü kaymaz', () => {
    const g = newGame('t1-kayma');
    for (const c of g.clubs) {
      c.ident = { ...c.ident, transfer: TRANSFER_ID.star };
      c.fin.stress = 2;
    }
    const again = clone(g);
    const moved = driftIdentities(g);
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(g.clubs.length);
    expect(driftIdentities(again)).toBe(moved);
    expect(again.clubs.map((c) => c.ident.transfer)).toEqual(g.clubs.map((c) => c.ident.transfer));
    expect(g.clubs[g.user.clubId]!.ident.transfer).toBe(TRANSFER_ID.star);
    for (const c of g.clubs) expect([TRANSFER_ID.star, TRANSFER_ID.develop]).toContain(c.ident.transfer);
    // Sağlıklı ve net satıcı olmayan kulüp kaymaz.
    const calm = newGame('t1-kayma');
    for (const c of calm.clubs) {
      c.fin.stress = 0;
      c.trade = [];
    }
    const before = calm.clubs.map((c) => c.ident.transfer);
    driftIdentities(calm);
    const changed = calm.clubs.filter((c, i) => c.ident.transfer !== before[i]);
    // Yalnız yükselme yolu açık: ilk üçe giren zengin geliştir-sat kulübü yıldız almaya geçebilir.
    for (const c of changed) expect(c.ident.transfer).toBe(TRANSFER_ID.star);
  });
});

describe('YZ alıcının ödemeye razı olduğu bedel (V4.1 / P1c)', () => {
  it('gelirin shareCap payına kadar bağlamaz; büyük oyuncuda değerin ancak aciliyet payı kadar üstü', () => {
    const g = newGame('p1c-razi');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    const income = expectedIncome(g, club);
    const p = g.players.find((x) => x.clubId !== club.id)!;
    const calm = { shortage: false, policy: POLICY.steady, deadline: false };
    p.value = Math.round(income * 0.05);
    // `roundMoney` yuvarlaması payı. V4.1 / T3: olağan bant gelirin `shareCap` payı ya da değerin `askCap` katıdır, hangisi
    // küçükse (zengin kulübün gelir payı değeri çok aşan bir bedeli haklı çıkarmaz): değer gelirin %5'i olan oyuncu için
    // bu `askCap` katıdır.
    const band = Math.min(income * BALANCE.willing.shareCap, p.value * BALANCE.willing.askCap);
    expect(willingToPay(g, club, p, calm)).toBeGreaterThanOrEqual(band * 0.97);
    expect(willingToPay(g, club, p, calm)).toBeLessThanOrEqual(band * 1.03);
    // Değeri gelirin %22,5'i (`shareCap` payının üstünde, `hardCap` payının altında): sakin alıcı değer kadar, acil alıcı biraz üstü ama gelirin `hardCap`
    // payından fazla değil. (V4.1 / T3: `hardCap` 0,30 → 0,23; eski senaryo değeri gelirin %25'i bu sınırın üstüne düştü:
    // o oyuncuyu bu kulüp hiç alamaz, bkz. aşağıdaki "alamaz" iddiası.)
    p.value = Math.round(income * 0.225);
    expect(willingToPay(g, club, p, calm)).toBeGreaterThanOrEqual(p.value * 0.97);
    expect(willingToPay(g, club, p, calm)).toBeLessThanOrEqual(p.value * 1.03);
    const urgent = willingToPay(g, club, p, { shortage: true, policy: POLICY.win, deadline: true });
    expect(urgent).toBeGreaterThan(p.value);
    expect(urgent).toBeLessThanOrEqual(income * BALANCE.willing.hardCap * 1.03);
    // Değeri `hardCap` payının üstünde (gelirin %25'i): kulüp ödeme gücünün ötesindeki oyuncuyu alamaz.
    p.value = Math.round(income * 0.25);
    expect(willingToPay(g, club, p, { shortage: true, policy: POLICY.win, deadline: true })).toBeLessThanOrEqual(income * BALANCE.willing.hardCap * 1.03);
    // Değeri gelirin üstünde: ödeme gücü sınırı (toplam bedel gelirin `hardCap` payı).
    p.value = Math.round(income * 1.2);
    expect(willingToPay(g, club, p, { shortage: true, policy: POLICY.win, deadline: true })).toBeLessThanOrEqual(income * BALANCE.willing.hardCap * 1.03);
  });

  it('V4.1 / T3: olağan pazarlık bandı değerin askCap katını aşmaz; aciliyet payı değer gelire oranla büyüdükçe söner', () => {
    const g = newGame('t3-razi');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    const income = expectedIncome(g, club);
    const p = g.players.find((x) => x.clubId !== club.id)!;
    const W = BALANCE.willing;
    const calm = { shortage: false, policy: POLICY.steady, deadline: false };
    const urgent = { shortage: true, policy: POLICY.win, deadline: true };
    // (a) Değeri gelirin çok küçük payı olan oyuncu için gelir payı (`shareCap` × gelir) bağlamaz ama değerin `askCap` katı sınırdır.
    p.value = Math.round(income * 0.04);
    // `roundMoney` yuvarlaması (en çok yarım milyon) payıyla.
    expect(willingToPay(g, club, p, calm)).toBeLessThanOrEqual(p.value * W.askCap + 500_000);
    expect(willingToPay(g, club, p, calm)).toBeGreaterThanOrEqual(p.value * W.askCap - 500_000);
    // (b) Aciliyet payı (`shortage` + `win` + `deadline` = tam pay): değer gelirin %22'sindeyken (kulübün olağan pazarlık
    // payı bittiği yerde) tam payın üçte birinden azına iner; gelirin `hardCap` payına varınca sıfırdır.
    const full = W.shortage + W.win + W.deadline;
    p.value = Math.round(income * 0.22);
    const edge = willingToPay(g, club, p, urgent) / p.value - 1;
    expect(edge).toBeGreaterThanOrEqual(0);
    expect(edge).toBeLessThan(full / 3);
    p.value = Math.round(income * W.hardCap);
    expect(willingToPay(g, club, p, urgent) / p.value - 1).toBeLessThan(0.01);
    // Gelire göre küçük değerde (gelirin %10'u) tam aciliyet payı, olağan bandın (askCap) altında kalsa da, aciliyet ve olağan
    // pazarlık birlikte değerin `askCap` katını aşmaz.
    p.value = Math.round(income * 0.1);
    expect(willingToPay(g, club, p, urgent)).toBeLessThanOrEqual(p.value * Math.max(W.askCap, 1 + full) + 500_000);
    // (c) Üst uç: en zengin kulüpte bile değer × (1 + pay) hiçbir zaman gelirin `hardCap` payını aşmaz.
    for (const s of [0.1, 0.15, 0.2, 0.22, 0.3]) {
      p.value = Math.round(income * s);
      expect(willingToPay(g, club, p, urgent)).toBeLessThanOrEqual(income * W.hardCap + 500_000);
    }
  });
});

describe('hafif kıta kulübünün bedelli dış takviyesi (V4.1)', () => {
  function lightWorld(): { g: GameState; club: GameState['clubs'][number] } {
    const g = createGame({ seed: 't1-hafif', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    const light = new Set(g.world.light);
    const club = g.clubs.find((c) => light.has(c.nation))!;
    // Kadro hedefin altına iner: dünya içinden karşılanamayan ihtiyaç.
    const squad = squadOf(g, club).sort((a, b) => a.ca - b.ca || a.id - b.id);
    for (const p of squad.slice(0, squad.length - (CI.lightTarget - 2))) releasePlayer(g, p);
    return { g, club };
  }

  it('alım bedellidir: bedel kasadan dünya dışına gider, kayda köken ve bedelle geçer; bedelsiz oyuncu ve para üretilmez', () => {
    const { g, club } = lightWorld();
    expect(lightNeed(g, club)).toBeGreaterThan(0);
    club.fin.transferBudget = 50_000_000;
    club.fin.balance = 60_000_000;
    club.fin.wageBudget = 10_000_000;
    club.trade = [100_000_000, 0];
    const balance = club.fin.balance;
    const ids = g.nextPlayerId;
    const bought = lightImport(g, club);
    expect(bought).toBeGreaterThan(0);
    expect(g.nextPlayerId).toBe(ids + bought);
    const records = g.transfers.history.filter((t) => t.player >= ids);
    expect(records).toHaveLength(bought);
    let paid = 0;
    for (const t of records) {
      expect(t).toMatchObject({ from: null, to: club.id, kind: 'transfer' });
      expect(t.fee).toBeGreaterThan(0);
      paid += t.fee;
      const p = g.players.find((x) => x.id === t.player)!;
      expect(p.clubId).toBe(club.id);
      expect(p.contract!.wage).toBeGreaterThan(0);
      expect(p.deals[p.deals.length - 1]).toMatchObject({ from: null, to: club.id, fee: t.fee, kind: 'transfer' });
    }
    expect(club.fin.balance).toBe(balance - paid);
    expect(lightIntake(g)[0]!.outsideFee).toBe(paid);
  });

  it('dolu kadro (P1c, lightRoom): düzey açığında en zayıf yedeği bırakıp yer açar; kural kapalıyken dolu kadro almaz', () => {
    const g = createGame({ seed: 't1-hafif', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    const light = new Set(g.world.light);
    const club = g.clubs.find((c) => light.has(c.nation))!;
    const donors = g.players.filter((p) => p.clubId !== null && p.clubId !== club.id && light.has(g.clubs[p.clubId]!.nation) && p.loan === null)
      .sort((a, b) => a.ca - b.ca || a.id - b.id);
    for (const p of donors) {
      if (club.squad.length >= BALANCE.transfer.squadMax) break;
      const contract = p.contract;
      releasePlayer(g, p);
      p.clubId = club.id;
      p.contract = contract;
      club.squad.push(p.id);
    }
    expect(club.squad.length).toBe(BALANCE.transfer.squadMax);
    // İtibar karşılığı kadro düzeyinin 6 CA üstünde: açık var.
    const level = squadOf(g, club).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 16).reduce((s, p) => s + p.ca, 0) / 16;
    club.rep = Math.round((level + 6 - BALANCE.world.caBase - CI.lightLiftMarket) / BALANCE.world.caPerRep);
    club.fin.transferBudget = 80_000_000;
    club.fin.balance = 100_000_000;
    club.fin.wageBudget = 10_000_000;
    club.trade = [200_000_000, 0];
    const off = clone(g);
    const B = CI as unknown as Record<string, unknown>;
    B.lightRoom = false;
    try {
      expect(lightNeed(off, off.clubs[club.id]!)).toBe(0);
    } finally {
      B.lightRoom = true;
    }
    const before = new Set(club.squad);
    const ids = g.nextPlayerId;
    const bought = lightImport(g, club);
    expect(bought).toBeGreaterThan(0);
    expect(club.squad.length).toBeLessThanOrEqual(BALANCE.transfer.squadMax);
    const left = [...before].filter((id) => !club.squad.includes(id)).map((id) => g.players.find((p) => p.id === id)!);
    expect(left).toHaveLength(bought);
    const bestIn = Math.max(...g.players.filter((p) => p.id >= ids).map((p) => p.ca));
    for (const p of left) {
      expect(p.clubId).toBeNull();
      expect(p.ca).toBeLessThan(bestIn - CI.lightRoomGap);
    }
  });

  it('düzey payıyla kurulan dünyada (`transfers.leagues` 2) takviye çıpası ligin payı kadar kayar; öteki dünyalarda ve oynanan ligde kaymaz', () => {
    const g = createGame({ seed: 't1-hafif', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    const light = new Set(g.world.light);
    // Payı en büyük olan ülkeden bir kulüp: kadrosu tam, düzeyi itibar karşılığında.
    const code = (nation: number) => `${DEFAULT_PACK.nations[nation]!.code}h`;
    const club = g.clubs.filter((c) => light.has(c.nation)).sort((a, b) => leagueShiftCa(code(a.nation)) - leagueShiftCa(code(b.nation)) || a.id - b.id)[0]!;
    const shift = leagueShiftCa(code(club.nation));
    expect(shift).toBeLessThan(-5);
    const level = squadOf(g, club).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 16).reduce((s, p) => s + p.ca, 0) / 16;
    club.rep = Math.round((level + CI.lightBand + 2 - BALANCE.world.caBase - CI.lightLiftMarket) / BALANCE.world.caPerRep);
    expect(g.transfers.leagues).toBe(1);
    expect(lightShiftCa(g, club)).toBe(0);
    expect(lightNeed(g, club), 'düzey kaymamış dünyada açık var').toBeGreaterThan(0);
    const moved = clone(g);
    moved.transfers.leagues = 2;
    expect(lightShiftCa(moved, moved.clubs[club.id]!)).toBe(shift);
    expect(lightNeed(moved, moved.clubs[club.id]!), 'kadro ligin yeni düzeyinde: açık yok, kulüp eski düzeye geri çekilmez').toBe(0);
    expect(lightShiftCa(moved, moved.clubs[0]!)).toBe(0);
  });

  it('ödeyemeyen ya da transfer yasağındaki kulüp almaz: oyuncu dünyaya girmez, kimlik tüketilmez', () => {
    const { g, club } = lightWorld();
    club.fin.transferBudget = 0;
    const ids = g.nextPlayerId;
    const players = g.players.length;
    expect(lightImport(g, club)).toBe(0);
    club.fin.transferBudget = 50_000_000;
    club.fin.balance = 60_000_000;
    club.fin.wageBudget = 10_000_000;
    club.trade = [100_000_000, 0];
    club.fin.ban = 1;
    expect(lightImport(g, club)).toBe(0);
    expect(g.nextPlayerId).toBe(ids);
    expect(g.players.length).toBe(players);
  });
});
