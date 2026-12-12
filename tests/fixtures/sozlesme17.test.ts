/**
 * v16 → v17 (sözleşme): sezona göre ücret tarifesi, menajer payı, uzatma opsiyonu, "açıklanan sözleşme" işareti,
 * kur ve kur tarihi, defterde menajer ücreti kalemi. Depodaki v16 örneği değiştirilmez; okunur ve göçten geçirilir.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, hashGame, runQuery, serializeGame, stateProblems, type DataPack } from '../../src/engine';
import { play } from '../../src/engine/testkit';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';
import { wageSteps } from '../../src/engine/world/dealCost';

type Raw = Record<string, unknown>;
const v16 = () => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', 'v16.json'), 'utf8'));
const v16to17 = MIGRATIONS[16 - MIN_SUPPORTED_VERSION]!;
const named = (players: Raw[], name: string): Raw => players.find((p) => `${p.first as string} ${p.last as string}` === name)!;
const contractOf = (p: Raw): Raw => p.contract as Raw;
const dealOf = (p: Raw): Raw => (p.data as Raw).deal as Raw;

function stepsFor(pack: DataPack, p: Raw): { season: number; wage: number }[] {
  const deal = dealOf(p);
  return wageSteps(pack.rates, {
    wages: deal.wages as { season: number; wage: number }[], per: deal.per as 'year' | 'week', cur: deal.cur as string, net: deal.net as boolean | null,
  });
}

function wageIn(steps: { season: number; wage: number }[], season: number): number {
  let wage = steps[0]!.wage;
  for (const step of steps) if (step.season <= season) wage = step.wage;
  return wage;
}

describe('v16 → v17 (sözleşme tarifesi)', () => {
  it('eski kayıtta sözleşmede tarife yoktur; göç künyedeki açıklamadan kurar ve öbür sözleşmeleri sabit bırakır', () => {
    const envelope = v16();
    expect(envelope.schemaVersion).toBe(16);
    const chunks = envelope.chunks as unknown as Raw;
    const pack = chunks.pack as unknown as DataPack;
    const before = chunks.players as Raw[];
    expect(before.every((p) => !p.contract || contractOf(p).steps === undefined)).toBe(true);
    const out = v16to17(envelope.chunks) as unknown as Raw;
    const players = out.players as Raw[];
    for (const p of players) {
      if (!p.contract) continue;
      const c = contractOf(p);
      expect(Array.isArray(c.steps)).toBe(true);
      expect(c.wageSeason).toBe(2026);
      expect(typeof c.agentBp).toBe('number');
      expect(typeof c.option).toBe('number');
      expect(typeof c.disclosed).toBe('boolean');
      // Açıklaması olmayan ya da sonradan imzalanan sözleşme sabit ücretlidir.
      const deal = (p.data as Raw | null)?.deal as Raw | null | undefined;
      if (!deal || c.start !== (chunks.meta as Raw).startDay) expect(c).toMatchObject({ steps: [], disclosed: false, agentBp: 0, option: 0 });
    }
    // Sezon sezon açıklanan ücret: tarife künyeden hesaplanır; kaydın sezonunda (2026) ücret aynı kalır.
    const cakar = named(players, 'Uğurcan Çakar');
    const steps = stepsFor(pack, cakar);
    expect(steps.map((s) => s.season)).toEqual([2025, 2026, 2027, 2028, 2029]);
    expect(contractOf(cakar)).toMatchObject({ steps, wage: wageIn(steps, 2026), disclosed: true });
    expect(contractOf(cakar).wage).toBe(contractOf(named(before, 'Uğurcan Çakar')).wage);
    // Menajer payı ve opsiyon ayrı alanlardadır.
    expect(contractOf(named(players, 'Arseniy Batagav'))).toMatchObject({ agentBp: 480, option: 1, disclosed: true });
    expect(contractOf(named(players, 'Eren Elmalu'))).toMatchObject({ agentBp: 0, option: 1, disclosed: true });
    // Tek tutarla açıklanan ücret: tarife yok, sözleşme yine açıklanan sözleşmedir.
    expect(contractOf(named(players, 'Viktor Osimhan'))).toMatchObject({ steps: [], disclosed: true });
    // Ücreti açıklanmamış doğrulanmış kayıt: ücret oyunun tahminidir; opsiyon yine sözleşmenin şartıdır.
    expect(contractOf(named(players, 'Wilfred Ndidy'))).toMatchObject({ steps: [], disclosed: true, option: 1 });
    expect(dealOf(named(players, 'Wilfred Ndidy')).cost).toBeNull();
    // Kur: açıklandığı para birimine göre; örnek paketin kur tarihi yoktur (null), avroda kur 1'dir.
    expect(dealOf(cakar)).toMatchObject({ rate: pack.rates!.TRY, rateDate: null });
    expect(dealOf(named(players, 'Viktor Osimhan'))).toMatchObject({ rate: 1, rateDate: null });
    // Defterler menajer ücreti kalemiyle uzar; var olan tutarlar korunur.
    (out.clubs as Raw[]).forEach((c, i) => {
      const fin = c.fin as Raw;
      const old = (chunks.clubs as Raw[])[i]!.fin as Raw;
      expect(fin.ledger).toEqual([...(old.ledger as number[]), 0]);
      expect(fin.prev).toEqual([...(old.prev as number[]), 0]);
    });
    // Sahibin son kararı taksit konumunu taşır (eski kararda bilinmez: 0); kararı olmayan kulüpte null kalır.
    (out.clubs as Raw[]).forEach((c, i) => {
      const note = (c.fin as Raw).ownerNote as Raw | null;
      const old = ((chunks.clubs as Raw[])[i]!.fin as Raw).ownerNote as Raw | null;
      if (old) expect(note).toEqual({ ...old, owed: 0, due: 0 });
      else expect(note).toBeNull();
    });
    // Örnek kayıtta sahip henüz karar vermemiştir; karar yazılmış bir kayıt da aynı biçimde uzar.
    const decided = { season: 2026, before: 5, cap: 9, floor: 1, take: 0, kept: 0, give: 0, loan: 0, sales: 0, purchases: 0, euro: 0, wageRatio: 50, reasons: [9] };
    const withNote = {
      ...chunks,
      clubs: (chunks.clubs as Raw[]).map((c, i) => (i === 0 ? { ...c, fin: { ...(c.fin as Raw), ownerNote: decided } } : c)),
    };
    const club0 = ((v16to17(withNote as never) as unknown as Raw).clubs as Raw[])[0]!;
    expect((club0.fin as Raw).ownerNote).toEqual({ ...decided, owed: 0, due: 0 });
    // Gerçekleşen işlem kayıtları kalem alanlarını alır (eski kayıtta bilinmez: 0).
    for (const p of [...players, ...(out.clubs as Raw[]).flatMap((c) => c.u19 as Raw[])]) {
      for (const d of p.deals as Raw[]) expect(d).toMatchObject({ later: 0, months: 0, bonus: 0, sellOn: 0 });
    }
    expect(players.some((p) => (p.deals as Raw[]).length > 0)).toBe(true);
    // Göç saftır: girdi değişmez.
    expect(contractOf(named(before, 'Uğurcan Çakar')).steps).toBeUndefined();
  });

  it('ikinci sezonda eski ücrette kalmış kayıt: ücret kaydın sezonunun basamağına atanır (artış ve düşüş)', () => {
    const envelope = v16();
    const chunks = envelope.chunks as unknown as Raw;
    const pack = chunks.pack as unknown as DataPack;
    // Hatalı sürümde 2027/28'e geçmiş kayıt: sezon ilerlemiş, sözleşmeler başlangıç sezonunun ücretinde kalmış.
    const stuck = { ...chunks, sim: { ...(chunks.sim as Raw), season: 2027 } };
    const players = (v16to17(stuck as never) as unknown as Raw).players as Raw[];
    const old = chunks.players as Raw[];
    for (const name of ['Uğurcan Çakar', 'Eren Elmalu', 'Vagner Pinna', 'Arseniy Batagav', 'Noah Saviola']) {
      const p = named(players, name);
      const steps = stepsFor(pack, p);
      expect(contractOf(p).wage, name).toBe(wageIn(steps, 2027));
      expect(contractOf(p).wage, name).not.toBe(contractOf(named(old, name)).wage);
      expect(contractOf(p).wageSeason).toBe(2027);
    }
    expect(contractOf(named(players, 'Noah Saviola')).wage as number).toBeLessThan(contractOf(named(old, 'Noah Saviola')).wage as number);
    expect(contractOf(named(players, 'Uğurcan Çakar')).wage as number).toBeGreaterThan(contractOf(named(old, 'Uğurcan Çakar')).wage as number);
    // Tarifesi aynı tutarı tekrarlayan ve tek tutarlı sözleşmeler değişmez.
    for (const name of ['İlkay Gündoğen', 'Viktor Osimhan', 'Wilfried Singa']) {
      expect(contractOf(named(players, name)).wage, name).toBe(contractOf(named(old, name)).wage);
    }
    // Yeni sözleşme imzalamış (başlangıcı ya da ücreti değişmiş) oyuncuya eski tarife geri verilmez.
    const renewed = (chunks.players as Raw[]).map((p) =>
      p === named(old, 'Vagner Pinna') ? { ...p, contract: { ...contractOf(p), start: (contractOf(p).start as number) + 30, wage: 31_000 } } : p);
    const after = (v16to17({ ...stuck, players: renewed } as never) as unknown as Raw).players as Raw[];
    expect(contractOf(named(after, 'Vagner Pinna'))).toMatchObject({ wage: 31_000, steps: [], disclosed: false, agentBp: 0 });
  });

  it('göçten geçen kayıt oynanır; yeniden kaydedip yüklemek ücreti ikinci kez değiştirmez; sezon devri tarifeyi uygular', () => {
    const game = deserializeGame(v16());
    expect(stateProblems(game)).toEqual([]);
    const cakar = game.players.find((p) => p.last === 'Çakar')!;
    const steps = cakar.contract!.steps;
    expect(steps.length).toBe(5);
    const again = deserializeGame(serializeGame(deserializeGame(serializeGame(game))));
    expect(hashGame(again)).toBe(hashGame(game));
    expect(again.players.find((p) => p.id === cakar.id)!.contract).toEqual(cakar.contract);
    // Oyuncu profili yürürlükteki sözleşmeyi ve sıradaki ücreti gösterir.
    const view = runQuery(game, 'player', { id: cakar.id });
    expect(view.contract).toMatchObject({ wage: wageIn(steps, 2026), next: { season: 2027, wage: wageIn(steps, 2027) }, disclosed: true });
    while (game.season === 2026) play(game, 1);
    expect(stateProblems(game)).toEqual([]);
    // Sezonun ilk günü: kariyer başındaki sözleşmesi süren her tarifeli oyuncu yeni sezonun ücretindedir.
    let checked = 0;
    let moved = 0;
    for (const p of game.players) {
      const c = p.contract;
      if (!c || c.steps.length === 0) continue;
      expect(c.start).toBe(game.meta.startDay);
      expect(c.wage, `${p.first} ${p.last}`).toBe(wageIn(c.steps, 2027));
      expect(c.wageSeason).toBe(2027);
      checked++;
      if (wageIn(c.steps, 2027) !== wageIn(c.steps, 2026)) moved++;
    }
    expect(checked).toBeGreaterThan(0);
    expect(moved).toBeGreaterThan(0);
  }, 120000);
});
