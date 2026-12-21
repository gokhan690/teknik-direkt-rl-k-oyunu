/**
 * Gerçek kalibrasyon katmanı denetimi için yardımcılar (B4). Gerçek veri DEPODA YOKTUR: klasör ortam değişkeninden gelir
 * (`GERCEK_KATMAN_KLASOR`: kalibrasyon-katmani.json, kalibrasyon-katmani-guncel.json, kulup-ayari.json). Çıktılar ad İÇERMEZ.
 * Motor kodu değişmez; yalnız dışa aktarılan işlevler çağrılır. Katman birleştirme/yükleme `tests/apifootball/taniDunya.ts` ile aynıdır
 * (oyunun `localLayer.ts` + `host.ts newGame` yolunun aynası).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { previewClubs, type GameState } from '../../src/engine';
import type { Player } from '../../src/engine/model/state';
import { pickLineup } from '../../src/engine/tactics/select';
import { clubKey } from '../../src/engine/datapack/localCalibration';
import { DOSYA_ADLARI, katmanBirlestir, katmanYukle, type Kip } from '../apifootball/taniDunya';

export type { Kip };
export const KIPLER: readonly Kip[] = ['temmuz-2026', 'guncel-2026-27'];

export const klasor = process.env.GERCEK_KATMAN_KLASOR;
export const cikisKlasoru = process.env.GERCEK_KATMAN_CIKIS ?? '';

export interface Girdiler { temmuz: unknown; guncel: unknown; ayar: unknown }

export function girdileriOku(k: string): Girdiler {
  const oku = (ad: string): unknown => {
    for (const yol of [join(k, ad), join(k, 'kalibrasyon', ad)]) if (existsSync(yol)) return JSON.parse(readFileSync(yol, 'utf8').replace(/^\uFEFF/, ''));
    return undefined;
  };
  return { temmuz: oku(DOSYA_ADLARI['temmuz-2026']), guncel: oku(DOSYA_ADLARI['guncel-2026-27']), ayar: oku(DOSYA_ADLARI.ayar) };
}

/** Oyunun `newGame`ine verilecek katman: katmansız ise null. `ayarli=false` ayar dosyasını yok sayar. */
export function katmanHazirla(girdi: Girdiler, kip: Kip, ayarli: boolean): unknown {
  const variant = kip === 'guncel-2026-27' ? 'guncel' : 'temmuz';
  const ham = variant === 'guncel' ? girdi.guncel : girdi.temmuz;
  const birlesik = katmanBirlestir(variant, ham ?? null, ayarli ? (girdi.ayar ?? null) : null);
  const y = katmanYukle(variant, birlesik);
  if (y.katman === null) throw new Error(`katman yüklenemedi (${kip}): ${y.neden}`);
  return y.katman;
}

/** Yeni oyun ekranının varsayılan kariyer dünyası: ligi olan bütün ülkeler (kendi ülke tam motor, diğerleri hızlı), kıta havuzu açık, gerçek takvim kapalı. */
export function varsayilanDunya(seed: string, clubId: number): { nations: number[]; active: number[]; light: boolean; clubId: number; seed: string } {
  const list = previewClubs(seed);
  const all = [...new Set(list.map((c) => c.nation))].sort((a, b) => a - b);
  const own = list.find((c) => c.id === clubId)!.nation;
  return { seed, clubId, nations: all, active: [own], light: true };
}

/** Editör ayarının hedef kulübü: `kulupler` anahtarı (`clubKey(ülke kodu, ad)`) ile `previewClubs` listesinden bulunur. */
export function ayarliKulupKimligi(girdi: Girdiler, seed: string): { clubId: number; ad: string; ulke: string; anahtar: string } | null {
  const ayar = girdi.ayar as { kulupler?: Record<string, unknown> } | undefined;
  const anahtarlar = Object.keys(ayar?.kulupler ?? {});
  for (const c of previewClubs(seed)) {
    const k = clubKey(c.nationCode, c.name);
    if (anahtarlar.includes(k)) return { clubId: c.id, ad: c.name, ulke: c.nationCode, anahtar: k };
  }
  return null;
}

export const f = (n: number, d = 2): string => (Number.isFinite(n) ? n.toFixed(d) : String(n));
export const ort = (a: readonly number[]): number => (a.length === 0 ? NaN : a.reduce((s, x) => s + x, 0) / a.length);
export function yuzdelik(a: readonly number[], q: number): number {
  if (a.length === 0) return NaN;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
}

/** Kulübün ilk 11'i: oyunun kendi YZ seçimi (`pickLineup`, kondisyon/sakatlık yok sayılır; en iyi diziliş = kulübün mevcut dizilişi) ve CA ortalaması. */
export function ilk11Ca(g: GameState, clubId: number): number {
  const c = g.clubs[clubId]!;
  const byId = new Map(g.players.map((p) => [p.id, p]));
  const squad = c.squad.map((id) => byId.get(id)).filter((p): p is Player => p !== undefined);
  const t = structuredClone(c.tactic);
  pickLineup(t, squad, () => true, 9);
  return ort(t.slots.map((s) => (s.player === null ? NaN : byId.get(s.player)?.ca ?? NaN)));
}

/** Kulübün en yüksek 11 CA ortalaması (diziliş gözetmez; taniDunya ölçüsü). */
export function en11Ca(g: GameState, clubId: number): number {
  const byId = new Map(g.players.map((p) => [p.id, p]));
  const oy = g.clubs[clubId]!.squad.map((id) => byId.get(id)).filter((p): p is Player => p !== undefined).map((p) => p.ca).sort((a, b) => b - a);
  return ort(oy.slice(0, 11));
}
