// Toplu kulüp inceleme yardımcısı (SORGU ATMAZ): çözülmemiş (şüpheli / bulunamadı) paket kulüpleri için diskteki veriden aday ve KANIT tablosu üretir
// (Excel'de açılan CSV + HTML sayfası), kullanıcının doldurduğu karar sütununu doğrulayıp `kulupler-elle.json` içine aktarır.
// Kural: yanlış eşleşme yapma. Aday numarası yalnız listelenen adaylardan seçilebilir (başka numara açık onay bayrağıyla), aynı API takımı iki kulübe
// verilemez, ülkesi çelişen takım reddedilir, özet gösterilip E/H alınmadan HİÇBİR dosya yazılmaz.

import { existsSync, readFileSync, copyFileSync } from 'node:fs';
import { Depo } from './depo.mjs';
import {
  adayTopla, elleYok, kadroKanitiDetay, kanitHesapla, korpusKur, onaylar, paketKulupleri, sorgusuzGuncelle, tabloHizala, tabloOku, toplamPuan, gocEt,
} from './kimlik.mjs';
import { adTemizle, csvOku, csvYaz, jsonOkuBom } from './metin.mjs';
import { isimCozucu } from './isim-coz.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { ulkeSade } from './ulkeler.mjs';

export const INCELEME_CSV = 'kulup-inceleme.csv';
export const INCELEME_HTML = 'kulup-inceleme.html';
export const ELLE_DOSYA = 'kulupler-elle.json';

const NEDEN = {
  'aday-yok': 'Ülkede ad, şehir ya da kadro olarak benzeyen hiçbir takım yok (diskteki takım listelerinde).',
  'ad-zayif': 'Ad benzerliği düşük (ayırt edici gövde bazında); bağımsız kanıt da yok.',
  'ad-orta': 'Ad benzerliği orta düzeyde; şehir/kadro/lig üyeliği kanıtı kabul için yetersiz.',
  'ikinci-kanit-yok': 'Ad güçlü ama şehir, kadro örtüşmesi ya da geçmiş lig üyeliği gibi BAĞIMSIZ ikinci kanıt yok.',
  'fark-yetersiz': 'İki aday birbirine çok yakın puanda; ayırt eden açık kanıt yok.',
  'kadro-yetersiz': 'Kadro örtüşmesi var ama kabul eşiğinin altında.',
  cakisma: 'Aynı API takımını başka bir paket kulübü de istedi; açık üstünlük yok.',
  degerlendirilmedi: 'Henüz değerlendirilmedi.',
};
export const nedenMetni = (n) => NEDEN[n] ?? String(n ?? '');

const ONAY_AD = { sehir: 'şehir', kurulus: 'kuruluş yılı', kadro: 'kadro', gecmisLig: 'geçmiş lig üyeliği' };
const f2 = (x) => (x === null || x === undefined ? '-' : Number(x).toFixed(2));

/** Bir adayın bütün kanıtlarını insan okuyacak biçimde özetler. */
function adayKaniti(k, t, korpus) {
  const kanit = kanitHesapla(k, t, korpus);
  const kadro = kadroKanitiDetay(k.oyuncular, korpus.kadrolar.get(t.id));
  const uyelik = [...t.uyelik].sort((a, b) => b.sezon - a.sezon).slice(0, 6).map((u) => `${u.sezon}: ${adTemizle(korpus.ligUlke.get(u.lig)?.ad ?? '') ?? ''} (lig ${u.lig}${u.kademe ? `, kademe ${u.kademe}` : ''})`.replace(/\s+/g, ' '));
  return {
    id: t.id, ad: adTemizle(t.ad) ?? '', sehir: adTemizle(t.sehir ?? '') ?? '', ulke: t.ulke ?? '', kurulus: t.kurulus ?? null,
    adBenzerlik: kanit.ad, sehirPuani: kanit.sehir, ulkeUyumu: kanit.ulke, kurulusUyumu: kanit.kurulus,
    kadro: kadro ? { eslesen: kadro.eslesen, paket: kadro.paketOyuncu, api: kadro.apiOyuncu, oran: kadro.oran, ciftler: kadro.ciftler.slice(0, 12) } : null,
    uyelik, gecmisLig: kanit.gecmisLig ? { sezon: kanit.gecmisLig.sezon, kademeUyumu: kanit.gecmisLig.kademeUyumu } : null,
    onaylar: onaylar(kanit).map((o) => ONAY_AD[o] ?? o), toplam: toplamPuan(kanit),
  };
}

function adayHucresi(a) {
  const p = [`#${a.id} ${a.ad}`, `şehir: ${a.sehir || '?'} (puan ${f2(a.sehirPuani)})`, `ad benzerliği ${f2(a.adBenzerlik)}`];
  if (a.kurulus) p.push(`kuruluş ${a.kurulus}${a.kurulusUyumu === null ? '' : a.kurulusUyumu >= 0.9 ? ' (uyumlu)' : ''}`);
  p.push(a.kadro ? `kadro ${a.kadro.eslesen}/${a.kadro.paket} paket oyuncusu (API kadrosu ${a.kadro.api}): ${a.kadro.ciftler.map((c) => `${c.paket} = ${c.api}`).join(', ') || '-'}` : 'kadro verisi yok');
  p.push(a.uyelik.length ? `lig üyeliği: ${a.uyelik.join('; ')}${a.gecmisLig ? ` [piramitte ${a.gecmisLig.sezon} sezon, kademe ${a.gecmisLig.kademeUyumu ? 'uyumlu' : 'uyumsuz'}]` : ''}` : 'lig üyeliği verisi yok');
  p.push(`bağımsız onay: ${a.onaylar.length ? a.onaylar.join(', ') : 'yok'}`, `toplam ${f2(a.toplam)}`);
  return p.join(' | ');
}

/**
 * İnceleme satırlarını kurar (dosya yazmaz, sorgu atmaz). Satır = çözülmemiş (doğrulanmamış, "karşılığı yok" denmemiş) paket kulübü.
 * @returns { satirlar, ozet, kulupSayisi }
 */
export function incelemeKur({ env = process.env, enCokAday = 5, hepsi = false, isim = null, isimModu = undefined } = {}) {
  // Gösterilen paket kulüp adı merkezi çözümleyiciden geçer (isim-coz.mjs). Çözülmemiş (doğrulanmamış) kulübün doğrulanmış gerçek adı OLMADIĞI için çoğunlukla kurgusal kalır; ad tahmin edilmez.
  const coz = isim ?? isimCozucu({ env, mod: isimModu });
  const kl = veriKlasoru(env);
  const paket = jsonOku(yol(kl, 'oyun-paketi.json'), null);
  if (!paket) throw new Error('oyun-paketi.json bulunamadı (veri-ham\\api-football\\ içinde olmalı).');
  const tum = paketKulupleri(paket, null);
  const depo = new Depo(kl);
  const tablo = tabloOku(kl) ?? gocEt(kl, tum);
  tabloHizala(tablo, tum);
  const korpus = korpusKur(depo, depo.ligler());
  const yok = elleYok(kl);
  const sahip = new Set(Object.values(tablo.kulupler).filter((k) => k.durum === 'dogrulandi' && k.apiTakimId).map((k) => k.apiTakimId));
  const satirlar = [];
  const ozet = { cozulmemis: 0, adayli: 0, adaysiz: 0, yokDenen: 0 };
  for (const k of tum) {
    const kayit = tablo.kulupler[k.anahtar];
    if (kayit.durum === 'dogrulandi') continue;
    if (yok.has(k.anahtar) || yok.has(k.ad)) { ozet.yokDenen += 1; if (!hepsi) continue; }
    ozet.cozulmemis += 1;
    const adaylar = adayTopla(k, korpus, sahip).slice(0, enCokAday).map((a) => adayKaniti(k, korpus.takimlar.get(a.id), korpus));
    ozet[adaylar.length ? 'adayli' : 'adaysiz'] += 1;
    satirlar.push({ anahtar: k.anahtar, ulke: k.kod, kademe: k.kademe, ad: coz.kulup(k.kod, k.ad), kurgusalAd: k.ad, sehir: k.sehir ?? '', kurulus: k.kurulus ?? null, oyuncuSayisi: k.oyuncular.length, neden: kayit.neden ?? '', nedenMetni: nedenMetni(kayit.neden), durum: kayit.durum, adaylar });
  }
  return { satirlar, ozet, kulupSayisi: tum.length };
}

const BASLIK = ['anahtar', 'karar', 'ulke', 'kademe', 'paket_kulup', 'sehir', 'kurulus', 'paket_oyuncu_sayisi', 'durum', 'neden', 'neden_aciklamasi', 'aday_idleri'];

export function incelemeCsv(satirlar, enCokAday = 5) {
  const baslik = [...BASLIK, ...Array.from({ length: enCokAday }, (_, i) => `aday${i + 1}`)];
  const govde = satirlar.map((s) => [s.anahtar, '', s.ulke, s.kademe, s.ad, s.sehir, s.kurulus ?? '', s.oyuncuSayisi, s.durum, s.neden, s.nedenMetni, s.adaylar.map((a) => a.id).join('|'), ...Array.from({ length: enCokAday }, (_, i) => (s.adaylar[i] ? adayHucresi(s.adaylar[i]) : ''))]);
  return csvYaz([baslik, ...govde]);
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function incelemeHtml(satirlar) {
  const kartlar = satirlar.map((s, i) => {
    const adaylar = s.adaylar.map((a) => `<tr><td><label><input type="radio" name="k${i}" value="${a.id}"> #${a.id}</label></td><td>${esc(a.ad)}<br><small>${esc(a.sehir || '?')} · ${esc(a.ulke)}</small></td><td>${f2(a.adBenzerlik)}</td><td>${f2(a.sehirPuani)}</td><td>${a.kadro ? `${a.kadro.eslesen}/${a.kadro.paket}<br><small>${esc(a.kadro.ciftler.map((c) => `${c.paket} = ${c.api}`).join(', '))}</small>` : '-'}</td><td><small>${esc(a.uyelik.join('; ') || '-')}</small></td><td>${esc(a.onaylar.join(', ') || 'yok')}</td><td>${f2(a.toplam)}</td></tr>`).join('');
    return `<section class="kart" data-anahtar="${esc(s.anahtar)}" data-i="${i}"><h2>${esc(s.ad)} <small>${esc(s.ulke)}-${s.kademe} · ${esc(s.sehir || 'şehir yok')} · ${s.oyuncuSayisi} oyuncu</small></h2><p class="neden">${esc(s.nedenMetni)} <code>${esc(s.neden)}</code></p>${s.adaylar.length ? `<table><thead><tr><th>Seç</th><th>API takımı</th><th>Ad</th><th>Şehir</th><th>Kadro (eşleşen oyuncular)</th><th>Lig üyeliği</th><th>Onaylar</th><th>Toplam</th></tr></thead><tbody>${adaylar}</tbody></table>` : '<p><em>Aday yok (diskteki verilerde benzeyen takım bulunamadı).</em></p>'}<label class="yok"><input type="radio" name="k${i}" value="yok"> Karşılığı yok</label> <label><input type="radio" name="k${i}" value="" checked> Boş bırak</label> <label>Elle numara: <input type="text" class="elle" size="8" inputmode="numeric" placeholder="API takım no"></label></section>`;
  }).join('\n');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Kulüp inceleme</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui,sans-serif;margin:16px;max-width:1100px}.kart{border:1px solid #888;border-radius:8px;padding:10px;margin:12px 0}h2{margin:0 0 4px;font-size:1.1em}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:3px 6px;vertical-align:top;text-align:left}.neden{color:#a50}.uyari{background:#ffd;padding:8px;border:1px solid #cc8}</style></head><body><h1>Kulüp inceleme (${satirlar.length} çözülmemiş kulüp)</h1><p class="uyari">Bu sayfa GERÇEK takım adları içerir; yalnız kendi bilgisayarınızda kullanın, paylaşmayın. Karar vermek zorunda değilsiniz: boş bırakılan kulüp çözülmemiş kalır. Yalnız KANITI sizi ikna edenleri seçin (ad benzerliği tek başına yetmez). Seçimden sonra aşağıdaki düğmeyle kararlar dosyasını indirin ve <code>kulup-ice-aktar</code> komutuna verin; indirme tek başına HİÇBİR şeyi değiştirmez.</p><button id="ind">Kararları CSV olarak indir</button> <span id="say"></span>
${kartlar}
<script>
const kartlar=[...document.querySelectorAll('.kart')];
function topla(){const s=[['anahtar','karar']];for(const k of kartlar){const el=k.querySelector('.elle').value.trim();const sec=k.querySelector('input[type=radio]:checked');const v=el!==''?el:(sec?sec.value:'');if(v!=='')s.push([k.dataset.anahtar,v]);}return s;}
document.getElementById('ind').onclick=()=>{const s=topla();const m='\\uFEFF'+s.map(r=>r.map(h=>/[";\\n]/.test(h)?'"'+h.replace(/"/g,'""')+'"':h).join(';')).join('\\r\\n')+'\\r\\n';const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([m],{type:'text/csv;charset=utf-8'}));a.download='kulup-kararlari.csv';a.click();document.getElementById('say').textContent=(s.length-1)+' karar indirildi.';};
</script></body></html>`;
}

/** İnceleme dosyalarını (CSV + HTML) veri klasörüne yazar. Sorgu atmaz. */
export function incelemeYaz({ env = process.env, enCokAday = 5, hepsi = false, isim = null, isimModu = undefined } = {}) {
  const kl = veriKlasoru(env);
  const r = incelemeKur({ env, enCokAday, hepsi, isim, isimModu });
  const csv = yol(kl, INCELEME_CSV);
  const html = yol(kl, INCELEME_HTML);
  atomikYaz(csv, incelemeCsv(r.satirlar, enCokAday));
  atomikYaz(html, incelemeHtml(r.satirlar));
  return { ...r, csv, html };
}

export function incelemeOzetMetni(r) {
  return [
    `Kulüp inceleme dosyaları yazıldı (sorgu atılmadı): ${r.satirlar.length} çözülmemiş kulüp (${r.ozet.adayli} adaylı, ${r.ozet.adaysiz} adaysız${r.ozet.yokDenen ? `; "yok" denen ${r.ozet.yokDenen} kulüp hariç` : ''}).`,
    `  Excel: ${r.csv}  (UTF-8 BOM, ayırıcı ";"; "karar" sütununu doldurun: aday numarası, "yok" ya da boş)`,
    `  Tarayıcı: ${r.html}  (kartlar, seçim ve karar CSV'si indirme)`,
    'Sonra: kulup-ice-aktar <dosya> (önce özet gösterilir, E/H sorulur; onay olmadan hiçbir şey yazılmaz).',
    'Dosyalar gerçek takım adları içerir: paylaşmayın.',
  ].join('\n');
}

// --- içe aktarma ---

const evetMi = (c) => /^\s*[EeYy]/.test(String(c ?? ''));

/**
 * Karar dosyasını doğrular (dosya YAZMAZ). @returns { kabul: [{anahtar, ad, id, apiAd}], yok: [anahtar], atlanan: n, reddedilen: [{anahtar, neden}] }
 * Kurallar: aday numarası o satırın listelenen adaylarından (dosyadaki aday_idleri ya da yeniden hesaplanan liste) olmalı; değilse `listedeOlmayanOnayla`;
 * aynı API takımı iki kulübe verilemez (dosya içinde, tabloda doğrulanmış kulüplerde, mevcut elle dosyasında); ülkesi çelişen takım reddedilir; `yok` yalnız çözülmemiş kulüp için.
 */
export function kararlariDogrula({ env = process.env, metin, listedeOlmayanOnayla = false, degistir = false, isim = null, isimModu = undefined }) {
  const coz = isim ?? isimCozucu({ env, mod: isimModu });
  const gAd = (k) => (k ? coz.kulup(k.kod, k.ad) : '');
  const kl = veriKlasoru(env);
  const paket = jsonOku(yol(kl, 'oyun-paketi.json'), null);
  if (!paket) throw new Error('oyun-paketi.json bulunamadı.');
  const tum = paketKulupleri(paket, null);
  const kulupOf = new Map(tum.map((k) => [k.anahtar, k]));
  const depo = new Depo(kl);
  const tablo = tabloOku(kl) ?? gocEt(kl, tum);
  tabloHizala(tablo, tum);
  const korpus = korpusKur(depo, depo.ligler());
  const sahip = new Map(Object.values(tablo.kulupler).filter((k) => k.durum === 'dogrulandi' && k.apiTakimId).map((k) => [k.apiTakimId, k.anahtar]));
  const elleVar = jsonOkuBom(yol(kl, ELLE_DOSYA), {}) ?? {};
  for (const [a, id] of Object.entries(elleVar)) if (Number.isInteger(id) && !sahip.has(id)) sahip.set(id, a);
  const { baslik, satirlar } = csvOku(metin);
  const iA = baslik.indexOf('anahtar');
  const iK = baslik.indexOf('karar');
  const iL = baslik.indexOf('aday_idleri');
  if (iA < 0 || iK < 0) throw new Error('Karar dosyasında "anahtar" ve "karar" sütunları olmalı.');
  const kabul = [];
  const yok = [];
  const reddedilen = [];
  let atlanan = 0;
  const gorulenAnahtar = new Set();
  const sonuc = [];
  for (const r of satirlar) {
    const anahtar = String(r[iA] ?? '').trim();
    const karar = String(r[iK] ?? '').trim();
    if (karar === '') { atlanan += 1; continue; }
    const k = kulupOf.get(anahtar);
    const red = (neden) => reddedilen.push({ anahtar, ad: gAd(k), neden });
    if (!k) { red('anahtar paket kulüpleri arasında yok'); continue; }
    if (gorulenAnahtar.has(anahtar)) { red('aynı kulüp dosyada birden çok satırda'); continue; }
    gorulenAnahtar.add(anahtar);
    const kayit = tablo.kulupler[anahtar];
    if (/^yok$/i.test(karar)) {
      if (kayit.durum === 'dogrulandi') { red('kulüp zaten doğrulanmış; "yok" denemez'); continue; }
      yok.push({ anahtar, ad: gAd(k) });
      continue;
    }
    if (!/^\d+$/.test(karar) || Number(karar) <= 0) { red(`karar "${karar}" geçersiz (aday numarası, "yok" ya da boş olmalı)`); continue; }
    const id = Number(karar);
    if (kayit.durum === 'dogrulandi' && kayit.apiTakimId !== id) { red('kulüp zaten başka bir takıma doğrulanmış; elle dosyası değiştirilmez'); continue; }
    const listeli = new Set([...(iL >= 0 ? String(r[iL] ?? '').split('|').map(Number) : []), ...adayTopla(k, korpus, new Set()).slice(0, 5).map((a) => a.id)]);
    if (!listeli.has(id) && !listedeOlmayanOnayla) { red(`#${id} listelenen adaylardan değil (yine de istiyorsanız --listede-olmayani-onayla)`); continue; }
    const t = korpus.takimlar.get(id);
    if (t?.ulke && ulkeSade(t.ulke) !== ulkeSade(k.ulkeAdi)) { red(`#${id} takımının ülkesi (${t.ulke}) kulüp ülkesiyle çelişiyor`); continue; }
    if (t?.ulusal) { red(`#${id} bir milli takım`); continue; }
    sonuc.push({ anahtar, ad: gAd(k), id, apiAd: t ? adTemizle(t.ad) : null, listede: listeli.has(id), diskte: Boolean(t) });
  }
  // Çakışmalar: dosya içinde aynı takım, tablodaki başka kulüp, mevcut elle dosyası
  const sayim = new Map();
  for (const s of sonuc) sayim.set(s.id, (sayim.get(s.id) ?? 0) + 1);
  for (const s of sonuc) {
    if ((sayim.get(s.id) ?? 0) > 1) { reddedilen.push({ anahtar: s.anahtar, ad: s.ad, neden: `#${s.id} dosyada birden çok kulübe verilmiş (hepsi reddedildi)` }); continue; }
    const baskasi = sahip.get(s.id);
    if (baskasi && baskasi !== s.anahtar) { reddedilen.push({ anahtar: s.anahtar, ad: s.ad, neden: `#${s.id} zaten başka bir kulübe ait (${baskasi})` }); continue; }
    const eski = elleVar[s.anahtar];
    if (eski !== undefined && eski !== s.id && !degistir) { reddedilen.push({ anahtar: s.anahtar, ad: s.ad, neden: `${ELLE_DOSYA} içinde bu kulüp için zaten ${JSON.stringify(eski)} var (değiştirmek için --degistir)` }); continue; }
    kabul.push(s);
  }
  return { kabul, yok, atlanan, reddedilen, elleVar, toplamSatir: satirlar.length };
}

export function ozetMetni(d) {
  const L = [`Karar dosyası: ${d.toplamSatir} satır; boş (atlanan) ${d.atlanan}; kabul edilen atama ${d.kabul.length}; "yok" ${d.yok.length}; REDDEDİLEN ${d.reddedilen.length}.`];
  for (const s of d.kabul) L.push(`  + ${s.ad}  →  #${s.id}${s.apiAd ? ` ${s.apiAd}` : ' (diskte takım kaydı yok; ad doğrulanamadı)'}${s.listede ? '' : '  [LİSTE DIŞI, açık onayla]'}`);
  for (const s of d.yok) L.push(`  0 ${s.ad}  →  karşılığı yok (ek sorgu planlanmaz)`);
  for (const r of d.reddedilen) L.push(`  ! ${r.ad || r.anahtar}: ${r.neden}`);
  return L.join('\n');
}

/**
 * Doğrular, özeti gösterir, E/H sorar; yalnız onayda `kulupler-elle.json` dosyasına yazar (öncekinin kopyası `kulupler-elle.onceki.json`).
 * @returns { durum: 'yazildi' | 'iptal' | 'bos' | 'etkilesimsiz', ... }
 */
export async function kararlariIceAktar({ env = process.env, dosya, soru = null, evet = false, listedeOlmayanOnayla = false, degistir = false, log = () => {}, isim = null, isimModu = undefined }) {
  if (!dosya || !existsSync(dosya)) throw new Error(`Karar dosyası bulunamadı: ${dosya}`);
  const d = kararlariDogrula({ env, metin: readFileSync(dosya, 'utf8'), listedeOlmayanOnayla, degistir, isim, isimModu });
  log(ozetMetni(d));
  if (d.kabul.length === 0 && d.yok.length === 0) { log('Yazılacak karar yok; hiçbir dosya değiştirilmedi.'); return { durum: 'bos', ...d }; }
  if (!evet) {
    if (!soru) { log('Onay istenemedi (etkileşimsiz); hiçbir dosya yazılmadı.'); return { durum: 'etkilesimsiz', ...d }; }
    if (!evetMi(await soru(`\n${d.kabul.length + d.yok.length} karar ${ELLE_DOSYA} dosyasına yazılsın mı? (E/H): `))) { log('İptal edildi; hiçbir dosya yazılmadı.'); return { durum: 'iptal', ...d }; }
  }
  const kl = veriKlasoru(env);
  const hedef = yol(kl, ELLE_DOSYA);
  if (existsSync(hedef)) copyFileSync(hedef, yol(kl, 'kulupler-elle.onceki.json'));
  const yeni = { ...d.elleVar };
  for (const s of d.kabul) yeni[s.anahtar] = s.id;
  for (const s of d.yok) yeni[s.anahtar] = 'yok';
  atomikYaz(hedef, `${JSON.stringify(yeni, null, 2)}\n`);
  const sayim = sorgusuzGuncelle({ env });
  log(`${ELLE_DOSYA} güncellendi (öncekinin kopyası: kulupler-elle.onceki.json). Tablo sorgusuz yenilendi: ${sayim.dogrulandi}/${sayim.toplam} doğrulandı, ${sayim.supheli} şüpheli, ${sayim.bulunamadi} bulunamadı.`);
  return { durum: 'yazildi', sayim, ...d };
}
