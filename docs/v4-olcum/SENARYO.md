# V4.1 kontrollü senaryolar (M2)

Bu dosyayı `npm run audit:scenarios` üretir (elle düzenlenmez). Her satırda aynı maçlar (aynı takım, aynı rakip,
aynı tohum) yalnız ölçülen oyuncunun bir özelliği değiştirilerek iki kez oynanır. Tohumlar: senaryo-a, senaryo-b, senaryo-c (sabit, bütün
satırlarda aynı); tohum başına 200 eşli maç. Fark = kol A − kol B; GA = %95 güven aralığı yarı genişliği.
Oyuncu sayaçları oyuncunun sahadaki süresine göre 90 dakikaya ölçeklenir; takım ve kaleci sayaçları maç başınadır.

## kaleci

### Süpürücü − çizgi kalecisi, yüksek hat

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya atılan topa çıkış | ↑ | 2,057 | 0,938 | 1,118 | 0,121 | 600 | çalışıyor |
| Ceza sahası dışında süpürme | ↑ | 0,735 | 0,305 | 0,430 | 0,071 | 600 | çalışıyor |
| Arkaya atılan topa kalecinin ulaşması | ↑ | 1,057 | 0,432 | 0,625 | 0,085 | 600 | çalışıyor |
| Arkaya atılan topa forvetin ulaşması | ↓ | 1,367 | 1,980 | -0,613 | 0,124 | 600 | çalışıyor |
| Karşı karşıya pozisyon | ↓ | 0,362 | 1,417 | -1,055 | 0,108 | 600 | çalışıyor |
| Karşı karşıyada açıyı kapatma payı | ↑ | 0,717 | 0,364 | 0,354 | 0,075 | 146 | çalışıyor |
| Çıkıp açıkta kalma | ↑ | 0,878 | 0,440 | 0,438 | 0,081 | 600 | çalışıyor |
| Yüksek topa çıkma payı | ↑ | 0,203 | 0,160 | 0,042 | 0,011 | 599 | çalışıyor |
| Kalecinin kısa kurma payı | ↑ | 0,853 | 0,679 | 0,174 | 0,014 | 600 | çalışıyor |
| Kalecinin uzun vuruşu | ↓ | 1,467 | 3,173 | -1,707 | 0,150 | 600 | çalışıyor |
| Kalecinin faulü (çıkışta / karşı karşıya) |  | 0,122 | 0,075 | 0,047 | 0,030 | 600 |  |
| Kalecinin kartı (sarı + 2 × kırmızı) |  | 0,110 | 0,063 | 0,047 | 0,035 | 600 |  |
| Yüksek topa çıkıp tutma denemesi |  | 1,550 | 1,252 | 0,298 | 0,095 | 600 |  |
| Başarılı tutma |  | 1,388 | 1,135 | 0,253 | 0,089 | 600 |  |
| Yumruk |  | 0,260 | 0,215 | 0,045 | 0,036 | 600 |  |
| Başarılı yumruk |  | 0,228 | 0,185 | 0,043 | 0,035 | 600 |  |
| Yüksek topta çizgide kalma |  | 7,395 | 7,705 | -0,310 | 0,262 | 600 |  |
| Yüksek topta ıska |  | 0,193 | 0,147 | 0,047 | 0,033 | 600 |  |
| Karşı karşıyada açıyı kapatma |  | 0,252 | 0,575 | -0,323 | 0,071 | 600 |  |
| Çalımlanma |  | 0,027 | 0,055 | -0,028 | 0,022 | 600 |  |
| Karşı karşıyadan yenen gol |  | 0,517 | 0,582 | -0,065 | 0,070 | 600 |  |
| Kalecinin aldığı geri pas |  | 1,227 | 1,300 | -0,073 | 0,101 | 600 |  |
| Kalecinin kısa kurma pası |  | 8,428 | 6,558 | 1,870 | 0,246 | 600 |  |
| İsabetli kısa kurma pası |  | 7,922 | 6,188 | 1,733 | 0,243 | 600 |  |
| Kalecinin bütün pasları |  | 9,895 | 9,732 | 0,163 | 0,262 | 600 |  |
| Kendi üçüncü bölgede pas |  | 148,945 | 146,563 | 2,382 | 1,321 | 600 |  |
| Kendi üçüncü bölgede isabetli pas |  | 124,622 | 122,212 | 2,410 | 1,225 | 600 |  |
| Kendi üçüncü bölgede top kaybı |  | 6,915 | 6,505 | 0,410 | 0,255 | 600 |  |
| Hızlı oyuna sokma |  | 0,447 | 0,650 | -0,203 | 0,061 | 600 |  |
| İsabetli hızlı oyuna sokma |  | 0,348 | 0,538 | -0,190 | 0,056 | 600 |  |
| Hızlı başlatmadan ceza sahasına giriş |  | 0,018 | 0,033 | -0,015 | 0,013 | 600 |  |
| Hızlı başlatmadan şut |  | 0,018 | 0,037 | -0,018 | 0,013 | 600 |  |
| Yavaş başlatma |  | 3,248 | 2,820 | 0,428 | 0,146 | 600 |  |
| Kurtarış |  | 2,850 | 3,120 | -0,270 | 0,167 | 600 |  |
| Yenen gol: yakın şut |  | 0,398 | 0,402 | -0,003 | 0,057 | 600 |  |
| Yenen gol: uzak şut |  | 0,043 | 0,058 | -0,015 | 0,020 | 600 |  |
| Yenen gol: kafa (orta / duran top) |  | 0,238 | 0,238 | 0,000 | 0,046 | 600 |  |
| Yenen gol: karşı karşıya (ara pası) |  | 0,517 | 0,582 | -0,065 | 0,070 | 600 |  |
| Yenen gol: serbest vuruş |  | 0,045 | 0,032 | 0,013 | 0,016 | 600 |  |
| Yenen gol: penaltı |  | 0,105 | 0,118 | -0,013 | 0,032 | 600 |  |
| Yenen gol: kurma hatası (kendi üçüncü bölgede kayıp) |  | 0,157 | 0,182 | -0,025 | 0,036 | 600 |  |
| Yenen gol: kaleci açıkta / aşıldı |  | 0,463 | 0,285 | 0,178 | 0,057 | 600 |  |
| Takım: yenen gol |  | 1,347 | 1,430 | -0,083 | 0,103 | 600 |  |
| Rakip: xG |  | 1,329 | 1,402 | -0,073 | 0,052 | 600 |  |

### Süpürücü − çizgi kalecisi, orta hat

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya atılan topa çıkış | ↑ | 1,178 | 0,393 | 0,785 | 0,089 | 600 | çalışıyor |
| Ceza sahası dışında süpürme | ↑ | 0,252 | 0,070 | 0,182 | 0,041 | 600 | çalışıyor |
| Arkaya atılan topa kalecinin ulaşması | ↑ | 0,657 | 0,188 | 0,468 | 0,064 | 600 | çalışıyor |
| Arkaya atılan topa forvetin ulaşması | ↓ | 1,013 | 1,448 | -0,435 | 0,099 | 600 | çalışıyor |
| Karşı karşıya pozisyon | ↓ | 0,467 | 1,183 | -0,717 | 0,090 | 600 | çalışıyor |
| Karşı karşıyada açıyı kapatma payı | ↑ | 0,710 | 0,277 | 0,433 | 0,066 | 184 | çalışıyor |
| Çıkıp açıkta kalma | ↑ | 0,463 | 0,182 | 0,282 | 0,054 | 600 | çalışıyor |
| Yüksek topa çıkma payı | ↑ | 0,195 | 0,167 | 0,028 | 0,011 | 598 | çalışıyor |
| Kalecinin kısa kurma payı | ↑ | 0,854 | 0,678 | 0,176 | 0,013 | 598 | çalışıyor |
| Kalecinin uzun vuruşu | ↓ | 1,465 | 3,142 | -1,677 | 0,161 | 600 | çalışıyor |
| Kalecinin faulü (çıkışta / karşı karşıya) |  | 0,067 | 0,025 | 0,042 | 0,020 | 600 |  |
| Kalecinin kartı (sarı + 2 × kırmızı) |  | 0,053 | 0,022 | 0,032 | 0,022 | 600 |  |
| Yüksek topa çıkıp tutma denemesi |  | 1,362 | 1,188 | 0,173 | 0,087 | 600 |  |
| Başarılı tutma |  | 1,212 | 1,073 | 0,138 | 0,083 | 600 |  |
| Yumruk |  | 0,228 | 0,188 | 0,040 | 0,034 | 600 |  |
| Başarılı yumruk |  | 0,202 | 0,160 | 0,042 | 0,033 | 600 |  |
| Yüksek topta çizgide kalma |  | 6,848 | 7,057 | -0,208 | 0,231 | 600 |  |
| Yüksek topta ıska |  | 0,177 | 0,143 | 0,033 | 0,028 | 600 |  |
| Karşı karşıyada açıyı kapatma |  | 0,320 | 0,383 | -0,063 | 0,061 | 600 |  |
| Çalımlanma |  | 0,045 | 0,040 | 0,005 | 0,022 | 600 |  |
| Karşı karşıyadan yenen gol |  | 0,307 | 0,325 | -0,018 | 0,052 | 600 |  |
| Kalecinin aldığı geri pas |  | 1,273 | 1,272 | 0,002 | 0,101 | 600 |  |
| Kalecinin kısa kurma pası |  | 8,442 | 6,445 | 1,997 | 0,242 | 600 |  |
| İsabetli kısa kurma pası |  | 7,940 | 6,065 | 1,875 | 0,236 | 600 |  |
| Kalecinin bütün pasları |  | 9,907 | 9,587 | 0,320 | 0,266 | 600 |  |
| Kendi üçüncü bölgede pas |  | 147,837 | 145,245 | 2,592 | 1,278 | 600 |  |
| Kendi üçüncü bölgede isabetli pas |  | 124,028 | 120,972 | 3,057 | 1,191 | 600 |  |
| Kendi üçüncü bölgede top kaybı |  | 6,815 | 6,507 | 0,308 | 0,230 | 600 |  |
| Hızlı oyuna sokma |  | 0,485 | 0,622 | -0,137 | 0,057 | 600 |  |
| İsabetli hızlı oyuna sokma |  | 0,398 | 0,502 | -0,103 | 0,052 | 600 |  |
| Hızlı başlatmadan ceza sahasına giriş |  | 0,030 | 0,047 | -0,017 | 0,021 | 600 |  |
| Hızlı başlatmadan şut |  | 0,025 | 0,037 | -0,012 | 0,018 | 600 |  |
| Yavaş başlatma |  | 3,187 | 2,717 | 0,470 | 0,157 | 600 |  |
| Kurtarış |  | 2,982 | 3,162 | -0,180 | 0,158 | 600 |  |
| Yenen gol: yakın şut |  | 0,378 | 0,400 | -0,022 | 0,055 | 600 |  |
| Yenen gol: uzak şut |  | 0,063 | 0,065 | -0,002 | 0,021 | 600 |  |
| Yenen gol: kafa (orta / duran top) |  | 0,192 | 0,192 | 0,000 | 0,037 | 600 |  |
| Yenen gol: karşı karşıya (ara pası) |  | 0,307 | 0,325 | -0,018 | 0,052 | 600 |  |
| Yenen gol: serbest vuruş |  | 0,042 | 0,045 | -0,003 | 0,017 | 600 |  |
| Yenen gol: penaltı |  | 0,137 | 0,100 | 0,037 | 0,031 | 600 |  |
| Yenen gol: kurma hatası (kendi üçüncü bölgede kayıp) |  | 0,148 | 0,147 | 0,002 | 0,034 | 600 |  |
| Yenen gol: kaleci açıkta / aşıldı |  | 0,265 | 0,128 | 0,137 | 0,044 | 600 |  |
| Takım: yenen gol |  | 1,118 | 1,127 | -0,008 | 0,091 | 600 |  |
| Rakip: xG |  | 1,206 | 1,190 | 0,017 | 0,043 | 600 |  |

### Süpürücü − çizgi kalecisi, derin hat

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya atılan topa çıkış | ↑ | 0,438 | 0,078 | 0,360 | 0,058 | 600 | çalışıyor |
| Arkaya atılan topa kalecinin ulaşması | ↑ | 0,245 | 0,032 | 0,213 | 0,040 | 600 | çalışıyor |
| Arkaya atılan topa forvetin ulaşması | ↓ | 0,567 | 0,768 | -0,202 | 0,067 | 600 | çalışıyor |
| Karşı karşıya pozisyon | ↓ | 0,362 | 0,685 | -0,323 | 0,069 | 600 | çalışıyor |
| Karşı karşıyada açıyı kapatma payı | ↑ | 0,577 | 0,244 | 0,333 | 0,081 | 134 | çalışıyor |
| Çıkıp açıkta kalma | ↑ | 0,172 | 0,038 | 0,133 | 0,035 | 600 | çalışıyor |
| Kalecinin kısa kurma payı | ↑ | 0,851 | 0,685 | 0,166 | 0,013 | 600 | çalışıyor |
| Kalecinin uzun vuruşu | ↓ | 1,395 | 2,895 | -1,500 | 0,153 | 600 | çalışıyor |
| Ceza sahası dışında süpürme |  | 0,018 | 0,002 | 0,017 | 0,011 | 600 |  |
| Kalecinin faulü (çıkışta / karşı karşıya) |  | 0,027 | 0,008 | 0,018 | 0,013 | 600 |  |
| Kalecinin kartı (sarı + 2 × kırmızı) |  | 0,018 | 0,007 | 0,012 | 0,011 | 600 |  |
| Yüksek topa çıkıp tutma denemesi |  | 1,162 | 1,157 | 0,005 | 0,074 | 600 |  |
| Başarılı tutma |  | 1,053 | 1,050 | 0,003 | 0,070 | 600 |  |
| Yumruk |  | 0,217 | 0,198 | 0,018 | 0,031 | 600 |  |
| Başarılı yumruk |  | 0,190 | 0,173 | 0,017 | 0,029 | 600 |  |
| Yüksek topta çizgide kalma |  | 6,883 | 6,865 | 0,018 | 0,212 | 600 |  |
| Yüksek topta ıska |  | 0,135 | 0,132 | 0,003 | 0,025 | 600 |  |
| Yüksek topa çıkma payı |  | 0,166 | 0,168 | -0,003 | 0,011 | 597 |  |
| Karşı karşıyada açıyı kapatma |  | 0,207 | 0,168 | 0,038 | 0,042 | 600 |  |
| Çalımlanma |  | 0,030 | 0,020 | 0,010 | 0,015 | 600 |  |
| Karşı karşıyadan yenen gol |  | 0,150 | 0,145 | 0,005 | 0,037 | 600 |  |
| Kalecinin aldığı geri pas |  | 1,235 | 1,212 | 0,023 | 0,089 | 600 |  |
| Kalecinin kısa kurma pası |  | 8,112 | 6,338 | 1,773 | 0,228 | 600 |  |
| İsabetli kısa kurma pası |  | 7,627 | 5,952 | 1,675 | 0,220 | 600 |  |
| Kalecinin bütün pasları |  | 9,507 | 9,233 | 0,273 | 0,248 | 600 |  |
| Kendi üçüncü bölgede pas |  | 145,218 | 142,077 | 3,142 | 1,158 | 600 |  |
| Kendi üçüncü bölgede isabetli pas |  | 122,063 | 118,535 | 3,528 | 1,066 | 600 |  |
| Kendi üçüncü bölgede top kaybı |  | 6,617 | 6,350 | 0,267 | 0,205 | 600 |  |
| Hızlı oyuna sokma |  | 0,398 | 0,525 | -0,127 | 0,047 | 600 |  |
| İsabetli hızlı oyuna sokma |  | 0,333 | 0,428 | -0,095 | 0,042 | 600 |  |
| Hızlı başlatmadan ceza sahasına giriş |  | 0,025 | 0,032 | -0,007 | 0,016 | 600 |  |
| Hızlı başlatmadan şut |  | 0,022 | 0,025 | -0,003 | 0,015 | 600 |  |
| Yavaş başlatma |  | 2,903 | 2,682 | 0,222 | 0,133 | 600 |  |
| Kurtarış |  | 2,938 | 3,078 | -0,140 | 0,138 | 600 |  |
| Yenen gol: yakın şut |  | 0,413 | 0,458 | -0,045 | 0,054 | 600 |  |
| Yenen gol: uzak şut |  | 0,072 | 0,080 | -0,008 | 0,023 | 600 |  |
| Yenen gol: kafa (orta / duran top) |  | 0,235 | 0,192 | 0,043 | 0,039 | 600 |  |
| Yenen gol: karşı karşıya (ara pası) |  | 0,150 | 0,145 | 0,005 | 0,037 | 600 |  |
| Yenen gol: serbest vuruş |  | 0,038 | 0,045 | -0,007 | 0,016 | 600 |  |
| Yenen gol: penaltı |  | 0,108 | 0,082 | 0,027 | 0,027 | 600 |  |
| Yenen gol: kurma hatası (kendi üçüncü bölgede kayıp) |  | 0,150 | 0,130 | 0,020 | 0,033 | 600 |  |
| Yenen gol: kaleci açıkta / aşıldı |  | 0,115 | 0,047 | 0,068 | 0,029 | 600 |  |
| Takım: yenen gol |  | 1,017 | 1,002 | 0,015 | 0,086 | 600 |  |
| Rakip: xG |  | 1,025 | 0,999 | 0,026 | 0,035 | 600 |  |

### Çizgi kalecisi: yüksek − derin hat

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Karşı karşıya pozisyon | ↑ | 1,417 | 0,685 | 0,732 | 0,111 | 600 | çalışıyor |
| Arkaya atılan topa forvetin ulaşması | ↑ | 1,980 | 0,768 | 1,212 | 0,132 | 600 | çalışıyor |
| Arkaya atılan topa çıkış |  | 0,938 | 0,078 | 0,860 | 0,085 | 600 |  |
| Ceza sahası dışında süpürme |  | 0,305 | 0,002 | 0,303 | 0,044 | 600 |  |
| Arkaya atılan topa kalecinin ulaşması |  | 0,432 | 0,032 | 0,400 | 0,053 | 600 |  |
| Çıkıp açıkta kalma |  | 0,440 | 0,038 | 0,402 | 0,055 | 600 |  |
| Kalecinin faulü (çıkışta / karşı karşıya) |  | 0,075 | 0,008 | 0,067 | 0,024 | 600 |  |
| Kalecinin kartı (sarı + 2 × kırmızı) |  | 0,063 | 0,007 | 0,057 | 0,025 | 600 |  |
| Yüksek topa çıkıp tutma denemesi |  | 1,252 | 1,157 | 0,095 | 0,094 | 600 |  |
| Başarılı tutma |  | 1,135 | 1,050 | 0,085 | 0,090 | 600 |  |
| Yumruk |  | 0,215 | 0,198 | 0,017 | 0,039 | 600 |  |
| Başarılı yumruk |  | 0,185 | 0,173 | 0,012 | 0,038 | 600 |  |
| Yüksek topta çizgide kalma |  | 7,705 | 6,865 | 0,840 | 0,299 | 600 |  |
| Yüksek topta ıska |  | 0,147 | 0,132 | 0,015 | 0,031 | 600 |  |
| Yüksek topa çıkma payı |  | 0,160 | 0,168 | -0,008 | 0,013 | 598 |  |
| Karşı karşıyada açıyı kapatma |  | 0,575 | 0,168 | 0,407 | 0,067 | 600 |  |
| Karşı karşıyada açıyı kapatma payı |  | 0,401 | 0,220 | 0,181 | 0,058 | 213 |  |
| Çalımlanma |  | 0,055 | 0,020 | 0,035 | 0,021 | 600 |  |
| Karşı karşıyadan yenen gol |  | 0,582 | 0,145 | 0,437 | 0,065 | 600 |  |
| Kalecinin aldığı geri pas |  | 1,300 | 1,212 | 0,088 | 0,125 | 600 |  |
| Kalecinin kısa kurma pası |  | 6,558 | 6,338 | 0,220 | 0,251 | 600 |  |
| İsabetli kısa kurma pası |  | 6,188 | 5,952 | 0,237 | 0,244 | 600 |  |
| Kalecinin uzun vuruşu |  | 3,173 | 2,895 | 0,278 | 0,168 | 600 |  |
| Kalecinin kısa kurma payı |  | 0,679 | 0,685 | -0,006 | 0,014 | 600 |  |
| Kalecinin bütün pasları |  | 9,732 | 9,233 | 0,498 | 0,315 | 600 |  |
| Kendi üçüncü bölgede pas |  | 146,563 | 142,077 | 4,487 | 1,653 | 600 |  |
| Kendi üçüncü bölgede isabetli pas |  | 122,212 | 118,535 | 3,677 | 1,520 | 600 |  |
| Kendi üçüncü bölgede top kaybı |  | 6,505 | 6,350 | 0,155 | 0,283 | 600 |  |
| Hızlı oyuna sokma |  | 0,650 | 0,525 | 0,125 | 0,071 | 600 |  |
| İsabetli hızlı oyuna sokma |  | 0,538 | 0,428 | 0,110 | 0,063 | 600 |  |
| Hızlı başlatmadan ceza sahasına giriş |  | 0,033 | 0,032 | 0,002 | 0,020 | 600 |  |
| Hızlı başlatmadan şut |  | 0,037 | 0,025 | 0,012 | 0,020 | 600 |  |
| Yavaş başlatma |  | 2,820 | 2,682 | 0,138 | 0,167 | 600 |  |
| Kurtarış |  | 3,120 | 3,078 | 0,042 | 0,195 | 600 |  |
| Yenen gol: yakın şut |  | 0,402 | 0,458 | -0,057 | 0,071 | 600 |  |
| Yenen gol: uzak şut |  | 0,058 | 0,080 | -0,022 | 0,027 | 600 |  |
| Yenen gol: kafa (orta / duran top) |  | 0,238 | 0,192 | 0,047 | 0,054 | 600 |  |
| Yenen gol: karşı karşıya (ara pası) |  | 0,582 | 0,145 | 0,437 | 0,065 | 600 |  |
| Yenen gol: serbest vuruş |  | 0,032 | 0,045 | -0,013 | 0,021 | 600 |  |
| Yenen gol: penaltı |  | 0,118 | 0,082 | 0,037 | 0,034 | 600 |  |
| Yenen gol: kurma hatası (kendi üçüncü bölgede kayıp) |  | 0,182 | 0,130 | 0,052 | 0,041 | 600 |  |
| Yenen gol: kaleci açıkta / aşıldı |  | 0,285 | 0,047 | 0,238 | 0,043 | 600 |  |
| Takım: yenen gol |  | 1,430 | 1,002 | 0,428 | 0,122 | 600 |  |
| Rakip: xG |  | 1,402 | 0,999 | 0,403 | 0,054 | 600 |  |

### Süpürücü: yüksek − derin hat

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya atılan topa çıkış | ↑ | 2,056 | 0,428 | 1,628 | 0,123 | 720 | çalışıyor |
| Ceza sahası dışında süpürme | ↑ | 0,722 | 0,015 | 0,707 | 0,065 | 720 | çalışıyor |
| Yüksek topa çıkma payı | ↑ | 0,198 | 0,165 | 0,033 | 0,013 | 716 | çalışıyor |
| Arkaya atılan topa kalecinin ulaşması |  | 1,047 | 0,235 | 0,813 | 0,079 | 720 |  |
| Arkaya atılan topa forvetin ulaşması |  | 1,381 | 0,558 | 0,822 | 0,102 | 720 |  |
| Çıkıp açıkta kalma |  | 0,893 | 0,169 | 0,724 | 0,078 | 720 |  |
| Kalecinin faulü (çıkışta / karşı karşıya) |  | 0,115 | 0,029 | 0,086 | 0,025 | 720 |  |
| Kalecinin kartı (sarı + 2 × kırmızı) |  | 0,106 | 0,024 | 0,082 | 0,029 | 720 |  |
| Yüksek topa çıkıp tutma denemesi |  | 1,503 | 1,137 | 0,365 | 0,099 | 720 |  |
| Başarılı tutma |  | 1,347 | 1,032 | 0,315 | 0,095 | 720 |  |
| Yumruk |  | 0,257 | 0,218 | 0,039 | 0,042 | 720 |  |
| Başarılı yumruk |  | 0,231 | 0,193 | 0,037 | 0,039 | 720 |  |
| Yüksek topta çizgide kalma |  | 7,438 | 6,958 | 0,479 | 0,276 | 720 |  |
| Yüksek topta ıska |  | 0,182 | 0,131 | 0,051 | 0,031 | 720 |  |
| Karşı karşıya pozisyon |  | 0,365 | 0,350 | 0,015 | 0,063 | 720 |  |
| Karşı karşıyada açıyı kapatma |  | 0,251 | 0,201 | 0,050 | 0,047 | 720 |  |
| Karşı karşıyada açıyı kapatma payı |  | 0,681 | 0,543 | 0,137 | 0,115 | 71 |  |
| Çalımlanma |  | 0,024 | 0,031 | -0,007 | 0,015 | 720 |  |
| Karşı karşıyadan yenen gol |  | 0,522 | 0,149 | 0,374 | 0,059 | 720 |  |
| Kalecinin aldığı geri pas |  | 1,246 | 1,238 | 0,008 | 0,113 | 720 |  |
| Kalecinin kısa kurma pası |  | 8,432 | 8,061 | 0,371 | 0,282 | 720 |  |
| İsabetli kısa kurma pası |  | 7,914 | 7,579 | 0,335 | 0,276 | 720 |  |
| Kalecinin uzun vuruşu |  | 1,411 | 1,400 | 0,011 | 0,105 | 720 |  |
| Kalecinin kısa kurma payı |  | 0,857 | 0,851 | 0,006 | 0,011 | 720 |  |
| Kalecinin bütün pasları |  | 9,843 | 9,461 | 0,382 | 0,308 | 720 |  |
| Kendi üçüncü bölgede pas |  | 149,454 | 144,901 | 4,553 | 1,537 | 720 |  |
| Kendi üçüncü bölgede isabetli pas |  | 125,169 | 121,733 | 3,436 | 1,432 | 720 |  |
| Kendi üçüncü bölgede top kaybı |  | 6,908 | 6,681 | 0,228 | 0,269 | 720 |  |
| Hızlı oyuna sokma |  | 0,425 | 0,385 | 0,040 | 0,050 | 720 |  |
| İsabetli hızlı oyuna sokma |  | 0,338 | 0,319 | 0,018 | 0,047 | 720 |  |
| Hızlı başlatmadan ceza sahasına giriş |  | 0,018 | 0,022 | -0,004 | 0,014 | 720 |  |
| Hızlı başlatmadan şut |  | 0,019 | 0,021 | -0,001 | 0,014 | 720 |  |
| Yavaş başlatma |  | 3,214 | 2,896 | 0,318 | 0,165 | 720 |  |
| Kurtarış |  | 2,851 | 2,938 | -0,086 | 0,171 | 720 |  |
| Yenen gol: yakın şut |  | 0,407 | 0,408 | -0,001 | 0,065 | 720 |  |
| Yenen gol: uzak şut |  | 0,043 | 0,074 | -0,031 | 0,024 | 720 |  |
| Yenen gol: kafa (orta / duran top) |  | 0,244 | 0,222 | 0,022 | 0,047 | 720 |  |
| Yenen gol: karşı karşıya (ara pası) |  | 0,522 | 0,149 | 0,374 | 0,059 | 720 |  |
| Yenen gol: serbest vuruş |  | 0,047 | 0,046 | 0,001 | 0,021 | 720 |  |
| Yenen gol: penaltı |  | 0,101 | 0,117 | -0,015 | 0,031 | 720 |  |
| Yenen gol: kurma hatası (kendi üçüncü bölgede kayıp) |  | 0,164 | 0,144 | 0,019 | 0,038 | 720 |  |
| Yenen gol: kaleci açıkta / aşıldı |  | 0,469 | 0,114 | 0,356 | 0,055 | 720 |  |
| Takım: yenen gol |  | 1,365 | 1,015 | 0,350 | 0,107 | 720 |  |
| Rakip: xG |  | 1,336 | 1,025 | 0,310 | 0,050 | 720 |  |

## kaleci-özellik

### Kaleden çıkış: 16 − 6 (yalnız bu özellik)

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya atılan topa çıkış | ↑ | 0,547 | 0,160 | 0,387 | 0,060 | 600 | çalışıyor |
| Arkaya atılan topa kalecinin ulaşması | ↑ | 0,348 | 0,060 | 0,288 | 0,045 | 600 | çalışıyor |
| Takım: yenen gol |  | 1,003 | 1,068 | -0,065 | 0,058 | 600 |  |

### Alan hakimiyeti: 16 − 6 (yalnız bu özellik)

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Yüksek topa çıkma payı | ↑ | 0,200 | 0,147 | 0,052 | 0,009 | 599 | çalışıyor |
| Takım: yenen gol |  | 1,005 | 1,047 | -0,042 | 0,055 | 600 |  |

### Top tutma: 16 − 6 (yalnız bu özellik)

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Tutma başarısı | ↑ | 0,972 | 0,799 | 0,173 | 0,040 | 293 | çalışıyor |
| Çıkışta yumruk payı | ↓ | 0,024 | 0,510 | -0,486 | 0,039 | 441 | çalışıyor |
| Takım: yenen gol |  | 1,010 | 1,125 | -0,115 | 0,065 | 600 |  |

### Karşı karşıya: 16 − 6 (yalnız bu özellik)

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Karşı karşıya pozisyonların gole dönme payı | ↓ | 0,385 | 0,457 | -0,072 | 0,025 | 417 | çalışıyor |
| Takım: yenen gol |  | 1,385 | 1,477 | -0,092 | 0,043 | 600 |  |

### Ayakla oyun: 16 − 6 (yalnız bu özellik)

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Kalecinin kısa kurma payı | ↑ | 0,818 | 0,650 | 0,168 | 0,013 | 599 | çalışıyor |
| Takım: yenen gol |  | 1,142 | 1,043 | 0,098 | 0,077 | 600 |  |

### Top dağıtımı: 16 − 6 (yalnız bu özellik)

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Hızlı oyuna sokma payı | ↑ | 0,282 | 0,134 | 0,147 | 0,023 | 559 | çalışıyor |
| İsabetli hızlı oyuna sokma | ↑ | 0,863 | 0,332 | 0,532 | 0,073 | 600 | çalışıyor |
| Takım: yenen gol |  | 1,118 | 1,053 | 0,065 | 0,083 | 600 |  |

### Refleks: 16 − 6 (yalnız bu özellik)

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Kurtarış payı (kurtarış / isabetli şut) | ↑ | 0,762 | 0,711 | 0,051 | 0,012 | 581 | çalışıyor |
| Takım: yenen gol |  | 1,007 | 1,205 | -0,198 | 0,048 | 600 |  |

## aşırtma

### Aşırtmacı takım: çıkan rakip kaleci − çizgide kalan

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Karşı karşıya pozisyonda aşırtma payı | ↑ | 0,367 | 0,251 | 0,116 | 0,034 | 509 | çalışıyor |
| Aşırtmanın gole dönme payı | ↑ | 0,461 | 0,383 | 0,078 | 0,059 | 172 | çalışıyor |
| Rakip kaleci: karşı karşıya pozisyon |  | 0,682 | 1,962 | -1,280 | 0,087 | 1200 |  |
| Rakip kaleci: aşırtma |  | 0,253 | 0,518 | -0,266 | 0,044 | 1200 |  |
| Rakip kaleci: aşırtmadan yenen gol |  | 0,118 | 0,194 | -0,076 | 0,027 | 1200 |  |
| Takım: atılan gol |  | 1,861 | 1,893 | -0,032 | 0,087 | 1200 |  |

## alışkanlık

### cutsInside

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Son üçte birde merkezde topla buluşma payı | ↑ | 0,487 | 0,440 | 0,048 | 0,013 | 599 | çalışıyor |
| Orta | ↓ | 1,951 | 3,164 | -1,213 | 0,155 | 600 | çalışıyor |
| Şut | ↑ | 2,288 | 1,889 | 0,399 | 0,146 | 600 | çalışıyor |

### hugsLine

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Orta | ↑ | 3,849 | 3,164 | 0,685 | 0,165 | 600 | çalışıyor |
| Çizgiden orta | ↑ | 2,770 | 2,328 | 0,442 | 0,139 | 600 | çalışıyor |
| Son üçte birde merkezde topla buluşma payı | ↓ | 0,417 | 0,440 | -0,023 | 0,012 | 599 | çalışıyor |

### runsBehind

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya koşu (ara pası hedefi) | ↑ | 2,072 | 1,745 | 0,327 | 0,078 | 600 | çalışıyor |
| Arkada top alma | ↑ | 0,377 | 0,294 | 0,082 | 0,035 | 600 | çalışıyor |
| Ofsayt | ↑ | 0,322 | 0,275 | 0,048 | 0,036 | 600 | çalışıyor |

### backToGoal

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Uzun topun hedefi olma | ↑ | 9,106 | 7,331 | 1,775 | 0,227 | 600 | çalışıyor |
| Hava topu mücadelesi | ↑ | 13,452 | 11,213 | 2,239 | 0,262 | 600 | çalışıyor |

### shootsFromDistance

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Uzak şut | ↑ | 0,604 | 0,383 | 0,222 | 0,055 | 600 | çalışıyor |

### shootsEarly

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Şut | ↑ | 3,198 | 2,941 | 0,258 | 0,109 | 600 | çalışıyor |
| Gole çevirme (gol / şut) |  | 0,119 | 0,112 | 0,007 | 0,012 | 558 |  |

### chipsKeeper

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Aşırtma denemesi | ↑ | 0,043 | 0,000 | 0,043 | 0,016 | 600 | çalışıyor |
| Aşırtmayla gol |  | 0,023 | 0,000 | 0,023 | 0,011 | 600 |  |
| Karşı karşıya şut |  | 0,270 | 0,265 | 0,005 | 0,010 | 600 |  |
| Gole çevirme (gol / şut) |  | 0,115 | 0,112 | 0,003 | 0,005 | 563 |  |
| Gol |  | 0,374 | 0,366 | 0,008 | 0,017 | 600 |  |

### oneTouch

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Topla ilerleme / dripling denemesi | ↓ | 5,570 | 6,897 | -1,327 | 0,231 | 600 | çalışıyor |
| Pas isabeti | ↑ | 0,748 | 0,747 | 0,001 | 0,006 | 600 | görülemeyecek kadar zayıf |

### riskyPasses

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Ara pası | ↑ | 2,092 | 1,605 | 0,487 | 0,119 | 600 | çalışıyor |
| Riskli pas payı | ↑ | 0,295 | 0,290 | 0,006 | 0,005 | 600 | çalışıyor |
| Pas isabeti |  | 0,739 | 0,747 | -0,008 | 0,005 | 600 |  |

### dictatesTempo

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Takım paslarındaki pay | ↑ | 0,131 | 0,115 | 0,016 | 0,002 | 600 | çalışıyor |
| Pas isabeti | ↑ | 0,749 | 0,747 | 0,002 | 0,006 | 600 | görülemeyecek kadar zayıf |

### buildsFromBack

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Uzun top | ↓ | 4,544 | 6,371 | -1,827 | 0,200 | 600 | çalışıyor |
| Pas isabeti | ↑ | 0,810 | 0,785 | 0,025 | 0,005 | 600 | çalışıyor |

### overlaps

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Orta | ↑ | 2,521 | 1,951 | 0,570 | 0,144 | 600 | çalışıyor |
| Son iki dilimde topla buluşma | ↑ | 4,793 | 4,080 | 0,713 | 0,218 | 600 | çalışıyor |
| Top kaybında açıkta kalma | ↑ | 20,834 | 4,754 | 16,080 | 0,319 | 600 | çalışıyor |

### lateRuns

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Ceza sahasında pas alma | ↑ | 0,388 | 0,345 | 0,042 | 0,021 | 600 | çalışıyor |
| Ceza sahası içi şut | ↑ | 1,086 | 0,935 | 0,152 | 0,042 | 600 | çalışıyor |
| Son iki dilimde topla buluşma |  | 8,017 | 7,995 | 0,021 | 0,070 | 600 |  |

### tightMarking

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Pas kesme | ↑ | 6,613 | 5,597 | 1,016 | 0,232 | 600 | çalışıyor |
| Faul | ↑ | 0,848 | 0,725 | 0,123 | 0,080 | 600 | çalışıyor |
| Driplinge müdahale denemesi |  | 3,684 | 3,189 | 0,496 | 0,161 | 600 |  |

### slidingTackles

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Driplinge müdahale denemesi | ↑ | 3,607 | 3,189 | 0,418 | 0,162 | 600 | çalışıyor |
| Faul | ↑ | 0,855 | 0,725 | 0,130 | 0,083 | 600 | çalışıyor |
| Başarılı müdahale |  | 2,094 | 1,830 | 0,263 | 0,119 | 600 |  |
| Müdahale başarısı (driplinge karşı) |  | 0,586 | 0,577 | 0,008 | 0,027 | 565 |  |
| Kart (sarı + 2 × kırmızı) |  | 0,197 | 0,162 | 0,035 | 0,039 | 600 |  |

### changesDirection

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Topla ilerleme / dripling denemesi | ↑ | 7,189 | 6,384 | 0,805 | 0,203 | 600 | çalışıyor |
| Dripling başarısı | ↑ | 0,442 | 0,381 | 0,061 | 0,017 | 598 | çalışıyor |

### tightDribble

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Dripling başarısı | ↑ | 0,392 | 0,381 | 0,011 | 0,006 | 598 | çalışıyor |

### holdsBall

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Topla ilerleme / dripling denemesi | ↑ | 6,902 | 5,860 | 1,042 | 0,393 | 600 | çalışıyor |
| Ara pası | ↓ | 1,622 | 1,917 | -0,295 | 0,111 | 600 | çalışıyor |

### switchesPlay

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Uzun top | ↑ | 5,821 | 4,482 | 1,339 | 0,190 | 600 | çalışıyor |

### sweeperKeeper

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya atılan topa çıkış | ↑ | 0,808 | 0,315 | 0,493 | 0,070 | 600 | çalışıyor |
| Ceza sahası dışında süpürme | ↑ | 0,157 | 0,048 | 0,108 | 0,029 | 600 | çalışıyor |
| Arkaya atılan topa forvetin ulaşması | ↓ | 0,938 | 1,192 | -0,253 | 0,068 | 600 | çalışıyor |

### pressesHard

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Rakip yarı sahada baskı | ↑ | 44,155 | 42,190 | 1,965 | 0,529 | 600 | çalışıyor |
| Rakip yarı sahada top kazanma | ↑ | 4,674 | 4,552 | 0,122 | 0,149 | 600 | görülemeyecek kadar zayıf |
| Maç sonu kondisyon | ↓ | 79,722 | 80,906 | -1,183 | 0,130 | 600 | çalışıyor |

### staysBack

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Son iki dilimde topla buluşma | ↓ | 3,506 | 4,080 | -0,574 | 0,190 | 600 | çalışıyor |
| Top kaybında açıkta kalma | ↓ | 4,069 | 4,754 | -0,685 | 0,207 | 600 | çalışıyor |

### getsForward

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Son iki dilimde topla buluşma | ↑ | 4,693 | 4,080 | 0,613 | 0,209 | 600 | çalışıyor |
| Top kaybında açıkta kalma | ↑ | 20,848 | 4,754 | 16,094 | 0,312 | 600 | çalışıyor |

### divesIn

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Faul | ↑ | 0,791 | 0,725 | 0,066 | 0,032 | 600 | çalışıyor |
| Kart (sarı + 2 × kırmızı) | ↑ | 0,267 | 0,162 | 0,105 | 0,029 | 600 | çalışıyor |
| Müdahale başarısı (driplinge karşı) |  | 0,576 | 0,575 | 0,001 | 0,010 | 577 |  |

### runsWithBall

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Topla ilerleme / dripling denemesi | ↑ | 8,739 | 6,897 | 1,842 | 0,274 | 600 | çalışıyor |

### playsSimple

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Pas isabeti | ↑ | 0,763 | 0,747 | 0,016 | 0,006 | 600 | çalışıyor |
| Riskli pas payı | ↓ | 0,264 | 0,290 | -0,026 | 0,007 | 600 | çalışıyor |

### crossesEarly

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Orta | ↑ | 3,948 | 3,164 | 0,784 | 0,157 | 600 | çalışıyor |
| Ortaların çizgiden (son dilim) açılan payı | ↓ | 0,629 | 0,705 | -0,076 | 0,023 | 528 | çalışıyor |
| Ortanın ceza sahasına ulaşma payı |  | 0,401 | 0,398 | 0,003 | 0,024 | 528 |  |

### attacksAerial

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Hava topu mücadelesi | ↑ | 12,632 | 11,213 | 1,419 | 0,221 | 600 | çalışıyor |
| Kazanılan hava topu | ↑ | 6,407 | 5,646 | 0,761 | 0,153 | 600 | çalışıyor |
| Kazanılan hava topu payı |  | 0,506 | 0,505 | 0,001 | 0,009 | 596 |  |

### triesTricks

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Topla ilerleme / dripling denemesi | ↑ | 7,376 | 6,384 | 0,993 | 0,237 | 600 | çalışıyor |
| Dripling başarısı |  | 0,392 | 0,381 | 0,011 | 0,017 | 598 |  |

### placesShots

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| İsabetli şut payı | ↑ | 0,404 | 0,379 | 0,026 | 0,010 | 563 | çalışıyor |
| Gole çevirme (gol / şut) |  | 0,118 | 0,112 | 0,006 | 0,008 | 563 |  |

### powerShots

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| İsabetli şut payı | ↓ | 0,361 | 0,379 | -0,017 | 0,008 | 563 | çalışıyor |
| Gole çevirme (gol / şut) |  | 0,116 | 0,112 | 0,004 | 0,006 | 563 |  |

### dropsDeep

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Kendi yarısında topla buluşma | ↑ | 11,386 | 10,412 | 0,974 | 0,344 | 600 | çalışıyor |
| Ceza sahasında pas alma | ↓ | 0,813 | 0,946 | -0,133 | 0,081 | 600 | çalışıyor |
| Pas | ↑ | 28,827 | 26,703 | 2,124 | 0,505 | 600 | çalışıyor |

### driftsWide

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Son üçte birde merkezde topla buluşma payı | ↓ | 0,513 | 0,529 | -0,016 | 0,008 | 598 | çalışıyor |
| Orta | ↑ | 1,891 | 1,463 | 0,427 | 0,108 | 600 | çalışıyor |

### quickDistribution

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Hızlı oyuna sokma payı | ↑ | 0,526 | 0,180 | 0,345 | 0,027 | 564 | çalışıyor |
| Hızlı başlatmadan ceza sahasına giriş | ↑ | 0,090 | 0,032 | 0,058 | 0,025 | 600 | çalışıyor |
| Hızlı başlatmadan şut |  | 0,067 | 0,028 | 0,038 | 0,021 | 600 |  |

### punchesBall

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Çıkışta yumruk payı | ↑ | 0,587 | 0,146 | 0,441 | 0,038 | 451 | çalışıyor |
| Yüksek topa çıkma payı | ↑ | 0,210 | 0,174 | 0,036 | 0,009 | 599 | çalışıyor |

### arguesWithReferee

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Faul başına kart | ↑ | 0,285 | 0,217 | 0,069 | 0,026 | 327 | çalışıyor |
| Kart (sarı + 2 × kırmızı) |  | 0,205 | 0,162 | 0,043 | 0,018 | 600 |  |

## rol

### sweeperKeeper − keeper

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya atılan topa çıkış | ↑ | 0,437 | 0,285 | 0,152 | 0,043 | 600 | çalışıyor |
| Kalecinin kısa kurma payı | ↑ | 0,744 | 0,688 | 0,056 | 0,009 | 599 | çalışıyor |
| Karşı karşıyada açıyı kapatma payı | ↑ | 0,386 | 0,302 | 0,084 | 0,035 | 297 | çalışıyor |

### ballPlayingDefender − centreBack

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Ara pası | ↑ | 0,864 | 0,395 | 0,469 | 0,086 | 600 | çalışıyor |
| Uzun top | ↑ | 6,959 | 6,380 | 0,580 | 0,244 | 600 | çalışıyor |

### wingBack − fullBack

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Son iki dilimde topla buluşma | ↑ | 4,882 | 3,794 | 1,089 | 0,225 | 600 | çalışıyor |
| Orta | ↑ | 2,854 | 1,640 | 1,215 | 0,150 | 600 | çalışıyor |

### deepPlaymaker − anchor

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Ara pası | ↑ | 1,609 | 0,688 | 0,921 | 0,123 | 600 | çalışıyor |
| Uzun top | ↑ | 7,621 | 6,072 | 1,548 | 0,278 | 600 | çalışıyor |

### ballWinner − anchor

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Rakip yarı sahada baskı | ↑ | 16,242 | 8,417 | 7,825 | 0,413 | 600 | çalışıyor |
| Rakip yarı sahada top kazanma | ↑ | 2,050 | 1,015 | 1,035 | 0,133 | 600 | çalışıyor |

### boxToBox − centralMid

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Son iki dilimde topla buluşma | ↑ | 8,989 | 7,927 | 1,062 | 0,317 | 600 | çalışıyor |
| Şut | ↑ | 1,749 | 1,431 | 0,318 | 0,133 | 600 | çalışıyor |

### playmaker − centralMid

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Ara pası | ↑ | 2,457 | 1,643 | 0,814 | 0,144 | 600 | çalışıyor |

### deepPlaymaker − centralMid

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Uzun top | ↑ | 5,506 | 4,321 | 1,185 | 0,226 | 600 | çalışıyor |
| Ara pası | ↑ | 2,427 | 1,643 | 0,784 | 0,140 | 600 | çalışıyor |

### ballWinner − centralMid

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Rakip yarı sahada baskı | ↑ | 27,912 | 18,152 | 9,760 | 0,552 | 600 | çalışıyor |
| Şut | ↓ | 1,338 | 1,431 | -0,093 | 0,117 | 600 | görülemeyecek kadar zayıf |

### winger − wideMid

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Topla ilerleme / dripling denemesi | ↑ | 7,065 | 5,581 | 1,483 | 0,496 | 175 | çalışıyor |
| Orta | ↑ | 4,298 | 3,797 | 0,501 | 0,389 | 175 | çalışıyor |

### insideForward − winger

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Son üçte birde merkezde topla buluşma payı | ↑ | 0,490 | 0,449 | 0,041 | 0,013 | 599 | çalışıyor |
| Şut | ↑ | 2,605 | 1,816 | 0,789 | 0,150 | 600 | çalışıyor |
| Orta | ↓ | 1,310 | 3,346 | -2,036 | 0,178 | 600 | çalışıyor |

### shadowStriker − attackingMid

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Ceza sahasında pas alma | ↑ | 0,989 | 0,728 | 0,260 | 0,093 | 600 | çalışıyor |
| Ceza sahası içi şut | ↑ | 2,324 | 1,665 | 0,659 | 0,145 | 600 | çalışıyor |
| Şut | ↑ | 3,226 | 2,451 | 0,775 | 0,176 | 600 | çalışıyor |
| Son iki dilimde topla buluşma |  | 10,912 | 11,806 | -0,894 | 0,426 | 600 |  |
| Topla buluşma |  | 33,730 | 38,112 | -4,382 | 0,824 | 600 |  |

### playmaker − attackingMid

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Ara pası | ↑ | 2,561 | 2,032 | 0,529 | 0,144 | 600 | çalışıyor |
| Şut | ↓ | 2,230 | 2,451 | -0,221 | 0,146 | 600 | çalışıyor |

### targetMan − advancedForward

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Uzun topun hedefi olma | ↑ | 10,187 | 6,353 | 3,834 | 0,326 | 600 | çalışıyor |
| Topla ilerleme / dripling denemesi | ↓ | 3,592 | 5,173 | -1,580 | 0,218 | 600 | çalışıyor |

### poacher − advancedForward

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Şut | ↑ | 3,287 | 3,014 | 0,273 | 0,178 | 600 | çalışıyor |
| Ceza sahasında pas alma | ↑ | 1,084 | 0,980 | 0,104 | 0,097 | 600 | çalışıyor |
| Topla ilerleme / dripling denemesi | ↓ | 3,234 | 5,173 | -1,938 | 0,223 | 600 | çalışıyor |

### deepForward − advancedForward

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Kendi yarısında topla buluşma | ↑ | 11,469 | 10,050 | 1,419 | 0,365 | 600 | çalışıyor |
| Ara pası | ↑ | 1,807 | 1,256 | 0,552 | 0,123 | 600 | çalışıyor |
| Şut | ↓ | 2,736 | 3,014 | -0,278 | 0,169 | 600 | çalışıyor |

## aile

### Pas

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Pas isabeti | ↑ | 0,752 | 0,734 | 0,018 | 0,006 | 600 | çalışıyor |
| Kilit pas | ↑ | 1,857 | 1,372 | 0,485 | 0,119 | 600 | çalışıyor |

### Bitiricilik

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Gole çevirme (gol / şut) | ↑ | 0,125 | 0,102 | 0,023 | 0,015 | 548 | çalışıyor |
| İsabetli şut payı | ↑ | 0,396 | 0,368 | 0,028 | 0,019 | 548 | çalışıyor |

### Hız

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Arkaya koşuda topa ulaşma payı | ↑ | 0,198 | 0,126 | 0,072 | 0,023 | 457 | çalışıyor |
| Ofsayt | ↓ | 0,247 | 0,310 | -0,064 | 0,041 | 600 | çalışıyor |

### Top sürme

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Dripling başarısı | ↑ | 0,424 | 0,331 | 0,093 | 0,015 | 598 | çalışıyor |

### Savunma

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Müdahale başarısı (driplinge karşı) | ↑ | 0,631 | 0,505 | 0,126 | 0,029 | 562 | çalışıyor |
| Pas kesme | ↑ | 6,031 | 5,049 | 0,982 | 0,190 | 600 | çalışıyor |

### Fizik

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Kazanılan hava topu payı | ↑ | 0,635 | 0,614 | 0,021 | 0,009 | 598 | çalışıyor |
| Maç sonu kondisyon | ↑ | 86,651 | 81,096 | 5,555 | 0,102 | 600 | çalışıyor |

### Hava topu

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Kazanılan hava topu payı | ↑ | 0,553 | 0,449 | 0,103 | 0,012 | 597 | çalışıyor |

### Kalecilik

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Kurtarış payı (kurtarış / isabetli şut) | ↑ | 0,776 | 0,698 | 0,078 | 0,025 | 570 | çalışıyor |
| Takım: yenen gol | ↓ | 0,915 | 1,307 | -0,392 | 0,101 | 600 | çalışıyor |

### Zihinsel

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Pas isabeti | ↑ | 0,754 | 0,740 | 0,014 | 0,007 | 600 | çalışıyor |
| Topla buluşma başına top kaybı | ↓ | 0,188 | 0,199 | -0,011 | 0,006 | 600 | çalışıyor |

## plan

### Atak − Dengeli

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Takım: ceza sahasına giriş | ↑ | 16,867 | 15,563 | 1,303 | 0,468 | 600 | çalışıyor |
| Takım: şut | ↑ | 14,612 | 13,813 | 0,798 | 0,423 | 600 | çalışıyor |
| Takım: xG | ↑ | 1,504 | 1,367 | 0,137 | 0,060 | 600 | çalışıyor |
| Rakip: kontrada ceza sahasına giriş | ↑ | 3,002 | 2,998 | 0,003 | 0,183 | 600 | görülemeyecek kadar zayıf |
| Rakip: savunma arkasında top alma | ↑ | 1,792 | 1,588 | 0,203 | 0,143 | 600 | çalışıyor |
| Takım: şut başına xG |  | 0,102 | 0,098 | 0,004 | 0,003 | 600 |  |
| Rakip: şut |  | 13,470 | 12,818 | 0,652 | 0,386 | 600 |  |
| Rakip: xG |  | 1,345 | 1,297 | 0,048 | 0,052 | 600 |  |

### Atak − Rölanti

| Ölçü | Amaç | A | B | Fark | GA | n | Hüküm |
|---|---|---:|---:|---:|---:|---:|---|
| Takım: ceza sahasına giriş | ↑ | 16,867 | 12,725 | 4,142 | 0,443 | 600 | çalışıyor |
| Takım: şut | ↑ | 14,612 | 10,690 | 3,922 | 0,415 | 600 | çalışıyor |
| Takım: xG | ↑ | 1,504 | 1,040 | 0,465 | 0,056 | 600 | çalışıyor |
| Rakip: kontrada ceza sahasına giriş | ↑ | 3,002 | 2,097 | 0,905 | 0,182 | 600 | çalışıyor |
| Rakip: savunma arkasında top alma | ↑ | 1,792 | 0,732 | 1,060 | 0,127 | 600 | çalışıyor |
| Rakip: şut | ↑ | 13,470 | 9,642 | 3,828 | 0,373 | 600 | çalışıyor |
| Rakip: xG | ↑ | 1,345 | 0,871 | 0,473 | 0,050 | 600 | çalışıyor |
| Takım: şut başına xG |  | 0,102 | 0,096 | 0,005 | 0,004 | 600 |  |
