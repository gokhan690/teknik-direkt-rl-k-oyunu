/**
 * Eski kayıtların kaynak bağlantılarını nötr kayda çevirir (v18 → v19, K1). Önceki sürümler bazı kaynakların (kulüp
 * siteleri, haber ve kulüp duyuruları) bağlantısını, adında kişi ya da kulüp adı geçen haliyle hem kayıtlı pakette
 * (`pack.sources`) hem de oyuncuların künyesinde (`data.facts[].url`, `data.deal.url`) saklıyordu.
 *
 * Bağlantı, yerleşik paketteki kaynakların parmak iziyle (özgün bağlantının SHA-256 özeti) tanınır: depoda bağlantının
 * kendisi ya da eşlemesi yoktur. Tanınan bağlantı yerleşik paketteki nötr karşılığıyla değişir (adsız kalıcı kimlik ya
 * da hiç bağlantı) ve kaydın kaynak kimliği ile parmak izi yazılır; tanınmayan bağlantıya (başka alan adları, özel
 * paketlerin kendi kaynakları) dokunulmaz. Kullanım koşulu sınıfı değişmez: sınıf, bağlantı silinmeden önce hesaplanıp
 * açıkça (`lic`) yazılır.
 */

import { sha256Hex } from '../core/sha256';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { sourceLicence } from '../datapack/licence';
import type { PackSource } from '../datapack/schema';

type Raw = Record<string, unknown>;

/** Bağlantısı zaten kimlik tabanlı (adsız) olan, bu yüzden özetlenmeden geçilen adres başları. */
const PLAIN_PREFIXES = ['https://www.tff.org/', 'https://kap.org.tr/', 'https://www.kap.org.tr/', 'https://en.wikipedia.org/', 'https://tr.wikipedia.org/'];

let byFp: Map<string, PackSource> | undefined;
const memo = new Map<string, PackSource | null>();

/** Özgün bağlantıya karşılık gelen, yerleşik paketteki nötr kaynak; yoksa null. */
function neutralOf(url: string): PackSource | null {
  if (PLAIN_PREFIXES.some((p) => url.startsWith(p))) return null;
  const known = memo.get(url);
  if (known !== undefined) return known;
  if (!byFp) {
    byFp = new Map();
    for (const s of DEFAULT_PACK.sources ?? []) if (s.fp !== undefined) byFp.set(s.fp, s);
  }
  const found = byFp.get(sha256Hex(url)) ?? null;
  memo.set(url, found);
  return found;
}

const isRec = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Künye kaydındaki (doğrulanmış alan ya da sözleşme) bağlantıyı nötr kayda çevirir; değiştiyse yeni nesneyi döndürür. */
function recordOf(rec: Raw): Raw {
  const url = rec.url;
  if (typeof url !== 'string') return rec;
  const n = neutralOf(url);
  if (!n) return rec;
  const out: Raw = { ...rec, source: n.name, rec: n.id, fp: (n.fp as string).slice(0, 12) };
  if (n.url !== undefined) out.url = n.url;
  else delete out.url;
  return out;
}

/** Kayıtlı paketin kaynak listesini nötrleştirir (paketin kopyası üzerinde, yerinde). Değişen kaynak sayısını döndürür. */
export function neutraliseSourceList(pack: unknown): number {
  if (!isRec(pack) || !Array.isArray(pack.sources)) return 0;
  let changed = 0;
  for (const s of pack.sources as unknown[]) {
    if (!isRec(s) || typeof s.url !== 'string') continue;
    const n = neutralOf(s.url);
    if (!n) continue;
    // Sınıf, bağlantı değişmeden önce hesaplanır.
    const lic = s.lic ?? sourceLicence(s as unknown as PackSource);
    if (n.url !== undefined) s.url = n.url;
    else delete s.url;
    s.fp = n.fp;
    s.name = n.name;
    s.lic = lic;
    changed++;
  }
  return changed;
}

/** Oyuncuların künyesindeki bağlantıları nötrleştirir; dokunulmayan oyuncu aynı nesne olarak kalır. */
export function neutralisePlayers(players: Raw[]): Raw[] {
  return players.map((p) => {
    const data = p.data;
    if (!isRec(data)) return p;
    const facts = Array.isArray(data.facts) ? (data.facts as unknown[]) : null;
    const nextFacts = facts?.map((f) => (isRec(f) ? recordOf(f) : f));
    const factsChanged = facts !== null && nextFacts!.some((f, i) => f !== facts[i]);
    const deal = isRec(data.deal) ? data.deal : null;
    const nextDeal = deal ? recordOf(deal) : null;
    if (!factsChanged && nextDeal === deal) return p;
    return { ...p, data: { ...data, ...(factsChanged ? { facts: nextFacts } : {}), ...(nextDeal !== deal ? { deal: nextDeal } : {}) } };
  });
}
