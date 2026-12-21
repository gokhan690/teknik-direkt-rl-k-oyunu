# Oyuncu oyun-tarzı profili hattı

Pakette 1.426 "kaynaklı" oyuncu profili (`prof.basis = 'cited'`) bu hatla üretilir/yeniden üretilir. Bu klasörde **gerçek isim yoktur**;
isim içeren her şey Git dışı `veri-ham/profil/` altındadır (`PROFIL_HAM` ortam değişkeniyle değiştirilebilir). Klasör yoksa hat açık
hata verip durur; `npm run profil -- hazirla` klasörü bilinçli olarak oluşturur. Ayrıntılı sayılar: `docs/V41-VERI-KAYNAK.md` bölüm 6.

## Adımlar ve kural/model ayrımı

| # | Adım | Altkomut | Tür |
|---|---|---|---|
| 1 | Kaynak listesi + indirme (yalnız izinli ansiklopedi ve Vikiveri uçları, genel User-Agent, ana makine başına hız sınırı, 429 geri çekilme, gz önbellek) | `kaynak-listesi`, `indir` | kural |
| 2 | "Oyun tarzı" bölümlerinden kanıt cümleleri | `kanit` | kural |
| 3 | Pakete eşleştirme: doğum tarihi + kulüp geçmişi + kimlik; adaşlar asla otomatik birleştirilmez | `esle` | kural |
| 4 | Sınıflandırma: sürümlü kural tablosu `kurallar/siniflandirma.v1.json` (ön eleme) veya model okuması (`model-girdi` → model → `model-dogrula` → `model-birlestir`) | `siniflandir`, `model-*` | kural tablosu zayıf, asıl iş model |
| 5 | Güven (kaynak sayısı, açıklık, güncellik → yüksek 3 / orta 2) | `siniflandir`, `model-birlestir` | kural |
| 6 | Ad içermeyen çıktı (parmak izi + tür + tarih) ve pakete uygulama | `cikti`, `uygula` | kural |

`uygula` varsayılan olarak kuru çalıştırmadır (`--yaz` verilmezse paketi yazmaz) ve sonucu `isDeepStrictEqual` ile karşılaştırır.
Motor kodu veya `defaultPack.ts` kendiliğinden değişmez.

### Model okuma sözleşmesi
Girdi: `model-girdi` bölüm bölüm JSONL (anahtar, mevki, kaynak cümleleri; ad yok). İstem: `model-okuma/ISTEM.md`. Çıktı şeması:
`model-okuma/cikti-semasi.json`. Doğrulama: `model-dogrula` (bilinmeyen alışkanlık, çelişki, kaleci/mevki kısıtı, girdide olmayan
kaynak = hata). İkinci okuma: parça adları `veri-ham/profil/model/ikinci.json` içinde (`{"ikinci": ["b41", ...]}`) veya `--ikinci`.
`model-birlestir` belirleyicidir. **Model okuması belirleyici değildir**; aynı girdi başka bir çalıştırmada başka etiket verebilir.

## Çalıştırma

```bash
npm run profil                                  # altkomut listesi
npm run profil -- hazirla                       # Git dışı veri-ham/profil/ klasörünü oluşturur
npm run profil -- model-birlestir               # veri-ham/profil/model/{in,out,ikinci.json} -> birleşik okur sonucu
npm run profil -- cikti --tarih 2026-12-14      # nötr çıktı (ad yok)
npm run profil -- uygula                        # kuru koşu: paketle karşılaştırır, yazmaz
npm run audit:profil                            # hat testleri + sınıf toplamı testi
```

Bu kurulumda ağ için `NODE_USE_ENV_PROXY=1` ve `NODE_EXTRA_CA_CERTS=<ca-paketi>` gerekebilir. Canlı çekimde `--sinir <n>` ile örneklemi
küçük tutun, `--aralik <ms>` ile hız sınırını yükseltin. Hat yalnız izinli uçlara gider; Transfermarkt/FBref/sofifa vb. yoktur.

## Ölçülen yeniden üretim
- Kayıtlı okur çıktılarından belirleyici birleştirme: 2.167/2.167 kayıt birebir; paketteki 1.426 profil ve 741 `noStyle` birebir üretilir.
- Kural tabanlı sınıflayıcı okur etiketlerini üretemez (F1 0,49; kümesi birebir %39,6): model adımı gerekir.
- Metin çıkarımı: 630/630 kaynak bölümü kayıtlı sayfalarla birebir. Eşleştirme: 8.078 kabul/24 ret birebir.
- Canlı Vikipedi revizyonları atıf revid'lerinden ilerlemiştir; atıf kümesi yalnız kayıtlı ham veriden yeniden üretilir.

## Bilinen sınırlar
- Ham okur çıktıları ve sayfa önbelleği Git ile taşınmaz; saklamak kullanıcıya aittir.
- Wikidata kulüp oyuyla çözülen 63 eşleştirme hatta yoktur.
- Boru hattı mevkiyi paketteki `p` alanından alır; özgün üretim oyunun en iyi mevkisini kullanmıştı.
