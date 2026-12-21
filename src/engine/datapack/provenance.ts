/**
 * Alan bazında veri künyesi etiketleri ve kapsam ölçümü (V4 A2). Her gösterilen alan beş etiketten birini taşır:
 *
 *  - `disclosed` (Açıklanmış): değer resmî kaynaktan (federasyon, KAP, kulüp) ya da lisanslı sağlayıcıdan aynen alındı.
 *  - `computed` (İstatistikten hesaplandı): değer, yeterli dakikalı maç istatistiğinden hesaplanmış bir yorumdur
 *    (ör. şut istatistiğinden bitiricilik puanı); gerçek bir ölçüm değildir.
 *  - `editor` (Editör tahmini): değer pakete elle yazıldı ya da yalnızca basın/ansiklopedi düzeyinde teyitli; resmî değil.
 *  - `cited` (Yönü kaynakta yazılı): yalnız özelliklerde. Kaynaktaki oyun tarzı metni bu özelliğin oyuncunun güçlü ya da
 *    zayıf yönü olduğunu söylüyor (`datapack/citedTraits.ts`) ve üretim değeri o yöne itti; SAYI yine model tahminidir.
 *  - `model` (Model tahmini): değer pakette yok; oyun üretti (profil, tohum, bütçe ve emsal hesabı).
 *  - `unknown` (Bilinmiyor): değer yok ya da nereden geldiği artık saptanamıyor.
 *  - `derived` (Dönüştürüldü/varsayımla, V4.1 W2): yalnız ücrette. Kaynakta bir tutar var ama oyundaki değer onun kurla
 *    çevrilmiş ya da net/belirtilmemiş varsayımıyla brüte çevrilmiş halidir (`world/dealCost.ts wageBasisOf`); tahmindir,
 *    "açıklanmış" rozeti taşımaz. `disclosed` ücret yalnız avro ve açıkça brüt yazılı tutardır.
 *
 * Etiket yalnızca verinin NEREDEN geldiğini söyler; değer taşımaz. Saklı özellikler ve gerçek potansiyel bu modüle
 * hiç girmez: girdiler paket kaydıdır, oyuncunun kariyer içi durumu değil. Gözlemcinin oyuncuyu ne kadar tanıdığı
 * (bilgi sisi, `views/fog.ts`) ayrı bir bilgidir ve buradaki etiketleri değiştirmez.
 *
 * Kapsam ölçümü (`packMeasure`) aynı etiket kuralını bütün pakete uygular; veri ekranı ve denetim raporu aynı
 * toplayıcıyı (`addToMeasure`) kullanır.
 */

import { ATTR_COUNT, ATTR_GROUPS, ATTR_KEYS, type AttrGroup } from '../model/attrs';
import { statMeasured } from '../world/statAttrs';
import { packWageBasis } from '../world/dealCost';
import { computedAttrs, entryPos } from './statMethods';
import { packSeasons } from './seasonStats';
import { citedDirections, packCited } from './citedTraits';
import { isVerifiedSource, packSource, packSquadTeams, PACK_FACTS, type DataPack, type PackFactField, type PackSourceKind, type PackSquadPlayer } from './schema';

export const DATA_LABELS = ['disclosed', 'computed', 'editor', 'cited', 'model', 'unknown', 'derived'] as const;
export type DataLabel = (typeof DATA_LABELS)[number];

/**
 * Etiketlenen oyuncu alanları (özellik grupları ayrıca etiketlenir). `clause` serbest kalma bedelidir (W1b): paket
 * şeması bu kalemi taşımaz (izinli kaynaklarda oyuncu düzeyinde yok), bu yüzden hiçbir zaman açıklanmış olmaz; oyundaki
 * değer (başlangıçta yok, kariyerde pazarlıkla) modelindir.
 */
export const LABEL_FIELDS = ['club', 'born', 'birthday', 'nat', 'pos', 'height', 'weight', 'foot', 'contractEnd', 'wage', 'clause', 'potential'] as const;
export type LabelField = (typeof LABEL_FIELDS)[number];

export interface FieldLabels {
  fields: Record<LabelField, DataLabel>;
  /** Görünen özelliklerin etiketi (`ATTR_KEYS` sırası, `ATTR_COUNT` uzunluk). Saklı özelliklerin etiketi yoktur. */
  attrs: DataLabel[];
}

/** Doğrulanmış sayılan kaynak türleri, ölçümdeki sırasıyla. */
export const OFFICIAL_KINDS: readonly PackSourceKind[] = ['federation', 'kap', 'club', 'provider'];

export function allLabels(label: DataLabel): FieldLabels {
  const fields = {} as Record<LabelField, DataLabel>;
  for (const f of LABEL_FIELDS) fields[f] = label;
  return { fields, attrs: new Array<DataLabel>(ATTR_COUNT).fill(label) };
}

/**
 * Paket kaydının etiketleri. `asOf` (YYYY-AA-GG) verilirse o günden sonra açıklanan ya da sonradan gelinen kulübe ait
 * sözleşme sayılmaz (kariyer başlangıcında yürürlükte değildir).
 */
export function entryLabels(pack: DataPack, entry: PackSquadPlayer, asOf?: string): FieldLabels {
  const official = (field: PackFactField): boolean => {
    const f = entry.facts?.[field];
    return f !== undefined && isVerifiedSource(pack, f.src);
  };
  // Resmî kaynaklı → açıklanmış; pakette yazılı ama resmî değil (elle ya da basın teyitli) → editör; pakette yok → model.
  const fact = (field: PackFactField, given: boolean): DataLabel => (official(field) ? 'disclosed' : given ? 'editor' : 'model');
  const d = entry.deal;
  const inForce = d !== undefined && (asOf === undefined || (d.date <= asOf && !(entry.move !== undefined && entry.move.date > asOf)));
  const term = (has: boolean): DataLabel => (d !== undefined && inForce && has ? (isVerifiedSource(pack, d.src) ? 'disclosed' : 'editor') : 'model');
  // Ücret: doğrulanmış tutar kur çevirisi ya da net/belirtilmemiş varsayımı içeriyorsa 'derived' (kesin brüt avro değil).
  const wageLabel = (has: boolean): DataLabel => {
    const label = term(has);
    return label === 'disclosed' && d !== undefined && packWageBasis(pack, d).estimate ? 'derived' : label;
  };
  const fields: Record<LabelField, DataLabel> = {
    club: fact('club', true),
    born: fact('born', entry.born !== undefined),
    birthday: entry.bd === undefined ? 'model' : fact('born', true),
    nat: fact('nat', entry.nat !== undefined),
    pos: fact('pos', entry.p !== undefined),
    height: fact('height', entry.h !== undefined),
    weight: fact('weight', entry.w !== undefined),
    foot: fact('foot', entry.foot !== undefined),
    contractEnd: term(d?.until !== undefined),
    wage: wageLabel(d?.wage !== undefined || (d?.wages?.length ?? 0) > 0),
    // Paket serbest kalma bedeli taşımaz: oyundaki bedel (ya da bedelin olmaması) modelin varsayımıdır.
    clause: 'model',
    // Potansiyel her zaman tahmindir: elle yazılmışsa editörün, kural tabanlı üretilmişse ya da hiç yoksa modelin.
    potential: entry.pot !== undefined && (entry.est === undefined || entry.est.by.includes('manual')) ? 'editor' : 'model',
  };
  const seasons = packSeasons(entry);
  const fromStats = seasons.length > 0 ? computedAttrs(seasons, entryPos(entry.p, entry.pos)) : statMeasured(entry.stats);
  const cited = citedDirections(packCited(entry), entry.pos === 'G', ATTR_COUNT);
  const attrs: DataLabel[] = [];
  for (let i = 0; i < ATTR_COUNT; i++) {
    const key = ATTR_KEYS[i]!;
    if (entry.attrs?.[key] !== undefined) {
      const mark = entry.imp?.[`attrs.${key}`];
      attrs.push(mark !== undefined && isVerifiedSource(pack, mark.src) ? 'disclosed' : 'editor');
    } else attrs.push(fromStats.includes(i) ? 'computed' : cited[i] !== 0 ? 'cited' : 'model');
  }
  return { fields, attrs };
}

export interface GroupLabel {
  group: AttrGroup;
  /** Grubun etiketi: gruptaki özelliklerin çoğunluğu; eşitlikte daha zayıf olan. */
  label: DataLabel;
  /** Etiket başına özellik sayısı (`DATA_LABELS` sırası). */
  counts: number[];
}

/** Özellik gruplarının etiketleri. Saklı "sakatlığa yatkınlık" (ekrandaki 54. satır) sayılmaz. */
export function groupLabels(attrs: readonly DataLabel[]): GroupLabel[] {
  return ATTR_GROUPS.map(({ group, list }) => {
    const counts = DATA_LABELS.map(() => 0);
    for (const i of list) if (i < ATTR_COUNT) counts[DATA_LABELS.indexOf(attrs[i]!)]!++;
    let best = 0;
    for (let k = 1; k < counts.length; k++) if (counts[k]! >= counts[best]!) best = k;
    return { group, label: DATA_LABELS[best]!, counts };
  });
}

export interface DataMeasure {
  /** Ölçülen paket oyuncusu. */
  players: number;
  /** Temel alan hücreleri (oyuncu × `PACK_FACTS`) ve dağılımı: resmî kaynak, basın/ansiklopedi teyidi, tahmin. */
  cells: number;
  official: number;
  press: number;
  estimate: number;
  /** Resmî hücrelerin kaynak türüne göre dağılımı (`OFFICIAL_KINDS` sırası). */
  officialKinds: number[];
  /** Sözleşme bitişi ve ücreti "açıklanmış" etiketli oyuncu. */
  contractEnds: number;
  wages: number;
  /** Doğrudan sayısal özelliği olan, maç istatistiği olan ve istatistikten en az bir özelliği hesaplanan oyuncu. */
  directAttrs: number;
  withStats: number;
  computedAttrs: number;
  /** İçe aktarılmış (künyeli) değeri olan oyuncu. */
  imported: number;
  /** Alan başına etiket sayıları (`DATA_LABELS` sırası): `LABEL_FIELDS`, ardından özellik grupları ("attrs.<grup>", özellik hücresi sayar). */
  labels: { field: string; counts: number[] }[];
}

export function newMeasure(): DataMeasure {
  return {
    players: 0, cells: 0, official: 0, press: 0, estimate: 0, officialKinds: OFFICIAL_KINDS.map(() => 0), contractEnds: 0, wages: 0, directAttrs: 0,
    withStats: 0, computedAttrs: 0, imported: 0,
    labels: [...LABEL_FIELDS.map((field) => ({ field: field as string, counts: DATA_LABELS.map(() => 0) })),
      ...ATTR_GROUPS.map((g) => ({ field: `attrs.${g.group}`, counts: DATA_LABELS.map(() => 0) }))],
  };
}

/** Bir oyuncuyu ölçüme ekler. `labels`: oyuncunun etiketleri (paket düzeyinde `entryLabels`, kariyerde görünümün etiketleri). */
export function addToMeasure(m: DataMeasure, pack: DataPack, entry: PackSquadPlayer, labels: FieldLabels): void {
  m.players++;
  for (const field of PACK_FACTS) {
    m.cells++;
    const f = entry.facts?.[field];
    if (f !== undefined && isVerifiedSource(pack, f.src)) {
      m.official++;
      const kind = OFFICIAL_KINDS.indexOf(packSource(pack, f.src)!.kind);
      if (kind >= 0) m.officialKinds[kind]!++;
    } else if (entry.press?.includes(field)) m.press++;
    else m.estimate++;
  }
  if (labels.fields.contractEnd === 'disclosed') m.contractEnds++;
  if (labels.fields.wage === 'disclosed') m.wages++;
  if (entry.attrs !== undefined && Object.keys(entry.attrs).length > 0) m.directAttrs++;
  if (entry.stats !== undefined) m.withStats++;
  if (labels.attrs.includes('computed')) m.computedAttrs++;
  if (entry.imp !== undefined && Object.keys(entry.imp).length > 0) m.imported++;
  LABEL_FIELDS.forEach((field, index) => {
    m.labels[index]!.counts[DATA_LABELS.indexOf(labels.fields[field])]!++;
  });
  groupLabels(labels.attrs).forEach((g, index) => {
    const row = m.labels[LABEL_FIELDS.length + index]!;
    g.counts.forEach((n, k) => {
      row.counts[k]! += n;
    });
  });
}

/** Bütün paketin ölçümü (lig kulüpleri ve hafif kıta kulüpleri). `asOf`: kariyer başlangıç günü (YYYY-AA-GG). */
export function packMeasure(pack: DataPack, asOf: string): DataMeasure {
  const m = newMeasure();
  for (const team of packSquadTeams(pack.nations)) for (const entry of team.players) addToMeasure(m, pack, entry, entryLabels(pack, entry, asOf));
  return m;
}

/** Payın yüzdesi (bir ondalık). */
export function sharePct(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}
