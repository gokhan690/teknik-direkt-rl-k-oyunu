// `test`: Pro bağlantı testi. EN ÇOK 20 sorgu (Yürütücüde sert sınır; kodda sabit). Çıktı: Türkçe tablo + baglanti-testi.md/json (Git dışı).
// Doğrular: paket ve günlük/dakikalık sınırlar (/status ↔ yanıt başlıkları ↔ kendi sayaç defteri), 2023-2026 sezon erişimi,
// oyuncu istatistiğinde sayfa 1, 3 ve 4 (üçüncü sayfa sonrası), kadro, sakatlık, transfer ve teknik direktör uçları.
// Çıktıda anahtar, hesap sahibi bilgisi ve kişi adı bulunmaz (yalnız uç, sezon, durum, kayıt sayısı).

import { join } from 'node:path';
import { Depo, Kota } from './depo.mjs';
import { istemciYap } from './istemci.mjs';
import { Yurutucu } from './islem.mjs';
import { ligAdaylari } from './planlayici.mjs';
import { KOTA_KULLAN, KOTA_PAY, anahtarOku, atomikYaz, bekleHesapla, dakikaLimitAyari, kotaSiniri, payYuzdeOku, sansurle, tabanAdres, ucretliPlan, veriKlasoru, yol } from './ortak.mjs';

export const BAGLANTI_SINIRI = 20;
export const TEST_SEZONLARI = [2026, 2025, 2024, 2023];

const KISA = (m) => String(m ?? '').replace(/\s+/g, ' ').slice(0, 110);

/** Satırları düz metin tablosuna çevirir (konsol için). */
export function tabloMetni(satirlar) {
  const baslik = ['Uç', 'Sezon', 'Durum', 'Kayıt', 'Not'];
  const veri = satirlar.map((s) => [s.uc, s.sezon ?? '-', s.durum, s.kayit ?? '-', s.not ?? '']);
  const genislik = baslik.map((b, i) => Math.max(b.length, ...veri.map((v) => String(v[i]).length)));
  const bicim = (v) => v.map((x, i) => String(x).padEnd(genislik[i])).join('  ');
  return [bicim(baslik), genislik.map((g) => '-'.repeat(g)).join('  '), ...veri.map(bicim)].join('\n');
}

export async function baglantiTesti({ env = process.env, bekleMs = 7000, uyku, simdi, fetchImpl, log = () => {}, payYuzde } = {}) {
  const anahtar = anahtarOku(env);
  const klasor = veriKlasoru(env);
  const zaman = simdi ?? (() => Date.now());
  // Test yanıtları ayrı alt klasöre yazılır (ana toplama deposunu ve kuyruğunu kirletmez); kota defteri ortaktır.
  const depo = new Depo(join(klasor, 'baglanti-testi'), zaman);
  const anaDepo = new Depo(klasor, zaman);
  const kota = new Kota(klasor, zaman, Number(env.API_FOOTBALL_USED_TODAY ?? 0));
  const defterOnce = kota.d.kullanilan;
  const ist = istemciYap({ anahtar, taban: tabanAdres(env), ...(fetchImpl ? { fetchImpl } : {}) });
  const yur = new Yurutucu({ depo, kota, istemci: ist, anahtar, bekleMs, uyku, simdi: zaman, kullan: KOTA_KULLAN, pay: KOTA_PAY, sertSinir: BAGLANTI_SINIRI, otoHiz: true, dakikaLimit: dakikaLimitAyari(env) });
  const pay_ = payYuzdeOku(env, payYuzde);
  const satirlar = [];
  let durdu = null;

  const ekle = (uc, sezon, durum, kayit, not) => { satirlar.push({ uc, sezon, durum, kayit, not: not ?? '' }); log(`${uc}${sezon ? ` ${sezon}` : ''} → ${durum}${kayit !== undefined && kayit !== null ? ` (${kayit} kayıt)` : ''}`); };

  /** Tek sorgu. Dönüş: yanıt gövdesi (başarılıysa) ya da null. Durdurucu hata (askı, anahtar, kota) sonrası hiçbir sorgu atılmaz. */
  async function getir(endpoint, params, etiket, sezon) {
    if (durdu) { ekle(etiket, sezon, 'sınanmadı', null, `durduruldu: ${durdu}`); return null; }
    const r = await yur.calistir({ endpoint, params, tur: 'baglanti-testi' });
    if (r.durum === 'tamam') {
      const g = r.govde;
      const n = Array.isArray(g.response) ? g.response.length : (g.response ? 1 : 0);
      const sayfa = g.paging && Number.isFinite(g.paging.total) ? `paging.total=${g.paging.total}` : '';
      ekle(etiket, sezon, 'açık', n, sayfa);
      return g;
    }
    if (r.durum === 'erisilemez') { ekle(etiket, sezon, 'reddedildi', null, sansurle(KISA(r.ileti), anahtar)); return null; }
    if (r.durum === 'dur') {
      durdu = r.neden;
      if (r.neden === 'askida') anaDepo.askidaYaz({ askida: true, tarih: new Date(zaman()).toISOString(), ileti: KISA(r.ileti) });
      ekle(etiket, sezon, 'hata', null, `durdu: ${r.neden}${r.ileti ? ` (${sansurle(KISA(r.ileti), anahtar)})` : ''}`);
      return null;
    }
    ekle(etiket, sezon, 'hata', null, r.neden ?? r.durum);
    return null;
  }

  // 1) Paket ve limitler
  const st = await getir('status', {}, '/status', null);
  const yanit = st?.response ?? null;
  const abone = yanit?.subscription ?? {};
  const istekler = yanit?.requests ?? {};
  const paket = {
    plan: abone.plan ?? null, etkin: abone.active ?? null, bitis: abone.end ?? null,
    limitGun: Number.isFinite(Number(istekler.limit_day)) ? Number(istekler.limit_day) : null,
    kullanilanAPI: Number.isFinite(Number(istekler.current)) ? Number(istekler.current) : null,
  };
  const baslik = { apiLimit: kota.d.apiLimit, apiKalan: kota.d.apiKalan, dakikaLimit: kota.d.dakikaLimit, dakikaKalan: kota.d.dakikaKalan };
  const kontroller = [];
  if (yanit) {
    anaDepo.paketYaz({ plan: paket.plan, limitGun: paket.limitGun, kullanilanAPI: paket.kullanilanAPI, dakikaLimit: baslik.dakikaLimit ?? null, tarih: new Date(zaman()).toISOString() });
    anaDepo.askidaTemizle();
    kontroller.push([`Paket: ${paket.plan ?? 'bilinmiyor'} (${ucretliPlan(paket) ? 'ücretli' : 'ücretsiz ya da bilinmiyor'}); etkin: ${paket.etkin ?? 'bilinmiyor'}; bitiş: ${paket.bitis ?? 'bilinmiyor'}`, paket.etkin !== false]);
    kontroller.push([`Günlük sınır (/status): ${paket.limitGun ?? 'bilinmiyor'}; yanıt başlığı: ${baslik.apiLimit ?? 'yok'}`, paket.limitGun !== null && (baslik.apiLimit === null || baslik.apiLimit === paket.limitGun)]);
    kontroller.push([`Dakikalık sınır (başlık): ${baslik.dakikaLimit ?? 'yok'}${baslik.dakikaLimit ? ` → istekler arası en az ${bekleHesapla(baslik.dakikaLimit)} ms` : ' (başlık gelmedi; API_FOOTBALL_DAKIKA_LIMIT ayarı kullanılır)'}`, baslik.dakikaLimit !== null || dakikaLimitAyari(env) !== null]);
    // Kendi defterimiz: API'nin "bugün kullanılan" sayısı = defter (bu /status dahil) olmalı; büyükse başka araç/oturum harcamıştır.
    const beklenen = defterOnce + 1;
    if (paket.kullanilanAPI !== null) {
      const fark = paket.kullanilanAPI - beklenen;
      kontroller.push([`Defter ↔ API: defter ${beklenen}, API bugün ${paket.kullanilanAPI}${fark > 0 ? ` (defter dışı ${fark} sorgu; deftere yansıtıldı)` : fark < 0 ? ' (defter API sayısından fazla; sorun değil, defter esas alınır)' : ' (uyumlu)'}`, fark <= 0]);
      kota.esitle(paket.kullanilanAPI);
    }
    if (paket.limitGun !== null) {
      const { kullan, pay } = kotaSiniri(paket.limitGun, pay_);
      kontroller.push([`Güvenlik payı %${pay_}: günlük en çok ${kullan} sorgu kullanılır, ${pay} sorgu payı bırakılır`, true]);
      yur.kullan = kullan;
      yur.pay = pay;
    }
  }

  // 2) Lig kimliği (yalnız bağlantı sınaması için örnek lig: API'nin döndürdüğü ilk "League" türü; kademe kararı DEĞİL, doğrulama menü 2'dedir)
  let ligId = null;
  if (st) {
    const lg = await getir('leagues', { country: 'Turkey' }, '/leagues?country=Turkey', null);
    ligId = lg ? (ligAdaylari({ response: lg.response })[0]?.id ?? null) : null;
    if (lg && ligId === null) ekle('lig kimliği', null, 'hata', null, 'Türkiye için lig bulunamadı');
  }

  // 3) Dört sezonun her biri için lig erişimi (/teams)
  const sezonDurum = {};
  let enYeni = null;
  let takimlar = [];
  if (ligId !== null) {
    for (const y of TEST_SEZONLARI) {
      const g = await getir('teams', { league: ligId, season: y }, '/teams (lig+sezon)', y);
      sezonDurum[y] = g ? 'açık' : 'kapalı';
      if (g && enYeni === null) { enYeni = y; takimlar = (g.response ?? []).map((x) => x.team?.id).filter(Boolean); }
    }
  }

  // 4) Oyuncu istatistiği: sayfa 1, 3, 4 (üçüncü sayfa sonrası) en yeni erişilen sezonda; en eski erişilen sezonda sayfa 1
  const sayfaDurum = {};
  if (enYeni !== null) {
    for (const s of [1, 3, 4]) {
      const g = await getir('players', { league: ligId, season: enYeni, page: s }, `/players (lig+sezon, sayfa ${s})`, enYeni);
      sayfaDurum[s] = g ? 'açık' : 'kapalı';
    }
    const eski = [...TEST_SEZONLARI].reverse().find((y) => sezonDurum[y] === 'açık');
    if (eski !== undefined && eski !== enYeni) await getir('players', { league: ligId, season: eski, page: 1 }, '/players (lig+sezon, sayfa 1)', eski);
  }

  // 5) Kadro, sakatlık, transfer, teknik direktör, tek oyuncu istatistiği
  if (enYeni !== null && takimlar.length > 0) {
    const takim = takimlar[0];
    const kadro = await getir('players/squads', { team: takim }, '/players/squads', null);
    const oyuncu = kadro?.response?.[0]?.players?.[0]?.id ?? null;
    await getir('injuries', { league: ligId, season: enYeni }, '/injuries (lig+sezon)', enYeni);
    await getir('transfers', { team: takim }, '/transfers (takım)', null);
    await getir('coachs', { team: takim }, '/coachs (teknik direktör)', null);
    if (oyuncu !== null) await getir('players', { id: oyuncu, season: enYeni }, '/players (oyuncu+sezon)', enYeni);
  }

  const kullanilan = yur.atilan;
  const sayfaUcAcik = sayfaDurum[3] === 'açık' && sayfaDurum[4] === 'açık';
  const dortSezon = TEST_SEZONLARI.every((y) => sezonDurum[y] === 'açık');
  const sonuc = {
    kullanilan, sinir: BAGLANTI_SINIRI, paket, baslik, sezon: sezonDurum, sayfa: sayfaDurum, askida: durdu === 'askida', durdu,
    proDogrulandi: ucretliPlan(paket) && dortSezon && sayfaUcAcik, dortSezon, sayfaUcSonrasiAcik: sayfaUcAcik, ligId,
  };

  const L = [];
  L.push('API-Football bağlantı testi', '', `Harcanan sorgu: ${kullanilan} / ${BAGLANTI_SINIRI} (en çok)`, '');
  L.push('Hesap ve limitler', ...kontroller.map(([m, ok]) => `  [${ok ? 'tamam' : 'DİKKAT'}] ${m}`), '');
  L.push('Uç noktalar', tabloMetni(satirlar), '');
  const yargi = [];
  if (!yanit && !durdu) yargi.push('SONUÇ: /status yanıtı alınamadı (ağ ya da hesap sorunu); diğer uçlar sınanmadı. İnternet bağlantısını ve anahtarı denetleyin.');
  else if (durdu) yargi.push(`Test durduruldu: ${durdu}.${durdu === 'askida' ? ' Hesap askıya alınmış görünüyor; https://dashboard.api-football.com panosunu denetleyin.' : ''}`);
  else {
    yargi.push(sonuc.proDogrulandi ? 'SONUÇ: Pro erişimi doğrulandı (dört sezon ve üçüncü sayfa sonrası açık).' : 'SONUÇ: Pro erişimi tam doğrulanamadı (aşağıyı okuyun).');
    if (!ucretliPlan(paket)) yargi.push('- Plan ücretli görünmüyor: ücretsiz paketin sınırları (günlük 100 sorgu, 3. sayfa sınırı) geçerli olabilir; doğrulama ve indirme yine de en çok paketin günlük sınırının altında çalışır.');
    if (!dortSezon) yargi.push(`- Açık olmayan sezon var: ${TEST_SEZONLARI.filter((y) => sezonDurum[y] !== 'açık').join(', ') || '-'}.`);
    if (!sayfaUcAcik) yargi.push('- 3. sayfadan sonrası açık değil: toplama takım bazlı stratejiye döner.');
  }
  L.push(...yargi, '', 'Not: Bu rapor anahtar ve hesap sahibi bilgisi içermez; gerçek yanıtlardan üretilir ve Git dışıdır.');
  const metin = `${L.join('\n')}\n`;
  atomikYaz(yol(klasor, 'baglanti-testi.md'), metin);
  atomikYaz(yol(klasor, 'baglanti-testi.json'), { ...sonuc, satirlar, zaman: new Date(zaman()).toISOString() });
  return { ...sonuc, satirlar, metin, raporYolu: yol(klasor, 'baglanti-testi.md') };
}
