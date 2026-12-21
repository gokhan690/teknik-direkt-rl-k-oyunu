// Adım 6: pakete yazılacak NÖTR çıktı. Çıktıda oyuncu adı, kulüp adı, madde başlığı ya da metin YOKTUR: yalnızca parmak izi
// (paket anahtarının tuzlu SHA-256 özeti), tür (cited | noStyle), alışkanlıklar, güven/okur sayıları ve [dil, sürüm]
// atıfları ile tarih. Paket yazıcı (`paketUygula`) parmak izini kendi anahtarlarıyla eşleştirir.
import { parmakIzi } from './ortak.mjs';

export const KAYNAK_ID = 'vikipedi-tarz';

/** Birleştirilmiş kayıtlardan nötr çıktı kaydı. `elleAtif`: {parmakIzi: [[dil, sürüm]]} (kaynağı yalnız notla desteklenen çizgi kalecisi). */
export function ciktiKaydi(r, { tarih, elleAtif = {} }) {
  const fp = parmakIzi(r.key);
  const hs = r.habits;
  if (hs.length > 0 || r.arch === 'lineKeeper') {
    let cite = siraliKume(hs.flatMap((h) => h.src));
    if (cite.length === 0) cite = elleAtif[fp] ?? [];
    if (cite.length === 0) throw new Error(`atıfsız kaynaklı profil (parmak izi ${fp})`);
    const hc = hs.map((h) => h.conf);
    const prof = {};
    if (r.arch) prof.arch = r.arch;
    Object.assign(prof, { habits: hs.map((h) => h.h), basis: 'cited', ev: ['text'], conf: Math.max(2, ...hc), date: tarih, src: KAYNAK_ID, hc });
    if (hs.some((h) => h.readers === 2)) prof.hr = hs.map((h) => h.readers);
    prof.cite = cite;
    return { fp, tur: 'cited', prof };
  }
  return { fp, tur: 'noStyle' };
}

function siraliKume(cift) {
  const m = new Map(cift.map(([d, r]) => [`${d}:${r}`, [d, r]]));
  return [...m.values()].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]));
}

/** Nötr çıktıyı (liste) bellekteki pakete uygular; `anahtarlar`: paket oyuncusu → paket anahtarı (engine `packKeys`). Önceki `cited`/`noStyle` izleri silinir. */
export function paketUygula(paket, anahtarlar, cikti, { kaynak } = {}) {
  const oyuncular = new Map();
  for (const [p, k] of anahtarlar) oyuncular.set(parmakIzi(k), p);
  const rapor = { cited: 0, noStyle: 0, bilinmeyen: [], editorYerineGecen: 0, editorKalan: 0 };
  for (const p of oyuncular.values()) {
    if (p.prof?.basis === 'cited') delete p.prof;
    delete p.noStyle;
  }
  if (kaynak) {
    const i = paket.sources.findIndex((x) => x.id === kaynak.id);
    if (i >= 0) paket.sources[i] = kaynak;
    else paket.sources.push(kaynak);
  }
  for (const c of cikti) {
    const p = oyuncular.get(c.fp);
    if (!p) { rapor.bilinmeyen.push(c.fp); continue; }
    if (c.tur === 'cited') {
      if (p.prof?.basis === 'editor') rapor.editorYerineGecen++;
      p.prof = c.prof;
      rapor.cited++;
    } else {
      p.noStyle = true;
      rapor.noStyle++;
    }
  }
  for (const p of oyuncular.values()) if (p.prof?.basis === 'editor') rapor.editorKalan++;
  return rapor;
}
