// Tek dosyalık, çevrimdışı HTML raporu (satır içi CSS/JS; dış kaynak yok) ve CSV üretimi. Pilot ve karşılaştırma raporu aynı oluşturucuyu kullanır.
// Güvenlik: veri `<script type="application/json">` içinde, `<`, `>`, `&`, U+2028/2029 kaçışlı gömülür; istemci metni yalnız textContent ile yazar (innerHTML yok).
// Böylece API'den gelen düşmanca bir ad HTML/JS olarak çalışamaz. API anahtarı hiçbir yerde yoktur (bu modül anahtarı hiç okumaz).

import { csvYaz } from './metin.mjs';
import { STAT_ADLARI } from './rapor-veri.mjs';
import { DENETIM_SUTUNLARI } from './gosterim-ad.mjs';

const NEDEN_ADI = {
  'api-satiri-yok': 'API istatistik satırı yok (oyuncu sayfası hiç dönmedi ya da boş)', 'yalniz-hazirlik-ya-da-milli-takim': 'yalnız hazırlık/milli takım satırı var (hesap dışı)', 'yalniz-kariyer-sonrasi-sezon': 'yalnız kariyer başlangıcından sonraki sezon var', 'suren-sezon-az-dakika': 'süren sezon yeterli dakikaya ulaşmadı', 'dakika-az': 'toplam dakika asgari eşiğin altında',
  'olculemez': 'API ölçmez (tahmin sınıfı)', 'mevkiye-uygun-degil': 'bu mevki için geçerli değil', 'veri-seyrek': 'API alanı seyrek dolu', 'ana-metrik-verisi-yok': 'ana metrik verisi yok', 'kanit-cok-zayif': 'kanıt çok zayıf', 'oyun-egrisi-yok': 'oyunda karşılaştırma eğrisi yok (örnek az)', 'fark-esigin-altinda': 'fark değişim eşiğinin altında', 'mevcut-deger-yok': 'oyunda mevcut değer yok',
  'az-dakika-dusurme-yok': 'az dakikada değer düşürülmez', 'genc-oyuncu-eski-veriyle-asagi-cekilmez': 'genç oyuncu eski veriyle aşağı çekilmez', 'yasli-oyuncu-eski-veriyle-yukari-cekilmez': 'yaşlı oyuncu eski veriyle yukarı çekilmez', 'sakatlik-verisi-yok': 'sakatlık yanıtı yok', 'korumayla-engellendi': 'kaynaklı değer korumasıyla engellendi', 'yalniz-yapisal': 'yalnız yapısal nedenler (ölçülemez/mevki)',
  'uygulanir': 'uygulandı', 'korundu': 'kaynaklı değer korundu', 'kanitla-celisti-guncellendi': 'kaynaklı değer kanıtla çelişti, güncellendi',
  'uygulanan-ozellik-degisikligi-yok': 'uygulanan özellik değişikliği yok', 'degisiklikler-yuvarlamada-kayboldu-ya-da-birbirini-dengeledi': 'değişiklikler yuvarlamada kayboldu ya da birbirini dengeledi', 'yuvarlama-sinirinda': 'yuvarlama sınırında',
};
const kac = (v) => JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const htmlKac = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `
:root{color-scheme:light dark;--bg:#fff;--fg:#1b1f24;--mut:#59636e;--line:#d0d7de;--hd:#f3f5f7;--ok:#1a7f37;--kt:#9a6700;--kr:#cf222e;--ac:#0969da}
@media(prefers-color-scheme:dark){:root{--bg:#0f1419;--fg:#e6edf3;--mut:#9aa6b2;--line:#2d3640;--hd:#18202a;--ok:#3fb950;--kt:#d29922;--kr:#f85149;--ac:#58a6ff}}
*{box-sizing:border-box}body{margin:0;padding:16px;font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;background:var(--bg);color:var(--fg)}
h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:18px 0 6px}.mut{color:var(--mut)}
.uyari{border:2px solid var(--kr);border-radius:6px;padding:10px 12px;margin:10px 0;font-weight:600}.uyari.kt{border-color:var(--kt)}.uyari.ok{border-color:var(--ok)}
.kart{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.kart div{border:1px solid var(--line);border-radius:6px;padding:6px 10px;min-width:120px}.kart b{display:block;font-size:18px}
table{border-collapse:collapse;width:100%;margin:6px 0;table-layout:auto}th,td{border-bottom:1px solid var(--line);padding:4px 8px;text-align:left;vertical-align:top}th{background:var(--hd);position:sticky;top:0;cursor:pointer;white-space:nowrap}
td.n,th.n{text-align:right}tr.sat{cursor:pointer}tr.sat:hover{background:var(--hd)}tr.ay>td{background:var(--hd);padding:10px}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}input,select,button{font:inherit;padding:4px 8px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:4px}
.p{color:var(--ok)}.m{color:var(--kr)}.t{color:var(--kt)}.etk{font-size:12px;border:1px solid var(--line);border-radius:10px;padding:0 6px;white-space:nowrap}
.izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:12px}.izgara table{font-size:13px}
tr.ay>td{max-width:calc(100vw - 48px)}.sk table{overflow-wrap:normal}.sk td,.sk th{white-space:normal}.sk .izgara>div{min-width:0}.sk{overflow-x:auto;max-width:calc(100vw - 70px)}
@media print{th{position:static}}
`;

// İstemci betiği: gruplar tembel ayrıştırılır (JSON etiketleri ihtiyaç olunca JSON.parse edilir), 100'lük sayfalama, sıralama, süzme, satır ayrıntısı.
const JS = `
(function(){
'use strict';
var META=JSON.parse(document.getElementById('meta').textContent);
var STAT=META.statAdlari;
var cache={};
function grupVeri(i){if(!cache[i]){cache[i]=JSON.parse(document.getElementById('g'+i).textContent);}return cache[i];}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined&&x!==null)e.textContent=String(x);return e;}
function v(x){return x===null||x===undefined?'veri yok':(typeof x==='number'?x.toLocaleString('tr'):String(x));}
function fark(a,b){if(a===null||b===null||a===undefined||b===undefined)return el('span','mut','—');var d=Math.round((b-a)*10)/10;return el('span',d>0?'p':d<0?'m':'mut',(d>0?'+':'')+d);}
var sayfaBoyu=100,sayfa=0,sira={k:'ad',y:1},suz={q:'',durum:'',kulup:''},grup=0,liste=[];
var COLS=[['ad','Ad'],['apiAd','Gerçek ad (API)'],['kulup','Oyun kulübü'],['apiKulup','Gerçek kulüp'],['mevki','Mvk'],['yas','Yaş','n'],['dakika','Dk','n'],['caOnce','CA eski','n'],['caSonra','CA yeni','n'],['caFark','ΔCA','n'],['degisen','Değ.','n'],['durum','Durum']];
var tbody=document.getElementById('gov'),bilgi=document.getElementById('bilgi');
function kuru(){var q=suz.q.toLocaleLowerCase('tr');liste=grupVeri(grup).map(function(x){x.caFark=(x.caOnce!==null&&x.caSonra!==null)?x.caSonra-x.caOnce:null;return x;}).filter(function(x){return(!q||(x.ad+' '+x.kulup+' '+(x.apiAd||'')+' '+(x.apiKulup||'')+' '+(x.kurgusalAd||'')+' '+(x.kulupKurgusal||'')).toLocaleLowerCase('tr').indexOf(q)>=0)&&(!suz.durum||x.durum===suz.durum)&&(!suz.kulup||x.kulup===suz.kulup);});
liste.sort(function(a,b){var p=a[sira.k],q2=b[sira.k];if(p===null||p===undefined)return 1;if(q2===null||q2===undefined)return-1;return(p<q2?-1:p>q2?1:0)*sira.y;});}
function ayrinti(x){var c=el('div');
if(x.kimlik){c.appendChild(el('h2',null,'Kimlik eşleşmesi (gerçek ↔ oyundaki benzetilmiş ad; yalnız yerel rapor)'));var tk=el('table');var hk=el('tr');['','Oyun (benzetilmiş)','API (gerçek)'].forEach(function(z){hk.appendChild(el('th',null,z));});tk.appendChild(hk);var o=x.kimlik.oyuncu,k=x.kimlik.kulup;
[['Oyuncu adı',o.oyunAd,o.apiAd],['API oyuncu kimliği','',o.apiId],['Doğum (yıl / tarih)',o.oyunDogum,o.apiDogum],['Mevki',o.oyunMevki+(o.oyunHat?' ('+o.oyunHat+')':''),o.apiMevki],['Kulüp',k.oyunAd,k.apiAd],['API takım kimliği','',k.apiTakimId],['Güncel API takımı','',o.apiGuncelTakim],['API takımları (sezon satırlarından)','',(o.apiTakimlar||[]).join(', ')],['Eşleşme güveni (oyuncu / kulüp)',x.kimlik.guven,k.skor],['Eşleşme kanıtı',x.kimlik.kanit||'—','']].forEach(function(p){var r0=el('tr');r0.appendChild(el('th',null,p[0]));r0.appendChild(el('td',null,p[1]===''||p[1]===null||p[1]===undefined?'':String(p[1])));r0.appendChild(el('td',null,p[2]===''?'':(p[2]===null||p[2]===undefined?'veri yok':String(p[2]))));tk.appendChild(r0);});c.appendChild(tk);}
if(x.denetim){var dn=x.denetim;var dt=el('table');[['Dakika: ham toplam → düzeltilmiş',v(dn.dakikaOnce)+' → '+v(dn.dakikaSonra)],['Mükerrer satır (aynı oyuncu-sezon-takım-lig) / dakika',dn.tekrar.length+' / '+v(dn.tekrarDk)],['Şüpheli kopya (özdeş istatistik, farklı takım) / dakika',dn.supheli.length+' / '+v(dn.supheliDk)],['Özdeş istatistik, farklı sezon/yarışma / dakika (tek sayıldı)',(dn.mukerrer||[]).length+' / '+v(dn.mukerrerDk)],['Hazırlık maçı satırı / dakika (hesap dışı)',dn.hazirlikSatir+' / '+v(dn.hazirlikDk)],['Milli takım satırı / dakika (hesap dışı)',dn.milliSatir+' / '+v(dn.milliDk)]].forEach(function(p){var r1=el('tr');r1.appendChild(el('th',null,p[0]));r1.appendChild(el('td',null,p[1]));dt.appendChild(r1);});c.appendChild(el('h2',null,'Veri denetimi'));c.appendChild(dt);
dn.supheli.forEach(function(q){c.appendChild(el('p','t','Şüpheli: '+q.sezon+' sezonu '+q.dakika+' dk özdeş satır; sayılan: '+q.sayilanTakim+', atılan: '+q.atilanTakim));});}
var g=el('div','izgara');
var t1=el('table');var r;
[['Eşleşme güveni',x.eslesmeGuveni],['Dakika-güveni (0-1)',x.guven],['Kullanılan sezonlar',(x.sezonlar||[]).join(', ')||'yok'],['Veri yaşı (yıl)',x.veriYasi],['Düzeyi bilinmeyen Avrupa kupası dakikası (hesaba girmedi)',x.kitaBilinmeyenDk||0],['Eski veri',x.eskiVeri?'evet':'hayır'],['Etkin dakika',x.etkinDakika],['Uyruk',x.uyruk],
['CA önce → sonra (motor formülü, özelliklerden)',v(x.caOnce)+' → '+v(x.caSonra)+(x.caAralik?(x.caAraligiNokta?' (aralık tek noktaya çöktü: değişen özellik yok ya da aralık daraldı)':' (%80: '+x.caAralik[0]+'–'+x.caAralik[1]+')'):'')],['CA neden böyle',(x.caNeden||'—')+(x.caHamFark!==null&&x.caHamFark!==undefined?' (yuvarlanmamış fark '+x.caHamFark+')':'')],['Maaş tarifesi',x.tarifeBasamagi?'TARİFE BASAMAĞI: küçük CA farkında motorun kadro sırası basamağı maaşı sıçratır':'basamak yok'],['Bileşik performans CA adayı (bilgi amaçlı; motor CAyı özelliklerden hesaplar, bu uygulanmaz)',x.caBilesik?x.caBilesik.aday:'veri yok'],
['Değer (tahmin)',v(x.degerOnce)+' → '+v(x.degerSonra)+(x.degerAralikDisi?' (ızgara dışı: sınırda)':'')],['Haftalık maaş '+(x.maasKaynak==='kaynakli'?'(kaynaklı, değişmez)':'(tahmin)'),v(x.maasOnce)+' → '+v(x.maasSonra)],['CA, PA\\'yı aşıyor mu',x.caAsiyorPA?'EVET (incele; PA bu raporda gösterilmez)':'hayır / bilinmiyor']].forEach(function(p){r=el('tr');r.appendChild(el('th',null,p[0]));r.appendChild(el('td',null,v(p[1])));t1.appendChild(r);});
var b1=el('div');b1.appendChild(el('h2',null,'Güvenilirlik ve değer'));b1.appendChild(t1);g.appendChild(b1);
var b2=el('div');b2.appendChild(el('h2',null,'Alışkanlık adayları'));
var al=(x.aliskan&&x.aliskan.adaylar)||[];
if(!al.length){b2.appendChild(el('p','mut','Aday yok ya da veri yetersiz. (API şut mesafesi, orta, ofsayt vb. vermediği için çoğu alışkanlık desteklenmez.)'));}
else{var t2=el('table');var h=el('tr');['Alışkanlık','z','Güven (1-3)','Mevcutla','Uygulanır'].forEach(function(s){h.appendChild(el('th',null,s));});t2.appendChild(h);
al.forEach(function(a){var r2=el('tr');[a.ad+' ('+a.k+')',a.z,a.guven,a.uyum,a.uygulanir?'evet':'hayır: '+(a.neden||'')].forEach(function(s){r2.appendChild(el('td',null,s));});t2.appendChild(r2);});b2.appendChild(t2);}
((x.aliskan&&x.aliskan.celisen)||[]).forEach(function(a){b2.appendChild(el('p','t','Mevcut etiketi API desteklemiyor: '+a.ad+' (z '+a.z+')'));});
g.appendChild(b2);c.appendChild(g);
c.appendChild(el('h2',null,'Özellikler (1-20): eski → yeni'));
var t3=el('table');var h3=el('tr');['Özellik','Eski','Aday','Yeni (uygulanan)','Δ','Köken','Güvenilirlik','Koruma kararı','%80 aralık','Not'].forEach(function(s){h3.appendChild(el('th',null,s));});t3.appendChild(h3);
x.ozellikler.forEach(function(o){var r3=el('tr');r3.appendChild(el('td',null,o.k));r3.appendChild(el('td','n',v(o.once)));r3.appendChild(el('td','n',v(o.aday)));r3.appendChild(el('td','n',v(o.sonra)));var d=el('td','n');d.appendChild(fark(o.once,o.sonra));r3.appendChild(d);
var k=el('td');k.appendChild(el('span','etk',o.koken));r3.appendChild(k);r3.appendChild(el('td',null,o.seviye||'—'));r3.appendChild(el('td',null,o.koruma?o.koruma.karar+' ('+o.koruma.kaynak+')':'—'));r3.appendChild(el('td','n',o.aralik?o.aralik[0]+'–'+o.aralik[1]:'—'));r3.appendChild(el('td','mut',o.uygulanir?'':(o.neden||'')));t3.appendChild(r3);});c.appendChild(t3);
if(x.kadro){var kd=x.kadro;var kt=el('table');[['1) Oyunun 1 Temmuz başlangıç kadrosunda (paket)',(kd.paketBaslangic?'evet':'hayır')+(kd.paketBaslangicDurum?' ('+v(kd.paketBaslangicDurum)+')':'')],['2) API güncel kadrosunda (kayıt: '+v(kd.apiKadroAlindi)+')',kd.apiGuncelKadro===null?'bilinmiyor (kadro kaydı yok)':(kd.apiGuncelKadro?'evet':'hayır')+((kd.digerGuncelKadrolar||[]).length?' (başka takım kadrosunda: '+kd.digerGuncelKadrolar.join(', ')+')':'')],['3) Geçmiş sezon satırları (takım: sezonlar; kadro DEĞİL, yalnız performans kanıtı)',(kd.gecmisSatirlar||[]).map(function(q){return q.takimId+': '+q.sezonlar.join('/')+(q.oyunKulubu?' (oyun kulübü)':'');}).join(' | ')||'—'],['Türetilmiş durum',kd.durum+' — '+kd.gerekce],['Uyarılar',(kd.uyarilar||[]).join('; ')||'—'],['İlgili transferler',(kd.transferler||[]).map(function(q){return q.tarih+' '+v(q.tur)+' ('+v(q.cikan)+'→'+v(q.giren)+')';}).join('; ')||'—']].forEach(function(p){var r1=el('tr');r1.appendChild(el('th',null,p[0]));r1.appendChild(el('td',null,p[1]));kt.appendChild(r1);});c.appendChild(el('h2',null,'Kadro durumu: üç ayrı veri grubu'));c.appendChild(kt);}
if(x.istatistik){c.appendChild(el('h2',null,'Gerçek performans (sezon × yarışma; 90 dakika değerleri; boş alan "veri yok")'));
var t4=el('table');var h4=el('tr');['Sezon','Tür','Sınıf','Takım','Dakika','Maç','Puan'].concat(STAT).forEach(function(s){h4.appendChild(el('th',null,s));});t4.appendChild(h4);
x.istatistik.forEach(function(s){var r4=el('tr');[s.sezon,s.tur,s.sinif,s.takim,s.min,s.mac,s.puan].forEach(function(z){r4.appendChild(el('td',null,v(z)));});(s.p||[]).forEach(function(z){r4.appendChild(el('td','n',v(z)));});if(!s.kullanildi)r4.title='hesaba girmedi';t4.appendChild(r4);});c.appendChild(t4);
c.appendChild(el('p','mut','Hesaba girmeyen sezonlar (ör. 1 Temmuz 2026 başlangıcında 2026/27) tabloda görünür ama özellik hesabına katılmaz.'));}
return c;}
function ciz(){kuru();tbody.textContent='';var son=Math.max(0,Math.ceil(liste.length/sayfaBoyu)-1);if(sayfa>son)sayfa=son;
liste.slice(sayfa*sayfaBoyu,(sayfa+1)*sayfaBoyu).forEach(function(x){var r=el('tr','sat');COLS.forEach(function(c){var td=el('td',c[2]||'');if(c[0]==='caFark'&&x.caFark!==null){td.appendChild(fark(0,x.caFark));}else td.textContent=v(x[c[0]]);r.appendChild(td);});
r.addEventListener('click',function(){var n=r.nextSibling;if(n&&n.className==='ay'){n.remove();return;}var a=el('tr','ay');var td=el('td');td.colSpan=COLS.length;var sk=el('div','sk');sk.appendChild(ayrinti(x));td.appendChild(sk);a.appendChild(td);r.after(a);});tbody.appendChild(r);});
bilgi.textContent=liste.length+' oyuncu; sayfa '+(sayfa+1)+'/'+(son+1);}
var hd=document.getElementById('bas');COLS.forEach(function(c){var th=el('th',c[2]||'',c[1]);th.addEventListener('click',function(){if(sira.k===c[0])sira.y=-sira.y;else{sira.k=c[0];sira.y=1;}sayfa=0;ciz();});hd.appendChild(th);});
document.getElementById('ara').addEventListener('input',function(e){suz.q=e.target.value;sayfa=0;ciz();});
document.getElementById('durum').addEventListener('change',function(e){suz.durum=e.target.value;sayfa=0;ciz();});
document.getElementById('onc').addEventListener('click',function(){if(sayfa>0){sayfa--;ciz();}});document.getElementById('snr').addEventListener('click',function(){sayfa++;ciz();});
var gs=document.getElementById('grup');META.gruplar.forEach(function(g,i){var o=el('option',null,g.ad+' ('+g.n+')');o.value=i;gs.appendChild(o);});
gs.addEventListener('change',function(e){grup=Number(e.target.value);sayfa=0;suz.kulup='';ciz();});
ciz();
})();
`;

const kartHtml = (ozet) => {
  const k = (b, t) => `<div><b>${htmlKac(b)}</b>${htmlKac(t)}</div>`;
  return `<div class="kart">${[
    k(ozet.oyuncu, 'EŞLEŞEN oyuncu'), k(ozet.hesaplanan, 'reytingi HESAPLANAN (oyun verisi olan)'), ...(ozet.enAz !== null && ozet.enAz !== undefined ? [k(`${ozet.hesaplanan} / ${ozet.enAz}`, `pilot hedefi (hesaplanan / en az): ${ozet.hedefKarsilandi ? 'KARŞILANDI' : 'KARŞILANMADI'}`)] : []), k(ozet.yetersizVeri, 'veri yetersiz'), k(ozet.oyunVerisiYok ?? 0, 'oyunda kadro yok (game: null)'),
    k(ozet.ortMutlakOzellikDegisimi ?? 'veri yok', 'ort. mutlak özellik değişimi (1-20)'), k(ozet.ortCaDegisimi ?? 'veri yok', 'ort. CA değişimi'),
    k(`${ozet.uygulananAday} / ${ozet.tutulanAday}`, 'uygulanan / tutulan aday'), k(ozet.caAsiyorPA, 'CA > PA bayrağı'), k(`${ozet.aliskanAdayi} (${ozet.aliskanUygulanir})`, 'alışkanlık adayı (uygulanır)'),
  ].join('')}</div>`;
};

/**
 * @param {object} o
 * @param {string} o.baslik
 * @param {{ad:string,satirlar:object[]}[]} o.gruplar oyuncu satırları gruplarda (karşılaştırmada ülke/kulüp grupları; pilotta tek grup)
 * @param {object} o.ozet raporOzeti çıktısı
 * @param {{oyun:object[],api:object[]}} o.eslesmeyen
 * @param {string[]} [o.uyarilar] sayfa başında GÖRÜNÜR uyarılar (ör. 100'den az oyuncu)
 */
export function htmlUret({ baslik, gruplar, ozet, eslesmeyen, uyarilar = [], notlar = [], tarih = '', neden = null, denetim = null, ozellikTablo = null, kokenOzet = [], doluluk = null, caDokum = '', bilinmeyenTur = '', ayrilis = '' }) {
  const meta = { gruplar: gruplar.map((g) => ({ ad: g.ad, n: g.satirlar.length })), statAdlari: STAT_ADLARI };
  const durumlar = [...new Set(gruplar.flatMap((g) => g.satirlar.map((x) => x.durum)))];
  const sayTablo = (baslikM, obj, aciklama = '') => {
    const e = Object.entries(obj ?? {}).sort((a, b) => b[1] - a[1]);
    return `<div><h3>${htmlKac(baslikM)}</h3>${aciklama ? `<p class="mut">${htmlKac(aciklama)}</p>` : ''}${e.length === 0 ? '<p class="mut">Yok.</p>' : `<table><tr><th>Neden</th><th class="n">Adet</th></tr>${e.map(([k, n]) => `<tr><td>${htmlKac(NEDEN_ADI[k] ?? k)}</td><td class="n">${n}</td></tr>`).join('')}</table>`}</div>`;
  };
  const liste = (baslikM, satirlar, sutunlar, aciklama = '') => `<h3>${htmlKac(baslikM)} (${satirlar.length})</h3>${aciklama ? `<p class="mut">${htmlKac(aciklama)}</p>` : ''}${satirlar.length === 0 ? '<p class="mut">Yok.</p>' : `<table><tr>${sutunlar.map(([, b, n]) => `<th class="${n ? 'n' : ''}">${htmlKac(b)}</th>`).join('')}</tr>${satirlar.slice(0, 500).map((x) => `<tr>${sutunlar.map(([k, , n]) => `<td class="${n ? 'n' : ''}">${htmlKac(x[k] ?? '')}</td>`).join('')}</tr>`).join('')}</table>${satirlar.length > 500 ? `<p class="mut">İlk 500 satır gösterildi (toplam ${satirlar.length}).</p>` : ''}`}`;
  const nedenHtml = neden ? `<h2>Neden tabloları: sayılar neden böyle?</h2>
<p>Eşleşmiş ${neden.esleseOyuncu} oyuncunun <b>${neden.hesaplanan}</b> tanesi için reyting gerçekten hesaplandı; <b>${neden.yetersizVeri}</b> tanesinde veri yetersiz; <b>${neden.oyunVerisiYok}</b> tanesi oyunda başlangıç kadrosunda yok (paketteki oyuncu kaydında özellik/CA yok: "hesaplandı" SAYILMAZ). Hesaplananların <b>${neden.degisenOyuncu}</b> tanesinde en az bir özellik değişti, <b>${neden.degismeyenOyuncu}</b> tanesinde değişmedi. CA değişen: <b>${neden.caDegisenOyuncu}</b>, değişmeyen: <b>${neden.caDegismeyenOyuncu}</b> (bunların <b>${neden.caAraligiNoktaOyuncu}</b> tanesinde %80 aralık tek noktaya çökmüştür: değişen özellik yoksa aralık da yoktur). Koruma nedeniyle uygulanmayan aday: <b>${neden.korumaEngelledi}</b>.</p>
<div class="izgara">${sayTablo('Veri yetersiz: neden', neden.neden.yetersiz)}${sayTablo('Özelliği değişmeyen oyuncu: baskın neden', neden.neden.degismeyenOyuncuBaskinNeden, 'Her oyuncu için yapısal olmayan (ölçülemez/mevkiye uymaz hariç) en sık neden; korumayla engellenen aday varsa o.')}${sayTablo('Değişmeyen (oyuncu, özellik) çiftleri: neden', neden.neden.degismeyenOzellikNedenleri)}${sayTablo('CA değişmedi: neden', neden.neden.caDegismedi)}${sayTablo('Koruma kararları (aday özellikler)', neden.korumaKarar)}</div>
<p>Değer/maaş tutarlılığı: değer-CA sıra korelasyonu <b>${htmlKac(neden.tutarlilik.degerCaSiraKorelasyonu ?? 'hesaplanamadı')}</b>; değer yönü çelişen: <b>${neden.tutarlilik.degerYonuCelisen}</b>; maaş yönü çelişen: <b>${neden.tutarlilik.maasYonuCelisen}</b>; "tarife basamağı" bayraklı: <b>${neden.tutarlilik.tarifeBasamagi}</b> (küçük CA farkında motorun kadro-sırası bağlama basamağı; hata değildir); kaynaklı maaşı korunan: <b>${neden.tutarlilik.kaynakliMaasKorundu}</b>.</p>` : '';
  const D = denetim;
  const denetimHtml = D ? `<h2>Veri denetimi: mükerrer kayıtlar, dışlanan hazırlık maçları, düzeltilmiş dakikalar</h2>
<p>Ham dakika toplamı <b>${D.ozet.dakikaOnce.toLocaleString('tr')}</b> → düzeltilmiş <b>${D.ozet.dakikaSonra.toLocaleString('tr')}</b> (fark ${(D.ozet.dakikaSonra - D.ozet.dakikaOnce).toLocaleString('tr')}). Mükerrer ${D.ozet.tekrarSatir} satır (${D.ozet.tekrarDakika.toLocaleString('tr')} dk), şüpheli kopya ${D.ozet.supheliSatir} satır (${D.ozet.supheliDakika.toLocaleString('tr')} dk; bunun ${D.ozet.belirsizSatir} grubunda kulüp BELİRSİZ, ${D.ozet.belirsizDakika.toLocaleString('tr')} dk tek kez sayıldı), hazırlık ${D.ozet.hazirlikSatir} satır / ${D.ozet.hazirlikOyuncu} oyuncu (${D.ozet.hazirlikDakika.toLocaleString('tr')} dk), milli takım ${D.ozet.milliSatir} satır (${D.ozet.milliDakika.toLocaleString('tr')} dk), sezonda 5.400 dk üstü ${D.ozet.sezonDakikaUstuOyuncu} oyuncu. Gerçek sezon içi transferler (farklı istatistik) KORUNUR; hiçbir satır sessizce silinmez.</p>
${liste('Mükerrer kayıtlar (bir kez sayıldı)', D.tekrar, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['sezon', 'Sezon', 1], ['takim', 'Takım'], ['dakika', 'Dakika', 1], ['not', 'Not']], 'Aynı oyuncu + sezon + takım + lig anahtarı iki ayrı sorgudan geldi.')}
${liste('Şüpheli kopyalar (tek sayıldı, kontrol edin)', D.supheli, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['sezon', 'Sezon', 1], ['karar', 'Karar'], ['sayilan', 'Sayılan takım'], ['atilan', 'Atılan takım'], ['neden', 'Gerekçe'], ['dakika', 'Dakika', 1]], 'Aynı lig-sezonda özdeş istatistik vektörü iki takım kimliğiyle geldi. Doğru kulüp kayıt tarihiyle ya da takım kimliğiyle DEĞİL, kanıtla (kadro, transfer tarihi, takım geçmişi, takım-lig üyeliği) seçilir. Gerçek bir transfer farklı istatistik taşırdı.')}
${liste('Özdeş istatistik: farklı sezon/yarışmada tekrar (tek sayıldı; ham kayıtlar mukerrer-denetim.json/.csv)', D.mukerrerSatir, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['sezon', 'Sezon', 1], ['yarisma', 'Yarışma kimliği', 1], ['tutulan', 'Tutulan kayıt'], ['neden', 'Gerekçe'], ['dakika', 'Dakika (sayılmayan)', 1]], 'Aynı oyuncunun birebir aynı sayım vektörü başka sezon ya da başka yarışma kimliği altında göründü; gerçek kayıt yarışma türü makullüğü ve kanıtla seçildi. Hiçbir ham dosya silinmedi.')}
${liste('Özdeş istatistik: gerçek kayıt BELİRSİZ (dakika yine tek sayıldı)', D.mukerrerBelirsiz, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['tur', 'Ne belirsiz'], ['sezon', 'Tutulan sezon', 1], ['adaylar', 'Adaylar (sezon/yarışma)'], ['dakika', 'Dakika', 1]], 'Kanıt (yarışma türü, takım maç sayısı, kadro, transfer) hangi sezonun/yarışmanın gerçek olduğunu söylemedi; karar sizin.')}
${liste('Şüpheli: kulüp BELİRSİZ (dakika tek kez sayıldı, hiçbir takıma yazılmadı; takım gücü düzeltmesi nötr)', D.belirsiz, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['sezon', 'Sezon', 1], ['adaylar', 'Aday takımlar'], ['neden', 'Neden belirsiz'], ['kanit', 'Kanıtlar'], ['dakika', 'Dakika', 1]], 'Özdeş istatistik farklı takım kimlikleriyle geldi ve kadro, transfer tarihi, takım geçmişi ve takım-lig üyeliği tek kulübü göstermedi (ya da çelişti). Satır takıma atanmaz.')}
${liste('Dışlanan hazırlık maçı satırları', D.hazirlik, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['satir', 'Satır', 1], ['dakika', 'Dakika', 1]], 'Varsayılan olarak ana reyting hesabına girmez (API_HAZIRLIK_DAHIL=1 ile düşük ağırlıkla dahil edilebilir).')}
${liste('Dışlanan milli takım satırları', D.milli, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['satir', 'Satır', 1], ['dakika', 'Dakika', 1]])}
${liste('Bir sezonda 5.400 dakikayı aşan oyuncular (şüpheli)', D.asim, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['sezon', 'Sezon', 1], ['dakika', 'Dakika', 1]])}
${liste('Düzeltilmiş dakika toplamları (önce → sonra)', D.duzeltme, [['ad', 'Ad'], ['apiAd', 'Gerçek ad'], ['once', 'Ham dk', 1], ['sonra', 'Düzeltilmiş dk', 1], ['fark', 'Fark', 1], ['tekrar', 'Mükerrer', 1], ['supheli', 'Şüpheli', 1], ['hazirlik', 'Hazırlık', 1], ['milli', 'Milli', 1], ['kitaBilinmeyen', 'Düzeyi bilinmeyen kıta', 1]])}` : '';
  const ozellikHtml = ozellikTablo ? `<h2>54 özellik: hangi istatistik, hangi formül, ne kadar güvenilir</h2><p class="mut">Ölçülemeyen özelliklerde formül uydurulmaz: mevcut değer kalır ve neden yazılıdır.</p>${kokenOzet.map((x) => `<p><b>${htmlKac(x)}</b></p>`).join('')}<table><tr><th>Özellik</th><th>API alan(lar)ı</th><th>Formül</th><th>Köken</th><th>Güvenilirlik</th><th>Mevki</th><th>En az örnek</th><th>Alan doluluğu</th></tr>${ozellikTablo.map((x) => `<tr><td>${htmlKac(x.ad)}</td><td>${htmlKac(x.alan)}</td><td>${htmlKac(x.formul)}</td><td>${htmlKac(x.kokenAd)}</td><td>${htmlKac(x.seviye)}</td><td>${htmlKac(x.mevki)}</td><td>${htmlKac(x.enAz)}</td><td>${htmlKac((x.doluluk ?? []).join('; '))}</td></tr>`).join('')}</table>` : '';
  const OZ_ALAN = ['passes.total', 'passes.key', 'passes.accuracy:kullanilabilir', 'dribbles.attempts', 'dribbles.success', 'tackles.total', 'duels.total', 'shots.total', 'goals.assists', 'fouls.committed'];
  const yuz = (v) => (v === null || v === undefined ? '—' : `%${(v * 100).toFixed(1)}`);
  const dolulukHtml = doluluk?.olculdu ? `<h2>API alan doluluğu (indirilen yerel veriden ölçüldü; ad içermez)</h2><p class="mut">Satır ${doluluk.satir} (saha ${doluluk.gruplar.saha.satir}, kaleci ${doluluk.gruplar.kaleci.satir}). Karar ölçüsü dakika-ağırlıklı doluluktur; %30 altı alan "seyrek" sayılır. Ayrıntı: doluluk.json / doluluk.md.</p>
<table><tr><th>Alan</th><th class="n">Saha: dolu satır</th><th class="n">Saha: dakika-ağırlıklı</th><th class="n">Kaleci: dakika-ağırlıklı</th></tr>${OZ_ALAN.map((a) => `<tr><td>${htmlKac(a)}</td><td class="n">${yuz(doluluk.gruplar.saha.alanlar[a]?.oran)}</td><td class="n">${yuz(doluluk.gruplar.saha.alanlar[a]?.dakikaOrani)}</td><td class="n">${yuz(doluluk.gruplar.kaleci.alanlar[a]?.dakikaOrani)}</td></tr>`).join('')}</table>
<h3>Lig sınıfına göre (saha, dakika-ağırlıklı)</h3><table><tr><th>Sınıf</th><th class="n">Satır</th>${OZ_ALAN.map((a) => `<th class="n">${htmlKac(a.replace('passes.accuracy:kullanilabilir', 'passes.accuracy*'))}</th>`).join('')}</tr>${Object.entries(doluluk.siniflar).map(([k, v]) => `<tr><td>${htmlKac(k)}</td><td class="n">${v.saha.satir}</td>${OZ_ALAN.map((a) => `<td class="n">${yuz(v.saha.alanlar[a]?.dakikaOrani)}</td>`).join('')}</tr>`).join('')}</table>
<h3>Sezona göre (saha, dakika-ağırlıklı)</h3><table><tr><th>Sezon</th><th class="n">Satır</th>${OZ_ALAN.map((a) => `<th class="n">${htmlKac(a.replace('passes.accuracy:kullanilabilir', 'passes.accuracy*'))}</th>`).join('')}</tr>${Object.entries(doluluk.sezonlar).map(([k, v]) => `<tr><td>${htmlKac(k)}</td><td class="n">${v.saha.satir}</td>${OZ_ALAN.map((a) => `<td class="n">${yuz(v.saha.alanlar[a]?.dakikaOrani)}</td>`).join('')}</tr>`).join('')}</table>
<p class="mut">* passes.accuracy: alan dolu ve biçimi (yüzde / sezon toplamı / maç başına isabetli pas) ayırt edilebilen satırlar. Biçim: yüzde ${doluluk.pasIsabetBicimi?.yuzde ?? 0}, sayı ${doluluk.pasIsabetBicimi?.sayi ?? 0}, maç başına ${doluluk.pasIsabetBicimi?.macBasi ?? 0}, biçim dışı ${doluluk.pasIsabetBicimi?.bicimDisi ?? 0}, belirsiz (kullanılmaz) ${doluluk.pasIsabetBicimi?.belirsiz ?? 0}, boş ${doluluk.pasIsabetBicimi?.yok ?? 0}.</p>` : `<h2>API alan doluluğu</h2><div class="uyari kt">Alan doluluğu ÖLÇÜLEMEDİ (indirilmiş oyuncu istatistiği yok): "seyrek mi" kararı temkinli yedek değerle verildi; ölçülmedi.</div>`;
  const oyunYok = gruplar.flatMap((g) => g.satirlar).filter((x) => x.kategori === 'oyun-verisi-yok').map((x) => ({ ad: x.ad, apiAd: x.apiAd, kulup: x.kulup, baslangic: x.baslangicDurumu ?? '', kod: x.oyunNedenKodu ?? '', neden: x.oyunNedeni ?? '' }));
  const oyunYokHtml = oyunYok.length === 0 ? '' : `<h2>Oyun verisi olmayan eşleşmiş oyuncular: tek tek neden (${oyunYok.length})</h2><p class="mut">Bu oyuncular API'de eşleşti ama oyunun başlangıç dünyasında (1 Temmuz 2026) kaydı yok; "hesaplandı" SAYILMAZ. Başlangıç kadrosu, güncel 2026/27 kadrosu ve geçmiş sezon istatistiği ayrı veri gruplarıdır: geçmiş sezonlarda kulüpte oynamış olmak kadro üyeliği değildir.</p><table><tr><th>Ad</th><th>Gerçek ad</th><th>Kulüp</th><th>Başlangıç durumu</th><th>Kod</th><th>Neden</th></tr>${oyunYok.map((x) => `<tr><td>${htmlKac(x.ad)}</td><td>${htmlKac(x.apiAd ?? '')}</td><td>${htmlKac(x.kulup)}</td><td>${htmlKac(x.baslangic)}</td><td>${htmlKac(x.kod)}</td><td>${htmlKac(x.neden)}</td></tr>`).join('')}</table>`;
  const eslesmeyenTablo = (liste, sutunlar, baslikM) => `<h2>${htmlKac(baslikM)} (${liste.length})</h2>${liste.length === 0 ? '<p class="mut">Yok.</p>' : `<table><tr>${sutunlar.map(([, b]) => `<th>${htmlKac(b)}</th>`).join('')}</tr>${liste.slice(0, 2000).map((x) => `<tr>${sutunlar.map(([k]) => `<td>${htmlKac(x[k] ?? '')}</td>`).join('')}</tr>`).join('')}</table>${liste.length > 2000 ? `<p class="mut">İlk 2000 satır gösterildi (toplam ${liste.length}; tamamı CSV'de).</p>` : ''}`}`;
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${htmlKac(baslik)}</title><style>${CSS}</style></head>
<body>
<h1>${htmlKac(baslik)}</h1>
<p class="mut">${htmlKac(tarih)} · YALNIZ YEREL: API-Football verisinden türetilmiştir; lisans izni netleşmeden oyuna, pakete ya da GitHub'a girmez. Değer ve maaş sütunları "tahmin"dir; kaynaklı maaş değişmez. PA gösterilmez.</p>
${uyarilar.map((u) => `<div class="uyari">${htmlKac(u)}</div>`).join('')}
${kartHtml(ozet)}
<p>CA değişim dağılımı: ${Object.entries(ozet.caKovalari).map(([k, n]) => `${htmlKac(k)}: <b>${n}</b>`).join(' · ')}</p>
<p>Tutulan adayların nedenleri: ${Object.entries(ozet.tutulanNedenler).map(([k, n]) => `${htmlKac(k)}: ${n}`).join(' · ') || 'yok'}</p>
${notlar.map((n) => `<p class="mut">${htmlKac(n)}</p>`).join('')}
<div class="bar"><label>Grup <select id="grup"></select></label><input id="ara" placeholder="oyuncu ya da kulüp ara" size="26"><label>Durum <select id="durum"><option value="">hepsi</option>${durumlar.map((d) => `<option value="${htmlKac(d)}">${htmlKac(d)}</option>`).join('')}</select></label>
<button id="onc">‹ önceki</button><button id="snr">sonraki ›</button><span id="bilgi" class="mut"></span></div>
<p class="mut">Sütun başlığına tıklayarak sıralayın; bir oyuncuya tıklayarak güven, değer/maaş (tahmin), 54 özelliğin eski/yeni değerlerini, alışkanlıkları ve sezon istatistiklerini açın.</p>
<table><thead><tr id="bas"></tr></thead><tbody id="gov"></tbody></table>
${nedenHtml}
${bilinmeyenTur}
${caDokum}
${ayrilis}
${oyunYokHtml}
${denetimHtml}
${dolulukHtml}
${ozellikHtml}
${eslesmeyenTablo(eslesmeyen.oyun, [['ad', 'Oyuncu'], ['kulup', 'Kulüp'], ['neden', 'Neden'], ['ayrinti', 'Ayrıntı'], ['adaylar', 'Adaylar']], 'Eşleşmeyen oyun oyuncuları')}
${eslesmeyenTablo(eslesmeyen.api, [['ad', 'API oyuncusu'], ['takimId', 'API takım'], ['dogum', 'Doğum'], ['neden', 'Neden']], 'Eşleşmeyen API oyuncuları')}
<script type="application/json" id="meta">${kac(meta)}</script>
${gruplar.map((g, i) => `<script type="application/json" id="g${i}">${kac(g.satirlar)}</script>`).join('\n')}
<script>${JS}</script>
</body></html>
`;
}

/** Elektronik tabloda formül enjeksiyonunu önler (sayılar olduğu gibi kalır); alıntılama `csvYaz` içindedir. */
const csvH = (v) => {
  if (typeof v === 'number') return v;
  const s = v === null || v === undefined ? '' : String(v);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};

/** CSV (Excel'de açılır: UTF-8 BOM). Oyuncu başına bir satır. */
/** Raporun "tür bilinmiyor" bölümü (belirgin; boşsa boş metin). `o`: bilinmeyenTurOzeti çıktısı. */
export function bilinmeyenTurBolumu(o) {
  if (!o || o.oyuncu === 0) return '';
  const satir = o.liste.slice(0, 40).map((x) => `<tr><td>${htmlKac(x.ad)}</td><td>${htmlKac(x.apiAd ?? '')}</td><td class="n">${x.dakika}</td><td class="n">${x.yarisma}</td></tr>`).join('');
  return `<div class="uyari" id="bilinmeyen-tur"><h2>DİKKAT: ${o.yarisma} yarışmanın türü bilinmiyor</h2>
<p><b>${o.oyuncu}</b> oyuncunun toplam <b>${o.dakika}</b> dakikası etkileniyor. Bu satırlar atılmadı; kupa ağırlığı (0,7) ve muhafazakâr lig sınıfıyla hesaba girdi: güçlü performans olduğundan az yükselebilir, zayıf performans ek olarak cezalanmaz.</p>
<p><b>Çözüm:</b> isteğe bağlı tek sorgu: <code>node scripts/apifootball/cli.mjs lig-turleri</code> (Windows menü 15; önce maliyet gösterilir, 1 sorgu). Sonra menü 7 ile reytingi yeniden hesaplayın.</p>
<details><summary>Etkilenen oyuncular (en çok dakikalı ${Math.min(40, o.oyuncu)})</summary><table><tr><th>Ad</th><th>Gerçek ad</th><th class="n">Dakika</th><th class="n">Yarışma</th></tr>${satir}</table></details></div>`;
}

export function csvUret(satirlar) {
  const b = ['id', 'ad', 'gercekAd', 'apiId', 'kulup', 'gercekKulup', 'kategori', 'baslangicDurumu', 'oyunVerisiNedeni', 'yetersizNeden', 'ulke', 'kademe', 'yas', 'mevki', 'durum', 'eslesmeGuveni', 'guven', 'dakika', 'sezonlar', 'caOnce', 'caSonra', 'caAlt', 'caUst', 'degerOnce_tahmin', 'degerSonra_tahmin', 'maasKaynak', 'maasOnce', 'maasSonra', 'tarifeBasamagi', 'caNeden', 'caAraligiNokta', 'dakikaHam', 'dakikaDuzeltilmis', 'tekrarDk', 'supheliDk', 'hazirlikDk', 'milliDk', 'degisenOzellik', 'aliskanAdayi', 'caAsiyorPA', 'kadroPaketBaslangic', 'kadroApiGuncel', 'kadroDurum', 'kadroGecmisTakimSezon', ...DENETIM_SUTUNLARI, 'kurgusal_kulup'];
  const l = satirlar.map((x) => [x.id, x.ad, x.apiAd, x.apiId, x.kulup, x.apiKulup, x.kategori, x.baslangicDurumu, x.oyunNedeni, x.yetersizNeden, x.ulke, x.kademe, x.yas, x.mevki, x.durum, x.eslesmeGuveni, x.guven, x.dakika, x.sezonlar.join('/'), x.caOnce, x.caSonra, x.caAralik?.[0], x.caAralik?.[1], x.degerOnce, x.degerSonra, x.maasKaynak, x.maasOnce, x.maasSonra, x.tarifeBasamagi, x.caNeden, x.caAraligiNokta, x.denetim?.dakikaOnce, x.denetim?.dakikaSonra, x.denetim?.tekrarDk, x.denetim?.supheliDk, x.denetim?.hazirlikDk, x.denetim?.milliDk, x.degisen, x.aliskan?.adaylar.map((h) => h.k).join('/'), x.caAsiyorPA, x.kadro ? (x.kadro.paketBaslangic ? 'evet' : 'hayir') : '', x.kadro ? (x.kadro.apiGuncelKadro === null ? 'bilinmiyor' : x.kadro.apiGuncelKadro ? 'evet' : 'hayir') : '', x.kadro?.durum ?? '', (x.kadro?.gecmisSatirlar ?? []).map((q) => `${q.takimId}:${q.sezonlar.join('/')}`).join(' '), x.kurgusalAd ?? '', x.paketKimligi ?? '', x.adKaynagi ?? 'kurgusal', x.kulupKurgusal ?? ''].map(csvH));
  return csvYaz([b, ...l]); // Excel: UTF-8 BOM, ";" ayırıcı, CRLF
}
