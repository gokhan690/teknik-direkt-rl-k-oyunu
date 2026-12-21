// V8.2 ONAYLI MALİYET PLANI YÜRÜTÜCÜSÜ ("tek tıkla, onaysız sorgu yok").
// maliyet-plani.mjs'in ürettiği plan.json'daki SOMUT sorguları, kullanıcı terminalde plan özetinin ilk 8 karakterini içeren onay ifadesini yazarsa çalıştırır.
//   - Varsayılan KURU ÇALIŞMA: yalnız gönderilecek sorgu sayısı, aşama, süre ve bugünkü kota yazılır; HİÇBİR istek gitmez, anahtar aranmaz.
//   - Gerçek çalıştırma: `--calistir` + terminalde "PLAN <özet8>" ifadesi (kosu.mjs TAM_ONAY_IFADESI kalıbı). Yanlış/boş ifade = 0 istek.
//   - Sorgular MEVCUT altyapıyla gider: calistir.mjs baglamKur + islem.mjs Yurutucu (aynı kota defteri, dakikada 180, günde 7.000, PARALEL YOK;
//     hata/askı/kota/hız durumunda otomatik durur). Diskte ham yanıtı olan (ya da erişilemez/park edilmiş) istek atlanır.
//   - API_FOOTBALL_SORGUSUZ=1 iken hiçbir koşulda ağ çağrısı yapılmaz (anahtar bile okunmaz).
//   - Şablonlu (üst sınır) kalemler ve geçersizler çalıştırılmaz.

import { readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { baglamKur, ilkDurum } from './calistir.mjs';
import { Depo } from './depo.mjs';
import { sorgusuzMu } from './istemci.mjs';
import { durmaMesaji, cikisKodu } from './kosu.mjs';
import { sorguDogrula, planOzetiHesapla } from './maliyet-plani.mjs';
import { sorulduMu } from './kimlik.mjs';
import { KOTA_KULLAN, SERT_DAKIKA, SERT_GUNLUK, jsonOku, kotaSiniri, payYuzdeOku, satirEkle, utcGun, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';

export const ONAY_ONEKI = 'PLAN';
const ifade = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/İ/g, 'I').trim().replace(/\s+/g, ' ').toUpperCase();
/** Kullanıcının yazması gereken onay ifadesi: "PLAN ab12cd34" (büyük/küçük harf ve boşluk önemsiz). */
export const onayIfadesi = (planOzeti) => `${ONAY_ONEKI} ${String(planOzeti).slice(0, 8)}`;
const dk = (n) => (n < 60 ? `${Math.ceil(n)} dk` : `${(n / 60).toFixed(1)} saat`);

/** veri-yerel/tani altındaki en yeni maliyet/plan.json (açılmış klasör); ZIP içi okunmaz. Bulunamazsa null. */
export function sonPlanBul(env = process.env) {
  const kok = resolve(dirname(yerelKlasoru(env)), 'tani');
  const adaylar = [];
  const gez = (d, derin) => {
    let ad;
    try { ad = readdirSync(d); } catch { return; }
    for (const f of ad) {
      const p = join(d, f);
      let st;
      try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) { if (derin < 4) gez(p, derin + 1); } else if (f === 'plan.json' && /[\\/]maliyet$/.test(d)) adaylar.push({ p, t: st.mtimeMs });
    }
  };
  gez(kok, 0);
  adaylar.sort((a, b) => b.t - a.t || (a.p < b.p ? -1 : 1));
  return adaylar[0]?.p ?? null;
}

/** plan.json'u okur, bütünlüğünü (özet) ve her satırın sözleşmeye uygunluğunu yeniden doğrular. */
export function planYukle(dosya) {
  const plan = jsonOku(dosya, null);
  if (!plan || plan.tur !== 'maliyet-plani' || !Array.isArray(plan.sorgular)) return { hata: 'plan.json okunamadı ya da maliyet planı değil' };
  const hesap = planOzetiHesapla(plan.sorgular.map((x) => ({ ucNokta: x.ucNokta, parametre: x.parametre, asama: x.asama, somut: x.somut, sablon: x.sablon })));
  if (!plan.planOzeti || hesap !== plan.planOzeti) return { hata: 'plan.json değiştirilmiş ya da bozuk (plan özeti uyuşmuyor); planı yeniden üretin (TANI.cmd)' };
  const somut = [];
  let gecersiz = 0;
  let sablon = 0;
  for (const x of plan.sorgular) {
    if (x.somut === false || x.sablon === true) { sablon += 1; continue; }
    const v = sorguDogrula({ kategori: Array.isArray(x.kategori) ? x.kategori.join('+') : x.kategori, ucNokta: x.ucNokta, parametre: x.parametre, adet: 1, asama: x.asama });
    if (!v.gecerli || typeof x.parametre !== 'object') { gecersiz += 1; continue; }
    somut.push({ sira: x.sira, ucNokta: v.ucNokta, params: v.params, asama: v.asama, kategori: x.kategori });
  }
  somut.sort((a, b) => a.asama - b.asama || a.sira - b.sira);
  return { plan, somut, gecersiz, sablon };
}

/** Bugünkü kota durumu (anahtarsız; defter + paket dosyasından). */
export function kotaDurumu(env, klasor, simdi) {
  const pk = new Depo(klasor).paket();
  const limitGun = typeof pk?.limitGun === 'number' && pk.limitGun > 0 ? pk.limitGun : null;
  const sinir = limitGun ? kotaSiniri(limitGun, payYuzdeOku(env)).kullan : KOTA_KULLAN;
  const defter = jsonOku(yol(klasor, 'kota.json'), null);
  const kullanilan = defter && defter.gun === utcGun(simdi()) && Number.isFinite(defter.kullanilan) ? defter.kullanilan : 0;
  return { limitGun, sinir, kullanilan, kalan: Math.max(0, sinir - kullanilan), paketVar: pk !== null };
}

/**
 * @param plan      plan.json yolu (verilmezse veri-yerel/tani altındaki en yeni)
 * @param asama     0 (örnek) | 1 | 2: aşaması ≤ asama olan somut satırlar (diskte olanlar atlanır)
 * @param calistir  true ise onay ifadesi istenir (onay verilmişse sorulmaz); false = KURU ÇALIŞMA
 * @param onay      önceden verilmiş ifade (yalnız testler / etkileşimsiz doğrulama); yoksa `soru` ile terminalden istenir
 * @returns {{sebep:string, gonderilen:number, atlanan:number, hata:number, ...}}
 */
export async function planCalistir({ env = process.env, plan: planYolu = null, asama = 1, enCok = Infinity, calistir = false, onay = null, soru = null, log = console.log, fetchImpl, simdi = () => Date.now(), uyku, bekleMs, payYuzde } = {}) {
  const klasor = veriKlasoru(env);
  const sifir = (sebep, ek = {}) => ({ sebep, gonderilen: 0, atlanan: 0, hata: 0, ...ek });
  if (![0, 1, 2].includes(Number(asama))) { log('--asama 0, 1 ya da 2 olmalıdır.'); return sifir('asama-gecersiz'); }
  const dosya = planYolu ? resolve(planYolu) : sonPlanBul(env);
  if (!dosya) { log('maliyet planı bulunamadı: veri-yerel\\tani altında maliyet\\plan.json yok. Önce TANI.cmd çalıştırın (plan veri-yerel\\tani\\son-plan\\maliyet\\plan.json olarak da yazılır) ya da --plan <yol> verin.'); return sifir('plan-yok'); }
  const y = planYukle(dosya);
  if (y.hata) { log(`Plan kullanılamaz: ${y.hata}`); return sifir('plan-bozuk'); }
  const { plan, somut } = y;
  const sinirliSorgusuz = sorgusuzMu(env) || sorgusuzMu(process.env);
  const depo = new Depo(klasor, simdi);
  const kuyruk = jsonOku(yol(klasor, 'kuyruk.json'), { istekler: {} })?.istekler ?? {};
  const hedefKume = somut.filter((x) => x.asama <= Number(asama));
  const atlanan = { diskte: 0, erisilemez: 0, bekleyen: 0 };
  const gidecek = [];
  for (const x of hedefKume) {
    const d = sorulduMu(depo, x.ucNokta, x.params, kuyruk);
    if (d === 'ham') atlanan.diskte += 1;
    else if (d === 'erisilemez') atlanan.erisilemez += 1;
    else if (d === 'bekleyen') atlanan.bekleyen += 1;
    else gidecek.push(x);
  }
  const sinir = Number.isFinite(Number(enCok)) && Number(enCok) > 0 ? Math.floor(Number(enCok)) : Infinity;
  const secilen = gidecek.slice(0, sinir);
  const kota = kotaDurumu(env, klasor, simdi);
  const gunlukEtkin = Math.max(1, Math.min(kota.sinir, SERT_GUNLUK));
  const n = secilen.length;
  const gun = n <= 0 ? 0 : n <= kota.kalan ? 1 : (kota.kalan > 0 ? 1 : 0) + Math.ceil((n - kota.kalan) / gunlukEtkin);
  const kod = String(plan.planOzeti).slice(0, 8);
  log(`MALİYET PLANI ÇALIŞTIRICI — ${calistir ? 'GERÇEK ÇALIŞTIRMA İSTENDİ' : 'KURU ÇALIŞMA (hiçbir istek gönderilmez)'}`);
  log(`  Plan: ${dosya}`);
  log(`  Plan özeti: ${kod}; plandaki somut sorgu ${somut.length} (şablonlu ${y.sablon} ve geçersiz ${y.gecersiz} kalem çalıştırılmaz)`);
  log(`  Seçilen: aşama ≤ ${asama} → ${hedefKume.length} sorgu; diskte olan ${atlanan.diskte}, erişilemez ${atlanan.erisilemez}, park edilmiş ${atlanan.bekleyen} atlanır`);
  log(`  GÖNDERİLECEK SORGU: ${n}${Number.isFinite(sinir) && gidecek.length > n ? ` (--en-cok ${sinir} ile sınırlandı; ${gidecek.length} vardı)` : ''}`);
  log(`  Süre: en az ${dk(n / SERT_DAKIKA)} (dakikada ${SERT_DAKIKA}; gerçekçi ${dk(n / (SERT_DAKIKA * 0.8))}); günde en çok ${SERT_GUNLUK}`);
  log(`  Bugünkü kota: kullanılabilir ${kota.sinir}, kullanılan ${kota.kullanilan}, kalan ${kota.kalan}${kota.paketVar ? '' : ' (paket.json yok: önce menü 1 ile bağlantı testi)'}; bu iş ${gun} gün sürer${n <= kota.kalan ? ' (bugün biter)' : ''}`);
  if (!calistir) { log('  KURU ÇALIŞMA: hiçbir sorgu gönderilmedi. Çalıştırmak için --calistir ile yeniden başlatın.'); return sifir('kuru', { gidecek: n, atlananlar: atlanan, planOzeti: kod }); }
  if (sinirliSorgusuz) { log('  API_FOOTBALL_SORGUSUZ=1: sorgusuz kip; hiçbir istek gönderilmedi.'); return sifir('sorgusuz', { gidecek: n, planOzeti: kod }); }
  if (n === 0) { log('  Gönderilecek sorgu yok.'); return sifir('bitti', { planOzeti: kod }); }
  const beklenen = onayIfadesi(plan.planOzeti);
  let yazilan = onay;
  if (yazilan === null) {
    if (!soru) { log('  Onay istenemedi (terminal yok); hiçbir sorgu gönderilmedi.'); return sifir('onay-yok', { planOzeti: kod }); }
    yazilan = await soru(`${n} sorgu GERÇEK API hakkından harcanacak. Onaylamak için aynen şunu yazın: ${beklenen}\n> `);
  }
  if (ifade(yazilan) !== ifade(beklenen)) { log('Onay ifadesi eşleşmedi; hiçbir sorgu gönderilmedi.'); return sifir('onay-yok', { planOzeti: kod }); }

  // --- gerçek çalıştırma: mevcut altyapı (sıralı, kota defteri, dakikada 180, otomatik durma) ---
  const b = baglamKur({ env, ...(bekleMs !== undefined ? { bekleMs } : {}), uyku, simdi, fetchImpl, log: () => {}, otoHiz: true, payYuzde });
  const d = await ilkDurum(b, { log: () => {} }); // yalnız hesap askıdaysa tek /status; aksi halde planda olmayan sorgu gönderilmez
  const say = { gonderilen: 0, tamam: 0, erisilemez: 0, hata: 0, atlanan: atlanan.diskte + atlanan.erisilemez + atlanan.bekleyen };
  let durma = d ? { sebep: d.sebep, ayrinti: d.ayrinti } : null;
  if (!durma) {
    for (const x of secilen) {
      if (say.gonderilen >= sinir) { durma = { sebep: 'en-cok' }; break; }
      if (b.depo.hamVar(x.ucNokta, x.params)) { say.atlanan += 1; continue; }
      let r;
      do {
        r = await b.yur.calistir({ endpoint: x.ucNokta, params: x.params, tur: 'plan-calistir' });
        if (r.durum !== 'dur') say.gonderilen += 1;
      } while (r.durum === 'tekrar' && say.gonderilen < sinir);
      if (r.durum === 'tamam') say.tamam += 1;
      else if (r.durum === 'erisilemez') say.erisilemez += 1;
      else if (r.durum === 'bekleyen' || r.durum === 'tekrar') say.hata += 1;
      else if (r.durum === 'dur') { durma = { sebep: r.neden, ayrinti: r.ayrinti ?? r.ileti }; break; }
    }
  }
  const sebep = durma?.sebep ?? 'bitti';
  log(`ÖZET: gönderilen ${say.gonderilen} (başarılı ${say.tamam}, erişilemez ${say.erisilemez}, hata/park ${say.hata}), atlanan ${say.atlanan}. ${sebep === 'bitti' ? 'Seçilen sorguların hepsi işlendi.' : durmaMesaji({ sebep, harcanan: say.gonderilen, ayrinti: durma?.ayrinti })}`);
  log('SONRAKİ ADIM: GUNCELLE.cmd ile katmanları ve tanıyı yeniden üretin (yeni veri ancak o zaman reytinge ve isimlere yansır).');
  try { satirEkle(yol(klasor, 'maliyet-calistirma.jsonl'), { tarih: new Date(simdi()).toISOString(), planOzeti: kod, asama: Number(asama), ...say, sebep }); } catch { /* kayıt isteğe bağlı */ }
  return { sebep, ...say, planOzeti: kod, cikisKodu: cikisKodu(sebep) };
}

/** cli.mjs komutu: plan-calistir [--plan <yol>] [--asama N] [--en-cok N] [--calistir] [--onay "<ifade>"] */
export async function komutSatiri(o, { soru } = {}) {
  const r = await planCalistir({
    plan: typeof o.plan === 'string' ? o.plan : null, asama: o.asama !== undefined ? Number(o.asama) : 1,
    enCok: o['en-cok'] !== undefined ? Number(o['en-cok']) : Infinity, calistir: o.calistir === true,
    onay: typeof o.onay === 'string' ? o.onay : null, soru,
    ...(typeof o['pay-yuzde'] === 'string' ? { payYuzde: o['pay-yuzde'] } : {}),
  });
  return r.cikisKodu ?? (['kuru', 'bitti', 'sorgusuz', 'en-cok', 'kota', 'onay-yok'].includes(r.sebep) ? 0 : 1);
}
