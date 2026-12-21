/**
 * Oyuncu verisi sürümü: dünyadaki oyuncuların özellikleri, mevki yatkınlıkları ya da sırası değiştiğinde artar. Günler arası
 * kalıcı sıkı tablolar (`transfer/ai.ts` örneklem tablosu) bu sayaç değişmedikçe geçerlidir. Artıranlar tek tek: özellik
 * değişince `touchRatings` (haftalık gelişim), mevki eğitimi (`retrainPlayer`), oyuncu çıkarma (`removePlayers`). Durumun
 * parçası değildir, kaydedilmez; kayıttan yüklenen oyun başka bir oyuncu dizisi olduğundan tabloyu zaten eşlemez.
 */
export const dataEpoch = { n: 0 };
