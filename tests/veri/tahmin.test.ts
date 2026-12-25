/**
 * Paketteki güç tahminlerinin yöntemi (V3, veri sürümü 2026.12.4). Yalnızca kulüp ve rol dayanaklı tahmin
 * (`est.by` ⊆ {club, role}, güven 1: kişisel kanıtı olmayan, çoğu ansiklopedi maddesi bulunmayan yedek) kulübün paket
 * düzeyine bağlıdır: kulübün en iyi 11 paket puanının iç ölçekteki ortalamasının 18 altı (motorun kadro modelinde
 * rotasyon yuvası düzey − 10; tahmin onun 8 altı). Önceki tahminler bu düzeyin ~15-25 iç puan altına yığılmıştı: tek
 * ülkeli dünyada 1. Lig kadroları başlangıçta zayıf kalıyor, sonraki sezonlarda dünya ortalaması yapay olarak
 * yükseliyordu (`world.caDrift`).
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine';
import { packSquadTeams, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { ovrToCa } from '../../src/engine/player/scale';

/** Lig ve hafif kıta kulüpleri: ad ve adlı kadro. */
const teams = () => packSquadTeams(DEFAULT_PACK.nations);

const clubRoleOnly = (p: PackSquadPlayer): boolean =>
  p.est !== undefined && p.est.by.length > 0 && p.est.by.every((b) => b === 'club' || b === 'role');

describe('paket: kulüp + rol dayanaklı güç tahmini', () => {
  it('kulübün tahminlerinin ortası kulüp düzeyinin 18 iç puan altında (±3); hiçbiri kulübün ilk 11 ortalamasını geçmez', () => {
    let clubs = 0;
    let estimates = 0;
    for (const team of teams()) {
      const rated = team.players.filter((p) => p.ovr !== undefined).map((p) => ovrToCa(p.ovr!)).sort((a, b) => b - a);
      const est = team.players.filter((p) => clubRoleOnly(p) && p.ovr !== undefined);
      if (rated.length < 11 || est.length === 0) continue;
      const top = rated.slice(0, 11).reduce((a, b) => a + b, 0) / 11;
      const cas = est.map((p) => ovrToCa(p.ovr!)).sort((a, b) => a - b);
      const median = cas.length % 2 === 1 ? cas[(cas.length - 1) / 2]! : (cas[cas.length / 2 - 1]! + cas[cas.length / 2]!) / 2;
      expect(Math.abs(median - (top - 18)), team.name).toBeLessThanOrEqual(3);
      for (const ca of cas) expect(ca).toBeLessThan(top);
      clubs++;
      estimates += est.length;
    }
    expect(clubs).toBeGreaterThan(100);
    // 1189 → 1187 (kullanıcı onayı, 22 Aralık): iki kez yazılmış iki oyuncunun kaynaksız kopyası paketten çıktı.
    // 2026.12.7: sonradan eklenen oyuncuların gücü aynı değerdeki yaşıtlarına bakılarak yazıldı (`age` dayanağı da var): burada sayılmaz.
    expect(estimates).toBeGreaterThanOrEqual(1187);
  });
});
