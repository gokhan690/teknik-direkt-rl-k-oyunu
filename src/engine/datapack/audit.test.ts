import { describe, expect, it } from 'vitest';
import { AUDIT_ISSUES, auditPack } from './audit';
import { DEFAULT_PACK } from './defaultPack';
import { packSquadTeams, type DataPack } from './schema';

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
