import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import type { DataPack, PackSquadPlayer, PackTeam } from '../datapack/schema';
import type { GameState, Player } from '../model/state';
import { createGame } from '../sim/newGame';
import { sellerStance } from '../transfer/pricing';
import { isExternalLoan } from '../transfer/owner';
import { askView } from './price';
import { playerDataView } from './data';

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const team = (pack: DataPack): PackTeam => pack.nations[0]!.leagues[0]!.teams![0]!;
const byKey = (state: GameState, key: string): Player => state.players.find((p) => p.data?.key === key)!;

/** Resmî kaynaklı, kuru bilinen (TRY) açıklanmış ücretli bir paket; `net` ile net açıklama denenir. */
function packWith(net: boolean, cur: 'TRY' | 'USD' = 'TRY'): DataPack {
  const pack = clone();
  pack.id = 'test-ucret';
  pack.dataVersion = '2027.01';
  pack.dataDate = '2027-01-15';
  pack.sources = [...(pack.sources ?? []), { id: 'kaptest', name: 'KAP bildirimi', kind: 'kap', url: 'https://www.kap.org.tr/tr/Bildirim/1' }];
  pack.rates = { TRY: 50 };
  const a = team(pack).players![0] as PackSquadPlayer;
  a.id = 'tr:ucretli';
  a.deal = { wage: 52_000_000, cur, net, until: 2029, src: 'kaptest', date: '2026-06-20' };
  // Başlangıçtan (1 Temmuz 2026) önce açıklanmış ve kulübe başlangıçta gelmiş olsun: sonradan açıklanan sözleşme
  // başlangıçta uygulanmaz (A2).
  delete a.move;
  delete a.loan;
  return pack;
}

describe('oyuncu ekranı: istenen bedelin dökümü', () => {
  it('döküm piyasa tahmininden başlar, çarpanların çarpımı bugün istenen bedeli verir', () => {
    const g = createGame({ seed: 'doku', managerName: 'Test', clubId: 0 });
    let checked = 0;
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === g.user.clubId) continue;
      // Sahibi dünyada olmayan kiralığın satıcısı yoktur: bedel dökümü gösterilmez.
      if (isExternalLoan(p)) {
        expect(askView(g, p)).toBeNull();
        continue;
      }
      const view = askView(g, p)!;
      expect(view.value).toBe(p.value);
      // Görünen bedel, satıcının kullanıcıya açılış talebidir (motorun teklif yanıtında kullandığı modelin aynısı).
      expect(view.price).toBe(sellerStance(g, p, g.clubs[g.user.clubId]!)!.opening);
      expect(view.band[0]).toBeLessThanOrEqual(view.value);
      expect(view.band[1]).toBeGreaterThanOrEqual(view.value);
      const product = view.parts.reduce((m, x) => m * x.factor, view.value);
      // roundMoney en fazla birim adımının yarısı kadar yuvarlar (≤%2,5).
      expect(Math.abs(product - view.price) / Math.max(1, view.price)).toBeLessThanOrEqual(0.051);
      if (++checked >= 200) break;
    }
    expect(checked).toBe(200);
  });

  it('serbest oyuncunun istenen bedeli yoktur', () => {
    const g = createGame({ seed: 'doku-serbest', managerName: 'Test', clubId: 0 });
    const free = g.players.find((p) => p.clubId === null);
    if (free) expect(askView(g, free)).toBeNull();
  });
});

describe('açıklanan ücret ve oyundaki bütçe maliyeti ayrı gösterilir', () => {
  it('brüt ve kuru bilinen ücret aynen uygulanır', () => {
    const g = createGame({ seed: 'ucret', managerName: 'Test', clubId: 0, pack: packWith(false) });
    const p = byKey(g, 'tr:ucretli');
    expect(p.contract!.wage).toBe(20_000);
    expect(playerDataView(p, g)!.dealWage).toMatchObject({ applied: true, weekly: 20_000, inForce: true, season: 2026, disclosed: 52_000_000 });
    // Brüt ama lira: kurla çevrildi, kesin brüt (avro) değil (V4.1 W2).
    expect(playerDataView(p, g)!.dealWage!.basis).toMatchObject({ kind: 'converted', converted: true, exactGross: false, estimate: true });
  });

  it('net açıklanan ya da kuru bilinmeyen ücret küçültülmez; oyundaki ücret ayrı tahmin olarak işaretlenir', () => {
    for (const [pack, net, cur] of [[packWith(true), true, 'TRY'], [packWith(false, 'USD'), false, 'USD']] as const) {
      const g = createGame({ seed: 'ucret', managerName: 'Test', clubId: 0, pack });
      const p = byKey(g, 'tr:ucretli');
      const view = playerDataView(p, g)!;
      // Açıklanan tutar olduğu gibi (para birimi ve net/brüt bilgisiyle) kalır.
      expect(view.deal).toMatchObject({ wage: 52_000_000, cur, net });
      expect(view.dealWage).toMatchObject({ applied: false, weekly: p.contract!.wage, inForce: true, season: 2026, disclosed: 52_000_000 });
      expect(view.dealWage!.basis.estimate).toBe(true);
    }
  });
});
