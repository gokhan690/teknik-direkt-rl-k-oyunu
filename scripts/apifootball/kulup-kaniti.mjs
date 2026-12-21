// Özdeş istatistik vektörü FARKLI takım kimlikleriyle gelen satırlarda doğru kulübü KANITLA belirler (kayıt alınma tarihi ve takım kimliği kanıt DEĞİLDİR).
//
// Dört kanıt türü (yalnız diskteki yerel veri; sorgu yok):
//   (a) kadro        : `players/squads?team=` anlık kadro, sezon aralığına düşen tarihli ise: oyuncu yalnız bir adayın kadrosundaysa o aday desteklenir, kadrosu inmiş olup oyuncuyu
//                      içermeyen aday elenir. Takım-sezon sayfası (`players?team=&season=`) TAM indiyse oyuncunun orada OLMAMASI adayı eler (varlığı kanıt sayılmaz: kopya satırın kaynağıdır).
//   (b) transfer     : `transfers?player=` kayıtlarından aday kulüplerin oyuncuyla sezon aralığındaki kalış süresi (sezon başlangıç/bitişi `leagues` sezon tarihlerinden);
//                      sezonun en az yarısını geçiren ve diğerleri %20'yi geçmeyen aday desteklenir, diğerleri elenir.
//   (c) süreklilik   : oyuncunun önceki ve sonraki sezon satırlarındaki takımlar; adaylardan yalnız biri komşu sezonlarda görünüyorsa desteklenir.
//   (d) takım-lig    : `teams?league=&season=` listesi inmişse o lig-sezonda yer almayan aday elenir; yalnız bir aday listedeyse o desteklenir.
// Karar: tek bir aday desteklenir (ve hiçbir kanıtla elenmemişse) → o tutulur, gerekçesi kaydedilir. Hiç destek yok ama diğer adayların hepsi elenmişse kalan tutulur.
// Çelişen kanıt (iki aday desteklenir ya da bir aday hem desteklenir hem elenir) ya da kanıt yok → KARAR YOK: satır hiçbir takıma yazılmaz ("şüpheli, kulüp belirsiz").
// Sonuç kayıtların diske yazılma sırasına, alınma tarihine ve takım kimliği büyüklüğüne BAĞLI DEĞİLDİR (kanıtlar küme/aralık işlemleridir).

const gunNo = (tarih) => {
  const t = Date.parse(`${String(tarih).slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? Math.floor(t / 86400000) : null;
};
const SONSUZ = 1e9;

/** Takım-sezon sayfası toplayıcı: `players?team=&season=` kayıtlarını (yalnız takım+sezon parametreli) biriktirir; TAM inenlerin (1..toplam sayfa) oyuncu kümesini verir. */
export function sayfaToplayici() {
  const sayfalar = new Map(); // `${takim}|${sezon}` → { toplam, goruldu:Set(sayfa), oyuncular:Set }
  return {
    ekle(kay) {
      const p = kay.istek?.params ?? {};
      if (p.team === undefined || p.team === null || p.season === undefined || p.season === null || p.id !== undefined || p.league !== undefined) return;
      const a = `${p.team}|${p.season}`;
      const h = sayfalar.get(a) ?? { toplam: 1, goruldu: new Set(), oyuncular: new Set() };
      h.toplam = Math.max(h.toplam, Number(kay.paging?.total) || 1);
      h.goruldu.add(Number(kay.paging?.current) || Number(p.page) || 1);
      for (const x of kay.response ?? []) if (x.player?.id) h.oyuncular.add(x.player.id);
      sayfalar.set(a, h);
    },
    tamla() {
      const tam = new Map();
      for (const [a, h] of sayfalar) {
        let ok = true;
        for (let i = 1; i <= h.toplam; i++) if (!h.goruldu.has(i)) ok = false;
        if (ok) tam.set(a, h.oyuncular);
      }
      return tam;
    },
  };
}
const sayfaTopla = (kayitlar) => { const t = sayfaToplayici(); for (const k of kayitlar) t.ekle(k); return t; };

/**
 * Kanıt kaynakları dizini (diskteki ham kayıtlardan). Pahalıdır; yalnız gerektiğinde kurulur.
 * @param {{hamHepsi:(e:string)=>any[]}} depo
 * @param {Map|null} tamSayfaOlarak `sayfaToplayici().tamla()` çıktısı (çağıran `players` kayıtlarını zaten okuduysa tekrar okunmaz)
 */
export function kanitKaynaklariKur(depo, tamSayfaOlarak = null) {
  const ligSezon = new Map(); // `${lig}|${yil}` → { bas, bit } (gün no)
  for (const kay of depo.hamHepsi('leagues')) {
    for (const x of kay.response ?? []) {
      for (const s of x.seasons ?? []) {
        const bas = gunNo(s.start);
        const bit = gunNo(s.end);
        if (x.league?.id && s.year && bas !== null && bit !== null) ligSezon.set(`${x.league.id}|${s.year}`, { bas, bit });
      }
    }
  }
  const transfer = new Map(); // oyuncu → [{ gun, giren, cikan }] (tekil, sıralı)
  for (const kay of depo.hamHepsi('transfers')) {
    for (const x of kay.response ?? []) {
      const id = x.player?.id;
      if (!id) continue;
      const l = transfer.get(id) ?? [];
      for (const t of x.transfers ?? []) {
        const gun = gunNo(t.date);
        if (gun === null) continue;
        l.push({ gun, giren: t.teams?.in?.id ?? null, cikan: t.teams?.out?.id ?? null });
      }
      transfer.set(id, l);
    }
  }
  for (const [id, l] of transfer) {
    const gor = new Set();
    const t = l.filter((e) => { const k = `${e.gun}|${e.giren}|${e.cikan}`; if (gor.has(k)) return false; gor.add(k); return true; });
    t.sort((a, b) => a.gun - b.gun || (a.giren ?? 0) - (b.giren ?? 0) || (a.cikan ?? 0) - (b.cikan ?? 0));
    transfer.set(id, t);
  }
  const kadro = new Map(); // takım → [{ gun, oyuncular:Set }]
  for (const kay of depo.hamHepsi('players/squads')) {
    const gun = gunNo(kay.alindi ?? '');
    for (const e of kay.response ?? []) {
      if (!e.team?.id) continue;
      const l = kadro.get(e.team.id) ?? [];
      l.push({ gun, oyuncular: new Set((e.players ?? []).map((p) => p.id)) });
      kadro.set(e.team.id, l);
    }
  }
  const tamSayfa = tamSayfaOlarak ?? sayfaTopla(depo.hamHepsi('players')).tamla();
  const ligTakim = new Map(); // `${lig}|${sezon}` → Set(takım)
  for (const kay of depo.hamHepsi('teams')) {
    const p = kay.istek?.params ?? {};
    if (p.league === undefined || p.league === null || p.season === undefined || p.season === null) continue;
    const a = `${p.league}|${p.season}`;
    const k = ligTakim.get(a) ?? new Set();
    for (const x of kay.response ?? []) if (x.team?.id) k.add(x.team.id);
    ligTakim.set(a, k);
  }
  return { ligSezon, transfer, kadro, tamSayfa, ligTakim };
}

/** Bir takımın oyuncuyla sezon aralığındaki kalış oranı (0..1) transfer kayıtlarından; kayıt yoksa null. */
export function transferKalisOrani(kayitlar, takim, pencere) {
  if (!kayitlar || kayitlar.length === 0 || !pencere) return null;
  const aralik = [];
  aralik.push({ takim: kayitlar[0].cikan, bas: -SONSUZ, bit: kayitlar[0].gun });
  for (let i = 0; i < kayitlar.length; i++) aralik.push({ takim: kayitlar[i].giren, bas: kayitlar[i].gun, bit: i + 1 < kayitlar.length ? kayitlar[i + 1].gun : SONSUZ });
  const uzun = Math.max(1, pencere.bit - pencere.bas + 1);
  let toplam = 0;
  for (const a of aralik) {
    if (a.takim !== takim) continue;
    const bas = Math.max(a.bas, pencere.bas);
    const bit = Math.min(a.bit - 1, pencere.bit); // çıkış günü başka takımın ilk günü
    if (bit >= bas) toplam += bit - bas + 1;
  }
  return Math.min(1, toplam / uzun);
}

/**
 * Bir şüpheli grup için kanıtları değerlendirir.
 * @param {object} g { oyuncu, sezon, lig, adaylar:number[] (takım kimlikleri), komsuTakimlar:Set<number> (önceki+sonraki sezon takımları) }
 * @param {object} kaynak kanitKaynaklariKur çıktısı
 * @returns {{karar:'secildi'|'belirsiz', takim:number|null, neden:string, kanit:{tur:string, sonuc:string}[]}}
 */
export function kulupKanitiDegerlendir(g, kaynak) {
  const adaylar = [...new Set(g.adaylar)].sort((a, b) => a - b);
  const destek = new Set();
  const red = new Set();
  const kanit = [];
  const not = (tur, sonuc) => kanit.push({ tur, sonuc });
  const pencere = kaynak.ligSezon.get(`${g.lig}|${g.sezon}`) ?? null;

  // (a) kadro
  {
    const uye = [];
    const degil = [];
    for (const t of adaylar) {
      // anlık kadro, sezon aralığındaysa
      for (const k of kaynak.kadro.get(t) ?? []) {
        if (pencere && k.gun !== null && k.gun >= pencere.bas && k.gun <= pencere.bit) { (k.oyuncular.has(g.oyuncu) ? uye : degil).push(t); break; }
      }
      const sayfa = kaynak.tamSayfa.get(`${t}|${g.sezon}`);
      if (sayfa && !sayfa.has(g.oyuncu) && !uye.includes(t) && !degil.includes(t)) degil.push(t);
    }
    const uyeT = [...new Set(uye)];
    if (uyeT.length === 1) { destek.add(uyeT[0]); not('kadro', `destek ${uyeT[0]}`); }
    for (const t of new Set(degil)) { if (!uyeT.includes(t)) { red.add(t); not('kadro', `elendi ${t}`); } }
    if (uyeT.length === 0 && degil.length === 0) not('kadro', 'bilgi yok');
    if (uyeT.length > 1) not('kadro', 'birden çok aday kadroda: ayırt etmez');
  }
  // (b) transfer
  {
    const kay = kaynak.transfer.get(g.oyuncu);
    const oran = new Map();
    if (kay && kay.length && pencere) for (const t of adaylar) oran.set(t, transferKalisOrani(kay, t, pencere));
    if (oran.size === 0) not('transfer', kay && kay.length ? 'sezon tarihi yok' : 'bilgi yok');
    else {
      const sirali = [...oran.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      const [enT, enO] = sirali[0];
      const digerler = sirali.slice(1);
      if (enO >= 0.5 && digerler.every(([, o]) => o <= 0.2)) {
        destek.add(enT); not('transfer', `destek ${enT} (kalış %${Math.round(enO * 100)})`);
        for (const [t] of digerler) { red.add(t); not('transfer', `elendi ${t}`); }
      } else not('transfer', 'sezonun yarısını tek takım geçirmedi ya da gerçek sezon içi geçiş: ayırt etmez');
    }
  }
  // (c) süreklilik
  {
    const komsu = g.komsuTakimlar ?? new Set();
    const var1 = adaylar.filter((t) => komsu.has(t));
    if (komsu.size === 0) not('süreklilik', 'bilgi yok (komşu sezon satırı yok)');
    else if (var1.length === 1) { destek.add(var1[0]); not('süreklilik', `destek ${var1[0]}`); } else not('süreklilik', var1.length === 0 ? 'adaylar komşu sezonlarda yok: ayırt etmez' : 'birden çok aday komşu sezonlarda: ayırt etmez');
  }
  // (d) takım-lig üyeliği
  {
    const liste = kaynak.ligTakim.get(`${g.lig}|${g.sezon}`);
    if (!liste) not('takım-lig', 'bilgi yok (takım listesi inmemiş)');
    else {
      const uye = adaylar.filter((t) => liste.has(t));
      for (const t of adaylar) if (!liste.has(t)) { red.add(t); not('takım-lig', `elendi ${t}: o lig-sezonda takım listesinde yok`); }
      if (uye.length === 1 && adaylar.length > 1) { destek.add(uye[0]); not('takım-lig', `destek ${uye[0]}`); }
      else if (uye.length > 1) not('takım-lig', 'birden çok aday listede: ayırt etmez');
    }
  }
  // Karar
  const cakisan = [...destek].filter((t) => red.has(t));
  if (cakisan.length > 0) return { karar: 'belirsiz', takim: null, neden: 'celisen-kanit', kanit };
  if (destek.size >= 2) return { karar: 'belirsiz', takim: null, neden: 'celisen-kanit', kanit };
  if (destek.size === 1) return { karar: 'secildi', takim: [...destek][0], neden: 'kanit-destekledi', kanit };
  const kalan = adaylar.filter((t) => !red.has(t));
  if (kalan.length === 1 && red.size > 0) return { karar: 'secildi', takim: kalan[0], neden: 'diger-adaylar-elendi', kanit };
  return { karar: 'belirsiz', takim: null, neden: kalan.length === 0 && red.size > 0 ? 'celisen-kanit' : 'kanit-yok', kanit };
}
