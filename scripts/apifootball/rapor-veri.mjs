// Pilot ve karşılaştırma raporlarının VERİ katmanı: reyting sonucu + eşleme + döküm → oyuncu satırları, özet ve eşleşmeyenler.
// Rapor GERÇEK ad içerir (yalnız çalışma zamanında, Git dışı klasöre yazılır). Eksik veri "veri yok" (null) olarak kalır, sıfır DEĞİLDİR.

import { ISTATISTIK_ALANLARI } from './cikti.mjs';
import { kimlikAnahtari } from './katman-oku.mjs';
import { ATTR_KEYS, OZELLIKLER } from './reyting.mjs';
import { ortalama } from './ortak.mjs';
import { hesaplananSatir, pilotHedefi } from './pilot-hedef.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { kulupGoster, oyuncuGosterim } from './gosterim-ad.mjs';

const KOKEN_AD = { olculen: 'ölçülen', dolayli: 'dolaylı' };
export const STAT_ADLARI = ISTATISTIK_ALANLARI.map(([a]) => a);
const bol = (v) => (typeof v === 'number' ? Number((v / 10).toFixed(1)) : null);

/**
 * `game: null` (oyun verisi olmayan) eşleşmiş oyuncunun NEDENİ: döküm alanları `gameNeden` (neden kodu) ve `baslangic` (1 Temmuz durumu, tarihli olgular).
 * Eski döküm bu alanları taşımaz: neden "bilinmiyor" yazılır (uydurulmaz) ve dökümün yenilenmesi önerilir.
 */
export function oyunNedenMetni(g) {
  if (!g || g.game) return null;
  const n = g.gameNeden ?? null;
  const b = g.baslangic ?? null;
  const tarih = (t) => (t ? String(t) : 'tarih yok');
  if (!n && !b) return 'Neden bilinmiyor: oyun paketi dökümü eski sürüm (neden alanı yok); "npm run api:paket" ile dökümü yenileyin (indirilen veri korunur).';
  const kod = n?.kod ?? null;
  if (kod === 'sonradan-geldi' || b?.durum === 'sonradan-katilir') {
    return `Kulübe ${tarih(n?.katilis ?? b?.katilis)} tarihinde katıldı (oyun başlangıcı 1 Temmuz 2026'dan SONRA; kaynak ${n?.katilisKaynak ?? b?.katilisKaynak ?? 'yok'}); eski kulübü pakette yazılı olmadığından başlangıçta oyun dünyasında yok (başka bir kulüpte). Güncel kadro kaydı gerçektir, başlangıç kadrosu kaydı değildir.`;
  }
  if (kod === 'kadro-boyu-siniri' || kod === 'kaleci-siniri') {
    const ayr = n.ayrilis ? ` Kulüpten gerçekte ${n.ayrilis} tarihinde ayrıldı (kaynak ${n.ayrilisKaynak ?? 'yok'}); yani 1 Temmuz'da kulüptedir.` : '';
    return `Kulübün başlangıç kadrosu ${n.kadroOnce} kişi, plan ${n.boy} (kaynaklı kayıt ${n.cekirdek}${n.cekirdekDolu ? ': plan kaynaklı kayıtlarla dolu, hiçbir ekleme giremedi' : ''}); gücü tahmin işaretli bu oyuncu (${n.ovr}, güce göre ${n.ovrSira}. sıra) ${kod === 'kaleci-siniri' ? 'kaleci sınırına' : 'kadro boyu sınırına'} takıldı.${ayr} Eski döküm: yeni sürümde bu oyuncular yedek olarak üretilir.`;
  }
  if (kod === 'genc-u19') return 'Kadro planına sığmayan genç: kulübün U19 kadrosunda başlar (eski döküm bunu "yok" gösteriyordu; yeni dökümde oyun verisi vardır).';
  return 'Neden belirlenemedi (döküm "bilinmiyor" kodu verdi): incelenmeli.';
}

/** Bir sonuç satırından rapor satırı. `g`: dökümdeki oyuncu ({first,last,born,game…}). `tam`: true → 54 özellik ve sezon istatistikleri; false → yalnız değişenler. */
export function raporSatiri(s, g, { tam = true, isim = KURGUSAL_COZUCU } = {}) {
  const r = s.reyting;
  // GÖSTERİM adı (V8.1): gerçek isim modu açık + doğrulanmış kayıt varsa gerçek ad ANA gösterimdir; kurgusal ad yalnız denetim alanlarındadır (kurgusalAd/paketKimligi/adKaynagi).
  // Saklanan sonuç (reyting-sonuc.json) değişmez: `s.ad`/`s.kulup` kurgusal kalır, yalnız bu satır (rapor görünümü) çevrilir.
  const kurgusalAd = g ? `${g.first} ${g.last}` : s.ad;
  const oyuncuG = oyuncuGosterim(isim, s.oyunKimlik, kurgusalAd);
  const kulupG = kulupGoster(isim, s.ulke, s.kulup);
  const oyunAttrs = g?.game?.attrs ?? null;
  const ozellikler = [];
  for (const [i, ad] of OZELLIKLER.entries()) {
    const a = r.adaylar?.[ad];
    const once = oyunAttrs ? (i < ATTR_KEYS.length ? bol(oyunAttrs[i]) : g.game.injuryProne ?? null) : null;
    if (a && a.olcek === undefined) {
      const sonra = a.uygulanir === true ? bol(a.deger) : bol(a.onceki ?? a.deger);
      ozellikler.push({
        k: ad, once: bol(a.onceki) ?? once, aday: bol(a.deger), sonra, koken: KOKEN_AD[a.koken] ?? 'tahmin-değişmedi', aralik: a.aralik ? [bol(a.aralik[0]), bol(a.aralik[1])] : null, uygulanir: a.uygulanir === true, neden: a.neden ?? null,
        seviye: a.seviye ?? null, koruma: a.koruma ? { kaynak: a.koruma.kaynak, karar: a.koruma.karar, neden: a.koruma.neden } : null, hedef: bol(a.gerekce?.hedef), yuzdelik: a.gerekce?.yuzdelik ?? null, R: a.gerekce?.R ?? null,
      });
    } else if (tam) {
      const d = r.degismeyen?.[ad];
      ozellikler.push({ k: ad, once: once, aday: null, sonra: once, koken: 'tahmin-değişmedi', aralik: null, uygulanir: false, neden: d?.neden ?? 'api-olcmez-ya-da-veri-yok', seviye: null, koruma: null, hedef: bol(d?.adayHam), yuzdelik: null, R: d?.R ?? null });
    }
  }
  const y = s.yeni ?? null;
  const dg = y?.tahmin ?? null;
  const kim = s.kimlik ?? null;
  const dn = s.denetim ?? null;
  return {
    id: kimlikAnahtari(s.oyunKimlik), ad: oyuncuG.ad, kurgusalAd, paketKimligi: s.oyunKimlik, adKaynagi: oyuncuG.gercek ? 'gercek' : 'kurgusal', apiAd: kim?.oyuncu?.apiAd ?? null, apiKulup: kim?.kulup?.apiAd ?? null, apiId: s.apiId ?? null, kategori: s.kategori ?? 'normal', oyunVar: Boolean(g?.game), baslangicDurumu: g?.baslangic?.durum ?? null, oyunNedeni: oyunNedenMetni(g), oyunNedenKodu: g?.game ? null : g?.gameNeden?.kod ?? null, yetersizNeden: r.yetersizNeden ?? null,
    kimlik: kim ? {
      oyuncu: kim.oyuncu, kulup: kim.kulup, guven: s.eslesmeGuveni ?? null,
      kanit: s.eslesmeGerekce ? Object.entries(s.eslesmeGerekce).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k} ${Number(v).toFixed(2)}`).join(', ') : null,
    } : null,
    denetim: dn ? {
      tekrar: (dn.tekrar ?? []).map((t) => ({ sezon: t.sezon, takimId: t.takimId, dakika: t.dakika, ayniVektor: t.ayniVektor })), supheli: dn.supheli ?? [], belirsiz: dn.belirsiz ?? [], belirsizDk: dn.belirsizDk ?? 0, hazirlikSatir: dn.hazirlikSatir ?? 0, hazirlikDk: dn.hazirlikDk ?? 0,
      milliSatir: dn.disiSatir ?? 0, milliDk: dn.disiDk ?? 0, dakikaOnce: dn.onceDk ?? 0, dakikaSonra: dn.sonraDk ?? 0, tekrarDk: dn.tekrarDk ?? 0, supheliDk: dn.supheliDk ?? 0, mukerrer: dn.mukerrer ?? [], mukerrerDk: dn.mukerrerDk ?? 0, mukerrerBelirsiz: dn.mukerrerBelirsiz ?? [], mukerrerBelirsizDk: dn.mukerrerBelirsizDk ?? 0, dakikaSupheli: dn.dakikaSupheli ?? [],
    } : null,
    caNeden: y?.caNeden ?? null, caHamFark: y?.caHamFark ?? null, caAraligiNokta: y?.caAraligiNokta === true, tarifeBasamagi: y?.tutarlilik?.tarifeBasamagi === true,
    kulup: kulupG, kulupKurgusal: s.kulup, ulke: s.ulke, kademe: s.tier, yas: s.yas, uyruk: s.uyruk ?? null, mevki: r.grup ?? r.mevkiGrubu ?? null,
    kitaBilinmeyenDk: s.kitaBilinmeyenDk ?? 0,
    kadro: s.kadro ?? null, // üç ayrı gerçek: paket başlangıç kadrosu / API güncel kadrosu / geçmiş sezon satırları + türetilmiş durum
    durum: r.durum, eslesmeGuveni: s.eslesmeGuveni ?? null, guven: r.guven ?? null, dakika: r.dakika ?? 0, etkinDakika: r.etkinDakika ?? null, sezonlar: r.sezonlar ?? [], veriYasi: r.veriYasi ?? null, eskiVeri: r.eskiVeri === true,
    caOnce: y?.caOnce ?? r.ca?.onceki ?? null, caSonra: y?.caYeni ?? null, caAralik: y?.caAralik ?? null, caBilesik: r.ca ? { aday: r.ca.aday, uygulanir: r.ca.uygulanir === true } : null, caAsiyorPA: y?.caAsiyorPA === true,
    degerOnce: dg?.deger?.once ?? null, degerSonra: dg?.deger?.sonra ?? null, degerAralikDisi: dg?.deger?.aralikDisi === true,
    maasKaynak: dg?.maas?.kaynak ?? null, maasOnce: dg?.maas?.kaynak === 'kaynakli' ? dg.maas.sonra ?? null : dg?.maas?.tahminOnce ?? null, maasSonra: dg?.maas?.kaynak === 'kaynakli' ? dg.maas.sonra ?? null : dg?.maas?.tahminSonra ?? null,
    ozellikler: ozellikler.filter((o) => tam || o.aday !== null && (o.sonra !== o.once || o.aday !== o.once)),
    degisen: ozellikler.filter((o) => o.aday !== null && o.sonra !== o.once).length,
    aliskan: s.aliskan ? { adaylar: s.aliskan.adaylar.map(({ k, ad, z, guven, uyum, uygulanir, neden, dayanak }) => ({ k, ad, z, guven, uyum, uygulanir, neden, dayanak })), celisen: s.aliskan.celisenMevcut.map(({ k, ad, z }) => ({ k, ad, z })) } : null,
    istatistik: tam ? (s.istatistik ?? []) : undefined,
  };
}

const orta = (liste) => (liste.length ? Number(ortalama(liste).toFixed(2)) : null);

/** Özet: sayılar, özellik değişimi ortalaması, CA değişim dağılımı, uygulanan/tutulan. */
export function raporOzeti(satirlar, { enAz = null } = {}) {
  const hesaplanan = satirlar.filter(hesaplananSatir); // `game: null` oyuncu "hesaplandı" sayılmaz
  const oyunYok = satirlar.filter((x) => x.kategori === 'oyun-verisi-yok').length;
  const mutlak = [];
  let uygulanan = 0;
  const tutulan = {};
  for (const x of hesaplanan) {
    for (const o of x.ozellikler) {
      if (o.aday === null) continue;
      if (o.once !== null) mutlak.push(Math.abs(o.aday - o.once));
      if (o.uygulanir) uygulanan += 1; else tutulan[o.neden ?? 'belirsiz'] = (tutulan[o.neden ?? 'belirsiz'] ?? 0) + 1;
    }
  }
  const caFark = hesaplanan.filter((x) => x.caOnce !== null && x.caSonra !== null).map((x) => x.caSonra - x.caOnce);
  const kova = { 'düştü (≤-6)': 0, '-5…-1': 0, 'aynı': 0, '+1…+5': 0, 'yükseldi (≥+6)': 0 };
  for (const f of caFark) kova[f <= -6 ? 'düştü (≤-6)' : f < 0 ? '-5…-1' : f === 0 ? 'aynı' : f <= 5 ? '+1…+5' : 'yükseldi (≥+6)'] += 1;
  return {
    oyuncu: satirlar.length, hesaplanan: hesaplanan.length, oyunVerisiYok: oyunYok, yetersizVeri: satirlar.length - hesaplanan.length - oyunYok,
    enAz, hedefKarsilandi: enAz === null ? null : pilotHedefi(satirlar, enAz).karsilandi, // hedef = hesaplanan (eşleşen değil)
    ortMutlakOzellikDegisimi: orta(mutlak), ortCaDegisimi: orta(caFark), caKovalari: kova,
    uygulananAday: uygulanan, tutulanAday: Object.values(tutulan).reduce((a, b) => a + b, 0), tutulanNedenler: tutulan,
    caAsiyorPA: hesaplanan.filter((x) => x.caAsiyorPA).length,
    kadroDurumlari: satirlar.reduce((m, x) => { const d = x.kadro?.durum ?? 'kayit-yok'; m[d] = (m[d] ?? 0) + 1; return m; }, {}), // paket başlangıç kadrosundaki eşleşmiş oyuncuların bugünkü durumu (API kadro + transfer tarihleri)
    aliskanAdayi: hesaplanan.reduce((a, x) => a + (x.aliskan?.adaylar.length ?? 0), 0),
    aliskanUygulanir: hesaplanan.reduce((a, x) => a + (x.aliskan?.adaylar.filter((h) => h.uygulanir).length ?? 0), 0),
  };
}

/**
 * Eşleşmeyenler (iki taraf): oyun tarafı = eslesmeyenOyun + inceleme + dökümde `game: null` olanlar ("oyunda başlangıç kadrosunda yok"); API tarafı = eslesmeyenApi.
 * @param kapsam null | (kulupKey, kulupAd) => boolean : yalnız ilgili kulüpler (pilotta seçilen takımlar).
 */
export function eslesmeyenler({ esleme, oyunByKey, kapsam = null, apiKapsam = null, isim = KURGUSAL_COZUCU }) {
  const oyun = [];
  const ad = (k) => { const g = oyunByKey.get(k); return g ? `${g.first} ${g.last}`.trim() : String(k); };
  for (const x of esleme?.eslesmeyenOyun ?? []) if (!kapsam || kapsam(x.kulupKey, x.kulup)) oyun.push({ ad: ad(x.oyunKimlik), kulup: x.kulup, neden: x.neden, kimlik: x.oyunKimlik });
  for (const x of esleme?.inceleme ?? []) if (!kapsam || kapsam(x.kulupKey, x.kulup)) oyun.push({ ad: ad(x.oyunKimlik), kulup: x.kulup, neden: `inceleme: ${x.neden}`, adaylar: (x.adaylar ?? []).map((c) => `${c.ad} (${c.skor})`).join('; '), kimlik: x.oyunKimlik });
  const goruldu = new Set(oyun.map((x) => `${x.kulup}|${x.ad}`));
  const eslesenKimlik = new Set((esleme?.oyuncular ?? []).map((o) => o.oyunKimlik));
  for (const g of oyunByKey.values()) {
    if (g.game || eslesenKimlik.has(g.key) || (kapsam && !kapsam(g.kulupKey, g.kulup))) continue;
    const ad2 = `${g.first} ${g.last}`.trim();
    if (goruldu.has(`${g.kulup}|${ad2}`)) { const m = oyun.find((x) => x.kulup === g.kulup && x.ad === ad2); if (m) { m.not = 'oyunda-baslangic-kadrosunda-yok'; m.ayrinti = oyunNedenMetni(g); } continue; }
    oyun.push({ ad: ad2, kulup: g.kulup, neden: 'oyunda-baslangic-kadrosunda-yok', ayrinti: oyunNedenMetni(g), kimlik: g.key });
  }
  // GÖSTERİM (V8.1): ad ve kulüp çözümleyiciden; eşleşmemiş oyuncunun doğrulanmış kaydı yoktur, kurgusal ad aynen kalır (ad uydurulmaz). Kurgusal değerler denetim alanlarında.
  for (const x of oyun) {
    const g = oyunByKey.get(x.kimlik);
    const o = oyuncuGosterim(isim, x.kimlik, x.ad);
    x.kurgusalAd = x.ad; x.kulupKurgusal = x.kulup; x.paketKimligi = x.kimlik; x.adKaynagi = o.gercek ? 'gercek' : 'kurgusal';
    x.ad = o.ad; x.kulup = kulupGoster(isim, g?.ulke, x.kulup);
    delete x.kimlik;
  }
  // API tarafı iki AYRI gruptur: (a) bir oyun kulübünün API GÜNCEL kadrosunda olup pakette başlangıç kadrosunda olmayan; (b) yalnız GEÇMİŞ sezon satırı olan (eski oyuncu): (b) güncel kadro üyesi değildir.
  const kulupTakimlari = new Set((esleme?.kulupler ?? []).map((k) => k.apiTakimId).filter((v) => v !== null && v !== undefined));
  const api = (esleme?.eslesmeyenApi ?? []).filter((x) => !apiKapsam || apiKapsam(x)).map((x) => ({
    ad: x.ad, takimId: x.guncel ?? null, dogum: x.dogum ?? null,
    neden: kulupTakimlari.has(x.guncel) ? 'api-guncel-kadroda-pakette-baslangic-kadrosunda-yok (pakete eklenmez)' : 'yalniz-gecmis-sezon-oyuncusu-guncel-kadroda-degil (pakete eklenmez)',
  }));
  return { oyun, api };
}

/**
 * Veri denetimi özeti: mükerrer (aynı satır birden çok sorguda), şüpheli kopya (özdeş istatistik, farklı takım kimliği), dışlanan hazırlık/milli takım satırları,
 * bir sezonda 5.400 dakikayı aşanlar ve oyuncu başına DÜZELTİLMİŞ dakika toplamı (önce → sonra). Hiçbir satır sessizce silinmez: hepsi burada görünür.
 */
export function denetimOzeti(satirlar) {
  const L = satirlar.filter((x) => x.denetim);
  const mukerrerSatir = []; const mukerrerBelirsiz = []; const tekrar = []; const supheli = []; const belirsiz = []; const hazirlik = []; const milli = []; const asim = []; const duzeltme = [];
  const tak = (t) => (t === null || t === undefined ? '—' : `API takım ${t}`);
  for (const x of L) {
    const d = x.denetim;
    for (const t of d.tekrar) tekrar.push({ ad: x.ad, apiAd: x.apiAd, sezon: t.sezon, takim: tak(t.takimId), dakika: t.dakika, not: t.ayniVektor ? 'birebir aynı satır' : 'aynı anahtar, farklı değerler (en çok dakikalı tutuldu)' });
    for (const t of d.supheli) supheli.push({ ad: x.ad, apiAd: x.apiAd, sezon: t.sezon, karar: t.karar === 'belirsiz' ? 'kulüp belirsiz' : 'kanıtla seçildi', sayilan: t.sayilanTakim, atilan: t.atilanTakim, neden: `${t.neden ?? ''}${(t.kanit ?? []).length ? ' [' + t.kanit.map((k) => `${k.tur}: ${k.sonuc}`).join('; ') + ']' : ''}`, dakika: t.dakika });
    for (const t of d.mukerrer ?? []) mukerrerSatir.push({ ad: x.ad, apiAd: x.apiAd, sezon: t.sezon, yarisma: t.ligId, tutulan: `sezon ${t.tutulanSezon}, yarışma ${t.tutulanLigId}`, neden: t.sebep, dakika: t.dakika });
    for (const t of d.mukerrerBelirsiz ?? []) mukerrerBelirsiz.push({ ad: x.ad, apiAd: x.apiAd, tur: t.tur === 'sezon' ? 'gerçek sezon belirsiz' : 'gerçek yarışma belirsiz', sezon: t.sezon, adaylar: t.adaylar.map((a) => `${a.sezon}/${a.ligId}`).join(' | '), dakika: t.dakika });
    for (const t of d.belirsiz) belirsiz.push({ ad: x.ad, apiAd: x.apiAd, sezon: t.sezon, adaylar: t.adaylar.map((a) => `${a.ad ?? '?'} (${a.takimId})`).join(' / '), neden: t.neden, kanit: (t.kanit ?? []).map((k) => `${k.tur}: ${k.sonuc}`).join('; '), dakika: t.dakika });
    if (d.hazirlikSatir > 0) hazirlik.push({ ad: x.ad, apiAd: x.apiAd, satir: d.hazirlikSatir, dakika: d.hazirlikDk });
    if (d.milliSatir > 0) milli.push({ ad: x.ad, apiAd: x.apiAd, satir: d.milliSatir, dakika: d.milliDk });
    for (const a of d.dakikaSupheli) asim.push({ ad: x.ad, apiAd: x.apiAd, sezon: a.sezon, dakika: a.dakika });
    if (d.dakikaOnce !== d.dakikaSonra) duzeltme.push({ ad: x.ad, apiAd: x.apiAd, once: d.dakikaOnce, sonra: d.dakikaSonra, fark: d.dakikaSonra - d.dakikaOnce, tekrar: d.tekrarDk, supheli: d.supheliDk, hazirlik: d.hazirlikDk, milli: d.milliDk, mukerrerYarisma: d.mukerrerDk ?? 0, kitaBilinmeyen: Math.max(0, d.dakikaOnce - d.dakikaSonra - d.tekrarDk - d.supheliDk - (d.mukerrerDk ?? 0) - d.hazirlikDk - d.milliDk) });
  }
  const topla = (f) => L.reduce((a, x) => a + (x.denetim[f] ?? 0), 0);
  duzeltme.sort((a, b) => a.fark - b.fark);
  return {
    tekrar, supheli, belirsiz, mukerrerSatir, mukerrerBelirsiz, hazirlik, milli, asim, duzeltme,
    ozet: { oyuncu: L.length, tekrarSatir: tekrar.length, tekrarDakika: topla('tekrarDk'), supheliSatir: supheli.length, supheliDakika: topla('supheliDk'), mukerrerSatir: mukerrerSatir.length, mukerrerDakika: topla('mukerrerDk'), mukerrerBelirsizSatir: mukerrerBelirsiz.length, mukerrerBelirsizDakika: topla('mukerrerBelirsizDk'), belirsizSatir: belirsiz.length, belirsizDakika: topla('belirsizDk'), hazirlikOyuncu: hazirlik.length, hazirlikSatir: topla('hazirlikSatir'), hazirlikDakika: topla('hazirlikDk'), milliSatir: topla('milliSatir'), milliDakika: topla('milliDk'), dakikaOnce: topla('dakikaOnce'), dakikaSonra: topla('dakikaSonra'), sezonDakikaUstuOyuncu: asim.length },
  };
}

/**
 * Yarışma TÜRÜ bilinmeyen (`tur === 'bilinmiyor'`) istatistik satırları: hangi oyuncular, kaç dakika, kaç yarışma.
 * Yalnız hesaba girenler (`kullanildi`) sayılır. Bu satırlar atılmaz: kupa ağırlığı (0,7) + muhafazakâr lig sınıfıyla girer; tek isteğe bağlı sorgu (`lig-turleri`) türü kesinleştirir.
 * @returns {{oyuncu:number, dakika:number, yarisma:number, toplamOyuncu:number, liste:{ad:string, apiAd:string|null, dakika:number, yarisma:number}[]}}
 */
export function bilinmeyenTurOzeti(satirlar) {
  const liste = [];
  const yarismalar = new Set();
  let dakika = 0;
  for (const x of satirlar) {
    const b = (x.istatistik ?? []).filter((r) => r.tur === 'bilinmiyor' && r.kullanildi !== false);
    if (b.length === 0) continue;
    const dk = b.reduce((a, r) => a + (r.min ?? 0), 0);
    const ids = new Set(b.map((r) => r.ligId ?? r.lig));
    for (const i of ids) yarismalar.add(i);
    dakika += dk;
    liste.push({ ad: x.ad, apiAd: x.apiAd ?? null, dakika: dk, yarisma: ids.size });
  }
  liste.sort((a, b) => b.dakika - a.dakika);
  return { oyuncu: liste.length, dakika, yarisma: yarismalar.size, toplamOyuncu: satirlar.length, liste };
}

/** Tek satırlık, GÖRÜNÜR uyarı (pilot raporu, status). `null`: bilinmeyen tür yok. */
export function bilinmeyenTurMetni(o) {
  if (!o || o.oyuncu === 0) return null;
  return `UYARI: ${o.yarisma} yarışmanın TÜRÜ bilinmiyor; ${o.oyuncu} oyuncunun ${o.dakika} dakikası etkileniyor. Bu satırlar atılmadı: kupa ağırlığı (0,7) ve muhafazakâr lig sınıfıyla hesaba girdi (güçlü performans fazla yükselmez, zayıf performans ek cezalanmaz). Çözüm: isteğe bağlı TEK sorgu "lig-turleri" (Windows menü 15), sonra reytingi yeniden hesaplayın.`;
}
