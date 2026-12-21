// Özdeş istatistik vektörü denetimi: AYNI oyuncunun birbirinin aynısı istatistik satırı FARKLI sezonlarda ya da FARKLI yarışmalarda göründüğünde
// (API'nin bir satırı başka lig/sezon kimliği altında yinelemesi ya da kopya sorgu) dakika TEK kez sayılır; hangi kaydın gerçek olduğu YALNIZ kanıtla seçilir.
// Hiçbir ham dosya silinmez ya da değiştirilmez; karar ve kanıt grup başına `rapor/mukerrer-denetim.json` ve `.csv` dosyalarında yan yana görünür.
// Dosyalar AD İÇERMEZ (yalnız API kimlikleri, sayılar, sorgu parametreleri): kullanıcı geri gönderebilir.
//
// Karar kuralı (ad kullanılmaz; kayıt alınma tarihi ve takım kimliği büyüklüğü kanıt DEĞİLDİR):
//  1) Aynı sezonda özdeş vektör, bir lig-türü (paket ligi ya da `leagues.type = League`) ve kupa/bilinmeyen-türü satırlarda: lig satırı gerçektir, öbürleri kopyadır
//     (gerçek bir kupa maçı serisi lig satırıyla birebir aynı vektörü taşıyamaz).
//  2) Hâlâ birden çok aday varsa (aynı sezonda aynı tür, ya da farklı sezonlar): eleme kanıtı (takım maç sayısını aşan maç, imkânsız yaş, kadro, transfer,
//     takım-lig üyeliği). Tek aday elenmeden kalırsa ya da tek aday destek görürse o tutulur.
//  3) Kanıt karar vermezse: dakika yine TEK kez sayılır, kayıt "belirsiz" işaretlenir (en eski sezon, sonra en küçük yarışma kimliği tutulur) ve raporlanır.

import { createHash } from 'node:crypto';
import { csvYaz } from './metin.mjs';
import { atomikYaz, yol } from './ortak.mjs';
import { kulupKanitiDegerlendir, transferKalisOrani } from './kulup-kaniti.mjs';

const mac = (s) => Number(s.games?.appearences ?? s.games?.lineups ?? 0) || 0;
const dakikaOf = (s) => Number(s.games?.minutes ?? 0) || 0;

/** Ham kaydın sorgusu (anahtar içermez): `players?id=…&season=…`. */
export function kaynakKisaltma(kay) {
  const p = kay?.istek?.params ?? {};
  const q = Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join('&');
  return `${kay?.istek?.endpoint ?? 'players'}${q ? `?${q}` : ''}`;
}

const kisaHash = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 10);

/** Bir satırın yan yana gösterilen özeti (ad yok). */
export function kayitOzeti(g, parmak) {
  const s = g.s;
  return {
    oyuncu: g.id, sezon: g.sezon, ligId: g.ligId, ligTuru: g.tip ?? null, ligTuruKaynak: g.tipKaynak ?? null, takimId: g.takim, dakika: dakikaOf(s), mac: mac(s),
    gol: s.goals?.total ?? null, sut: s.shots?.total ?? null, pas: s.passes?.total ?? null, parmakIzi: kisaHash(parmak ?? ''), kaynaklar: (g.kaynaklar ?? []).slice(0, 8), alindi: g.alindi || null,
  };
}

function girdiKaniti(g, ctx) {
  const notlar = [];
  let red = false;
  let destek = false;
  const tg = ctx.takimGucu?.get(`${g.takim}|${g.sezon}|${g.ligId}`);
  if (tg && mac(g.s) > tg.oynanan) { red = true; notlar.push({ tur: 'takim-maci', sonuc: `elendi: oyuncu ${mac(g.s)} maç, takım o lig-sezonda ${tg.oynanan} maç oynamış` }); }
  if (ctx.dogumYili && g.sezon - ctx.dogumYili < 15) { red = true; notlar.push({ tur: 'yas', sonuc: `elendi: sezon başında ${g.sezon - ctx.dogumYili} yaşında (imkânsız)` }); }
  const k = ctx.kanit?.() ?? null;
  if (k) {
    const r = kulupKanitiDegerlendir({ oyuncu: g.id, sezon: g.sezon, lig: g.ligId, adaylar: [g.takim], komsuTakimlar: new Set() }, k);
    for (const x of r.kanit) if (!/bilgi yok|ayırt etmez/.test(x.sonuc)) notlar.push(x);
    if (r.karar === 'secildi' && r.neden === 'kanit-destekledi') destek = true;
    else if (r.kanit.some((x) => String(x.sonuc).startsWith('elendi'))) red = true;
    const kay = k.transfer?.get(g.id);
    const pencere = k.ligSezon?.get(`${g.ligId}|${g.sezon}`) ?? null;
    if (kay?.length && pencere) {
      const oran = transferKalisOrani(kay, g.takim, pencere);
      if (oran !== null && oran <= 0.05) { red = true; notlar.push({ tur: 'transfer', sonuc: 'elendi: transfer geçmişine göre o sezon aralığında bu takımda değil' }); }
    }
  }
  return { durum: red ? 'red' : destek ? 'destek' : 'yok', notlar };
}

const sirala = (a, b) => a.sezon - b.sezon || a.ligId - b.ligId || a.takim - b.takim;

/** Kanıtla tek aday seç; olmazsa belirsiz (deterministik tutulan). */
function kanitlaSec(liste, ctx, kanitHaritasi) {
  const d = new Map(liste.map((g) => [g, girdiKaniti(g, ctx)]));
  for (const g of liste) kanitHaritasi.set(g.a, d.get(g));
  const kalan = liste.filter((g) => d.get(g).durum !== 'red');
  const destekli = kalan.filter((g) => d.get(g).durum === 'destek');
  if (destekli.length === 1) return { tutulan: destekli[0], belirsiz: false, neden: 'kanit-destekledi' };
  if (kalan.length === 1) return { tutulan: kalan[0], belirsiz: false, neden: 'diger-adaylar-elendi' };
  const havuz = (kalan.length ? kalan : [...liste]).sort(sirala);
  return { tutulan: havuz[0], belirsiz: true, neden: kalan.length === 0 ? 'celisen-kanit' : 'kanit-yok' };
}

/**
 * Bir oyuncunun özdeş vektörlü satırları (≥ 2 farklı kayıt; sezon ve/veya yarışma farklı).
 * girdi: {a, id, s, sezon, ligId, takim, tip, tipKaynak, ligBenzeri, kaynaklar, alindi}; ctx: {takimGucu?, dogumYili?, kanit?: () => kanitKaynaklari|null}
 * Dönüş: { tutulan, atilan:[{g, sebep}], belirsiz, belirsizTur, tur, gerekce, kanit:Map }
 */
export function ayniVektorKararla(girdiler, ctx = {}) {
  const sirali = [...girdiler].sort(sirala);
  const kanit = new Map();
  const atilan = [];
  const gerekce = [];
  let belirsiz = false;
  let belirsizTur = null;
  const sezonlar = [...new Set(sirali.map((g) => g.sezon))];
  const yarismalar = new Set(sirali.map((g) => g.ligId));
  const tur = sezonlar.length > 1 ? 'farkli-sezon' : 'ayni-sezon-farkli-yarisma';
  // 1) Yarışma türü makullüğü (sezondan bağımsız): lig-türü (paket/veri) > türü bilinmeyen > kupa türü. Aynı vektörü taşıyan daha az "lig-gibi" satır kopyadır
  //    (gerçek bir kupa serisi, lig satırıyla birebir aynı vektörü taşıyamaz). "Cup"ı ad belirliyorsa (tür verisi yok) gerekçeye "ad ile tahmin" yazılır.
  const katman = (g) => (g.ligBenzeri ? 1 : g.kupaBenzeri ? 3 : 2);
  const enIyi = Math.min(...sirali.map(katman));
  let havuz = sirali.filter((g) => katman(g) === enIyi);
  for (const g of sirali) {
    if (katman(g) === enIyi) continue;
    atilan.push({ g, sebep: 'ligle-ozdes-kopya-yarisma' });
    const adla = g.kupaBenzeri && g.tipKaynak === 'ad';
    gerekce.push(`sezon ${g.sezon} yarışma ${g.ligId}: ${katman(g) === 3 ? 'kupa türünde' : 'türü bilinmeyen'}${adla ? ' (tür verisi yok, ad ile tahmin)' : ''}; ${enIyi === 1 ? 'lig türündeki' : 'daha lig-benzeri'} satırla birebir aynı vektör: kopya sayıldı`);
  }
  // 2) Aynı katmanda hâlâ birden çok aday: eleme kanıtı; olmazsa belirsiz.
  let tutulan = havuz[0];
  if (havuz.length > 1) {
    const r = kanitlaSec(havuz, ctx, kanit);
    tutulan = r.tutulan;
    const farkliSezon = new Set(havuz.map((g) => g.sezon)).size > 1;
    if (r.belirsiz) {
      belirsiz = true;
      belirsizTur = farkliSezon ? 'sezon' : 'yarisma';
      gerekce.push(`${havuz.length} aday satır kanıtla ayrılamadı (${r.neden}); ${farkliSezon ? 'gerçek sezon belirlenemedi, en eski sezon' : 'gerçek yarışma belirlenemedi, en küçük yarışma kimliği'} tutuldu, dakika tek kez sayıldı`);
    } else gerekce.push(`gerçek satır kanıtla seçildi: sezon ${tutulan.sezon}, yarışma ${tutulan.ligId} (${r.neden})`);
    for (const g of havuz) if (g !== tutulan) atilan.push({ g, sebep: farkliSezon ? 'sezon-kopyasi' : 'yarisma-kopyasi' });
  }
  return { tutulan, atilan, belirsiz, belirsizTur, tur: yarismalar.size > 1 && sezonlar.length === 1 ? 'ayni-sezon-farkli-yarisma' : tur, gerekce, kanit };
}

// --- denetim dosyaları ---

export const MUKERRER_JSON = 'mukerrer-denetim.json';
export const MUKERRER_CSV = 'mukerrer-denetim.csv';

const CSV_ALANLAR = ['grup', 'tur', 'karar', 'oyuncu', 'sezon', 'ligId', 'ligTuru', 'ligTuruKaynak', 'takimId', 'dakika', 'mac', 'gol', 'sut', 'pas', 'parmakIzi', 'tutuldu', 'sebep', 'kaynaklar', 'alindi'];

export function mukerrerOzetMetni(d) {
  const o = d.ozet;
  return [
    `Özdeş istatistik denetimi (AD İÇERMEZ; ham dosyalar silinmedi): ${o.grup} şüpheli grup (${o.oyuncu} oyuncu); türler: ${Object.entries(o.turSayilari).map(([k, v]) => `${k} ${v}`).join(', ') || '—'}.`,
    `Kararlar: kanıtla seçilen ${o.secildi}, BELİRSİZ ${o.belirsiz} (dakika yine tek kez sayıldı). Sayılmayan (kopya) dakika: ${o.atilanDakika}; belirsiz gruplarda tek kez sayılan dakika: ${o.belirsizDakika}.`,
    'Her grubun ham kayıtları yan yana mukerrer-denetim.json ve mukerrer-denetim.csv dosyalarındadır; kararı yanlış bulursanız bu dosyaları geri gönderin.',
  ].join('\n');
}

/** Gruplardan (kayitlariYukle `mukerrerGruplar`) denetim nesnesi kurar. */
export function mukerrerDenetimiKur(gruplar, { uretim = null } = {}) {
  const ozet = { grup: gruplar.length, oyuncu: new Set(gruplar.map((g) => g.oyuncu)).size, turSayilari: {}, secildi: 0, belirsiz: 0, atilanDakika: 0, belirsizDakika: 0 };
  for (const g of gruplar) {
    ozet.turSayilari[g.tur] = (ozet.turSayilari[g.tur] ?? 0) + 1;
    if (g.karar === 'belirsiz') { ozet.belirsiz += 1; ozet.belirsizDakika += g.sayilanDk; } else ozet.secildi += 1;
    ozet.atilanDakika += g.atilanDk;
  }
  return {
    surum: 1, uretim, aciklama: 'Özdeş istatistik vektörlü satırlar (aynı oyuncu). Ad içermez. Hiçbir ham dosya silinmedi; "tutuldu=false" satırların dakikası sayılmadı. Karar kuralı: scripts/apifootball/mukerrer.mjs başlığı.',
    ozet, gruplar,
  };
}

export function mukerrerDenetimiYaz(d, klasor) {
  const jsonYol = yol(klasor, 'rapor', MUKERRER_JSON);
  const csvYol = yol(klasor, 'rapor', MUKERRER_CSV);
  atomikYaz(jsonYol, d);
  const satirlar = [CSV_ALANLAR];
  d.gruplar.forEach((g, i) => {
    for (const k of g.kayitlar) satirlar.push([`G${i + 1}`, g.tur, g.karar, k.oyuncu, k.sezon, k.ligId, k.ligTuru, k.ligTuruKaynak, k.takimId, k.dakika, k.mac, k.gol, k.sut, k.pas, k.parmakIzi, k.tutuldu ? 'evet' : 'hayir', k.sebep ?? '', (k.kaynaklar ?? []).join(' | '), k.alindi ?? '']);
  });
  atomikYaz(csvYol, csvYaz(satirlar)); // Excel: UTF-8 BOM, ";" ayırıcı, CRLF
  return { json: jsonYol, csv: csvYol };
}
