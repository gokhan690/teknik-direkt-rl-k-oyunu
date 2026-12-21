import { describe, expect, it } from 'vitest';
import { applyImport } from '../datapack/importData';
import { syntheticImport, syntheticPack } from '../datapack/importSample';
import { DATA_LABELS, LABEL_FIELDS, type DataLabel } from '../datapack/provenance';
import { A, ATTR_COUNT, ATTR_GROUPS } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { createGame } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { playerLabelsView, type PlayerLabelsView } from './data';
import { fogWidth, knownOf } from './fog';

/**
 * V4 A2 — alan bazında veri etiketleri. Sentetik paket (uydurma oyuncular) ve ona işlenmiş sentetik içe aktarma
 * dosyasıyla kurulan kariyerde beş etiketin kuralları ve etiketlerin saklı bilgi sızdırmadığı denetlenir.
 */

const pack = applyImport(syntheticPack(), syntheticImport(), { dryRun: false }).pack;
const game: GameState = createGame({ seed: 'etiket', managerName: 'Test Menajer', clubId: 0, pack });
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const byKey = (key: string, g: GameState = game): Player => g.players.find((p) => p.data?.key === key)!;
const fieldsOf = (view: PlayerLabelsView): Record<string, DataLabel> => Object.fromEntries(view.fields.map((f) => [f.field, f.label]));
const labels = (key: string): PlayerLabelsView => playerLabelsView(byKey(key), game);

describe('alan bazında veri etiketleri', () => {
  it('her alan ve her görünen özellik beş etiketten birini taşır; görünüm değer taşımaz', () => {
    for (const p of game.players) {
      const view = playerLabelsView(p, game);
      expect(view.fields.map((f) => f.field)).toEqual([...LABEL_FIELDS]);
      for (const f of view.fields) expect(DATA_LABELS).toContain(f.label);
      expect(view.attrs).toHaveLength(ATTR_COUNT);
      for (const label of view.attrs) expect(DATA_LABELS).toContain(label);
      expect(view.groups.map((g) => g.group)).toEqual(ATTR_GROUPS.map((g) => g.group));
      for (const g of view.groups) {
        expect(DATA_LABELS).toContain(g.label);
        // Grup sayıları yalnızca gerçek özellikleri sayar: saklı "sakatlığa yatkınlık" satırı etiket almaz.
        for (const c of g.counts) expect(DATA_LABELS).toContain(c.label);
        expect(g.counts.reduce((a, b) => a + b.count, 0)).toBe(ATTR_GROUPS.find((x) => x.group === g.group)!.list.filter((i) => i < ATTR_COUNT).length);
      }
      expect(Object.keys(view).sort()).toEqual(['attrs', 'fields', 'groups', 'pack']);
    }
  });

  it('üretilen oyuncunun her alanı model tahminidir', () => {
    const generated = game.players.filter((p) => !p.data);
    expect(generated.length).toBeGreaterThan(50);
    for (const p of generated) {
      const view = playerLabelsView(p, game);
      expect(view.pack).toBe(false);
      expect(view.fields.every((f) => f.label === 'model')).toBe(true);
      expect(view.attrs.every((label) => label === 'model')).toBe(true);
      expect(view.groups.every((g) => g.label === 'model')).toBe(true);
    }
  });

  it('açıklanmış: resmî kaynaktan içe aktarılan ölçüm, ücret ve sözleşme bitişi', () => {
    const p1 = labels('syn:p01');
    expect(p1.pack).toBe(true);
    expect(p1.attrs[A.pace]).toBe('disclosed');
    expect(byKey('syn:p01').attrs[A.pace]).toBe(150);
    const p2 = fieldsOf(labels('syn:p02'));
    // Net/brüt yazılmamış avro tutar brüt varsayılır: "açıklanmış" değil, "dönüştürülmüş / varsayımla" (V4.1 W2).
    expect(p2.wage).toBe('derived');
    expect(p2.contractEnd).toBe('disclosed');
    expect(byKey('syn:p02').contract!.wage).toBe(20000);
  });

  it('istatistikten hesaplandı: yeterli dakikalı istatistikten çıkan özellik (ölçüm değil, yorum)', () => {
    const p1 = labels('syn:p01');
    expect(p1.attrs[A.finishing]).toBe('computed');
    expect(p1.attrs[A.offTheBall]).toBe('computed');
    expect(p1.attrs[A.passing]).toBe('computed');
    expect(labels('syn:p03').attrs[A.reflexes]).toBe('computed');
    // Teknik grupta 18 özellikten 2'si hesaplanmış: grubun etiketi çoğunluğa göre model tahmini kalır, sayılar ayrıca verilir.
    const technical = p1.groups.find((g) => g.group === 'technical')!;
    expect(technical.label).toBe('model');
    expect(technical.counts).toEqual([{ label: 'computed', count: 2 }, { label: 'model', count: 16 }]);
  });

  it('editör tahmini: pakete yazılı ama resmî kaynağı olmayan alan; model tahmini: pakette olmayan alan', () => {
    const p1 = fieldsOf(labels('syn:p01'));
    expect(p1).toMatchObject({ club: 'editor', born: 'editor', pos: 'editor', nat: 'model', height: 'model', weight: 'model', foot: 'model', birthday: 'model' });
    expect(p1.wage).toBe('model');
    expect(p1.contractEnd).toBe('model');
    expect(p1.potential).toBe('model');
    expect(labels('syn:p01').attrs[A.strength]).toBe('model');
    // Elle yazılmış potansiyel editör tahminidir; kural tabanlı (elle olmayan) tahmin model tahminidir.
    const raw = syntheticPack();
    const team = raw.nations[0]!.leagues[0]!.teams![0]!;
    team.players[0]!.pot = 80;
    team.players[1]!.pot = 80;
    team.players[1]!.est = { by: ['age', 'apps'], conf: 1 };
    team.players[2]!.h = 190;
    const g = createGame({ seed: 'etiket', managerName: 'Test Menajer', clubId: 0, pack: raw });
    expect(fieldsOf(playerLabelsView(byKey('syn:p01', g), g)).potential).toBe('editor');
    expect(fieldsOf(playerLabelsView(byKey('syn:p02', g), g)).potential).toBe('model');
    expect(fieldsOf(playerLabelsView(byKey('syn:p03', g), g)).height).toBe('editor');
  });

  it('kariyerin kendi olguları: kariyerde imzalanan sözleşme ve değişen kulüp model, sözleşmesiz oyuncuda bilinmiyor', () => {
    const g = clone(game);
    g.pack = pack;
    const p = byKey('syn:p02', g);
    // Serbest kalma bedeli hiçbir pakette açıklanmaz: ücret açıklanmış olsa da bedel modelindir (W1b).
    expect(fieldsOf(playerLabelsView(p, g))).toMatchObject({ wage: 'derived', contractEnd: 'disclosed', clause: 'model', club: 'editor' });
    p.contract!.start = g.meta.startDay + 30;
    expect(fieldsOf(playerLabelsView(p, g))).toMatchObject({ wage: 'model', contractEnd: 'model', clause: 'model' });
    p.contract = null;
    expect(fieldsOf(playerLabelsView(p, g))).toMatchObject({ wage: 'unknown', contractEnd: 'unknown', clause: 'unknown' });
    const moved = byKey('syn:p01', g);
    moved.deals.push({ ...({} as Player['deals'][number]) });
    expect(fieldsOf(playerLabelsView(moved, g)).club).toBe('model');
  });

  it('bilinmiyor: kariyerin başladığı paket elde değilse doğrulanmamış alanın kaynağı saptanamaz', () => {
    const view = playerLabelsView(byKey('syn:p01'));
    const f = fieldsOf(view);
    expect(f).toMatchObject({ club: 'unknown', born: 'unknown', height: 'unknown', potential: 'unknown', birthday: 'model' });
    // Ölçülmüş olduğu bilinen ama türü (doğrudan / istatistik) saptanamayan özellik bilinmiyor; kalanlar model.
    expect(view.attrs[A.pace]).toBe('unknown');
    expect(view.attrs[A.strength]).toBe('model');
  });

  it('etiketler saklı özellikleri, gerçek potansiyeli ve gözlem düzeyini yansıtmaz', () => {
    const other = game.players.find((p) => p.data && p.clubId !== game.user.clubId)!;
    // Kullanıcının az tanıdığı oyuncu: özellikleri bilgi sisiyle aralık olarak görünür.
    const g = clone(game);
    g.pack = pack;
    const p = g.players.find((x) => x.id === other.id)!;
    p.known = 0;
    expect(fogWidth(knownOf(g, p))).toBeGreaterThan(0);
    const shown = runQuery(g, 'player', { id: p.id });
    expect(shown.attrs.some((lo, i) => shown.attrsHi[i]! > lo)).toBe(true);
    const before = JSON.stringify(playerLabelsView(p, g));
    expect(JSON.stringify(shown.labels)).toBe(before);
    // Saklı değerler değişince etiketler değişmez: etiketler onlardan hesaplanmaz.
    p.pa = 200;
    p.ca = 10;
    p.hidden = p.hidden.map(() => 20);
    p.attrs = p.attrs.map(() => 10);
    p.known = 100;
    p.value = 1;
    expect(JSON.stringify(playerLabelsView(p, g))).toBe(before);
    // Görünümde yalnızca etiket sözcükleri, alan/grup adları ve grup sayıları vardır.
    const view = playerLabelsView(p, g);
    const words = new Set<string>([...DATA_LABELS, ...LABEL_FIELDS, ...ATTR_GROUPS.map((x) => x.group)]);
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value !== null && typeof value === 'object') Object.values(value).forEach(walk);
      else if (typeof value === 'string') expect(words.has(value), value).toBe(true);
      else if (typeof value === 'number') expect(value).toBeLessThanOrEqual(18);
      else expect(typeof value).toBe('boolean');
    };
    walk(view);
    expect(JSON.stringify(view)).not.toMatch(/"(pa|ca|hidden|pot|known|value)"/);
  });

  it('veri ekranı sorgusu aynı etiket kuralıyla sayar', () => {
    const info = runQuery(game, 'dataInfo', {});
    expect(info.labels).toEqual([...DATA_LABELS]);
    const m = info.measure!;
    expect(m.players).toBe(info.packPlayers);
    expect(m.players).toBe(8);
    expect(m.cells).toBe(m.official + m.press + m.estimate);
    // Pakette üç resmî ücret var; kuru bilinmeyen lira ücreti oyuna yazılamadığı için kariyerde görünen ücret tahmindir.
    // Kalan ikisi net/brüt belirtilmemiş avro tutardır: kesin brüt olmadığından "açıklanmış" değil "dönüştürülmüş/varsayımlı" sayılır (V4.1 W2).
    expect(m).toMatchObject({ official: 0, press: 0, contractEnds: 3, wages: 0, directAttrs: 1, withStats: 4, imported: 3 });
    expect(fieldsOf(labels('syn:p04')).wage).toBe('model');
    for (const row of m.labels.slice(0, LABEL_FIELDS.length)) expect(row.counts.reduce((a, b) => a + b, 0), row.field).toBe(m.players);
    const wage = m.labels.find((row) => row.field === 'wage')!;
    expect(wage.counts[DATA_LABELS.indexOf('disclosed')]).toBe(m.wages);
    expect(wage.counts[DATA_LABELS.indexOf('derived')]).toBe(2);
  });
});
