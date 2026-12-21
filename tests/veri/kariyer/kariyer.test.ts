/**
 * Ansiklopedi kariyer tablosu ayrıştırıcısı (V4.1 V1b, `scripts/career-table.mjs`). Bütün metinler bu dosyada yazılmış
 * SENTETİK vikimetindir: kulüp, lig ve kişi adları uydurmadır; sayılar uydurmadır.
 */
import { describe, expect, it } from 'vitest';
import {
  careerFromWikitext, cellNumber, clubKey, plainText, seasonStart, type CareerResult, type CareerSeason,
} from '../../../scripts/career-table.mjs';

/** Standart düzen: iki satırlı başlık, kulüp rowspan'i, kulüp toplamı, kiralık blok, kariyer toplamı, dipnotlar. */
function standard(over: { career?: string; clubTotal?: string; row2?: string } = {}): string {
  return `
==Kariyer istatistikleri==
===Kulüp===
{| class="wikitable" style="text-align:center"
|+ Appearances and goals by club, season and competition
!rowspan="2"|Club
!rowspan="2"|Season
!colspan="3"|League
!colspan="2"|[[Örnek Kupası|National cup]]
!colspan="2"|[[Örnek Lig Kupası|League cup]]
!colspan="2"|Europe
!colspan="2"|Other
!colspan="2"|Total
|-
!Division!!Apps!!Goals!!Apps!!Goals!!Apps!!Goals!!Apps!!Goals!!Apps!!Goals!!Apps!!Goals
|-
|rowspan="3"|[[Örnekspor]]
|[[2022–23 Örnekspor sezonu|2022–23]]<ref name=a>{{kaynak|1}}</ref>
|[[Örnek Ligi]]
|30||4||2||1||1||0||colspan="2"|—||0||0||33||5
|-
|[[2023–24 Örnekspor sezonu|2023–24]]
|Örnek Ligi
|${over.row2 ?? '28||6||1||0||2{{efn|Dipnot}}||1||6||2||1||0||38||9'}
|-
!colspan="2"|Total
!${over.clubTotal ?? '58!!10!!3!!1!!3!!1!!6!!2!!1!!0!!71!!14'}
|-
|rowspan="2"|[[Deneme FK]] (loan)
|2024–25
|[[Deneme Ligi]]
|15||2||0||0||0||0||colspan="2"|—||colspan="2"|—||15||2
|-
!colspan="2"|Total
!15!!2!!0!!0!!0!!0!!colspan="2"|—!!colspan="2"|—!!15!!2
|-
|[[Örnekspor]]
|2025–26
|Örnek Ligi
|''{{0}}9''||1||1||0||0||0||2||0||0||0||12||1
|-
!colspan="3"|Career total
!${over.career ?? '82!!13!!4!!1!!3!!1!!8!!2!!1!!0!!98!!17'}
|}

===Milli takım===
{| class="wikitable" style="text-align:center"
|+ Appearances and goals by national team and year
!National team!!Year!!Apps!!Goals
|-
|rowspan="2"|[[Örnekistan milli futbol takımı|Örnekistan]]
|2024||3||0
|-
|2025||5||1
|-
!colspan="2"|Total||8||1
|}
`;
}

const ok = (r: CareerResult): Extract<CareerResult, { ok: true }> => {
  if (!r.ok) throw new Error(`tablo bırakıldı: ${r.reason}`);
  return r;
};
const bySeason = (seasons: CareerSeason[], season: number): CareerSeason[] => seasons.filter((s) => s.season === season);

describe('kariyer tablosu — hücre ve sezon okuma', () => {
  it('sezon metni başlangıç yılına çevrilir; tutarsız aralık reddedilir', () => {
    expect(seasonStart('[[2023–24 X sezonu|2023–24]]')).toBe(2023);
    expect(seasonStart('2023-2024')).toBe(2023);
    expect(seasonStart('1999–00')).toBe(1999);
    expect(seasonStart('2024')).toBe(2024);
    expect(seasonStart('2023–25')).toBeNull();
    expect(seasonStart('Total')).toBeNull();
    // Yarım sezonlar: devre arasından sonra gelinen dönem önceki sezona aittir.
    expect(seasonStart('gen.-giu. 2026')).toBe(2025);
    expect(seasonStart('2025-gen. 2026')).toBe(2025);
    expect(seasonStart('ago. 2024')).toBe(2024);
  });

  it('sayı hücresi: dipnot, şablon ve biçim atılır; "—" 0, "?" okunamaz; "1+1" toplanır', () => {
    expect(cellNumber("''{{0}}9''")).toEqual({ n: 9, kind: 'num' });
    expect(cellNumber('2{{efn|Dipnot}}<ref>x</ref>')).toEqual({ n: 2, kind: 'num' });
    expect(cellNumber('—')).toEqual({ n: 0, kind: 'dash' });
    expect(cellNumber('')).toEqual({ n: 0, kind: 'dash' });
    expect(cellNumber('?')).toEqual({ n: 0, kind: 'unknown' });
    expect(cellNumber('6+2')).toEqual({ n: 8, kind: 'num' });
    expect(plainText('[[Örnek Ligi|ÖL]] <ref name=a/>')).toBe('ÖL');
    expect(clubKey('Deneme FK (loan)')).toBe(clubKey('→ Deneme FK'));
  });
});

describe('kariyer tablosu — ayrıştırma ve doğrulama', () => {
  it('standart tablo: sezon × kulüp × yarışma; toplamlar tutar (güven 3); milli takım tablosu alınmaz', () => {
    const r = ok(careerFromWikitext(standard()));
    expect(r.conf).toBe(3);
    expect(r.checks).toEqual({ career: true, clubTotals: 2, rows: 4 });
    expect(r.seasons.map((s) => s.season)).toEqual([2022, 2023, 2024, 2025]);
    const s23 = bySeason(r.seasons, 2023)[0]!;
    expect(s23.club).toBe('Örnekspor');
    expect(s23.division).toBe('Örnek Ligi');
    expect(s23.comps.league).toEqual({ apps: 28, goals: 6, played: true });
    expect(s23.comps.cup).toEqual({ apps: 1, goals: 0, played: true });
    expect(s23.comps.leaguecup).toEqual({ apps: 2, goals: 1, played: true });
    expect(s23.comps.continental).toEqual({ apps: 6, goals: 2, played: true });
    expect(s23.comps.total).toEqual({ apps: 38, goals: 9, played: true });
    // "—" oynanmadı: sayı 0, `played` yanlış.
    expect(bySeason(r.seasons, 2024)[0]!.comps.continental).toEqual({ apps: 0, goals: 0, played: false });
    // Kiralık kulüp ayrı kulüp numarası alır; aynı kulübe dönüş yeni bloktur.
    expect(r.seasons.map((s) => s.clubId)).toEqual([0, 0, 1, 2]);
    expect(bySeason(r.seasons, 2022)[0]!.divisionLink).toBe('Örnek Ligi');
    expect(r.seasons.every((s) => s.comps.league!.apps < 40)).toBe(true);
  });

  it('kariyer toplamı tutmayan tablo bırakılır (tahmin edilmez)', () => {
    const r = careerFromWikitext(standard({ career: '82!!14!!4!!1!!3!!1!!8!!2!!1!!0!!98!!18' }));
    expect(r).toMatchObject({ ok: false, reason: 'careerMismatch' });
  });

  it('kulüp toplamı tutmayan tablo bırakılır', () => {
    const r = careerFromWikitext(standard({ clubTotal: '57!!10!!3!!1!!3!!1!!6!!2!!1!!0!!70!!14' }));
    expect(r).toMatchObject({ ok: false, reason: 'clubMismatch' });
  });

  it('satır toplamı yarışmaların toplamına eşit değilse tablo bırakılır', () => {
    const r = careerFromWikitext(standard({ row2: '28||6||1||0||2||1||6||2||1||0||39||9' }));
    expect(r).toMatchObject({ ok: false, reason: 'rowMismatch' });
  });

  it('okunamayan hücre ("?") toplamı doğrulanamaz kılar', () => {
    const r = careerFromWikitext(standard({ row2: '?||6||1||0||2||1||6||2||1||0||38||9' }));
    expect(r).toMatchObject({ ok: false, reason: 'unknownCell' });
  });

  it('yalnız milli takım tablosu olan madde: tablo yok', () => {
    const text = standard().slice(standard().indexOf('===Milli takım==='));
    expect(careerFromWikitext(text)).toEqual({ ok: false, reason: 'noTable' });
  });

  it('toplam satırı olmayan tablo kabul edilir ama doğrulanamadı (güven 1)', () => {
    const text = `
{| class="wikitable"
!rowspan="2"|Club!!rowspan="2"|Season!!colspan="3"|League
|-
!Division!!Apps!!Goals
|-
|Örnekspor||2024–25||[[Örnek Ligi]]||20||3
|-
|Örnekspor||2025–26||[[Örnek Ligi]]||22||5
|}`;
    const r = ok(careerFromWikitext(text));
    expect(r.conf).toBe(1);
    expect(r.seasons.map((s) => [s.season, s.comps.league!.apps, s.comps.league!.goals])).toEqual([[2024, 20, 3], [2025, 22, 5]]);
  });

  it('sezon önce gelen düzen: yarım sezon, "a+b" hücresi, şablonlu kulüp, "Toplam <kulüp>" satırı, B takımı', () => {
    // Kulüp toplamı yalnız A takımının (rowspan'li hücre) sezonlarını sayar; B takımı kariyer toplamındadır.
    const text = `
{| class="wikitable"
!rowspan="2"|Stagione!!rowspan="2"|Squadra!!colspan="3"|Campionato!!colspan="3"|Coppe nazionali!!colspan="3"|Coppe continentali!!colspan="2"|Totale
|-
!Comp!!Pres!!Reti!!Comp!!Pres!!Reti!!Comp!!Pres!!Reti!!Pres!!Reti
|-
|| 2023-2024 || {{Bayrak|XX}} {{Futbol Örnekspor B|G}} || [[Örnek Alt Ligi 2023-2024|ÖAL]] || 5 || 1 || - || - || - || - || - || - || 5 || 1
|-
|| 2024-gen. 2025 ||rowspan="2"| {{Bayrak|XX}} {{Futbol Örnekspor|G}} || [[Örnek Ligi 2024-2025|ÖL]] || 10 || 2 || ÖK || 1+1 || 0 || - || - || - || 12 || 2
|-
|| gen.-giu. 2025 || [[Örnek Ligi 2024-2025|ÖL]] || 8 || 1 || ÖK || 0 || 0 || AK || 2+2 || 1+0 || 12 || 2
|-
!colspan="3"|Totale Örnekspor || 18 || 3 || || 2 || 0 || || 4 || 1 || 24 || 4
|-
!colspan="3"|Totale carriera || 23 || 4 || || 2 || 0 || || 4 || 1 || 29 || 5
|}`;
    const r = ok(careerFromWikitext(text));
    expect(r.conf).toBe(3);
    expect(r.seasons.map((s) => s.season)).toEqual([2023, 2024, 2024]);
    const a = bySeason(r.seasons, 2024);
    expect(a.map((s) => s.clubId)).toEqual([1, 1]);
    expect(a[0]!.comps.cup).toEqual({ apps: 2, goals: 0, played: true });
    expect(a[1]!.comps.continental).toEqual({ apps: 4, goals: 1, played: true });
    expect(a[0]!.division).toBe('ÖL');
    expect(a[0]!.divisionLink).toBe('Örnek Ligi 2024-2025');
    expect(a[0]!.club).toBe('Futbol Örnekspor G');
  });

  it('başlık sütunları tanınmayan tablo bırakılır', () => {
    const text = `
{| class="wikitable"
!rowspan="2"|Club!!rowspan="2"|Season!!colspan="3"|League!!colspan="2"|Bilinmeyen grup
|-
!Division!!Apps!!Goals!!Apps!!Goals
|-
|Örnekspor||2024–25||Örnek Ligi||20||3||1||0
|}`;
    expect(careerFromWikitext(text)).toMatchObject({ ok: false, reason: 'unknownGroup' });
  });
});
