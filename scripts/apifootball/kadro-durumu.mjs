// Üç veri grubunu AYRI tutar (sorgusuz; yalnız diskteki ham veri):
//   (1) oyunun BAŞLANGIÇ kadrosu (1 Temmuz 2026, oyun paketi): oyuncunun pakette o kulüpte olması;
//   (2) API'nin GÜNCEL kadrosu (`players/squads`, ALINDIĞI tarihteki anlık kadro): oyuncunun bugün o takımda görünmesi;
//   (3) GEÇMİŞ sezon performansı (`players?team=&season=` satırları): hangi takım/sezonlarda oynadığı.
// Geçmiş satırlar oyuncunun nerede oynadığının kanıtıdır; oyuncuyu HİÇBİR ZAMAN güncel kadro üyesi yapmaz (ayrılmış oyuncunun eski kulübünde satırı olması kadro değildir).
// Türetilen durum (transfer kayıtlarının tarihleri 1 Temmuz 2026 başlangıcına göre): kadroda | kiraliktan-donen | kiralik-giden | ayrilmis | sozlesmesi-bitmis | serbest | belirsiz.
// Kural özeti (T = oyunun kulübünün API takımı, S = T'nin en yeni kadro kaydı, B = başlangıç günü):
//   S var ve oyuncu S'de: T'ye son giriş "Back from loan" ve tarihi ≥ B ise kiraliktan-donen; değilse kadroda.
//   S var (ya da yok) ve oyuncu S'de değil: B'den SONRA T'den son çıkış → "Loan" kiralik-giden; hedef takımsız + sezon sonu penceresinde (B'den en çok 45 gün önce/sonra) sozlesmesi-bitmis;
//     hedef takımsız başka zaman serbest; hedefli kalıcı transfer ayrilmis. B'den ÖNCE çıkmışsa ayrilmis + "baslangicta-zaten-ayrilmis" uyarısı (paketin başlangıç kadrosuyla çelişir).
//   T'den son çıkış "Back from loan" ise (oyuncu T'nin kendi oyuncusu değil, kiralığı bitip sahibine döner) kalıcı ayrılış SANILMAZ: durum kiralik-bitti.
//   Kanıt yoksa belirsiz (başka kadroda görünmesi tek başına kiralık/kalıcı ayrımını yapmaz).

const gunNo = (tarih) => {
  const t = Date.parse(`${String(tarih ?? '').slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? Math.floor(t / 86400000) : null;
};
const KIRALIK = /loan/i;
const KIRALIKTAN_DONUS = /back\s*from\s*loan|loan\s*return/i;
export const DURUMLAR = ['kadroda', 'kiraliktan-donen', 'kiralik-giden', 'kiralik-bitti', 'ayrilmis', 'sozlesmesi-bitmis', 'serbest', 'belirsiz'];
const SEZON_SONU_PENCERE_GUN = 45;

/** Takım başına EN YENİ kadro kaydı ve oyuncu başına tarihli transferler. */
export function kadroKaynaklariKur(depo) {
  const kadro = new Map(); // takım → { alindi, oyuncular:Set }
  for (const kay of depo.hamHepsi('players/squads')) {
    for (const e of kay.response ?? []) {
      if (!e.team?.id) continue;
      const eski = kadro.get(e.team.id);
      const yeni = String(kay.alindi ?? '');
      if (eski && String(eski.alindi) > yeni) continue;
      kadro.set(e.team.id, { alindi: kay.alindi ?? null, oyuncular: new Set((e.players ?? []).map((p) => p.id)) });
    }
  }
  const transfer = new Map(); // oyuncu → [{ tarih, gun, tur, giren, cikan, alindi, girenAd, cikanAd }] (tarihe göre); alindi = ham kaydın diske alındığı an (kanıt satırı için)
  const oyuncuAdlari = new Map(); // apiId → transfer kaydındaki ad (YALNIZ yerel çıktı için)
  for (const kay of depo.hamHepsi('transfers')) {
    for (const x of kay.response ?? []) {
      const id = x.player?.id;
      if (!id) continue;
      if (x.player?.name && !oyuncuAdlari.has(id)) oyuncuAdlari.set(id, String(x.player.name));
      const l = transfer.get(id) ?? [];
      for (const t of x.transfers ?? []) {
        const gun = gunNo(t.date);
        if (gun === null) continue;
        const k = `${gun}|${t.teams?.in?.id ?? ''}|${t.teams?.out?.id ?? ''}|${t.type ?? ''}`;
        const eski = l.find((q) => q.k === k);
        if (eski) { eski.adet += 1; if (String(kay.alindi ?? '') > String(eski.alindi ?? '')) eski.alindi = kay.alindi ?? null; continue; }
        l.push({ k, tarih: String(t.date).slice(0, 10), gun, tur: t.type ?? null, giren: t.teams?.in?.id ?? null, cikan: t.teams?.out?.id ?? null, alindi: kay.alindi ?? null, girenAd: t.teams?.in?.name ?? null, cikanAd: t.teams?.out?.name ?? null, adet: 1, ucret: ucretEuro(t.type) });
      }
      l.sort((a, b) => a.gun - b.gun || String(a.k).localeCompare(String(b.k)));
      transfer.set(id, l);
    }
  }
  // Yakın tarihli ikizler (aynı oyuncu + giren + çıkan + tür, ≤ MUKERRER_GUN gün farkla) tek işleme indirilir; her grup `mukerrer` listesinde görünür.
  const mukerrer = [];
  for (const [id, l] of transfer) {
    const r = yakinIkizleriBirlestir(l);
    if (r.gruplar.length === 0) continue;
    transfer.set(id, r.liste);
    for (const g of r.gruplar) mukerrer.push({ oyuncu: id, ...g });
  }
  mukerrer.sort((a, b) => a.oyuncu - b.oyuncu || a.secilenGun - b.secilenGun);
  return { kadro, transfer, oyuncuAdlari, mukerrer };
}

/** API `type` metninden avro bedel (ör. "€ 25M", "€ 800K", "€ 1.5M"); parse edilemiyorsa null (bedel tahmin edilir, uydurulmaz). */
export function ucretEuro(tur) {
  const m = /^\s*€\s*([0-9]+(?:[.,][0-9]+)?)\s*([MmKk])?\s*$/.exec(String(tur ?? ''));
  if (!m) return null;
  const sayi = Number(m[1].replace(',', '.'));
  const carpan = /m/i.test(m[2] ?? '') ? 1_000_000 : /k/i.test(m[2] ?? '') ? 1_000 : 1;
  const v = Math.round(sayi * carpan);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** İki transfer kaydı aynı işlem sayılabilecek en çok gün farkı (grubun ilk ve son kaydı arası). */
export const MUKERRER_GUN = 2;

/**
 * Bir oyuncunun (tarihe göre sıralı, birebir tekilleştirilmiş) transfer listesinde yakın tarihli ikizleri birleştirir.
 * Kural: aynı (giren, çıkan, tür) çifti ve grubun ilk–son kaydı arası ≤ MUKERRER_GUN gün (zincirleme kayma yok: grup ilk kayda göre kurulur).
 * Birleşmez: tür/yön/takım farklıysa; grubun tarih aralığına (uçlar dahil) başka bir çift/tür işlemi giriyorsa (gidiş-dönüş-gidiş); fark > MUKERRER_GUN ise.
 * Seçilen tarih: ham kayıtlarda en çok tekrar eden tarih (`cogunluk`); eşitlikte en erken (`en-erken`). Alınma anı grubun en yenisidir.
 * @returns {{ liste: object[], gruplar: object[] }}
 */
export function yakinIkizleriBirlestir(liste) {
  const ayrik = (t) => `${t.giren ?? ''}|${t.cikan ?? ''}|${t.tur ?? ''}`;
  const atilan = new Set();
  const gruplar = [];
  const yerineKonan = new Map();
  for (const ilk of liste) {
    if (atilan.has(ilk)) continue;
    const ayni = liste.filter((q) => !atilan.has(q) && ayrik(q) === ayrik(ilk) && q.gun >= ilk.gun && q.gun - ilk.gun <= MUKERRER_GUN);
    if (ayni.length < 2) continue;
    const alt = ayni[0].gun;
    const ust = ayni[ayni.length - 1].gun;
    if (liste.some((q) => ayrik(q) !== ayrik(ilk) && q.gun >= alt && q.gun <= ust)) continue;
    let secilen = ayni[0];
    for (const q of ayni) if (q.adet > secilen.adet) secilen = q;
    const esit = ayni.filter((q) => q.adet === secilen.adet).length > 1;
    const alindi = ayni.map((q) => q.alindi ?? '').sort().at(-1) || null;
    const birlesmis = { ...secilen, adet: ayni.reduce((s, q) => s + q.adet, 0), alindi, birlesen: ayni.length };
    for (const q of ayni) atilan.add(q);
    yerineKonan.set(ayni[0], birlesmis);
    gruplar.push({
      giren: ilk.giren, cikan: ilk.cikan, tur: ilk.tur, kayit: ayni.length, ham: birlesmis.adet, secilen: secilen.tarih, secilenGun: secilen.gun,
      atilan: ayni.filter((q) => q !== secilen).map((q) => q.tarih), neden: esit ? 'en-erken' : 'cogunluk',
    });
  }
  if (gruplar.length === 0) return { liste, gruplar };
  const cikti = [];
  for (const q of liste) {
    if (yerineKonan.has(q)) cikti.push(yerineKonan.get(q));
    else if (!atilan.has(q)) cikti.push(q);
  }
  cikti.sort((a, b) => a.gun - b.gun || String(a.k).localeCompare(String(b.k)));
  return { liste: cikti, gruplar };
}

/**
 * Bir eşleşmiş oyuncunun üç ayrı gerçeği + türetilmiş durum.
 * @param {{apiId:number, takimId:number|null, kayitlar:{takimId:number|null,sezon:number,ligId?:number}[], baslangic:string, paketBaslangicDurum?:any}} g
 * @param {{kadro:Map, transfer:Map}} kaynak
 */
export function oyuncuKadroDurumu(g, kaynak) {
  const B = gunNo(g.baslangic);
  const T = g.takimId ?? null;
  const S = T !== null ? kaynak.kadro.get(T) ?? null : null;
  const L = kaynak.transfer.get(g.apiId) ?? [];
  const gecmis = new Map();
  for (const k of g.kayitlar ?? []) {
    if (k.takimId === null || k.takimId === undefined) continue;
    const s = gecmis.get(k.takimId) ?? new Set();
    s.add(k.sezon);
    gecmis.set(k.takimId, s);
  }
  const gecmisListe = [...gecmis.entries()].sort((a, b) => a[0] - b[0]).map(([takimId, s]) => ({ takimId, sezonlar: [...s].sort((a, b) => b - a), oyunKulubu: takimId === T }));
  const apiGuncel = S ? S.oyuncular.has(g.apiId) : null;
  const digerKadrolar = [];
  for (const [t, k] of kaynak.kadro) if (t !== T && k.oyuncular.has(g.apiId)) digerKadrolar.push(t);
  digerKadrolar.sort((a, b) => a - b);
  const uyarilar = [];
  const gir = T === null ? [] : L.filter((t) => t.giren === T);
  const cik = T === null ? [] : L.filter((t) => t.cikan === T);
  const sonGir = gir.at(-1) ?? null;
  const sonCik = cik.at(-1) ?? null;
  let durum = 'belirsiz';
  let gerekce = T === null ? 'oyun-kulubunun-api-takimi-yok' : S === null ? 'guncel-kadro-kaydi-yok' : 'kanit-yok';
  const sonrasi = (t) => B !== null && t.gun >= B;
  if (sonGir && B !== null && sonGir.gun > B) uyarilar.push(`baslangictan-sonra-kulube-gelmis (${sonGir.tarih}, ${sonGir.tur ?? '?'}): paketin başlangıç kadrosunda olması tarih çelişkisi olabilir`);
  if (apiGuncel === true) {
    if (sonGir && KIRALIKTAN_DONUS.test(String(sonGir.tur ?? '')) && sonrasi(sonGir)) { durum = 'kiraliktan-donen'; gerekce = `kiralıktan dönüş kaydı ${sonGir.tarih}`; }
    else { durum = 'kadroda'; gerekce = 'guncel-kadro-kaydinda'; }
  } else if (T !== null && (apiGuncel === false || S === null)) {
    if (sonCik && sonrasi(sonCik)) {
      if (KIRALIKTAN_DONUS.test(String(sonCik.tur ?? ''))) { durum = 'kiralik-bitti'; gerekce = `kiralık bitişi (sahibine dönüş) ${sonCik.tarih}`; }
      else if (KIRALIK.test(String(sonCik.tur ?? '')) && !KIRALIKTAN_DONUS.test(String(sonCik.tur ?? ''))) { durum = 'kiralik-giden'; gerekce = `kiralık çıkış ${sonCik.tarih}`; }
      else if (sonCik.giren === null) {
        const sezonSonu = B !== null && Math.abs(sonCik.gun - B) <= SEZON_SONU_PENCERE_GUN;
        durum = sezonSonu ? 'sozlesmesi-bitmis' : 'serbest';
        gerekce = `hedef takımsız çıkış ${sonCik.tarih}${sezonSonu ? ' (sezon sonu penceresi)' : ''}`;
      } else { durum = 'ayrilmis'; gerekce = `kalıcı transfer ${sonCik.tarih}`; }
    } else if (sonCik) {
      durum = 'ayrilmis'; gerekce = `başlangıçtan önce çıkış ${sonCik.tarih}`;
      uyarilar.push('baslangicta-zaten-ayrilmis: paketin başlangıç kadrosuyla çelişir');
    } else if (S === null) gerekce = 'guncel-kadro-kaydi-yok';
    else gerekce = digerKadrolar.length ? `kadroda-degil, baska-kadroda-gorunuyor, transfer-kaydi-yok (kiralık/kalıcı ayrımı yapılamaz)` : 'kadroda-degil-transfer-kaydi-yok';
  }
  return {
    paketBaslangic: true, paketBaslangicDurum: g.paketBaslangicDurum ?? null, apiGuncelKadro: apiGuncel, apiKadroAlindi: S?.alindi ?? null,
    digerGuncelKadrolar: digerKadrolar, gecmisSatirlar: gecmisListe, durum, gerekce, uyarilar,
    transferler: [...cik, ...gir].sort((a, b) => a.gun - b.gun).map(({ tarih, tur, giren, cikan }) => ({ tarih, tur, giren, cikan })),
  };
}

/**
 * Bir kulübün (API takımı T) üç grubu birbirinden ayırır: paketin başlangıç kadrosu (eşleşen API kimlikleri), API güncel kadrosu, geçmiş sezon satırları.
 * @param {number} T
 * @param {Set<number>} paketApiKimlikleri paketin başlangıç kadrosundaki oyuncuların API kimlikleri (eşleşenler)
 * @param {Map<number, Set<number>>} gecmisTakimlar oyuncu → geçmiş sezon satırı olan takımlar (`players` satırları)
 */
export function kulupKadroFarki(T, paketApiKimlikleri, gecmisTakimlar, kaynak) {
  const S = kaynak.kadro.get(T) ?? null;
  const guncelPaketYok = [];
  const paketGuncelYok = [];
  const gecmisOyuncular = [];
  if (S) {
    for (const id of [...S.oyuncular].sort((a, b) => a - b)) if (!paketApiKimlikleri.has(id)) guncelPaketYok.push({ apiId: id, gecmisSatiri: gecmisTakimlar.get(id)?.has(T) === true });
    for (const id of [...paketApiKimlikleri].sort((a, b) => a - b)) if (!S.oyuncular.has(id)) paketGuncelYok.push({ apiId: id });
  }
  for (const [id, takimlar] of [...gecmisTakimlar.entries()].sort((a, b) => a[0] - b[0])) {
    if (!takimlar.has(T)) continue;
    if (paketApiKimlikleri.has(id) || S?.oyuncular.has(id)) continue; // ne başlangıç kadrosunda ne güncel kadroda: yalnız geçmiş sezon oyuncusu
    gecmisOyuncular.push({ apiId: id });
  }
  return { kadroKaydi: S !== null, kadroAlindi: S?.alindi ?? null, guncelKadrodaPaketteYok: guncelPaketYok, paketteGuncelKadrodaYok: paketGuncelYok, yalnizGecmisSezonOyuncusu: gecmisOyuncular };
}
