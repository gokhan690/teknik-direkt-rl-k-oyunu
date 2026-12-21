// Adım 2a: viki metninden "oyun tarzı" bölümlerini düz metne çevirir (önceki Python çıkarıcısının birebir karşılığı).
// Saf işlevler: ağ ve dosya yok.

export const BASLIK = {
  en: /style of play|playing style|player profile|^profile$|^style$|style and reception|^playing profile/i,
  it: /caratteristiche tecniche|^caratteristiche|stile di gioco/i,
  es: /estilo de juego|^caracter[ií]sticas|perfil (?:de jugador|t[ée]cnico|deportivo)|^perfil$|^estilo/i,
  de: /spielweise|spielstil|spielerprofil|^spielerisches/i,
  fr: /style de jeu|^profil|^style$|caract[ée]ristiques/i,
  pt: /estilo de jogo|^caracter[ií]sticas|^perfil|estilo de jogo/i,
  nl: /speelstijl|spelersprofiel|^profiel|^spelstijl/i,
  tr: /oyun (?:tarz|stil)|oynama (?:tarz|stil)|oyuncu profili|^stil/i,
};
const BAS = /^(={2,6})\s*(.*?)\s*\1\s*$/gm;
/** Bir bölümün düz metin üst sınırı (karakter); aşılırsa " …" eklenir. */
export const METIN_SINIRI = 2500;

function sablonlariAt(s) {
  let out = '';
  let derin = 0;
  for (let i = 0; i < s.length; ) {
    if (s.startsWith('{{', i)) { derin++; i += 2; continue; }
    if (derin && s.startsWith('}}', i)) { derin--; i += 2; continue; }
    if (!derin) out += s[i];
    i++;
  }
  return out;
}

function tablolariAt(s) {
  const out = [];
  let derin = 0;
  for (const satir of s.split('\n')) {
    const t = satir.replace(/^\s+/, '');
    if (t.startsWith('{|')) { derin++; continue; }
    if (derin && t.startsWith('|}')) { derin--; continue; }
    if (!derin) out.push(satir);
  }
  return out.join('\n');
}

const DOSYA_ON = 'File|Image|Datei|Bild|Fichier|Immagine|Archivo|Imagen|Ficheiro|Arquivo|Bestand|Dosya|Resim|Category|Kategorie|Categoria|Categoría|Catégorie|Kategori|Categorie';

export function duzMetin(girdi) {
  let s = girdi;
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<ref[^>/]*\/>/g, '');
  s = s.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
  s = sablonlariAt(s);
  s = tablolariAt(s);
  s = s.replace(new RegExp(`\\[\\[(?:${DOSYA_ON}):[^\\[\\]]*(?:\\[\\[[^\\]]*\\]\\][^\\[\\]]*)*\\]\\]`, 'gi'), '');
  s = s.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2');
  s = s.replace(/\[\[([^\]]*)\]\]/g, '$1');
  s = s.replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1');
  s = s.replace(/\[https?:\/\/\S+\]/g, '');
  s = s.replace(/'{2,}/g, '');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replaceAll('&nbsp;', ' ');
  s = s.replace(/^[*#:;]+\s*/gm, '');
  s = s.replace(/[ \t]+/g, ' ');
  s = s.replace(/\n\s*\n+/g, '\n');
  return s.trim();
}

/** Eşleşen başlıkların (alt başlıklarıyla) düz metinleri: [{baslik, metin}]. */
export function bolumler(dil, viki) {
  const bs = [...viki.matchAll(BAS)].map((m) => ({ bas: m.index, son: m.index + m[0].length, seviye: m[1].length, baslik: duzMetin(m[2]) }));
  const re = BASLIK[dil];
  const sonuc = [];
  for (let i = 0; i < bs.length; ) {
    const b = bs[i];
    if (re.test(b.baslik.trim())) {
      let j = i + 1;
      while (j < bs.length && bs[j].seviye > b.seviye) j++;
      const bitis = j < bs.length ? bs[j].bas : viki.length;
      let govde = viki.slice(b.son, bitis);
      govde = govde.replace(BAS, (_, __, ad) => `\n[${duzMetin(ad)}]\n`);
      const metin = duzMetin(govde);
      if (metin) sonuc.push({ baslik: b.baslik, metin });
      i = j;
    } else i++;
  }
  return sonuc;
}

/** Kaynak girdisi: kırpılmış metin ("…" işaretiyle), kaynak satırı biçimi (dil, sürüm, başlık, metin). */
export function kaynakSatirlari(dil, sayfa) {
  if (!sayfa || sayfa.missing || !sayfa.wikitext) return [];
  return bolumler(dil, sayfa.wikitext).map(({ baslik, metin }) => ({
    lang: dil,
    revid: sayfa.revid,
    ts: sayfa.timestamp ?? null,
    heading: baslik,
    chars: metin.length,
    text: metin.length > METIN_SINIRI ? `${metin.slice(0, METIN_SINIRI)} …` : metin,
  }));
}

/** Bilgi kutusundan yalnız mevki/boy/ayak (eşleştirmede destekleyici bilgi). */
const IB = {
  position: /^\s*\|\s*(?:position|ruolo|posición|posicion|posição|positie|mevki|pozisyon)\s*=\s*(.+)$/im,
  height: /^\s*\|\s*(?:height|altezza|altura|größe|taille|lengte|boy)\s*=\s*(.+)$/im,
  foot: /^\s*\|\s*(?:foot|piede|pie|fuß|pied|pé|voet|ayak|pierna)\s*=\s*(.+)$/im,
};
export function bilgiKutusu(viki) {
  const bas = viki.slice(0, 15000);
  const out = {};
  for (const [k, re] of Object.entries(IB)) {
    const m = re.exec(bas);
    if (m) {
      const v = duzMetin(m[1]).slice(0, 80);
      if (v) out[k] = v;
    }
  }
  return out;
}
