// V8.2: AYNI futbolcunun birden çok API kimliği ("kimlik kümesi"). Yalnız yerel ham `players` kayıtlarından kurulur; SORGU ATMAZ, dosya yazmaz.
//
// Küme koşulu (HEPSİ gerekir; ikizleri/adaşları ayırmak için bilerek sıkıdır):
//   1. normalize ilk ad + soyad iki kimlikte de VAR (baş harfli/kısaltmalı değil) ve eşit;
//   2. doğum tarihi TAM (gün-ay-yıl) ve eşit;
//   3. milliyet uyumlu (iki tarafta da biliniyorsa eşit; biri bilinmiyorsa çelişki sayılmaz);
//   4. iki kimliğin AYNI (takım, lig, sezon) içinde İKİSİNDE DE dakikalı (dakika > 0) istatistik satırı YOK (ikisi de aynı takımda aynı sezon oynadıysa iki ayrı kişidir).
// Bir doğum-ad grubunda herhangi bir kimlik çifti 3. ya da 4. koşulda çelişirse grubun TAMAMI küme sayılmaz (`cakisanGrup`): belirsizlikte birleştirme yapılmaz.
// Temsilci kimlik = en çok dakikalı istatistik satırı olan; eşitlikte en yeni sezonu olan; sonra küçük kimlik. Diğerleri `ekKimlikler`dir.
//
// BASİTLEŞTİRİLDİ: ek kimliklerin istatistik satırları reytinge KATILMAZ (satır birleştirme çift sayım/sezon çakışması riski taşır); ek kimlikler yalnız eşleşme kaydında
// (`esleme.json` oyuncu kaydı `ekKimlikler`) ve "bağlı kimlik" sayımında tutulur. Reyting yalnız temsilci kimliğin satırlarını kullanır.

import { adTemizle } from './metin.mjs';
import { normalize } from './ortak.mjs';
import { kodOf } from './ulkeler.mjs';

const jet = (m) => normalize(m ?? '').split(' ').filter(Boolean);
/** Tam ad: en az bir belirteç ve hiç tek harfli (baş harf/kısaltma) belirteç yok. */
const tamAdMi = (m) => { const t = jet(m); return t.length > 0 && t.every((x) => x.length > 1); };

/** Ham `players` kayıtlarından küme girdisi biriktirir. `ekle` her `response` elemanı (`{ player, statistics }`) için çağrılır. */
export class KumeBirikim {
  constructor() { this.oy = new Map(); }

  ekle(x, sezonParam = null) {
    const pl = x?.player;
    if (!pl || !Number.isInteger(pl.id)) return;
    let o = this.oy.get(pl.id);
    if (!o) { o = { id: pl.id, first: '', last: '', birthDate: null, uyrukKod: null, satirlar: new Set(), satirSayisi: 0, enYeni: 0 }; this.oy.set(pl.id, o); }
    const f = adTemizle(pl.firstname) ?? pl.firstname ?? '';
    const l = adTemizle(pl.lastname) ?? pl.lastname ?? '';
    if (typeof f === 'string' && f !== '' && o.first === '') o.first = f;
    if (typeof l === 'string' && l !== '' && o.last === '') o.last = l;
    if (pl.birth?.date) o.birthDate = String(pl.birth.date).slice(0, 10);
    if (pl.nationality) o.uyrukKod = kodOf(pl.nationality) ?? o.uyrukKod;
    for (const s of x.statistics ?? []) {
      const dk = Number(s?.games?.minutes);
      if (!(dk > 0)) continue;
      const sz = Number(s?.league?.season ?? sezonParam);
      const k = `${s?.team?.id ?? '?'}|${s?.league?.id ?? '?'}|${Number.isFinite(sz) ? sz : '?'}`;
      if (!o.satirlar.has(k)) { o.satirlar.add(k); o.satirSayisi += 1; }
      if (Number.isFinite(sz) && sz > o.enYeni) o.enYeni = sz;
    }
  }

  /**
   * @returns { kumeler: [{ temsilci, uyeler: number[] (sıralı), satirSayilari: {id: n} }], kumeOf: Map(id → küme), ozet: { kume, uyeToplam, cakisanGrup, adayGrup } }
   */
  kur() {
    const gruplar = new Map();
    for (const o of this.oy.values()) {
      if (!o.birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(o.birthDate)) continue;
      if (!tamAdMi(o.first) || !tamAdMi(o.last)) continue;
      const k = `${normalize(o.first)}|${normalize(o.last)}|${o.birthDate}`;
      if (!gruplar.has(k)) gruplar.set(k, []);
      gruplar.get(k).push(o);
    }
    const kumeler = [];
    const kumeOf = new Map();
    let cakisanGrup = 0;
    let adayGrup = 0;
    for (const uyeler of [...gruplar.values()].filter((g) => g.length > 1)) {
      adayGrup += 1;
      let cakisma = false;
      for (let i = 0; i < uyeler.length && !cakisma; i++) {
        for (let j = i + 1; j < uyeler.length && !cakisma; j++) {
          const a = uyeler[i];
          const b = uyeler[j];
          if (a.uyrukKod && b.uyrukKod && a.uyrukKod !== b.uyrukKod) cakisma = true;
          else for (const s of a.satirlar) if (b.satirlar.has(s)) { cakisma = true; break; }
        }
      }
      if (cakisma) { cakisanGrup += 1; continue; }
      const sirali = [...uyeler].sort((a, b) => b.satirSayisi - a.satirSayisi || b.enYeni - a.enYeni || a.id - b.id);
      const kume = { temsilci: sirali[0].id, uyeler: uyeler.map((u) => u.id).sort((a, b) => a - b), satirSayilari: Object.fromEntries(sirali.map((u) => [u.id, u.satirSayisi])) };
      kumeler.push(kume);
      for (const u of uyeler) kumeOf.set(u.id, kume);
    }
    kumeler.sort((a, b) => a.temsilci - b.temsilci);
    return { kumeler, kumeOf, ozet: { kume: kumeler.length, uyeToplam: kumeler.reduce((s, k) => s + k.uyeler.length, 0), cakisanGrup, adayGrup } };
  }
}

/** Bir aday listesinin (kimlik alanı `id` olan öğeler) TEK kümeye ait olup olmadığı: evetse o küme, değilse null. */
export function tekKume(liste, kumeOf) {
  if (!kumeOf || liste.length === 0) return null;
  const k0 = kumeOf.get(liste[0].id);
  if (!k0) return null;
  return liste.every((x) => kumeOf.get(x.id) === k0) ? k0 : null;
}
