// `match`: API oyuncularını oyun paketindeki oyunculara eşleştirir. Paketteki adlar gerçeklerine benzetilmiş adlardır.
// Kurallar: önce kulüp (ülke + kademe + bulanık ad + kadro örtüşmesi), sonra kulüp içinde oyuncu. Adaşlar otomatik birleştirilmez
// (belirsizse inceleme listesine düşer). Bir API kimliği ↔ bir oyun oyuncusu. Eşleşmeyen API oyuncusu pakete EKLENMEZ.
// Bu modül girdilerini DEĞİŞTİRMEZ; eksik alan hiçbir mevcut değeri silmez.

import { Depo } from './depo.mjs';
import { gorunenAd } from './isim-paketi.mjs'; // döngüsel içe aktarma güvenli: yalnız çağrı anında kullanılır
import { adTemizle, csvYaz } from './metin.mjs';
import { ligKesfet } from './planlayici.mjs';
import { benzerlik, normalize, ortalama, atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { kodOf, ULKE_ADI } from './ulkeler.mjs';
import { cozucuAl, dokIndeksi, kulupGoster, oyuncuGosterim } from './gosterim-ad.mjs';
import { KumeBirikim, tekKume } from './kimlik-kume.mjs';

// `ilkAd` (V8.2, YENİ sabit): "dogum-tam" kabul yolunda iki tarafta da TAM ilk ad varsa gereken en düşük ad benzerliği (soyad için mevcut `adSoyad` kullanılır).
// Mevcut hiçbir sabit değişmedi; yeni kabul yolu eşik gevşetmesi değil, ek bağımsız kanıttır (tam doğum tarihi + ilk ad + kulüp/transfer kanıtı + tekillik).
export const ESIK = { kabul: 0.8, adSoyad: 0.6, fark: 0.08, kulup: 0.55, kulupAd: 0.85, soyadFark: 0.05, ilkAd: 0.6 };
const ORTAK_KELIME = new Set(['fc', 'sk', 'spor', 'kulubu', 'club', 'cf', 'ac', 'as', 'sc', 'fk', 'the', 'de', 'afc']);

const cizgi = { Goalkeeper: 'G', Defender: 'D', Midfielder: 'M', Attacker: 'F', Forward: 'F' };

/** İki ad dizgisi (zaten normalize) için kulüp adı benzerliği. */
export function kulupBenzerlik(a, b) {
  const sade = (s) => normalize(s).split(' ').filter((t) => t && !ORTAK_KELIME.has(t));
  const ta = sade(a);
  const tb = sade(b);
  if (ta.length === 0 || tb.length === 0) return 0;
  const tam = benzerlik(ta.join(' '), tb.join(' '));
  const jeton = ortalama(ta.map((x) => Math.max(...tb.map((y) => benzerlik(x, y)))));
  const jeton2 = ortalama(tb.map((y) => Math.max(...ta.map((x) => benzerlik(x, y)))));
  return Math.max(tam, (jeton + jeton2) / 2 * 0.95);
}

const belirtecler = (x) => normalize(x ?? '').split(' ').filter(Boolean);

/**
 * Oyun oyuncusu ↔ API oyuncusu ad skoru.
 * API adı kısaltılmış olabilir ("A. Soyad", "E. E. Soyad", "Ad Soyad", tek ad); `first`/`last` yoksa yalnız `name` vardır.
 * Soyad: API'nin soyad adayı belirteçleri (last, name içindeki baş harf olmayanlar) ile oyun soyadı (tamamı ya da herhangi bir belirteci) arasındaki
 * en iyi normalize düzenleme benzerliği. Ad: tam ad benzerliği ya da baş harf uyumu; baş harf uyuşmazlığı tek başına ret değildir (benzetme baş harfi değiştirmiş olabilir).
 */
export function adSkoru(g, a) {
  const gSoyadT = belirtecler(g.last);
  const gSoyad = gSoyadT.join(' ');
  const gAdT = belirtecler(g.first);
  const nameT = belirtecler(a.name);
  const lastT = belirtecler(a.last);
  const firstT = belirtecler(a.first);
  const bas = (t) => t.length === 1;
  const adaySoyad = new Set();
  for (const t of lastT) if (!bas(t)) adaySoyad.add(t);
  if (lastT.length > 1) adaySoyad.add(lastT.join(' '));
  for (const t of nameT) if (!bas(t) && !(lastT.length > 0 && firstT.includes(t))) adaySoyad.add(t);
  const nameBas = nameT.filter((t) => !bas(t));
  if (nameBas.length > 1) adaySoyad.add(nameBas.slice(1).join(' '));
  let soyad = 0;
  for (const t of adaySoyad) {
    soyad = Math.max(soyad, benzerlik(gSoyad, t));
    for (const gt of gSoyadT) soyad = Math.max(soyad, benzerlik(gt, t));
  }
  // Ad: baş harf uyumu (kısaltmada) ya da tam ad benzerliği.
  const apiBas = new Set([...nameT.filter(bas), ...firstT.map((t) => t[0])]);
  const tamAdlar = [...firstT, ...nameT.filter((t) => !bas(t) && !adaySoyad.has(t))];
  const gBas = gAdT.map((t) => t[0]);
  let ad = apiBas.size === 0 && tamAdlar.length === 0 ? 0.5 : 0.4;
  if (gBas.some((c) => apiBas.has(c))) ad = 0.9;
  for (const t of tamAdlar) for (const gt of gAdT) ad = Math.max(ad, benzerlik(gt, t));
  const tam = benzerlik(`${gAdT.join(' ')} ${gSoyad}`.trim(), normalize(a.first ? `${a.first} ${a.last}` : a.name));
  const skor = Math.max(0.75 * soyad + 0.25 * ad, tam * 0.95);
  return { skor, soyad, ad };
}

/** Doğum kanıtı: kesin tarih (tarih=true) varsa gün-ay dahil karşılaştırılır; çelişki 0'dır. Yalnız yaş varsa yıl ±1 tam uyum sayılır. */
function dogumSkoru(g, a) {
  if (g.born === null || g.born === undefined || g.born === 0) return { puan: null, kesin: false };
  if (a.birthDate) {
    const y = Number(a.birthDate.slice(0, 4));
    if (y !== g.born) return { puan: 0, kesin: true };
    if (g.bd) return a.birthDate.slice(5) === g.bd ? { puan: 1, kesin: true } : { puan: 0, kesin: true };
    return { puan: 0.9, kesin: false };
  }
  if (a.birthYearApprox !== null && a.birthYearApprox !== undefined) {
    const d = Math.abs(a.birthYearApprox - g.born);
    return { puan: d <= 1 ? 0.85 : d === 2 ? 0.15 : 0, kesin: false };
  }
  return { puan: null, kesin: false };
}

function mevkiSkoru(g, a) {
  if (!g.line || !a.line) return null;
  if (g.line === a.line) return 1;
  if (g.line === 'G' || a.line === 'G') return 0;
  return 0.5;
}

/** Bütün bileşenleri birleştirir. Bilinmeyen bileşen hesaba girmez. Forma numarası ve mevki destekleyici kanıttır. */
export function oyuncuSkoru(g, a, guncelBonus = false) {
  const ad = adSkoru(g, a);
  const d = dogumSkoru(g, a);
  const parca = { ad: ad.skor, dogum: d.puan, mevki: mevkiSkoru(g, a), no: g.no && a.numara ? (g.no === a.numara ? 1 : 0.3) : null, uyruk: g.nat && a.uyrukKod ? (g.nat === a.uyrukKod ? 1 : 0) : null };
  const w = { ad: 0.55, dogum: 0.22, mevki: 0.08, no: 0.07, uyruk: 0.08 };
  let top = 0;
  let aglik = 0;
  for (const k of Object.keys(w)) if (parca[k] !== null) { top += w[k] * parca[k]; aglik += w[k]; }
  let skor = aglik === 0 ? 0 : top / aglik;
  if (parca.dogum !== null && parca.dogum < 0.3) skor *= d.kesin ? 0.3 : 0.6; // kesin tarih çelişkisi: ret
  if (d.kesin && parca.dogum === 1 && ad.soyad >= ESIK.adSoyad) skor = Math.max(skor, 0.9); // kesin tarih uyumu güçlü kanıt (soyad benzerliği orta olsa bile)
  if (guncelBonus) skor += 0.03;
  return { skor: Math.min(1, skor), soyad: ad.soyad, parca, kesinTarihCeliski: d.kesin && d.puan === 0, kesinUyum: d.kesin && d.puan === 1 };
}

/**
 * "dogum-tam" yolu için ilk ad uyumu. Paket ilk adı yoksa uyumsuz. API'de ilk ad (`first`) varsa: baş harf eşit (herhangi bir belirteç çifti) ve iki tarafta da TAM ad varsa
 * en iyi benzerlik ≥ ESIK.ilkAd. `first` yoksa `name`: ("A. Soyad" → baş harf) ya da ("Ad Soyad" → ilk belirteç ad sayılır, aynı ölçüt) ya da tek sözcük (mononim: o sözcük paket ilk adına
 * ≥ ESIK.ilkAd benzemeli; paket tek sözcüğü ad+soyad olarak bölmüştür).
 */
export function ilkAdUyumu(g, a) {
  const gF = belirtecler(g.first);
  if (gF.length === 0) return false;
  const bas = (ts) => ts.some((t) => gF.some((u) => u[0] === t[0]));
  const tam = (ts) => { const dolu = ts.filter((t) => t.length > 1); return dolu.length === 0 ? true : Math.max(...dolu.flatMap((t) => gF.map((u) => benzerlik(t, u)))) >= ESIK.ilkAd; };
  const firstT = belirtecler(a.first);
  if (firstT.length > 0) return bas(firstT) && tam(firstT);
  const nameT = belirtecler(a.name);
  if (nameT.length === 0) return false;
  if (nameT.length === 1) return nameT[0].length > 1 && Math.max(...gF.map((u) => benzerlik(nameT[0], u))) >= ESIK.ilkAd;
  return bas([nameT[0]]) && tam([nameT[0]]);
}

/** Paket ilk adı ile API profil ilk adının belirteçlerinden en az bir baş harf çifti eşit mi (görünen adla kabulde ek güvence). */
function ilkAdBasHarfi(g, a) {
  const gT = belirtecler(g.first);
  const aT = belirtecler(a.first);
  return gT.some((u) => aT.some((t) => t[0] === u[0]));
}

/**
 * "dogum-tam" adayını denetler (saf). Her aynı-doğum-tarihli API adayı İKİ görünümde değerlendirilir: `profil` (adayın kendisi: name/first/last) ve
 * `gorunen` (yalnız API görünen adı: `{ name, first: null, last: null }`). Eşikler aynıdır (`ESIK.adSoyad`, `ESIK.ilkAd`); tekillik birleşik kümeyle sınanır (daha sıkı).
 * Kabulde `{ kabul: { a, kume, kaynak, gorunum } }`, redde `{ red: '<kod>' }`.
 * Red kodları: dogum-eksik, kulup-kumesi-yok, soyad-adayi-yok, tekillik, api-kimligi-baska-oyuncuda, ilk-ad-uyumsuz, milliyet-celiski, kulup-kaniti-yok
 * (`ayni-kimligi-isteyen-coklu` ise yalnız geçişte, birden çok paket oyuncusu aynı kimliği isteyince verilir).
 */
export function dogumTamDenetle(g, takimKume, adayHavuzu, bagli, api) {
  if (!g.born || !g.bd) return { red: 'dogum-eksik' };
  if (!takimKume || takimKume.size === 0) return { red: 'kulup-kumesi-yok' };
  const tarih = `${g.born}-${g.bd}`;
  const gorunumOf = (a) => (a.name ? { name: a.name, first: null, last: null } : null);
  const hepsi = (adayHavuzu.get(tarih) ?? []).filter((a) => {
    const gor = gorunumOf(a);
    return Math.max(adSkoru(g, a).soyad, gor ? adSkoru(g, gor).soyad : 0) >= ESIK.adSoyad;
  }).map((a) => ({ a }));
  if (hepsi.length === 0) return { red: 'soyad-adayi-yok' };
  // Tekillik: aynı doğum tarihli ve soyadı (iki görünümden biriyle) benzeyen başka kişi (aynı kişinin başka API kimliği = küme hariç) varsa belirsizdir.
  const gruplar = new Set(hepsi.map((x) => api.kumeOf?.get(x.a.id)?.temsilci ?? x.a.id));
  if (gruplar.size > 1) return { red: 'tekillik' };
  const kume = api.kumeOf?.get(hepsi[0].a.id) ?? null;
  const uyeler = kume ? kume.uyeler : [hepsi[0].a.id];
  const temsilci = kume ? (hepsi.find((x) => x.a.id === kume.temsilci)?.a ?? null) : hepsi[0].a;
  if (!temsilci) return { red: 'tekillik' };
  if (uyeler.some((id) => bagli.has(id))) return { red: 'api-kimligi-baska-oyuncuda' };
  // Görünüm: eski kural (yalnız profil: soyad + ilk ad) tek başına geçiyorsa 'profil'; kabul yalnız API görünen adıyla mümkün olduysa 'gorunen'.
  const ilkProfil = ilkAdUyumu(g, temsilci);
  const gor = gorunumOf(temsilci);
  const ilkGorunen = Boolean(gor) && ilkAdUyumu(g, gor) && (belirtecler(temsilci.first).length === 0 || ilkAdBasHarfi(g, temsilci));
  if (!ilkProfil && !ilkGorunen) return { red: 'ilk-ad-uyumsuz' };
  const gorunum = adSkoru(g, temsilci).soyad >= ESIK.adSoyad && ilkProfil ? 'profil' : 'gorunen';
  const uyrukCelisir = g.nat && hepsi.some((x) => x.a.uyrukKod && x.a.uyrukKod !== g.nat);
  if (uyrukCelisir) return { red: 'milliyet-celiski' };
  const uyeAdaylar = hepsi.map((x) => x.a);
  const takimKanit = uyeAdaylar.some((a) => a.takimlar.some((t) => takimKume.has(t)));
  const transferKanit = uyeAdaylar.some((a) => (a.transferTakim ?? []).some((t) => takimKume.has(t)));
  if (!takimKanit && !transferKanit) return { red: 'kulup-kaniti-yok' };
  return { kabul: { a: temsilci, kume, kaynak: takimKanit ? 'takim-havuzu' : 'transfer', gorunum } };
}

/**
 * YENİ BAĞIMSIZ KANIT ("dogum-tam"; eşik gevşetmesi DEĞİL): yalnız eşleşmedi ('aday-yok') / inceleme kalanlara uygulanır; kabul edilmiş hiçbir eşleşme değişmez.
 * Hepsi gerekir: paket doğum tarihi TAM = API doğum tarihi; soyad ≥ ESIK.adSoyad; ilk ad uyumu (ilkAdUyumu); milliyet çelişmiyor; eşleşmiş kulüp (ya da başlangıç/kiralık sahibi kulübü)
 * API takım havuzunda ya da transfer kaydında; aynı doğum tarihli başka soyad-benzeri aday yok (aynı kişinin başka kimliği = küme hariç); API kimliği (ve kümesi) başka paket oyuncusuna bağlı değil;
 * aynı kimliği isteyen ikinci paket oyuncusu yoksa (varsa ikisi de olduğu yerde kalır). Kabuller `eslesen`e `kanit: 'dogum-tam'` ile eklenir.
 */
function dogumTamGecisi({ dok, api, kulupSonuc, eslesen, oyuncuIncele, eslesmeyenOyun }) {
  const adayHavuzu = new Map();
  for (const a of api.oyuncular) if (a.birthDate) { if (!adayHavuzu.has(a.birthDate)) adayHavuzu.set(a.birthDate, []); adayHavuzu.get(a.birthDate).push(a); }
  const red = {};
  const gorunum = { profil: 0, gorunen: 0 };
  const sonuc = { red, gorunum };
  const redSay = (kod) => { red[kod] = (red[kod] ?? 0) + 1; };
  if (adayHavuzu.size === 0) return sonuc;
  const lig = new Map(); // `${ulke}|${kademe}|${kulüp}` → takım
  for (const k of kulupSonuc) lig.set(`${k.ulke}|${k.kademe}|${k.oyunKulup}`, k.apiTakimId);
  const adTakim = new Map(); // `${ülkeKodu}|${kulüp}` → Set(takım) (başlangıç/kiralık sahibi kulübü için; birden çok kademede aynı ad varsa belirsiz → atlanır)
  const bilgi = new Map();
  for (const n of dok.nations) {
    for (const l of n.leagues) {
      for (const c of l.clubs) {
        const t = lig.get(`${ULKE_ADI[n.code]}|${l.tier}|${c.name}`) ?? null;
        const ak = `${n.code}|${c.name}`;
        if (!adTakim.has(ak)) adTakim.set(ak, new Set());
        if (t !== null) adTakim.get(ak).add(t);
        for (const g of c.players) bilgi.set(g.key, { g, kulup: c.name, takim: t, kod: n.code });
      }
    }
  }
  const bagli = new Set(eslesen.flatMap((x) => [x.a.id, ...(x.kume ? x.kume.uyeler : [])]));
  const hedefler = [
    ...oyuncuIncele.map((x) => ({ g: x.g, liste: 'inceleme', x })),
    ...eslesmeyenOyun.filter((x) => x.neden === 'aday-yok').map((x) => ({ g: x.g, liste: 'eslesmeyen', x })),
  ];
  const onerilen = [];
  for (const h of hedefler) {
    const g = h.g;
    if (!g.born || !g.bd) { redSay('dogum-eksik'); continue; }
    const b = bilgi.get(g.key);
    if (!b) { redSay('kulup-kumesi-yok'); continue; }
    const takimKume = new Set();
    if (b.takim !== null) takimKume.add(b.takim);
    for (const ref of [g.baslangic?.kulup, g.baslangic?.kiralik?.sahip]) {
      if (typeof ref !== 'string') continue;
      const kume = adTakim.get(ref);
      if (kume && kume.size === 1) takimKume.add([...kume][0]);
    }
    const r = dogumTamDenetle(g, takimKume, adayHavuzu, bagli, api);
    if (r.kabul) onerilen.push({ ...h, kulup: b.kulup, ...r.kabul });
    else redSay(r.red);
  }
  // Aynı API kimliğini (kümesini) isteyen birden çok paket oyuncusu: hiçbiri kabul edilmez.
  const say = new Map();
  for (const o of onerilen) say.set(o.a.id, (say.get(o.a.id) ?? 0) + 1);
  for (const o of onerilen) {
    if (say.get(o.a.id) > 1) { redSay('ayni-kimligi-isteyen-coklu'); continue; }
    const sk = oyuncuSkoru(o.g, o.a);
    const eski = o.liste === 'inceleme' ? oyuncuIncele : eslesmeyenOyun;
    eski.splice(eski.indexOf(o.x), 1);
    eslesen.push({ g: o.g, kulup: o.kulup, a: o.a, skor: sk.skor, parca: sk.parca, kanit: 'dogum-tam', kanitKaynak: o.kaynak, kanitGorunum: o.gorunum, ...(o.kume ? { kume: o.kume } : {}) });
    gorunum[o.gorunum] += 1;
  }
  return sonuc;
}

/**
 * @param dok oyun paketi dökümü (tests/apifootball/paketDok.test.ts çıktısı)
 * @param harita kimlik tablosundan (`kimlik-tablosu.json`, durum 'dogrulandi'): Map(kulüp anahtarı → API takım kimliği). Haritadaki kulüpler ZORLA atanır, takımları ad bazlı eşlemeden çıkar.
 * @param api { takimlar: [{ulke, kademe, takimId, ad}], oyuncular: [{id,name,first,last,birthDate,birthYearApprox,uyrukKod,line,numara,takimlar:[id],guncel:id|null}] }
 */
export function esle(dok, api, harita = new Map()) {
  const apiOy = new Map(api.oyuncular.map((o) => [o.id, o]));
  const havuzTakim = new Map();
  for (const o of api.oyuncular) for (const t of o.takimlar) {
    if (!havuzTakim.has(t)) havuzTakim.set(t, []);
    havuzTakim.get(t).push(o);
  }
  const zorlaTakim = new Set(harita.values());
  const kulupSonuc = [];
  const adaylar = []; // {g, kulup, a, skor}
  const oyuncuIncele = [];
  const eslesmeyenOyun = [];

  for (const n of dok.nations) {
    const ulkeAdi = ULKE_ADI[n.code];
    for (const lig of n.leagues) {
      const kademe = lig.tier === 0 ? 1 : lig.tier;
      const aTakimlar = api.takimlar.filter((t) => t.ulke === ulkeAdi && t.kademe === kademe && !zorlaTakim.has(t.takimId));
      const zorlaKulup = lig.clubs.filter((c) => harita.has(String(c.key ?? `${n.code}|${lig.tier}|${c.name}`)));
      if (aTakimlar.length === 0 && zorlaKulup.length === 0) {
        for (const c of lig.clubs) for (const g of c.players) eslesmeyenOyun.push({ g, kulup: c.name, neden: 'kulup-api-verisi-yok' });
        continue;
      }
      const kullanilanTakim = new Set();
      // Kulüp eşleştirme: ad benzerliği → ilk 6 takım için kadro örtüşmesi.
      const puanlar = [];
      for (const c of lig.clubs) {
        const ranked = aTakimlar.map((t) => ({ t, ad: kulupBenzerlik(c.name, t.ad) })).sort((x, y) => y.ad - x.ad).slice(0, 6);
        for (const r of ranked) {
          const havuz = havuzTakim.get(r.t.takimId) ?? [];
          let ort = null;
          if (havuz.length > 0 && c.players.length > 0) {
            let say = 0;
            for (const g of c.players) {
              const best = Math.max(0, ...havuz.map((a) => { const o = oyuncuSkoru(g, a); return o.soyad >= 0.7 && !o.kesinTarihCeliski && o.skor >= 0.7 ? 1 : 0; }));
              say += best;
            }
            ort = say / c.players.length;
          }
          // Ad benzerliği yüksekse (ülke + kademe zaten tuttu) örtüşme az/yok diye kulüp reddedilmez; örtüşme yalnız rapora yazılır.
          const karma = ort === null ? r.ad : 0.4 * r.ad + 0.6 * ort;
          const skor = r.ad >= ESIK.kulupAd ? Math.max(karma, r.ad) : karma;
          puanlar.push({ c, t: r.t, skor, ad: r.ad, ort });
        }
      }
      puanlar.sort((x, y) => y.skor - x.skor);
      const klubTakim = new Map();
      const kullanilanKulup = new Set();
      // Kimlik tablosu: haritadaki kulüp ZORLA o takıma atanır (ad/kadro örtüşmesi yalnız rapora yazılır).
      for (const c of zorlaKulup) {
        const takimId = harita.get(String(c.key ?? `${n.code}|${lig.tier}|${c.name}`));
        const havuz = havuzTakim.get(takimId) ?? [];
        let ort = null;
        if (havuz.length > 0 && c.players.length > 0) {
          let say = 0;
          for (const g of c.players) say += havuz.some((a) => { const o = oyuncuSkoru(g, a); return o.soyad >= 0.7 && !o.kesinTarihCeliski && o.skor >= 0.7; }) ? 1 : 0;
          ort = say / c.players.length;
        }
        const t = api.takimlar.find((x) => x.takimId === takimId) ?? { takimId, ad: '' };
        const ad = t.ad ? kulupBenzerlik(c.name, t.ad) : 0;
        kullanilanKulup.add(c.name);
        kullanilanTakim.add(takimId);
        klubTakim.set(c.name, { c, t, skor: 1, ad, ort });
        kulupSonuc.push({ ulke: ulkeAdi, kademe: lig.tier, oyunKulup: c.name, oyunKulupKey: c.key ?? null, apiTakimId: takimId, skor: 1, adBenzerligi: Number(ad.toFixed(3)), kadroOrtusmesi: ort === null ? null : Number(ort.toFixed(3)), kaynak: 'kimlik-tablosu' });
      }
      for (const p of puanlar) {
        if (p.skor < ESIK.kulup || kullanilanKulup.has(p.c.name) || kullanilanTakim.has(p.t.takimId)) continue;
        kullanilanKulup.add(p.c.name);
        kullanilanTakim.add(p.t.takimId);
        klubTakim.set(p.c.name, p);
        kulupSonuc.push({ ulke: ulkeAdi, kademe: lig.tier, oyunKulup: p.c.name, oyunKulupKey: p.c.key ?? null, apiTakimId: p.t.takimId, skor: Number(p.skor.toFixed(3)), adBenzerligi: Number(p.ad.toFixed(3)), kadroOrtusmesi: p.ort === null ? null : Number(p.ort.toFixed(3)) });
      }
      for (const c of lig.clubs) {
        const eslesen = klubTakim.get(c.name);
        if (!eslesen) {
          for (const g of c.players) eslesmeyenOyun.push({ g, kulup: c.name, neden: 'kulup-eslesmedi' });
          continue;
        }
        const havuz = havuzTakim.get(eslesen.t.takimId) ?? [];
        for (const g of c.players) {
          const hepsi = havuz.map((a) => ({ a, ...oyuncuSkoru(g, a, a.guncel === eslesen.t.takimId) })).filter((x) => x.soyad >= ESIK.adSoyad && !x.kesinTarihCeliski).sort((x, y) => y.skor - x.skor);
          if (hepsi.length === 0) { eslesmeyenOyun.push({ g, kulup: c.name, neden: 'aday-yok' }); continue; }
          // Soyad benzerliği 0,6–0,7 arasındaysa yalnız kesin tarih uyumuyla ya da (forma numarası + doğum yılı ±1) birlikte uyumuyla kabul edilir; aksi hâlde incelemeye düşer.
          const ust = hepsi.filter((x) => x.skor >= ESIK.kabul && (x.soyad >= 0.7 || x.kesinUyum || (x.parca.no === 1 && x.parca.dogum >= 0.85)));
          const [b1, b2] = hepsi;
          if (ust.length === 0) { oyuncuIncele.push({ g, kulup: c.name, adaylar: hepsi.slice(0, 3), neden: 'dusuk-guven' }); continue; }
          // Yakın adaylar AYNI futbolcunun birden çok API kimliğiyse (kimlik kümesi) belirsizlik sayılmaz: temsilci kimlik seçilir (yalnız eskiden incelemeye düşen durumlar etkilenir).
          let secilen = b1;
          let kumeSec = null;
          const yakin1 = ust.length > 1 && ust[0].skor - ust[1].skor < ESIK.fark && ust[0].soyad - ust[1].soyad < ESIK.soyadFark;
          const yakin2 = !yakin1 && b2 && b1.skor - b2.skor < ESIK.fark && b1.soyad - b2.soyad < ESIK.soyadFark && b2.skor >= ESIK.kabul - 0.05;
          if (yakin1 || yakin2) {
            const kume = tekKume(yakin1 ? ust.map((x) => x.a) : hepsi.filter((x) => b1.skor - x.skor < ESIK.fark).map((x) => x.a), api.kumeOf);
            const temsilci = kume ? apiOy.get(kume.temsilci) : null;
            if (kume && temsilci) { secilen = { ...b1, a: temsilci, skor: oyuncuSkoru(g, temsilci).skor, parca: oyuncuSkoru(g, temsilci).parca }; kumeSec = kume; }
            else { oyuncuIncele.push({ g, kulup: c.name, adaylar: (yakin1 ? ust : hepsi).slice(0, 3), neden: 'adas-ya-da-yakin-adaylar' }); continue; }
          }
          // Doğum bilgisi olmayan oyun oyuncusu: yalnız forma numarası da uyuyorsa (ya da ad+soyad neredeyse birebir ise) otomatik; aksi hâlde incelemeye.
          if (!g.born && secilen.parca.no !== 1 && !(secilen.soyad >= 0.95 && secilen.skor >= 0.9)) { oyuncuIncele.push({ g, kulup: c.name, adaylar: hepsi.slice(0, 3), neden: 'dogum-bilgisi-yok-numara-uyusmuyor' }); continue; }
          adaylar.push({ g, kulup: c.name, a: secilen.a, skor: secilen.skor, parca: secilen.parca, ...(kumeSec ? { kume: kumeSec } : {}) });
        }
      }
    }
  }

  // Bire bir: bir API kimliğini birden çok oyun oyuncusu istiyorsa en iyisi, fark yeterliyse; değilse hepsi incelemeye.
  const apiGore = new Map();
  for (const x of adaylar) {
    if (!apiGore.has(x.a.id)) apiGore.set(x.a.id, []);
    apiGore.get(x.a.id).push(x);
  }
  const eslesen = [];
  const eslesmeyenAPI = [];
  for (const [id, liste] of apiGore) {
    liste.sort((x, y) => y.skor - x.skor);
    if (liste.length === 1) { eslesen.push(liste[0]); continue; }
    if (liste[0].skor - liste[1].skor >= ESIK.fark) {
      eslesen.push(liste[0]);
      for (const k of liste.slice(1)) eslesmeyenOyun.push({ g: k.g, kulup: k.kulup, neden: 'api-kimligi-baska-oyuncuda' });
    } else {
      for (const k of liste) oyuncuIncele.push({ g: k.g, kulup: k.kulup, adaylar: [{ a: apiOy.get(id), skor: k.skor }], neden: 'ayni-api-kimligi-birden-cok-oyuncuya' });
    }
  }
  const dogumTam = dogumTamGecisi({ dok, api, kulupSonuc, eslesen, oyuncuIncele, eslesmeyenOyun });
  const baglananApi = new Set(eslesen.flatMap((x) => [x.a.id, ...(x.kume ? x.kume.uyeler : [])]));
  const kulupApiTakim = new Set(kulupSonuc.map((k) => k.apiTakimId));
  for (const o of api.oyuncular) {
    if (baglananApi.has(o.id)) continue;
    if (o.takimlar.some((t) => kulupApiTakim.has(t))) eslesmeyenAPI.push(o);
  }
  // Kadro güncelliği: oyun kulübü oyuncularından kaçı API güncel kadrosunda (eşleşen oyuncunun güncel takımı = eşleşen API takımı).
  for (const k of kulupSonuc) {
    const toplam = dok.nations.flatMap((n) => n.leagues).flatMap((l) => l.clubs).find((c) => c.name === k.oyunKulup)?.players.length ?? 0;
    const guncel = eslesen.filter((x) => x.kulup === k.oyunKulup && x.a.guncel === k.apiTakimId).length;
    k.oyunOyuncu = toplam;
    k.guncelKadrodaOlan = guncel;
    k.guncelKadroOrtusmesi = toplam > 0 ? Number((guncel / toplam).toFixed(3)) : null;
  }
  return { kulupler: kulupSonuc, eslesen, inceleme: oyuncuIncele, eslesmeyenOyun, eslesmeyenAPI, dogumTamRed: dogumTam.red, dogumTamGorunum: dogumTam.gorunum };
}

// --- API ham verisinden yükleme ---

const yilDan = (iso) => Number(String(iso).slice(0, 4));

export function apiYukle(depo, elle = {}) {
  const ligler = ligKesfet(depo, elle);
  const takimlar = [];
  const oyuncular = new Map();
  const ek = (id) => {
    if (!oyuncular.has(id)) oyuncular.set(id, { id, name: '', first: null, last: null, birthDate: null, birthYearApprox: null, uyrukKod: null, line: null, numara: null, takimlar: [], guncel: null, uyruk: null, transferTakim: [] });
    return oyuncular.get(id);
  };
  const ulkeAdlari = new Set(Object.values(ULKE_ADI));
  for (const ulke of ulkeAdlari) {
    const lg = ligler.ulkeler[ulke];
    if (!lg) continue;
    for (const [k, id] of Object.entries(lg.kademe)) {
      const goruldu = new Set();
      for (const kay of depo.hamHepsi('teams')) {
        if (kay.istek.params.league !== id) continue;
        for (const x of kay.response ?? []) if (!goruldu.has(x.team.id)) { goruldu.add(x.team.id); takimlar.push({ ulke, kademe: Number(k), takimId: x.team.id, ad: x.team.name }); }
      }
    }
  }
  // Pilot çalışmasında `teams` sorgusu atılmaz: takımlar pilot.json'dan, adlar kadro yanıtından alınır.
  const pilotDosya = jsonOku(yol(depo.klasor, 'pilot.json'), null);
  if (pilotDosya) {
    // Pilotta yalnız seçilen takımların verisi vardır; diğer takımlar (yalnız `teams` listesinde adı olanlar) eşleştirme adayı olmaz.
    for (let i = takimlar.length - 1; i >= 0; i--) if (!(pilotDosya.teams ?? []).includes(takimlar[i].takimId)) takimlar.splice(i, 1);
    const adlar = new Map();
    for (const kay of depo.hamHepsi('players/squads')) for (const e of kay.response ?? []) if (e.team?.id) adlar.set(e.team.id, e.team.name ?? '');
    for (const t of pilotDosya.teams ?? []) {
      if (takimlar.some((x) => x.takimId === t)) continue;
      takimlar.push({ ulke: pilotDosya.ulke ?? 'Turkey', kademe: Number(pilotDosya.kademe ?? 1), takimId: t, ad: adlar.get(t) ?? '' });
    }
  }
  // Kadrolar ALINDIĞI zamana göre eskiden yeniye işlenir: bir oyuncu birden çok kadroda görünürse `guncel` en yeni kadronun takımıdır.
  const kadrolar = depo.hamHepsi('players/squads').sort((a, b) => String(a.alindi ?? '').localeCompare(String(b.alindi ?? '')));
  for (const kay of kadrolar) {
    const yil = yilDan(kay.alindi);
    for (const e of kay.response ?? []) {
      for (const p of e.players ?? []) {
        const o = ek(p.id);
        o.name = o.name || adTemizle(p.name) || p.name;
        o.line = cizgi[p.position] ?? o.line;
        if (typeof p.age === 'number' && o.birthYearApprox === null) o.birthYearApprox = yil - p.age;
        if (typeof p.number === 'number') o.numara = p.number;
        if (!o.takimlar.includes(e.team.id)) o.takimlar.push(e.team.id);
        o.guncel = e.team.id;
      }
    }
  }
  const kumeBirikim = new KumeBirikim();
  for (const kay of depo.hamHepsi('players')) {
    for (const x of kay.response ?? []) {
      const pl = x.player;
      if (!pl?.id) continue;
      kumeBirikim.ekle(x, Number(kay.istek?.params?.season));
      const o = ek(pl.id);
      // API metinlerinde HTML varlığı ya da bozuk kodlama olabilir ("&apos;", "Ã§"): eşleştirmeden önce onarılır.
      o.name = adTemizle(pl.name) ?? pl.name ?? o.name;
      o.first = adTemizle(pl.firstname) ?? pl.firstname ?? o.first;
      o.last = adTemizle(pl.lastname) ?? pl.lastname ?? o.last;
      if (pl.birth?.date) o.birthDate = pl.birth.date;
      if (pl.nationality) { o.uyruk = pl.nationality; o.uyrukKod = kodOf(pl.nationality); }
      for (const s of x.statistics ?? []) {
        const t = s.team?.id;
        if (t && !o.takimlar.includes(t)) o.takimlar.push(t);
        o.line = cizgi[s.games?.position] ?? o.line;
        if (typeof s.games?.number === 'number' && o.numara === null) o.numara = s.games.number;
      }
    }
  }
  // Transfer kaydı: yalnız profili (doğum tarihi vb.) zaten bilinen kimliklere kulüp kanıtı olarak eklenir (yeni kimlik oluşturmaz).
  for (const kay of depo.hamHepsi('transfers')) {
    for (const x of kay.response ?? []) {
      const o = x?.player?.id ? oyuncular.get(x.player.id) : null;
      if (!o) continue;
      for (const t of x.transfers ?? []) for (const id of [t?.teams?.in?.id, t?.teams?.out?.id]) if (id && !o.transferTakim.includes(id)) o.transferTakim.push(id);
    }
  }
  const kume = kumeBirikim.kur();
  return { takimlar, oyuncular: [...oyuncular.values()], ligler, kumeler: kume.kumeler, kumeOf: kume.kumeOf, kumeOzet: kume.ozet };
}

/** API oyuncusunun GÖRÜNEN tam adı (firstname/lastname'den; kısaltmalı `name` yerine); belirlenemezse API `name` ya da ad+soyad. */
export const apiGorunenAd = (o) => gorunenAd({ first: o.first ?? null, last: o.last ?? null, name: o.name ?? '' }) ?? (o.name || `${o.first ?? ''} ${o.last ?? ''}`.trim());

/** Excel CSV'si: UTF-8 BOM, ";" ayırıcı, CRLF (bütün CSV yazıcılarıyla aynı biçim). */
const csv = (baslik, satirlar) => csvYaz([baslik, ...satirlar]);

/** Eşleştirme girdilerini yükler (yazmaz): paket dökümü, API dizini, kimlik tablosu haritası. `tani-isim.mjs` yeni kuralın etkisini yazmadan ölçmek için de kullanır. */
export function eslemeHazirla({ env = process.env } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  if (!dok) throw new Error('oyun-paketi.json yok. Önce: npm run api:paket   (oyun paketini Git dışı klasöre döker)');
  const depo = new Depo(klasor);
  const api = apiYukle(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
  if (api.takimlar.length === 0) throw new Error('Takım verisi yok; önce `run` ile veri toplayın.');
  // Kimlik tablosu (yoksa boş harita: eski ad bazlı davranış). `kimlik.mjs` bu modülü içe aldığı için burada aynı okuma yeniden yazıldı.
  const kimlikTablo = jsonOku(yol(klasor, 'kimlik-tablosu.json'), null);
  const harita = new Map();
  for (const k of Object.values(kimlikTablo?.kulupler ?? {})) if (k.durum === 'dogrulandi' && k.apiTakimId) harita.set(k.anahtar, k.apiTakimId);
  return { klasor, dok, depo, api, harita };
}

export function eslestir({ env = process.env, isim = null } = {}) {
  const { klasor, dok, api, harita } = eslemeHazirla({ env });
  const s = esle(dok, api, harita);
  const oyuncular = s.eslesen.map((x) => ({
    oyunKimlik: x.g.key, apiId: x.a.id, guven: Number(x.skor.toFixed(3)), gerekce: x.parca, apiGuncelTakim: x.a.guncel,
    ...(x.kanit ? { kanit: x.kanit, kanitKaynak: x.kanitKaynak, ...(x.kanitGorunum ? { kanitGorunum: x.kanitGorunum } : {}) } : {}),
    ...(x.kume ? { kume: x.kume.uyeler.length, ekKimlikler: x.kume.uyeler.filter((i) => i !== x.a.id) } : {}),
  }));
  const apiOy = new Map(api.oyuncular.map((o) => [o.id, o]));
  const profilEksik = oyuncular.filter((o) => !apiOy.get(o.apiId)?.birthDate).map((o) => o.apiId);
  // Eşleşmeyenler ve inceleme listesi rapor için JSON'da da saklanır (pilot/karşılaştırma raporu iki taraftaki eşleşmeyenleri nedenleriyle gösterir).
  const kulupKey = new Map(s.kulupler.map((k) => [k.oyunKulup, k.oyunKulupKey ?? null]));
  const eslesmeyenOyun = s.eslesmeyenOyun.map((x) => ({ oyunKimlik: x.g.key, kulup: x.kulup, kulupKey: kulupKey.get(x.kulup) ?? null, neden: x.neden }));
  const eslesmeyenApi = s.eslesmeyenAPI.map((o) => ({ apiId: o.id, ad: apiGorunenAd(o), takimlar: o.takimlar, guncel: o.guncel, dogum: o.birthDate ?? null }));
  const inceleme = s.inceleme.map((x) => ({ oyunKimlik: x.g.key, kulup: x.kulup, kulupKey: kulupKey.get(x.kulup) ?? null, neden: x.neden, adaylar: x.adaylar.slice(0, 3).map((c) => ({ apiId: c.a.id, ad: apiGorunenAd(c.a), skor: Number(c.skor.toFixed(3)) })) }));
  atomikYaz(yol(klasor, 'esleme.json'), { surum: 2, tarih: new Date().toISOString(), kulupler: s.kulupler, oyuncular, profilEksik, eslesmeyenOyun, eslesmeyenApi, inceleme, kimlikKumeleri: api.kumeOzet });
  // API tarafının nedeni iki AYRI gruptur (rapor-veri.mjs ile aynı etiketler): bir oyun kulübünün API güncel kadrosunda olup pakette başlangıç kadrosunda olmayan / yalnız geçmiş sezon oyuncusu.
  const kulupTakimlari = new Set(s.kulupler.map((k) => k.apiTakimId).filter((v) => v !== null && v !== undefined));
  const apiNedeni = (o) => (kulupTakimlari.has(o.guncel) ? 'api-guncel-kadroda-pakette-baslangic-kadrosunda-yok (pakete eklenmez)' : 'yalniz-gecmis-sezon-oyuncusu-guncel-kadroda-degil (pakete eklenmez)');
  // CSV gösterimi (V8.1): ad/kulüp çözümleyiciden (eşleşmemiş oyuncunun doğrulanmış kaydı yoktur: kurgusal ad aynen kalır; kulübü eşleşmişse gerçek kulüp adı görünür).
  // esleme.json/kimlikler DEĞİŞMEZ; paket adları yalnız son denetim sütunlarındadır.
  const cozucu = cozucuAl(isim, env);
  const dizin = dokIndeksi(dok);
  const adG = (g) => oyuncuGosterim(cozucu, g.key, `${g.first} ${g.last}`);
  const kulupG = (g, kulup) => kulupGoster(cozucu, dizin.oyuncu.get(g.key)?.ulke, kulup);
  const denetim = (g, kulup) => { const o = adG(g); return [`${g.first} ${g.last}`, g.key, o.gercek ? 'gercek' : 'kurgusal', kulup]; };
  atomikYaz(yol(klasor, 'inceleme.csv'), csv(
    ['oyunKimlik', 'oyunAd', 'kulup', 'dogumYili', 'neden', 'aday1Id', 'aday1Ad', 'aday1Skor', 'aday2Id', 'aday2Ad', 'aday2Skor', 'kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup'],
    s.inceleme.map((x) => [x.g.key, adG(x.g).ad, kulupG(x.g, x.kulup), x.g.born, x.neden, ...[0, 1].flatMap((i) => { const c = x.adaylar[i]; return c ? [c.a.id, apiGorunenAd(c.a), Number(c.skor.toFixed(3))] : ['', '', '']; }), ...denetim(x.g, x.kulup)]),
  ));
  atomikYaz(yol(klasor, 'eslesmeyen.csv'), csv(
    ['taraf', 'kimlik', 'ad', 'kulup', 'neden', 'kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup'],
    [...s.eslesmeyenOyun.map((x) => ['oyun', x.g.key, adG(x.g).ad, kulupG(x.g, x.kulup), x.neden, ...denetim(x.g, x.kulup)]), ...s.eslesmeyenAPI.map((o) => ['api', o.id, apiGorunenAd(o), '', apiNedeni(o), '', '', '', ''])],
  ));
  const nedenSay = {};
  for (const x of s.eslesmeyenOyun) if (x.neden !== 'kulup-api-verisi-yok' && x.neden !== 'kulup-eslesmedi') nedenSay[x.neden] = (nedenSay[x.neden] ?? 0) + 1;
  return { kulup: s.kulupler.length, kulupAyrinti: s.kulupler.map((k) => ({ ulke: k.ulke, kademe: k.kademe, adBenzerligi: k.adBenzerligi, kadroOrtusmesi: k.kadroOrtusmesi, oyunOyuncu: k.oyunOyuncu, guncelKadrodaOlan: k.guncelKadrodaOlan, guncelKadroOrtusmesi: k.guncelKadroOrtusmesi })), eslesen: oyuncular.length, dogumTamKabul: oyuncular.filter((o) => o.kanit === 'dogum-tam').length, dogumTamRed: s.dogumTamRed, dogumTamGorunum: s.dogumTamGorunum, kimlikKumesi: api.kumeOzet.kume, inceleme: s.inceleme.length, eslesmeyenOyunKulupVerisiVar: Object.values(nedenSay).reduce((a, b) => a + b, 0), eslesmeyenNedenleri: nedenSay, eslesmeyenOyun: s.eslesmeyenOyun.length, eslesmeyenApi: s.eslesmeyenAPI.length, apiOyuncu: api.oyuncular.length };
}
