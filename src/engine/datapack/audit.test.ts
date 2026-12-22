import { describe, expect, it } from 'vitest';
import { AUDIT_ISSUES, auditPack } from './audit';
import { DEFAULT_PACK } from './defaultPack';
import { PACK_SOURCE_ALIASES, packJoin, packKeys, packSource, packSquadTeams, renamePackSources, sourceAlias, type DataPack } from './schema';

const clone = (): DataPack => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const count = (pack: DataPack, kind: (typeof AUDIT_ISSUES)[number]) => auditPack(pack).issueCounts[AUDIT_ISSUES.indexOf(kind)]!;

describe('veri paketi denetimi', () => {
  const audit = auditPack(DEFAULT_PACK);

  it('kulüp ve ülke satırları paketin bütün kadrolarını kapsar; toplamlar tutarlıdır', () => {
    const teams = packSquadTeams(DEFAULT_PACK.nations);
    expect(audit.clubs).toHaveLength(teams.length);
    const players = teams.reduce((n, t) => n + t.players.length, 0);
    expect(audit.totals.players).toBe(players);
    expect(audit.nations.reduce((n, x) => n + x.players, 0)).toBe(players);
    expect(audit.nations.reduce((n, x) => n + x.clubs + x.lightClubs, 0)).toBe(teams.length);
    for (const c of audit.clubs) {
      for (const n of [c.wiki, c.sid, c.linked, c.unmatched, c.deals, c.estimated, c.measured]) expect(n).toBeLessThanOrEqual(c.players);
      expect(c.dealsVerified).toBeLessThanOrEqual(c.deals);
      expect(c.estConf.reduce((a, b) => a + b, 0)).toBe(c.estimated);
    }
    // Her eksik sözleşme ve tahminî özellik bir sorun olarak sayılır.
    expect(audit.issueCounts[AUDIT_ISSUES.indexOf('noContract')]).toBe(players - audit.totals.deals);
    expect(audit.issueCounts[AUDIT_ISSUES.indexOf('estimatedAttrs')]).toBe(players - audit.totals.measured);
    expect(audit.issueCounts[AUDIT_ISSUES.indexOf('unmatched')]).toBe(audit.totals.unmatched);
  });

  it('yerleşik pakette kopya kayıt yoktur; örnekler gerçek ad değil paket kimliği taşır', () => {
    expect(audit.issueCounts[AUDIT_ISSUES.indexOf('duplicate')]).toBe(0);
    for (const issue of audit.issues) expect(issue.key).toMatch(/^[a-z0-9:~-]+$/);
  });

  it('eklenen sorunları yakalar: kopya kişi, aynı forma numarası, olağandışı yaş, eski kariyer', () => {
    const pack = clone();
    const team = pack.nations[0]!.leagues[0]!.teams![0]!;
    const other = pack.nations[0]!.leagues[0]!.teams![1]!;
    const [a, b] = team.players.filter((p) => !p.left && p.no !== undefined);
    b!.no = a!.no;
    expect(count(pack, 'shirtClash')).toBe(count(DEFAULT_PACK, 'shirtClash') + 2);
    other.players.push({ ...JSON.parse(JSON.stringify(a)), wiki: undefined, sid: undefined, no: undefined });
    expect(count(pack, 'duplicate')).toBe(1);
    a!.born = 1960;
    expect(count(pack, 'ageRange')).toBeGreaterThan(count(DEFAULT_PACK, 'ageRange'));
    a!.car = [{ y: 2010, to: 2015 }];
    expect(count(pack, 'staleCareer')).toBe(count(DEFAULT_PACK, 'staleCareer') + 1);
  });

  it('aynı kulüpte benzer adlı kaynaksız kaydı (elle yazılmış ikiz) yakalar; yerleşik pakette yoktur', () => {
    // İki kopya kayıt (Josh Ezen, doğum yılı olmayan Kolato) kadro listesine bağlı olduğundan bu denetime girmez; pakette bilerek
    // duruyorlar (docs/PLAN.md, Paket 1) ve güncel dünyaya girmedikleri `tests/beta/gomuluVeri.test.ts` içinde sınanır.
    expect(count(DEFAULT_PACK, 'nearCopy')).toBe(0);
    const pack = clone();
    const team = pack.nations[0]!.leagues[0]!.teams![0]!;
    const a = team.players.find((p) => p.wiki !== undefined && p.last.length >= 6 && !p.last.includes(' '))!;
    const copy = { first: a.first, last: `${a.last.slice(0, -1)}${a.last.endsWith('e') ? 'a' : 'e'}`, pos: a.pos, p: a.p, ovr: a.ovr, nat: a.nat };
    team.players.push(copy);
    expect(count(pack, 'nearCopy')).toBe(1);
    // Kaynağa bağlı iki kayıt (ör. kardeşler) sorun sayılmaz.
    team.players[team.players.length - 1] = { ...copy, wiki: 999999999 };
    expect(count(pack, 'nearCopy')).toBe(0);
  });

  it('ansiklopedi maddesi olan oyuncuda teyitsiz alanları sayar; basın teyidi alanı teyitli yapar', () => {
    const pack = clone();
    const p = packSquadTeams(pack.nations).flatMap((t) => t.players).find((x) => x.wiki !== undefined && x.press?.includes('height'))!;
    const index = ['name', 'born', 'nat', 'pos', 'height', 'weight', 'foot', 'club'].indexOf('height');
    const before = auditPack(pack).unconfirmed[index]!;
    p.press = p.press!.filter((f) => f !== 'height');
    expect(auditPack(pack).unconfirmed[index]).toBe(before + 1);
    // Görünen ad bilerek benzetilmiştir: ad alanı teyit sayımına girmez.
    expect(audit.unconfirmed[0]).toBe(0);
  });
});

describe('çelişki taraması (V4 A1)', () => {
  const base = auditPack(DEFAULT_PACK, 5000);

  it('adaşları listeler ama birleştirmez: her kaydın kimliği ayrıdır', () => {
    const keys = packKeys(DEFAULT_PACK);
    const namesakes = base.issues.filter((x) => x.kind === 'namesake');
    expect(namesakes.length).toBe(base.issueCounts[AUDIT_ISSUES.indexOf('namesake')]);
    expect(new Set(namesakes.map((x) => x.key)).size).toBe(namesakes.length);
    // Paketin bütün kimlikleri tekildir: adaş iki kayıt tek kişiye indirilmemiştir.
    expect(new Set(keys.values()).size).toBe(packSquadTeams(DEFAULT_PACK.nations).reduce((n, t) => n + t.players.length, 0));
    const pack = clone();
    const [team, other] = pack.nations[0]!.leagues[0]!.teams!;
    const a = team!.players.find((p) => p.wiki !== undefined && p.born !== undefined)!;
    other!.players.push({ first: a.first, last: a.last, pos: a.pos, p: a.p, ovr: 55, nat: a.nat, born: a.born! + 3 });
    expect(count(pack, 'namesake')).toBeGreaterThanOrEqual(count(DEFAULT_PACK, 'namesake') + 2);
    expect(count(pack, 'duplicate')).toBe(0);
    const added = packKeys(pack).get(other!.players[other!.players.length - 1]!)!;
    expect(added).not.toBe(packKeys(pack).get(a));
  });

  it('doğumla çelişen kariyeri ve çelişen katılış tarihini yakalar', () => {
    const pack = clone();
    const team = pack.nations[0]!.leagues[0]!.teams![0]!;
    const a = team.players.find((p) => p.born !== undefined && !p.move)!;
    a.car = [{ y: a.born! + 9 }];
    expect(count(pack, 'birthClash')).toBe(count(DEFAULT_PACK, 'birthClash') + 1);
    a.car = undefined;
    a.since = '2024-01-10';
    a.move = { date: '2026-08-20', src: pack.sources![0]!.id };
    expect(count(pack, 'joinClash')).toBe(count(DEFAULT_PACK, 'joinClash') + 1);
  });

  it('katılış günü bilinmeyen kayıt başlangıçta kulübünde sayılır ve tahmin olarak işaretlenir', () => {
    expect(packJoin({ since: '2026' }, 2026)).toEqual({ date: null, est: true });
    expect(packJoin({ since: '2025' }, 2026)).toEqual({ date: null, est: false });
    expect(packJoin({ since: '2026-08-04' }, 2026)).toEqual({ date: '2026-08-04', est: false });
    expect(packJoin({ since: '2026', move: { date: '2026-08-12', src: 'x' } }, 2026)).toEqual({ date: '2026-08-12', est: false });
    expect(base.issueCounts[AUDIT_ISSUES.indexOf('joinUnknown')]).toBeGreaterThan(0);
  });

  it('kaynak kimlikleri ve adları kişi ya da kulüp adı taşımaz; eski kimlik nötr kimliğe çözülür', () => {
    const blocked = new Set<string>();
    for (const n of DEFAULT_PACK.nations) for (const name of n.blockedNames ?? []) for (const part of name.toLowerCase().split(/[^a-zçğıöşüâîûéèáàäëïñóòôõøúùćčšžłđ]+/)) if (part.length >= 4) blocked.add(part);
    for (const src of DEFAULT_PACK.sources ?? []) {
      expect(src.id, src.id).toMatch(/^[a-z0-9-]+$/);
      expect(sourceAlias(src.id), src.id).toBeUndefined();
      for (const part of src.id.split('-')) expect(blocked.has(part), `${src.id}: ${part}`).toBe(false);
    }
    // Eski kimlikler depoda yazılı değildir: eşleme özetle kurulur. Gerçek eski kimlikle çözümleme ve göç
    // `tests/fixtures/kaynakAdsiz.test.ts` içinde, değiştirilmeyen örnek kayıtlarla sınanır.
    for (const [hash, next] of Object.entries(PACK_SOURCE_ALIASES)) {
      expect(hash).toMatch(/^[0-9a-f]{16}$/);
      expect(packSource(DEFAULT_PACK, next)).not.toBeNull();
    }
    expect(Object.keys(PACK_SOURCE_ALIASES)).toHaveLength(9);
    const raw = { sources: [{ id: 'kap-1', name: 'x' }], nations: [{ leagues: [{ teams: [{ players: [{ move: { date: '2026-07-04', src: 'kap-1' } }] }] }] }] };
    expect(renamePackSources(raw)).toBe(0);
  });
});

describe('tahmini güç ve kariyer satırı aykırılıkları (beta)', () => {
  it('kaynağı olmayan (tahmini) güç, A milli maçı yokken kulübün ilk 15 medyanını 15 puandan fazla aşmaz', () => {
    const out: string[] = [];
    for (const t of packSquadTeams(DEFAULT_PACK.nations)) {
      const ovrs = t.players.map((p) => p.ovr).filter((x): x is number => x !== undefined).sort((a, b) => b - a);
      if (ovrs.length < 8) continue;
      const top = ovrs.slice(0, 15);
      const med = top[Math.floor(top.length / 2)]!;
      for (const p of t.players) {
        if (p.ovr === undefined || !p.est || (p.intl?.a ?? 0) > 0) continue;
        if (p.ovr - med > 15) out.push(`${p.first} ${p.last}: ${p.ovr} / ${med}`);
      }
    }
    expect(out).toEqual([]);
  });

  it('kariyer satırında sezon başına maç sayısı inanılmaz değil (en çok 70)', () => {
    const out: string[] = [];
    for (const t of packSquadTeams(DEFAULT_PACK.nations)) {
      for (const p of t.players) {
        for (const c of p.car ?? []) {
          if (c.a === undefined) continue;
          const seasons = Math.max(1, (c.to ?? 2026) - c.y + 1);
          if (c.a / seasons > 70) out.push(`${p.first} ${p.last} ${c.y}: ${c.a}`);
        }
      }
    }
    expect(out).toEqual([]);
  });
});
