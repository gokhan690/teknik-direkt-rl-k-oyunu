// `probe`: ilk bağlantı testi. EN ÇOK 10 sorgu (Yürütücüde sert sınır). Çıktı: probe-rapor.md (Git dışı).

import { Depo, Kota } from './depo.mjs';
import { hataListesi, istemciYap } from './istemci.mjs';
import { Yurutucu } from './islem.mjs';
import { ligAdaylari } from './planlayici.mjs';
import { KOTA_KULLAN, KOTA_PAY, anahtarOku, atomikYaz, normalize, tabanAdres, veriKlasoru, yol } from './ortak.mjs';

export const PROBE_SINIRI = 10;

/** JSON ağacını düzleştirir: yol (dizi indeksi []'ya çevrilir) → {dolu, bos, bosDeger(null), toplam}. */
export function doluluk(kayitlar) {
  const t = new Map();
  const ekle = (p, d) => {
    const r = t.get(p) ?? { dolu: 0, bos: 0, nul: 0, toplam: 0 };
    r[d] += 1;
    r.toplam += 1;
    t.set(p, r);
  };
  const gez = (v, p) => {
    if (v === null || v === undefined) return ekle(p, 'nul');
    if (Array.isArray(v)) {
      if (v.length === 0) return ekle(p, 'bos');
      return v.forEach((x) => gez(x, `${p}[]`));
    }
    if (typeof v === 'object') {
      const ks = Object.keys(v);
      if (ks.length === 0) return ekle(p, 'bos');
      return ks.forEach((k) => gez(v[k], p === '' ? k : `${p}.${k}`));
    }
    if (typeof v === 'string' && v.trim() === '') return ekle(p, 'bos');
    return ekle(p, 'dolu');
  };
  for (const k of kayitlar) gez(k, '');
  return t;
}

export function dolulukTablosu(t, onek = '') {
  const satir = [...t.entries()].filter(([p]) => p.startsWith(onek)).sort(([a], [b]) => (a < b ? -1 : 1));
  const yuz = (n, m) => `%${m === 0 ? 0 : Math.round((n / m) * 100)}`;
  return ['| Alan | Dolu | Boş ([] / "") | Null | Kayıt |', '|---|---|---|---|---|', ...satir.map(([p, r]) => `| ${p} | ${yuz(r.dolu, r.toplam)} | ${yuz(r.bos, r.toplam)} | ${yuz(r.nul, r.toplam)} | ${r.toplam} |`)].join('\n');
}

const SEZONLAR = [2026, 2025, 2024];

export async function probe({ env = process.env, aranan = '', bekleMs = 7000, uyku, simdi, fetchImpl, log = () => {} } = {}) {
  const anahtar = anahtarOku(env);
  const klasor = veriKlasoru(env);
  const zaman = simdi ?? (() => Date.now());
  const depo = new Depo(klasor, zaman);
  const kota = new Kota(klasor, zaman, Number(env.API_FOOTBALL_USED_TODAY ?? 0));
  let askida = false; // hesap askıya alındıysa kalan hiçbir sorgu atılmaz
  const ist = istemciYap({ anahtar, taban: tabanAdres(env), ...(fetchImpl ? { fetchImpl } : {}) });
  const yur = new Yurutucu({ depo, kota, istemci: ist, anahtar, bekleMs, uyku, simdi: zaman, kullan: KOTA_KULLAN, pay: KOTA_PAY, sertSinir: PROBE_SINIRI });
  const olaylar = [];

  /** Önceden alınmış yanıt varsa yeniden sorgulamaz. */
  async function getir(endpoint, params) {
    if (askida) return { durum: 'dur', neden: 'askida' };
    if (depo.hamVar(endpoint, params)) return { durum: 'tamam', kayit: depo.hamOku(endpoint, params), onbellek: true };
    const k = `${endpoint}?${Object.keys(params).sort().map((x) => `${x}=${params[x]}`).join('&')}`;
    const d = depo.durumOku(k);
    if (d?.s === 'erisilemez') return { durum: 'erisilemez', ileti: d.ileti, onbellek: true };
    const r = await yur.calistir({ endpoint, params, tur: 'probe' });
    olaylar.push(`${endpoint} ${JSON.stringify(params)} → ${r.durum}${r.neden ? ` (${r.neden})` : ''}`);
    log(olaylar.at(-1));
    if (r.durum === 'dur' && r.neden === 'askida') askida = true;
    if (r.durum === 'tamam') return { durum: 'tamam', kayit: depo.hamOku(endpoint, params) };
    if (r.durum === 'erisilemez') return { durum: 'erisilemez', ileti: r.ileti };
    return { durum: r.durum, neden: r.neden, ileti: r.ileti };
  }

  const r = { sezon: {}, ileti: {} };
  const st = await getir('status', {});
  r.status = st.kayit?.response ?? null;
  if (st.durum === 'tamam' && !st.onbellek) depo.askidaTemizle();
  const tr = await getir('leagues', { country: 'Turkey' });
  const en = await getir('leagues', { country: 'England' });
  const trLig = ligAdaylari(tr.kayit).slice(0, 2);
  const enLig = ligAdaylari(en.kayit).slice(0, 2);
  r.lig = { Turkey: ligAdaylari(tr.kayit), England: ligAdaylari(en.kayit) };
  let enYeniSezon = null;
  let takimlar = [];
  if (trLig[0]) {
    for (const y of SEZONLAR) {
      const t = await getir('teams', { league: trLig[0].id, season: y });
      r.sezon[y] = t.durum;
      if (t.ileti) r.ileti[y] = t.ileti;
      if (t.durum === 'tamam' && enYeniSezon === null) {
        enYeniSezon = y;
        takimlar = (t.kayit.response ?? []).map((x) => ({ id: x.team.id, ad: x.team.name }));
      }
      if (t.durum !== 'tamam' && t.durum !== 'erisilemez') break;
    }
  }
  if (enLig[0] && enYeniSezon !== null) {
    const t = await getir('teams', { league: enLig[0].id, season: enYeniSezon });
    r.enTakim = t.durum === 'tamam' ? (t.kayit.response ?? []).length : t.durum;
  }
  let kadro = null;
  let oyuncuStat = null;
  let transfer = null;
  if (takimlar.length > 0) {
    const n = normalize(aranan);
    const secilen = (n !== '' ? takimlar.find((x) => normalize(x.ad).includes(n)) : null) ?? takimlar[0];
    r.takimSecimi = n !== '' && normalize(secilen.ad).includes(n) ? 'arama' : 'ilk takım (arama yok ya da eşleşmedi)';
    const k = await getir('players/squads', { team: secilen.id });
    kadro = k.kayit?.response?.[0]?.players ?? [];
    const aday = kadro.find((p) => p.position !== 'Goalkeeper') ?? kadro[0];
    if (aday) {
      const s = await getir('players', { id: aday.id, season: enYeniSezon });
      oyuncuStat = s.kayit?.response ?? [];
      r.sayfalama = s.kayit?.paging ?? null;
      const tf = await getir('transfers', { player: aday.id });
      transfer = tf.kayit?.response ?? [];
    }
  }

  const kullanilan = yur.atilan;
  const md = rapor({ r, kadro, oyuncuStat, transfer, kota, kullanilan, enYeniSezon });
  atomikYaz(yol(klasor, 'probe-rapor.md'), md);
  atomikYaz(yol(klasor, 'probe-ozet.json'), { sezon: r.sezon, enYeniSezon, kullanilan, ileti: r.ileti });
  return { askida, kullanilan, enYeniSezon, sezon: r.sezon, raporYolu: yol(klasor, 'probe-rapor.md') };
}

function rapor({ r, kadro, oyuncuStat, transfer, kota, kullanilan, enYeniSezon }) {
  const L = [];
  const abone = r.status?.subscription ?? {};
  const istek = r.status?.requests ?? {};
  L.push('# API-Football probe raporu', '', `Harcanan sorgu (bu çalıştırma): ${kullanilan} / ${PROBE_SINIRI}`, '');
  L.push('## Hesap ve paket', '', `- Paket: ${abone.plan ?? 'bilinmiyor'}; etkin: ${abone.active ?? 'bilinmiyor'}; bitiş: ${abone.end ?? 'bilinmiyor'}`);
  L.push(`- Günlük sınır: ${istek.limit_day ?? kota.d.apiLimit ?? 'bilinmiyor'}; bugün kullanılan (API): ${istek.current ?? 'bilinmiyor'}`);
  L.push(`- Yanıt başlıkları: günlük kalan ${kota.d.apiKalan ?? 'yok'}, günlük sınır ${kota.d.apiLimit ?? 'yok'}, dakikalık kalan ${kota.d.dakikaKalan ?? 'yok'}, dakikalık sınır ${kota.d.dakikaLimit ?? 'yok'}`);
  L.push('- Hesap sahibi bilgileri (ad, e-posta) saklanmadı.', '');
  L.push('## Sezon erişimi (Türkiye 1. kademe, /teams ile sınandı)', '', '| Sezon | Sonuç | API iletisi (birebir) |', '|---|---|---|');
  for (const y of SEZONLAR) L.push(`| ${y}/${String(y + 1).slice(2)} | ${r.sezon[y] ?? 'sınanmadı'} | ${r.ileti[y] ?? ''} |`);
  L.push('', `En yeni erişilen sezon: ${enYeniSezon ?? 'yok'}`, '');
  for (const [ulke, liste] of Object.entries(r.lig)) {
    L.push(`## Lig kapsamı: ${ulke} (League türü, kademe tahmini = kimlik sırası)`, '');
    for (const [i, lg] of liste.slice(0, 3).entries()) {
      L.push(`- Kademe ${i + 1}: kimlik ${lg.id}, ad "${lg.ad}"`);
      for (const s of lg.sezonlar.filter((x) => SEZONLAR.includes(x.yil))) {
        const k = s.kapsam ?? {};
        const f = k.fixtures ?? {};
        L.push(`  - ${s.yil}: ${s.baslangic}..${s.bitis}; standings=${k.standings}, players=${k.players}, top_scorers=${k.top_scorers}, injuries=${k.injuries}, istatistik(oyuncu)=${f.statistics_players}, istatistik(maç)=${f.statistics_fixtures}, kadro dizilişi=${f.lineups}, olaylar=${f.events}`);
      }
    }
    L.push('');
  }
  if (typeof r.enTakim !== 'undefined') L.push(`İkinci ülke 1. kademe takım sayısı (${enYeniSezon}): ${r.enTakim}`, '');
  L.push('## Alan doluluğu', '');
  if (r.takimSecimi) L.push(`Takım seçimi: ${r.takimSecimi}`, '');
  if (kadro) L.push(`### Kadro (/players/squads), ${kadro.length} oyuncu`, '', dolulukTablosu(doluluk(kadro)), '');
  if (oyuncuStat) L.push(`### Oyuncu sezon istatistiği (/players), ${oyuncuStat.length} kayıt`, '', dolulukTablosu(doluluk(oyuncuStat)), '');
  if (transfer) L.push(`### Transfer geçmişi (/transfers), ${transfer.length} kayıt`, '', dolulukTablosu(doluluk(transfer)), '');
  L.push('## Ücretsiz paket kısıtları (bu çalıştırmada gözlenen)', '');
  const ilet = Object.entries(r.ileti);
  L.push(ilet.length ? ilet.map(([y, m]) => `- ${y} sezonu reddi: ${m}`).join('\n') : '- Sezon reddi gözlenmedi (sınanan sezonların hepsi erişilebilir).');
  L.push(`- Sayfalama (/players): ${JSON.stringify(r.sayfalama)}`);
  L.push(`- Dakikalık sınır başlığı: ${kota.d.dakikaLimit ?? 'gözlenmedi'}; günlük: ${kota.d.apiLimit ?? 'gözlenmedi'}`);
  L.push('- Sınanmayan uç noktalar (injuries, coachs, teams/statistics): belge tablosunda "probe ile doğrulanacak" olarak kalır; ilk `run` günlerinde ilk yanıtları bakılmalı.', '');
  L.push('Not: Bu rapor gerçek API yanıtından üretilir ve Git dışıdır; depoya eklenmez.');
  return `${L.join('\n')}\n`;
}

export { hataListesi };
