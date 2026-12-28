/**
 * Hastalık ve dönüşü, oyunun normal akışında (yeni oyun + gün ilerletme): hasta oyuncu oynayamaz; döndüğünde
 * sağlığı (kondisyon) ve maç eksiği (maç hazırlığı) düşmüştür ama sakatlıktan dönmüş sayılmaz — yeniden sakatlanma
 * riski artmaz. Yardımcı antrenörün notu üçünü ayrı ayrı gösterir; yedeğin hazırlığı ve yeni mevki çalışması da
 * notta yer alır.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { rotationOf } from '../career/rotation';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { ILLNESS, INJURIES, pickInjuryKind, relapseFactor } from '../player/injury';
import { deriveRng } from '../core/rng';
import { newGame, newWorldGame, play } from '../testkit';
import { retrainable, setPlayerRetrain } from '../player/training';
import { selectionScore } from '../tactics/select';
import { briefView } from '../views/brief';
import { isAvailable } from '../world/lookup';
import { advance } from './advance';
import { autoPickUserLineup, finishUserMatch } from './userMatch';

const S = BALANCE.sim;
const clone = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;
const sick = (g: GameState): Player[] => g.players.filter((p) => p.injury?.kind === ILLNESS);

describe('hastalık (normal akış)', () => {
  it('hastalık maçta ya da antrenmanda sakatlık olarak seçilmez; kendi haftalık çekilişiyle gelir', () => {
    expect(INJURIES[ILLNESS]).toMatchObject({ key: 'illness', weight: 0 });
    const rng = deriveRng('hastalik', 'tur');
    for (let i = 0; i < 2000; i++) expect(pickInjuryKind(rng)).not.toBe(ILLNESS);
  });

  it('hasta oyuncu oynayamaz; dönünce zayıf düşmüştür, sakatlıktan dönmüş sayılmaz', () => {
    const g = newGame('hastalik');
    // Kullanıcının kulübünde biri hastalanana kadar oynanır (kullanıcı maçları hızlı sonuçla geçilir).
    let patient: Player | undefined;
    for (let guard = 0; guard < 300 && !patient; guard++) {
      play(g, 1);
      patient = sick(g).find((p) => p.clubId === g.user.clubId);
    }
    expect(patient).toBeDefined();
    const p = patient!;
    const days = p.injury!.until - g.today;
    expect(days).toBeGreaterThanOrEqual(INJURIES[ILLNESS]!.min);
    expect(days).toBeLessThanOrEqual(INJURIES[ILLNESS]!.max);
    expect(isAvailable(p, g.today, 0)).toBe(false);
    const note = g.inbox.find((i) => i.key === 'inbox.illness' && i.ref?.t === 'player' && i.ref.id === p.id);
    expect(note?.params).toMatchObject({ player: `${p.first} ${p.last}`, days });
    const back = p.back;
    const until = p.injury!.until;

    // Hastayken hiçbir maçta forma giymez.
    const apps = p.stats.apps + p.stats.subs;
    while (g.today < until - 1) play(g, 1);
    expect(p.injury?.kind).toBe(ILLNESS);
    expect(p.stats.apps + p.stats.subs).toBe(apps);
    const sharpBefore = p.sharp;

    // İyileştiği gece: dönüş günü yazılır, kondisyon tavanlanır, maç hazırlığı düşer; sakatlık dönüşü yazılmaz.
    for (let guard = 0; guard < 4 && p.injury !== null; guard++) play(g, 1);
    expect(p.injury).toBeNull();
    expect(p.ill).toBeGreaterThanOrEqual(until - 1);
    expect(p.ill).toBeLessThanOrEqual(g.today);
    expect(p.back).toBe(back);
    // İleti hastalıktan döndüğünü söyler; "sakatlığını atlattı" demez.
    const home = g.inbox.filter((i) => i.key.startsWith('inbox.recovered') && i.ref?.t === 'player' && i.ref.id === p.id && i.day >= until - 1);
    expect(home.map((i) => i.key)).toEqual(['inbox.recoveredIll']);
    expect(p.sharp).toBeLessThanOrEqual(Math.max(S.sharpFloor, sharpBefore - S.illnessSharp) + 1);
    // Kondisyon tavanlanır; üstüne yalnızca dönüş gecesinin toparlanması eklenir (gecelik en çok ~8 puan).
    expect(p.cond).toBeLessThanOrEqual(S.illnessCond + 8);
    // Yeniden sakatlanma çarpanı hastalıktan etkilenmez (sakatlık dönüşü yok → 1).
    if (back === 0) expect(relapseFactor(p.back, p.sharp, g.today)).toBe(1);
    // Hastalık engeli kalkmıştır. Hastalıktan önce gelen kart cezası (tohuma göre olabilir) ayrı bir engeldir; ölçülmez.
    expect(isAvailable({ ...p, susp: p.susp.map(() => 0) }, g.today, 0)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  });

  it('hastalık dünyadaki bütün kulüplerde görülür ve belirlenimcidir', () => {
    const run = (): number[] => {
      const g = newGame('hastalik-dunya');
      const seen = new Set<number>();
      for (let week = 0; week < 10; week++) {
        play(g, 7);
        for (const p of sick(g)) seen.add(p.id);
      }
      return [...seen].sort((a, b) => a - b);
    };
    const first = run();
    expect(first.length).toBeGreaterThan(3);
    expect(run()).toEqual(first);
    // Kulübü olmayan oyuncu hastalanmaz (haftalık çekiliş kulüp oyuncuları içindir).
    const g = newGame('hastalik-dunya');
    play(g, 70);
    expect(sick(g).every((p) => p.clubId !== null)).toBe(true);
  });
});

describe('yardımcı antrenörün notu: hastalık dönüşü ve yedeğin hazırlığı', () => {
  /** Sık fikstürde rotasyon kararının kullanıcının önüne geldiği ilk maç. */
  function crowded(): GameState {
    const g = newWorldGame('rotasyon', 1, [0, 1, 2, 3, 4, 5], [0]);
    for (let guard = 0; guard < 120; guard++) {
      for (let i = 0; i < 400 && g.pending === null; i++) advance(g, { maxDays: 30 });
      if (g.pending?.kind !== 'match') break;
      autoPickUserLineup(g);
      const r = rotationOf(g);
      if (r && r.rows.some((row) => row.cover !== null)) return g;
      finishUserMatch(g);
    }
    throw new Error('sık fikstür senaryosu bulunamadı');
  }
  const base = crowded();

  it('hastalıktan yeni dönen: sağlık, maç eksiği ve yeniden sakatlanma riski ayrı ayrı okunur', () => {
    const g = clone(base);
    const r = rotationOf(g)!;
    const row = r.rows[0]!;
    const p = g.players.find((x) => x.id === row.id)!;
    expect(row.ill).toBe(-1);
    // Dün hastalıktan döndü: kondisyonu ve maç hazırlığı düşük, sakatlık dönüşü yok.
    p.ill = g.today - 1;
    p.back = 0;
    p.cond = Math.min(p.cond, S.illnessCond);
    p.sharp = 60;
    const after = rotationOf(g)!.rows.find((x) => x.id === p.id)!;
    expect(after.ill).toBe(r.next.day - p.ill);
    expect(after.ill).toBeGreaterThanOrEqual(0);
    expect(after.cond).toBe(p.cond);
    expect(after.sharp).toBe(60);
    // Yeniden sakatlanma riski: hastalık artırmaz (aynı maç eksiğiyle sakatlıktan dönen oyuncuda artar).
    expect(after.back).toBe(-1);
    expect(after.relapse).toBe(0);
    p.back = p.ill;
    const injured = rotationOf(g)!.rows.find((x) => x.id === p.id)!;
    expect(injured.relapse).toBeGreaterThan(0);
    // Görünüm aynı alanları taşır.
    p.back = 0;
    const view = briefView(g)!.rotation!.rows.find((x) => x.id === p.id)!;
    expect(view).toMatchObject({ ill: after.ill, back: -1, relapse: 0, sharp: 60, cond: p.cond });
    // Süre dolunca ayrıca anılmaz.
    p.ill = r.next.day - S.illDays;
    expect(rotationOf(g)!.rows.find((x) => x.id === p.id)!.ill).toBe(-1);
  });

  it('yedeğin hazırlığı: maç hazırlığı ve o mevkiyi antrenmanda çalışıp çalışmadığı notta yer alır', () => {
    // Maç hazırlığı seçim puanına girdiği için (aşağıdaki test) hazırlığı 41'e düşen yedeğin yerini puanı ona çok
    // yakın başka bir oyuncu alabilir; veri 2026.12.1 kadrosunda ilk satırda böyle oldu. Senaryo, düşüşten sonra da
    // aynı yedeğin önerildiği ilk satırdır (yedek seçiminin kendisi bu testin konusu değil).
    const drop = (g: GameState, rowId: number, coverId: number, pos: number) => {
      const c = g.players.find((x) => x.id === coverId)!;
      c.retrain = pos;
      c.sharp = 41;
      return rotationOf(g)!.rows.find((x) => x.id === rowId)!.cover === coverId;
    };
    const g = clone(base);
    const row = rotationOf(g)!.rows.find((x) => x.cover !== null && drop(clone(base), x.id, x.cover, x.pos))!;
    const cover = g.players.find((x) => x.id === row.cover)!;
    expect(row.coverSharp).toBe(Math.round(cover.sharp));
    expect(row.coverLearning).toBe(cover.retrain === row.pos);
    // Yedek bu mevkiyi çalışmaya başlar ve maç hazırlığı düşer: not ikisini de gösterir.
    cover.retrain = row.pos;
    cover.sharp = 41;
    const after = rotationOf(g)!.rows.find((x) => x.id === row.id)!;
    expect(after.cover).toBe(cover.id);
    expect(after).toMatchObject({ coverSharp: 41, coverLearning: true });
    const view = briefView(g)!.rotation!.rows.find((x) => x.id === row.id)!;
    expect(view).toMatchObject({ coverSharp: 41, coverLearning: true });
    // Başka bir mevkiyi çalışan yedek bu mevki için "çalışıyor" sayılmaz.
    cover.retrain = (row.pos + 1) % 14;
    expect(rotationOf(g)!.rows.find((x) => x.id === row.id)!.coverLearning).toBe(false);
  });

  it('yeni mevki çalışması ve maç hazırlığı seçim kararına girer: çalıştıkça o mevkideki seçim puanı yükselir', () => {
    // Kullanıcı bir yedeğe asın mevkisini çalıştırır (oyunun komutuyla); aynı dünyanın çalıştırmayan kopyası kontrol.
    const row = rotationOf(base)!.rows.find((x) => x.pos !== 0 && x.cover !== null)!;
    const club = base.clubs[base.user.clubId]!;
    const learner = club.squad.map((id) => base.players.find((p) => p.id === id)!)
      .filter((p) => p.id !== row.id && retrainable(p).includes(row.pos) && p.pos[row.pos]! <= 12)
      .sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
    const [trained, control] = [clone(base), clone(base)];
    setPlayerRetrain(trained, learner.id, row.pos);
    expect(() => setPlayerRetrain(trained, learner.id, 0)).toThrow();
    for (const g of [trained, control]) play(g, 84);
    const a = trained.players.find((p) => p.id === learner.id)!;
    const b = control.players.find((p) => p.id === learner.id)!;
    expect(b.pos[row.pos]).toBe(learner.pos[row.pos]);
    expect(a.pos[row.pos]!).toBeGreaterThan(learner.pos[row.pos]!);
    // Seçim puanı (ilk 11, yedek ve rotasyonun yerine gireni bununla seçilir) aynı oyuncu için o mevkide yükselir.
    const same = { ...b, pos: [...b.pos] };
    same.pos[row.pos] = a.pos[row.pos]!;
    expect(selectionScore(same, row.pos)).toBeGreaterThan(selectionScore(b, row.pos));
    // Maç hazırlığı düşük oyuncunun seçim puanı da düşer (sakatlık / hastalık dönüşü).
    expect(selectionScore({ ...b, sharp: 30 }, row.pos)).toBeLessThan(selectionScore({ ...b, sharp: 100 }, row.pos));
  }, 240_000);
});
