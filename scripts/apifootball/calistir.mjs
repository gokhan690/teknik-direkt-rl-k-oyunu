// Toplama döngüsü (`calistir`), ortak bağlam kurulumu (`baglamKur`, `ilkDurum`) ve durum özeti. Hiçbir koşulda paralel sorgu atılmaz.
// Hangi işin başlatılabileceği (pilot, tam indirme, devam; onay kapıları) `kosu.mjs`'dedir; burası kapıların ARKASINDAKİ düşük düzey döngüdür.

import { Depo, Kota } from './depo.mjs';
import { istemciYap } from './istemci.mjs';
import { Yurutucu } from './islem.mjs';
import { havuzOku, planlayiciYap } from './planlayici.mjs';
import { KOTA_KULLAN, KOTA_PAY, MIN_ARALIK_MS, anahtarOku, atomikYaz, dakikaLimitAyari, kotaSiniri, payYuzdeOku, tabanAdres, ucretliPlan, veriKlasoru } from './ortak.mjs';
import { ASAMA_AD, kotaOzeti, planSay, sureTahmini } from './tahmin.mjs';
import { pilotEksikMetni, pilotHedefMetni, pilotOzetOku } from './pilot-hedef.mjs';

export { havuzOku, planlayiciYap };

/** Depo, kota defteri, istemci ve yürütücü: doğrulama ve toplama aynı sert sınırları ve aynı kota defterini kullanır. */
export function baglamKur({ env = process.env, bekleMs = MIN_ARALIK_MS, uyku, simdi, fetchImpl, log = () => {}, otoHiz = true, payYuzde, sertSinir = null } = {}) {
  const anahtar = anahtarOku(env);
  const klasor = veriKlasoru(env);
  const zaman = simdi ?? (() => Date.now());
  const depo = new Depo(klasor, zaman);
  const kota = new Kota(klasor, zaman, Number(env.API_FOOTBALL_USED_TODAY ?? 0));
  const pay_ = payYuzdeOku(env, payYuzde);
  const ist = istemciYap({ anahtar, taban: tabanAdres(env), ...(fetchImpl ? { fetchImpl } : {}) });
  const yur = new Yurutucu({ depo, kota, istemci: ist, anahtar, bekleMs, uyku, simdi: zaman, log, kullan: KOTA_KULLAN, pay: KOTA_PAY, otoHiz, dakikaLimit: dakikaLimitAyari(env), sertSinir });
  // Limitler paketten (paket.json: /status) ve yüzde payından hesaplanır; hiçbir zaman SERT_GUNLUK'u aşmaz. Paket bilinmiyorsa ücretsiz varsayılan (95 + 5).
  const limitleriUygula = () => {
    const p = depo.paket();
    if (p?.limitGun > 0) {
      const { kullan, pay } = kotaSiniri(p.limitGun, pay_);
      yur.kullan = kullan;
      yur.pay = pay;
    }
  };
  limitleriUygula();
  return { anahtar, klasor, zaman, depo, kota, yur, pay_, limitleriUygula, log, env };
}

/**
 * İlk iş tek bir /status: hesap askıdaysa, `zorla` verildiyse ya da paket bilgisi yoksa / 6 saatten eskiyse.
 * @returns durdurma bilgisi ({sebep, ayrinti}) ya da null
 */
export async function ilkDurum(b, { zorla = false, eskiyse = false, log = () => {} } = {}) {
  const { depo, kota, yur, zaman } = b;
  const paket0 = depo.paket();
  const eski = !paket0 || !Number.isFinite(Date.parse(paket0.tarih ?? '')) || zaman() - Date.parse(paket0.tarih) > 6 * 3600 * 1000;
  if (!(depo.askida()?.askida === true || zorla || (eskiyse && eski))) return null;
  let r;
  for (let i = 0; i < 3; i++) {
    r = await yur.calistir({ endpoint: 'status', params: {}, tur: 'durum' });
    log(`durum → ${r.durum}${r.neden ? ` (${r.neden})` : ''}`);
    if (r.durum !== 'tekrar') break;
  }
  if (r.durum === 'dur') return { sebep: r.neden, ayrinti: r.ileti };
  if (r.durum !== 'tamam') return { sebep: r.neden ?? r.durum, ayrinti: r.ileti };
  const yanit = r.govde?.response ?? {};
  depo.paketYaz({
    plan: yanit.subscription?.plan ?? null, limitGun: yanit.requests?.limit_day ?? null, kullanilanAPI: yanit.requests?.current ?? null,
    dakikaLimit: kota.d.dakikaLimit ?? null, tarih: new Date(zaman()).toISOString(),
  });
  kota.esitle(Number(yanit.requests?.current));
  depo.askidaTemizle();
  b.limitleriUygula();
  const pk = depo.paket();
  if (ucretliPlan(pk)) log(`Paket: ${pk.plan}; günlük sınır ${pk.limitGun ?? 'bilinmiyor'}; bugün en çok ${kotaSiniri(pk.limitGun ?? 0, b.pay_).kullan} sorgu kullanılacak.`);
  if (yanit.subscription?.active === false) return { sebep: 'abonelik', ayrinti: 'Abonelik etkin görünmüyor.' };
  return null;
}

/**
 * Toplama döngüsü. Kota dolunca otomatik durur; ertesi gün kaldığı yerden sürer. Planlayıcının TEK üreteci boyunca ilerler (her istekte baştan taranmaz);
 * üreteç bitince bir kez daha baştan hesaplanır (yeni inen ön koşullar: takım listesi, ilk sayfa → sonraki sayfalar).
 * @returns {{harcanan:number, sebep:'kota'|'bitti'|'ag'|'sunucu'|'hiz'|'anahtar'|'askida'|'beklenmedik'|'abonelik'|'en-cok', ayrinti?:string}}
 */
export async function calistir({ env = process.env, enCok = Infinity, bekleMs = MIN_ARALIK_MS, taze = null, bekleyenleriDene = false, yalnizEksikSezonlar = false, log = () => {}, uyku, simdi, fetchImpl, sec = {}, otoHiz = false, payYuzde, durumOnce = false, ilerlemeAralik = 0, ilerlemeLog } = {}) {
  const ilerLog = ilerlemeLog ?? log;
  const b = baglamKur({ env, bekleMs, uyku, simdi, fetchImpl, log, otoHiz, payYuzde });
  const { depo, kota, yur, zaman } = b;
  if (bekleyenleriDene) {
    for (const [k, v] of Object.entries(depo.durum().istekler)) if (v.s === 'bekleyen') depo.durumYaz(k, { s: 'tekrar', deneme: 0 });
  }
  const onceki = kota.d.kullanilan;
  const bitir = (sebep, ayrinti) => ({ harcanan: kota.d.kullanilan - onceki, sebep, ayrinti });

  const d = await ilkDurum(b, { zorla: yalnizEksikSezonlar, eskiyse: durumOnce, log });
  if (d) return bitir(d.sebep, d.ayrinti);
  // Ücretli pakete geçildiyse (ya da istendiyse) daha önce plan yüzünden reddedilen sezon ve sayfalar yeniden yoklanır (yalnız eksikler).
  if (yalnizEksikSezonlar || (durumOnce && ucretliPlan(depo.paket()) && Object.values(depo.durum().istekler).some((v) => v.s === 'erisilemez' && v.neden?.startsWith('plan')))) {
    const s = await eksikSezonlariAc(yur, depo, log);
    if (s) return bitir(s.sebep, s.ayrinti);
    b.limitleriUygula();
  }

  const plan = planlayiciYap(depo, b.klasor, { ...sec, taze });
  let harcanan = 0;
  const ilerleme = () => {
    if (ilerlemeAralik <= 0) return;
    const o = durumOzeti({ env, simdi: zaman, payYuzde: b.pay_ });
    ilerLog(`İLERLEME %${o.yuzde} | bugün ${o.kullanilan}/${o.gunlukLimit}, kalan hak ${o.bugunKalanHak} | tahmini kalan ${o.kalanSorgu} sorgu (~${o.tahminiGun} gün)`);
  };
  ilerleme();
  let uretec = plan.isler();
  for (;;) {
    if (harcanan >= enCok) return bitir('en-cok');
    let n = uretec.next();
    if (n.done) {
      uretec = plan.isler();
      n = uretec.next();
      if (n.done) { ilerleme(); return bitir('bitti'); }
    }
    const it = n.value;
    if (it.tahmin) continue;
    let r;
    do {
      r = await yur.calistir(it);
      harcanan += 1;
      log(`${it.tur} ${it.endpoint} → ${r.durum}${r.neden ? ` (${r.neden})` : ''}`);
      if (ilerlemeAralik > 0 && harcanan % ilerlemeAralik === 0) ilerleme();
    } while (r.durum === 'tekrar' && harcanan < enCok);
    if (r.durum === 'dur') return bitir(r.neden, r.ayrinti ?? r.ileti);
  }
}

/**
 * Pro geçişi: daha önce paket yüzünden "erişilemez" işaretlenen sezonları ve sayfa sınırını yeniden yoklar; açılanları yeniden kuyruğa alır.
 * Önceden inmiş hiçbir şey yeniden sorulmaz (ham dosya varsa atlanır). Yoklama başına 1 sorgu harcanır.
 * @returns durdurma bilgisi ({sebep}) ya da null
 */
export async function eksikSezonlariAc(yur, depo, log = () => {}) {
  const durum = depo.durum().istekler;
  const reddedilen = new Map(); // sezon → ilk anahtar
  for (const [k, v] of Object.entries(durum)) {
    const m = k.match(/^teams\?league=(\d+)&season=(\d{4})$/);
    if (m && v.s === 'erisilemez' && v.neden === 'plan' && !reddedilen.has(Number(m[2]))) reddedilen.set(Number(m[2]), { k, league: Number(m[1]) });
  }
  const acik = [];
  for (const [yil, { k, league }] of [...reddedilen.entries()].sort((a, b) => b[0] - a[0])) {
    depo.durumSil(k);
    const r = await yur.calistir({ endpoint: 'teams', params: { league, season: yil }, tur: 'sezon-yoklama' });
    log(`sezon ${yil} yoklama → ${r.durum}`);
    if (r.durum === 'dur') return { sebep: r.neden, ayrinti: r.ileti };
    if (r.durum === 'tamam') acik.push(yil);
  }
  if (acik.length > 0) {
    for (const [k, v] of Object.entries(depo.durum().istekler)) {
      const m = k.match(/^teams\?league=\d+&season=(\d{4})$/);
      if (m && v.s === 'erisilemez' && v.neden === 'plan' && acik.includes(Number(m[1]))) depo.durumSil(k);
    }
    const onceki = depo.sezonAraligi();
    depo.sezonAraligiYaz({ ilk: Math.min(onceki?.ilk ?? Infinity, ...acik), son: Math.max(onceki?.son ?? -Infinity, ...acik), ileti: 'Pro geçişi: sezon yoklamasıyla güncellendi' });
  }
  // Sayfa sınırı: kayıtlı ilk reddedilen sayfa yeniden yoklanır.
  const sayfaKayit = Object.entries(depo.durum().istekler).find(([, v]) => v.s === 'erisilemez' && v.neden === 'plan-sayfa-siniri');
  if (sayfaKayit) {
    const [k] = sayfaKayit;
    const uc = k.split('?')[0];
    const params = Object.fromEntries(k.split('?')[1].split('&').map((x) => x.split('=')).map(([a, b]) => [a, /^\d+$/.test(b) ? Number(b) : b]));
    depo.durumSil(k);
    const r = await yur.calistir({ endpoint: uc, params, tur: 'sayfa-yoklama' });
    log(`sayfa sınırı yoklama → ${r.durum}`);
    if (r.durum === 'dur') return { sebep: r.neden, ayrinti: r.ileti };
    if (r.durum === 'tamam') {
      depo.sayfaSiniriYaz({ maks: null, ileti: 'Pro geçişi: sayfa sınırı kalktı' });
      for (const [k2, v] of Object.entries(depo.durum().istekler)) if (v.s === 'erisilemez' && v.neden === 'plan-sayfa-siniri') depo.durumSil(k2);
    }
  }
  return null;
}

// --- status ---

/**
 * Durum özeti. `mod` verilmezse çalışma durumuna (calisma.json) göre: tam indirme başladıysa tam, değilse pilot varsa pilot, yoksa tam plan.
 * İlerleme ve kalan, planlayıcının aynı sayımından gelir (menü 6, `plan` komutuyla tutarlıdır).
 */
export function durumOzeti({ env = process.env, simdi = () => Date.now(), payYuzde, mod } = {}) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor, simdi);
  const kota = new Kota(klasor, simdi);
  const calisma = depo.calisma();
  const aktif = mod ?? (calisma.tam ? 'tam' : calisma.pilot ? 'pilot' : 'tam');
  let plan;
  if (aktif === 'pilot') {
    const pilot = calisma.pilot?.spec ?? null;
    plan = planlayiciYap(depo, klasor, pilot ? { pilot } : {});
  } else plan = planlayiciYap(depo, klasor, {});
  const say = planSay(plan);
  const durumlar = Object.values(depo.durum().istekler);
  const sayiDurum = (s) => durumlar.filter((d) => d.s === s).length;
  const turler = {};
  for (const a of say.asamalar) if (a.kalan - a.tahmini > 0) turler[a.tur] = a.kalan - a.tahmini;
  const takimlar = new Set();
  const oyuncular = new Set();
  for (const k of depo.hamHepsi('teams')) for (const x of k.response ?? []) takimlar.add(x.team?.id);
  for (const k of depo.hamHepsi('players')) for (const x of k.response ?? []) oyuncular.add(x.player?.id);
  for (const k of depo.hamHepsi('players/squads')) for (const x of k.response ?? []) for (const p of x.players ?? []) oyuncular.add(p.id);
  // Lig lig ilerleme: her doğrulanmış lig için ayrı sayım.
  const ilerleme = [];
  const ligler = depo.ligler()?.ligler ?? [];
  if (aktif === 'tam') {
    for (const l of plan.tamLigler()) {
      const alt = planlayiciYap(depo, klasor, { kapsam: [l.anahtar] });
      alt.kapsam = [l.anahtar];
      const s = planSay(alt);
      ilerleme.push({ ulke: l.ulke, kademe: l.kademe, anahtar: l.anahtar, bilinenIs: s.toplam - s.tahmini, biten: s.biten });
    }
    const hav = plan.havuzLigleri();
    if (hav.length) {
      const alt = planlayiciYap(depo, klasor, { kapsam: ['havuz'] });
      const s = planSay(alt);
      ilerleme.push({ ulke: `Avrupa havuzu (${hav.length} ülke)`, kademe: 0, anahtar: 'havuz', bilinenIs: s.toplam - s.tahmini, biten: s.biten });
    }
    const kupa = planlayiciYap(depo, klasor, { kapsam: ['kupa'] });
    const ks = planSay(kupa);
    if (ks.toplam > 0) ilerleme.push({ ulke: 'UEFA kulüp yarışmaları', kademe: 0, anahtar: 'kupa', bilinenIs: ks.toplam - ks.tahmini, biten: ks.biten });
  }
  const kalanSorgu = say.kalan;
  const k = kotaOzeti({ depo, kota, env, payYuzde });
  const tamam = sayiDurum('tamam');
  const yuzde = say.toplam === 0 ? 0 : Math.round((say.biten / say.toplam) * 1000) / 10;
  const eksik = {};
  for (const e of plan.eksikSayfa) {
    const anahtar = `${e.team ?? `lig ${e.league}`}|${e.season}`;
    eksik[anahtar] = (eksik[anahtar] ?? 0) + 1;
  }
  const sure = sureTahmini(kalanSorgu, k);
  const dogrulanan = ligler.filter((l) => l.durum === 'dogrulandi').length;
  return {
    gun: kota.d.gun, kullanilan: kota.d.kullanilan, apiKalan: kota.d.apiKalan, bugunKalanHak: k.bugunHak, mod: aktif,
    kuyrukBilinen: say.kalan - say.tahmini, kuyrukTur: turler, tahminiEkIs: say.tahmini, tahminiGun: sure.bitisGunu, gunlukLimit: k.limit, plan: k.plan, eksikSayfa: eksik, askida: depo.askida()?.askida === true,
    takim: takimlar.size, oyuncu: oyuncular.size, hata: depo.hatalar().length, erisilemez: sayiDurum('erisilemez'), sayfaSiniri: durumlar.filter((d) => d.neden === 'plan-sayfa-siniri').length,
    sezonAraligi: depo.sezonAraligi(), bekleyen: sayiDurum('bekleyen'), ilerleme, kalanSorgu, tamam, yuzde, dakikaLimit: kota.d.dakikaLimit ?? depo.paket()?.dakikaLimit ?? null, apiLimit: kota.d.apiLimit ?? null,
    asamalar: say.asamalar.map((a) => ({ ...a, ad: ASAMA_AD[a.tur] ?? a.tur })), ligDogrulama: { dogrulanan, toplam: ligler.length }, calisma,
    enAzDakika: Math.round(sure.enAzDk), bugunSorgu: sure.bugunSorgu, pilotHedef: pilotOzetOku(klasor),
  };
}

/** Menü 6 / `status`: pilot hedefi (rapor/pilot-ozet.json). Eşleşen ve hesaplanan AYRI gösterilir; hedef yalnız hesaplananla ölçülür. */
function pilotHedefSatiri(h) {
  if (!h) return 'Pilot hedefi: ölçülmedi (pilot raporu yok; menü 3 / pilot-rapor). Hedef: reytingi hesaplanan ve oyun verisi olan en az 100 oyuncu.';
  return pilotHedefMetni(h) + (h.karsilandi ? '' : ' ' + pilotEksikMetni(h));
}

/** Pilot raporu bilinmeyen-tür satırı saptadıysa (pilot-ozet.json) status'ta GÖRÜNÜR uyarı; yoksa boş. */
function bilinmeyenTurSatiri(h) {
  const b = h?.bilinmeyenTur;
  if (!b || !(b.oyuncu > 0)) return [];
  return [`UYARI: ${b.yarisma} yarışmanın türü bilinmiyor (${b.oyuncu} oyuncu, ${b.dakika} dk; kupa ağırlığı + muhafazakâr sınıfla hesaplandı, atılmadı). Tek isteğe bağlı sorgu düzeltir: lig-turleri (1 sorgu), sonra reytingi yeniden hesaplayın.`];
}

export function durumMetni(o) {
  const l = [
    `Gün (UTC): ${o.gun}`,
    `Paket: ${o.plan ?? 'bilinmiyor (önce bağlantı testi, menü 1)'}; dakikalık sınır: ${o.dakikaLimit ?? 'bilinmiyor'}; sert sınırlar: günde en çok 7000, dakikada en çok 180 sorgu`,
    `Lig doğrulama: ${o.ligDogrulama.toplam === 0 ? 'yapılmadı (menü 2)' : `${o.ligDogrulama.dogrulanan}/${o.ligDogrulama.toplam} lig doğrulandı`}`,
    `Çalışma: pilot ${o.calisma?.pilot ? (o.calisma.pilot.bitti ? 'bitti' : 'başladı, bitmedi') : 'başlamadı'}; tam indirme ${o.calisma?.tam ? 'başladı' : 'başlamadı'} (gösterilen plan: ${o.mod})`,
    pilotHedefSatiri(o.pilotHedef),
    ...bilinmeyenTurSatiri(o.pilotHedef),
    `İLERLEME: %${o.yuzde} (tamamlanan istek ${o.tamam}; tahmini kalan ${o.kalanSorgu})`,
    `Bugün kullanılan sorgu: ${o.kullanilan} / ${o.gunlukLimit} (API başlığındaki kalan: ${o.apiKalan ?? 'bilinmiyor'}); bugün kalan hak: ${o.bugunKalanHak}`,
    `Kuyrukta bilinen bekleyen iş: ${o.kuyrukBilinen} ${JSON.stringify(o.kuyrukTur)}; henüz planlanamayan tahmini iş: ${o.tahminiEkIs}`,
    `Kalan tahmini sorgu: ${o.kalanSorgu}; tahmini gün: ${o.tahminiGun} (günde en çok ${o.gunlukLimit} sorguyla; en az ${o.enAzDakika} dk sorgu süresi)`,
    `Toplanan takım: ${o.takim}; oyuncu: ${o.oyuncu}`,
    `Hata kaydı: ${o.hata}; erişilemez: ${o.erisilemez} (sayfa sınırı: ${o.sayfaSiniri}); bekleyen (park edilen: 3 başarısız deneme ya da beklenmedik hata): ${o.bekleyen}`,
    ...(o.askida ? ['UYARI: hesap askıya alınmış görünüyor; panoyu denetleyin. Sonraki çalıştırma önce /status ile doğrular.'] : []),
    `Eksik sayfa (sayfa sınırı; takım|sezon: eksik sayfa sayısı): ${Object.keys(o.eksikSayfa).length ? JSON.stringify(o.eksikSayfa) : 'yok'}`,
    'Aşama aşama (toplam / biten / kalan):',
    ...o.asamalar.map((a) => `  ${a.ad}: ${a.toplam} / ${a.biten} / ${a.kalan}${a.tahmini ? ` (~${a.tahmini} tahmini)` : ''}`),
    ...(o.ilerleme.length ? ['Lig lig ilerleme (biten/bilinen):', ...o.ilerleme.map((x) => `  ${x.anahtar ?? `${x.ulke} ${x.kademe}`}: ${x.biten}/${x.bilinenIs}`)] : []),
  ];
  return l.join('\n');
}

export { atomikYaz };
