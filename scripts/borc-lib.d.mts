import type { DataPack, PackClubDebt, PackCurrency, PackSource } from '../src/engine/datapack/schema';

export const KAYNAK_ONEKI: string;
export const TANIMLAR: Set<string>;
export interface BorcKaydi {
  kulup: string;
  kisa: string;
  avro: number;
  tutar: number;
  birim?: PackCurrency;
  kur?: number;
  donem: string;
  tanim: string;
  kaynak: string;
}
export interface BorcVerisi {
  kaynaklar: PackSource[];
  kulupler: BorcKaydi[];
}
export interface BorcSatiri {
  kulup: string;
  kisa: string;
  eski: number;
  yeni: number;
  debt?: PackClubDebt;
}
export function avro(kayit: Pick<BorcKaydi, 'tutar' | 'birim' | 'kur'>): number | null;
export function borcIsle(pack: DataPack, veri: BorcVerisi): { hatalar: string[]; satirlar: BorcSatiri[] };
