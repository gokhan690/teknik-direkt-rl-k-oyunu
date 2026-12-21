/**
 * Üç veri grubu ayrı: paket başlangıç kadrosu / API güncel kadrosu / geçmiş sezon satırları (SENTETİK veri, uydurma adlar ve kimlikler).
 * Geçmiş satırlar oyuncuyu güncel kadro üyesi yapmaz; durum transfer tarihlerine ve kadro kaydına göre türetilir.
 */
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = 51001; // oyun kulübünün API takımı
const DIGER = 51002;
const BAS = '2026-07-01';

async function kaynak(kadrolar: Record<number, number[]>, transferler: Record<number, { date: string; type: string; in: number | null; out: number | null }[]>) {
  const klasor = gecici();
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  for (const [t, idler] of Object.entries(kadrolar)) depo.hamYaz('players/squads', { team: Number(t) }, { response: [{ team: { id: Number(t), name: `Takim ${t}` }, players: idler.map((id) => ({ id, name: `Oyuncu ${id}` })) }], results: 1, paging: { current: 1, total: 1 } });
  for (const [id, l] of Object.entries(transferler)) depo.hamYaz('transfers', { player: Number(id) }, { response: [{ player: { id: Number(id) }, transfers: l.map((x) => ({ date: x.date, type: x.type, teams: { in: x.in === null ? {} : { id: x.in }, out: x.out === null ? {} : { id: x.out } } })) }], results: 1, paging: { current: 1, total: 1 } });
  const K = await yukle('kadro-durumu');
  return { K, kay: K.kadroKaynaklariKur(depo) };
}
const oyuncu = (K: any, kay: any, apiId: number, kayitlar: any[] = []) => K.oyuncuKadroDurumu({ apiId, takimId: T, kayitlar, baslangic: BAS }, kay);

describe('kadro durumu', () => {
  it('eski oyuncu: kulüpte GEÇMİŞ sezon satırı var ama güncel kadroda yok → kadroda DEĞİL; geçmiş satırlar ayrı alanda', async () => {
    const { K, kay } = await kaynak({ [T]: [1, 2, 3] }, { 9: [{ date: '2025-06-10', type: '€ 2M', in: DIGER, out: T }] });
    const d = oyuncu(K, kay, 9, [{ takimId: T, sezon: 2024 }, { takimId: T, sezon: 2023 }, { takimId: DIGER, sezon: 2025 }]);
    expect(d.apiGuncelKadro).toBe(false);
    expect(d.durum).toBe('ayrilmis');
    expect(d.gecmisSatirlar).toEqual([{ takimId: T, sezonlar: [2024, 2023], oyunKulubu: true }, { takimId: DIGER, sezonlar: [2025], oyunKulubu: false }]);
    expect(d.uyarilar.join(' ')).toContain('baslangicta-zaten-ayrilmis'); // 1 Temmuz'dan ÖNCE ayrılmış: paketin başlangıç kadrosuyla çelişir, uyarı verilir
    // geçmiş satırı olması kadro üyeliği doğurmaz
    const f = K.kulupKadroFarki(T, new Set([1, 2]), new Map([[9, new Set([T])]]), kay);
    expect(f.yalnizGecmisSezonOyuncusu).toEqual([{ apiId: 9 }]);
    expect(f.guncelKadrodaPaketteYok.map((x: any) => x.apiId)).toEqual([3]);
  });

  it('kiralık giden: 1 Temmuz sonrası kiralık çıkış, güncel kadroda yok', async () => {
    const { K, kay } = await kaynak({ [T]: [1], [DIGER]: [20] }, { 20: [{ date: '2026-08-02', type: 'Loan', in: DIGER, out: T }] });
    const d = oyuncu(K, kay, 20);
    expect(d.durum).toBe('kiralik-giden');
    expect(d.digerGuncelKadrolar).toEqual([DIGER]);
    expect(d.apiGuncelKadro).toBe(false);
  });

  it('kiralıktan dönen: güncel kadroda ve 1 Temmuz sonrası "Back from loan" kaydı var', async () => {
    const { K, kay } = await kaynak({ [T]: [30] }, { 30: [{ date: '2025-08-01', type: 'Loan', in: DIGER, out: T }, { date: '2026-07-10', type: 'Back from loan', in: T, out: DIGER }] });
    expect(oyuncu(K, kay, 30).durum).toBe('kiraliktan-donen');
  });

  it('kiralık bitişi ("Back from loan") ayrılış DEĞİLDİR: oyuncu kiralık sözleşmesi bitip kulübünden ayrılırsa durum kiralik-bitti (kalıcı ayrılmis değil)', async () => {
    const { K, kay } = await kaynak({ [T]: [1], [DIGER]: [31] }, { 31: [{ date: '2026-07-12', type: 'Back from loan', in: DIGER, out: T }] });
    const d = oyuncu(K, kay, 31);
    expect(d.durum).toBe('kiralik-bitti');
    expect(d.durum).not.toBe('ayrilmis');
    expect(K.DURUMLAR).toContain('kiralik-bitti');
  });

  it('API güncel kadrosunda olup pakette başlangıç kadrosunda olmayan (başlangıçtan sonra gelen) ve paketteki ama API kadrosundan çıkmış oyuncu ayrı listelenir', async () => {
    const { K, kay } = await kaynak({ [T]: [40, 41] }, { 40: [{ date: '2026-09-01', type: '€ 5M', in: T, out: DIGER }] });
    const f = K.kulupKadroFarki(T, new Set([41, 42]), new Map(), kay); // paket başlangıç kadrosu: 41 ve 42
    expect(f.guncelKadrodaPaketteYok).toEqual([{ apiId: 40, gecmisSatiri: false }]);
    expect(f.paketteGuncelKadrodaYok).toEqual([{ apiId: 42 }]);
    const yeni = oyuncu(K, kay, 40);
    expect(yeni.durum).toBe('kadroda');
    expect(yeni.uyarilar.join(' ')).toContain('baslangictan-sonra-kulube-gelmis'); // 1 Temmuz'da kulüpte değildi
  });

  it('paket başlangıç kadrosunda ama güncel kadrodan çıkmış: kalıcı transfer = ayrılmış; hedefsiz çıkış sezon sonu penceresinde = sözleşmesi bitmiş, başka zamanda = serbest', async () => {
    const { K, kay } = await kaynak({ [T]: [1] }, {
      50: [{ date: '2026-08-15', type: '€ 8M', in: DIGER, out: T }],
      51: [{ date: '2026-06-30', type: 'Free', in: null, out: T }],
      52: [{ date: '2026-12-01', type: 'Free', in: null, out: T }],
    });
    expect(oyuncu(K, kay, 50).durum).toBe('ayrilmis');
    // 51: 30 Haziran (başlangıçtan 1 gün önce) → "başlangıçtan önce çıkış" kuralı: ayrılmış + uyarı; 1 Temmuz ve sonrası sözleşme bitişi için ayrı sınanır
    expect(oyuncu(K, kay, 51).durum).toBe('ayrilmis');
    expect(oyuncu(K, kay, 52).durum).toBe('serbest');
    const { K: K2, kay: kay2 } = await kaynak({ [T]: [1] }, { 53: [{ date: '2026-07-05', type: 'Free', in: null, out: T }] });
    expect(oyuncu(K2, kay2, 53).durum).toBe('sozlesmesi-bitmis');
  });

  it('kanıt yoksa belirsiz (başka kadroda görünmesi kiralık/kalıcı ayrımını yapmaz); kadro kaydı hiç yoksa belirsiz', async () => {
    const { K, kay } = await kaynak({ [T]: [1], [DIGER]: [60] }, {});
    const d = oyuncu(K, kay, 60);
    expect(d.durum).toBe('belirsiz');
    expect(d.gerekce).toContain('baska-kadroda-gorunuyor');
    const { K: K2, kay: kay2 } = await kaynak({}, {});
    expect(oyuncu(K2, kay2, 61)).toMatchObject({ durum: 'belirsiz', apiGuncelKadro: null });
  });

  it('paket başlangıç durumu alanı varsa aynen taşınır, yoksa null (eski döküm uyumlu)', async () => {
    const { K, kay } = await kaynak({ [T]: [1] }, {});
    expect(K.oyuncuKadroDurumu({ apiId: 1, takimId: T, kayitlar: [], baslangic: BAS, paketBaslangicDurum: 'rezerv' }, kay).paketBaslangicDurum).toBe('rezerv');
    expect(oyuncu(K, kay, 1).paketBaslangicDurum).toBeNull();
  });
});
