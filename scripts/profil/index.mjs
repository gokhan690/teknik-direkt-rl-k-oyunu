// Profil hattının test edilebilir dışa açılan işlevleri (CLI: profil.mjs).
export { getir, IZINLI, UA, DILLER } from './lib/ag.mjs';
export { okurBirlestir, okurDogrula } from './lib/birlestir.mjs';
export { ciktiKaydi, paketUygula, KAYNAK_ID } from './lib/cikti.mjs';
export { esle, esleTek, kulupBenzer, uzaklik } from './lib/esle.mjs';
export { cumleler, kanitla } from './lib/kanit.mjs';
export { guvenHesapla } from './lib/guven.mjs';
export { bolumler, duzMetin, kaynakSatirlari } from './lib/metin.mjs';
export { HatHatasi, hamDizin, jsonOku, jsonlOku, parmakIzi, sozluk } from './lib/ortak.mjs';
export { siniflandir } from './lib/siniflandir.mjs';
