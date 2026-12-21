# Ücret ve piyasa değeri denetimi — oyun başı

Tohum `v4-ayar-1` (ayar tohumu). Üretici: `DEGER_RAPOR=docs/v4-olcum/DEGER-UCRET-DENETIM.md npx vitest run tests/veri/ucretDeger.test.ts`.
Ücret = haftalık maaş × 52 + rolün beklediği maç ücreti ve gol primi (imza parası ve teknik ekip yok); gelir = kulübün
beklenen yıllık geliri (kıta kupası geliri yok). Adlar paketin değiştirilmiş adlarıdır.

## Lig ücret yapısı — tek

| Lig | Kulüp | Gelir toplamı | En büyük gelir | Ücret/gelir | Kulüp oranı medyan [min–maks] | En yüksek/medyan ücret | İlk 5 payı | Kulüpler arası (maks/min) | Ort. yıllık ücret |
|---|---|---|---|---|---|---|---|---|---|
| TUR-1 | 18 | 1104.6 M | 260.0 M | %49.8 | %52.4 [%36.2–%54.0] | 3.18 | %37.4 | 16.3 | 1.1 M |
| TUR-2 | 18 | 121.5 M | 14.0 M | %52.1 | %52.2 [%47.6–%54.4] | 3.34 | %38.9 | 3.6 | 138 B |

## Lig ücret yapısı — alti

| Lig | Kulüp | Gelir toplamı | En büyük gelir | Ücret/gelir | Kulüp oranı medyan [min–maks] | En yüksek/medyan ücret | İlk 5 payı | Kulüpler arası (maks/min) | Ort. yıllık ücret |
|---|---|---|---|---|---|---|---|---|---|
| TUR-1 | 18 | 1104.6 M | 260.0 M | %49.8 | %52.4 [%36.2–%54.0] | 3.18 | %37.4 | 16.3 | 1.1 M |
| TUR-2 | 18 | 121.5 M | 14.0 M | %52.1 | %52.2 [%47.6–%54.4] | 3.34 | %38.9 | 3.6 | 138 B |
| ENG-1 | 18 | 7236.7 M | 827.0 M | %52.3 | %53.3 [%46.9–%54.6] | 3.37 | %38.6 | 6.3 | 7.5 M |
| ENG-2 | 18 | 1165.7 M | 200.3 M | %52.0 | %53.5 [%45.9–%54.3] | 2.71 | %36.6 | 6.5 | 1.3 M |
| GER-1 | 18 | 4649.8 M | 862.9 M | %50.1 | %50.3 [%41.5–%53.8] | 3.14 | %38.1 | 19.6 | 4.7 M |
| GER-2 | 18 | 938.2 M | 180.3 M | %48.5 | %47.4 [%41.1–%53.3] | 2.31 | %33.0 | 10.2 | 973 B |
| ESP-1 | 18 | 3999.7 M | 1053.3 M | %52.3 | %53.4 [%48.3–%54.2] | 2.97 | %36.4 | 25.6 | 4.3 M |
| ESP-2 | 18 | 503.3 M | 90.3 M | %50.0 | %51.3 [%43.6–%54.1] | 2.64 | %35.2 | 13.4 | 536 B |
| ITA-1 | 18 | 3495.7 M | 500.6 M | %52.7 | %53.3 [%50.4–%54.2] | 3.49 | %39.2 | 9.2 | 3.6 M |
| ITA-2 | 18 | 378.2 M | 50.1 M | %51.4 | %51.9 [%44.9–%54.0] | 2.71 | %36.8 | 7.2 | 423 B |
| FRA-1 | 18 | 2728.1 M | 853.0 M | %50.6 | %51.5 [%46.1–%54.1] | 3.20 | %38.7 | 32.7 | 2.9 M |
| FRA-2 | 18 | 391.5 M | 60.2 M | %49.4 | %50.7 [%39.9–%54.2] | 2.71 | %35.9 | 8.5 | 418 B |

## Lig ücret yapısı — havuz

| Lig | Kulüp | Gelir toplamı | En büyük gelir | Ücret/gelir | Kulüp oranı medyan [min–maks] | En yüksek/medyan ücret | İlk 5 payı | Kulüpler arası (maks/min) | Ort. yıllık ücret |
|---|---|---|---|---|---|---|---|---|---|
| TUR-1 | 18 | 1104.6 M | 260.0 M | %50.3 | %52.4 [%41.0–%54.0] | 3.18 | %37.4 | 16.3 | 1.1 M |
| TUR-2 | 18 | 121.5 M | 14.0 M | %52.1 | %52.2 [%47.6–%54.4] | 3.34 | %38.9 | 3.6 | 138 B |
| ENG-1 | 18 | 7236.7 M | 827.0 M | %52.3 | %53.3 [%46.9–%54.6] | 3.37 | %38.6 | 6.3 | 7.5 M |
| ENG-2 | 18 | 1165.7 M | 200.3 M | %52.0 | %53.5 [%45.9–%54.3] | 2.71 | %36.6 | 6.5 | 1.3 M |
| GER-1 | 18 | 4649.8 M | 862.9 M | %50.1 | %50.3 [%41.5–%54.3] | 3.14 | %38.1 | 19.6 | 4.7 M |
| GER-2 | 18 | 938.2 M | 180.3 M | %48.5 | %47.4 [%41.1–%53.3] | 2.31 | %33.0 | 10.2 | 973 B |
| ESP-1 | 18 | 3999.7 M | 1053.3 M | %52.5 | %53.4 [%48.3–%56.7] | 2.97 | %36.1 | 25.6 | 4.3 M |
| ESP-2 | 18 | 503.3 M | 90.3 M | %50.2 | %51.3 [%43.6–%64.2] | 2.64 | %35.2 | 13.4 | 538 B |
| ITA-1 | 18 | 3495.7 M | 500.6 M | %52.8 | %53.3 [%50.4–%54.2] | 3.49 | %39.0 | 9.2 | 3.6 M |
| ITA-2 | 18 | 378.2 M | 50.1 M | %51.9 | %51.9 [%44.9–%58.1] | 2.71 | %36.8 | 7.2 | 425 B |
| FRA-1 | 18 | 2728.1 M | 853.0 M | %50.7 | %51.8 [%46.1–%54.1] | 3.20 | %38.6 | 32.7 | 2.9 M |
| FRA-2 | 18 | 391.5 M | 60.2 M | %49.4 | %50.7 [%39.9–%54.2] | 2.71 | %35.9 | 8.5 | 418 B |
| NED-1 | 6 | 767.0 M | 192.2 M | %53.6 | %53.6 [%51.7–%54.3] | 2.76 | %35.6 | 4.2 | 2.6 M |
| POR-1 | 5 | 862.5 M | 262.0 M | %52.7 | %53.7 [%49.4–%56.4] | 2.38 | %35.2 | 11.8 | 3.5 M |
| BEL-1 | 5 | 510.8 M | 177.8 M | %52.4 | %51.4 [%49.9–%53.7] | 2.56 | %35.2 | 4.7 | 2.1 M |
| DEN-1 | 3 | 232.9 M | 103.4 M | %53.0 | %53.5 [%51.6–%54.0] | 2.40 | %33.5 | 2.2 | 1.6 M |
| CRO-1 | 3 | 183.8 M | 88.5 M | %51.8 | %52.6 [%48.5–%53.5] | 3.27 | %41.6 | 2.0 | 1.3 M |
| SUI-1 | 3 | 149.8 M | 75.8 M | %52.5 | %52.2 [%49.5–%54.3] | 2.79 | %38.4 | 2.6 | 1.0 M |
| SWE-1 | 3 | 127.8 M | 60.1 M | %52.2 | %52.3 [%48.9–%53.8] | 3.15 | %38.3 | 2.2 | 877 B |
| NOR-1 | 5 | 297.9 M | 120.7 M | %53.4 | %53.7 [%50.8–%54.1] | 2.47 | %34.1 | 4.2 | 1.2 M |
| SCO-1 | 4 | 332.6 M | 140.9 M | %53.5 | %53.4 [%51.4–%55.3] | 2.29 | %33.9 | 4.5 | 1.7 M |
| AUT-1 | 4 | 310.3 M | 103.4 M | %53.7 | %53.6 [%53.5–%54.0] | 2.70 | %35.9 | 1.7 | 1.6 M |
| POL-1 | 4 | 247.4 M | 70.2 M | %51.3 | %51.6 [%47.1–%54.9] | 2.48 | %34.5 | 1.5 | 1.3 M |
| SRB-1 | 3 | 172.8 M | 95.7 M | %50.4 | %50.3 [%49.6–%53.4] | 2.71 | %37.0 | 3.5 | 1.2 M |
| BIH-1 | 2 | 53.3 M | 27.7 M | %52.9 | %53.0 [%52.3–%53.6] | 3.09 | %37.7 | 1.1 | 553 B |
| GRE-1 | 5 | 460.4 M | 152.3 M | %53.4 | %53.4 [%51.3–%54.4] | 2.36 | %33.5 | 5.8 | 1.9 M |
| HUN-1 | 3 | 127.2 M | 75.8 M | %53.6 | %53.5 [%53.4–%54.2] | 2.76 | %36.5 | 3.2 | 874 B |
| CZE-1 | 5 | 378.7 M | 120.7 M | %54.2 | %53.8 [%52.3–%56.0] | 2.54 | %36.2 | 3.6 | 1.6 M |
| SVK-1 | 3 | 101.3 M | 55.6 M | %53.7 | %54.0 [%53.4–%54.1] | 3.38 | %38.9 | 2.5 | 697 B |
| UKR-1 | 3 | 217.4 M | 111.7 M | %53.4 | %53.4 [%53.3–%53.6] | 2.28 | %35.8 | 3.7 | 1.5 M |
| ROU-1 | 3 | 149.8 M | 64.9 M | %53.4 | %53.8 [%52.0–%54.0] | 2.55 | %37.8 | 1.7 | 1.0 M |
| SVN-1 | 2 | 67.3 M | 34.9 M | %52.2 | %52.1 [%49.5–%54.7] | 2.87 | %36.5 | 1.2 | 675 B |
| FIN-1 | 2 | 49.3 M | 25.6 M | %51.8 | %51.9 [%50.2–%53.6] | 2.94 | %39.3 | 1.0 | 501 B |
| ISR-1 | 3 | 156.6 M | 64.9 M | %53.6 | %53.6 [%53.5–%53.8] | 2.52 | %33.4 | 1.5 | 1.1 M |
| AZE-1 | 2 | 94.9 M | 64.9 M | %51.4 | %50.9 [%49.4–%52.3] | 2.59 | %36.5 | 2.3 | 995 B |
| BUL-1 | 2 | 72.7 M | 37.7 M | %50.8 | %50.8 [%50.3–%51.3] | 2.31 | %35.4 | 1.1 | 770 B |
| CYP-1 | 3 | 124.1 M | 51.5 M | %51.3 | %51.6 [%49.2–%54.0] | 2.54 | %38.0 | 1.3 | 849 B |
| ARM-1 | 2 | 47.6 M | 25.6 M | %52.7 | %52.7 [%52.5–%53.0] | 2.81 | %38.0 | 1.2 | 482 B |
| LVA-1 | 2 | 49.3 M | 25.6 M | %53.0 | %53.0 [%52.0–%54.1] | 3.26 | %38.6 | 1.0 | 513 B |

## Açıklanmış sözleşmeleri çok olan kulüpler (kadro içi dağılımın kaynaklı ölçüsü)

| Kulüp | Lig | Açıklanan | Kadro | Açıklananda en yüksek/medyan | Açıklananda ilk 5 payı | Kadroda en yüksek/medyan | Kadroda ilk 5 payı |
|---|---|---|---|---|---|---|---|
| Galatasaroy | TUR-1 | 19 | 26 | 5.11 | %53.4 | 5.83 | %44.4 |
| Fenerbahça | TUR-1 | 21 | 30 | 4.24 | %52.6 | 5.02 | %42.3 |
| Beşiktaç | TUR-1 | 17 | 26 | 2.02 | %45.0 | 2.49 | %35.5 |
| Trabzanspor | TUR-1 | 21 | 26 | 2.53 | %42.8 | 3.04 | %40.4 |
| Başakşahir | TUR-1 | 23 | 26 | 3.19 | %40.5 | 3.07 | %36.4 |
| Samsonspor | TUR-1 | 13 | 26 | 1.66 | %53.3 | 3.24 | %36.5 |
| Göztepa | TUR-1 | 16 | 26 | 2.35 | %48.6 | 2.83 | %37.0 |
| Kocaalispor | TUR-1 | 11 | 26 | 1.82 | %63.8 | 2.52 | %34.6 |
| Ammedspor | TUR-1 | 9 | 26 | 2.19 | %70.3 | 3.00 | %38.7 |
| Konyespor | TUR-1 | 10 | 26 | 2.32 | %68.6 | 3.31 | %38.2 |
| Gaziantap FK | TUR-1 | 12 | 26 | 1.83 | %57.4 | 2.45 | %34.9 |
| Çaykur Rizaspor | TUR-1 | 15 | 26 | 2.43 | %53.3 | 3.14 | %37.8 |
| Alanyespor | TUR-1 | 14 | 26 | 2.70 | %56.6 | 3.11 | %36.4 |
| Kasımpaşe | TUR-1 | 16 | 26 | 2.84 | %51.1 | 3.89 | %38.0 |
| Gençlerbirliğe | TUR-1 | 11 | 26 | 1.82 | %63.7 | 2.69 | %35.3 |
| Erzurumspar FK | TUR-1 | 9 | 26 | 1.75 | %69.9 | 2.54 | %36.1 |
| Bursespor | TUR-2 | 12 | 26 | 1.93 | %59.5 | 3.02 | %38.8 |
| Antalyespor | TUR-2 | 10 | 27 | 2.32 | %73.3 | 3.50 | %39.1 |
| Sivaspar | TUR-2 | 8 | 26 | 2.52 | %76.5 | 3.00 | %37.0 |
| Iğdar FK | TUR-2 | 10 | 26 | 1.81 | %67.6 | 3.22 | %36.7 |
| Batman Petrolspar | TUR-2 | 12 | 26 | 2.89 | %60.5 | 3.31 | %36.7 |
| İstanbolspor | TUR-2 | 8 | 26 | 2.97 | %76.5 | 3.33 | %37.4 |

## En değerli 100 oyuncu — havuz dünyası

Kural sayıları: starLowWage 0 · wageIncome 0 · peerValue 0 · askBelowValue 0 · oldAsYoung 0 · positionPremium 1 · wageValue 1 · wageValueAge 0 · rankGap 0

| Ölçüm | Sezon | İlk N | Değer medyanı | Haftalık ücret medyanı | Açılış talebi medyanı |
|---|---|---|---|---|---|
| oyun başı | 2026 | 100 | 71.8 M | 373 B | 112.5 M |
| oyun başı | 2026 | 1000 | 23.0 M | 105 B | 34.0 M |

| # | Oyuncu | Kulüp | Lig | Yaş | Mevki | Genel | Değer | Haftalık | Yıllık | Kalan yıl | Açılış talebi | Tutum | Ücret/değer | Değer sırası | Güç sırası | İşaret |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Lamine Yamall | FC Barcelone | ESP-1 | 18 | KNT | 93 | 235.0 M | 505 B | 30.1 M | 4.0 | 445.0 M | markup×1.15 key×1.5 longContract×1.1 | %12.8 | 1 | 1 |  |
| 2 | Kylien Mbappa | Real Madrit | ESP-1 | 27 | FV | 93 | 220.0 M | 890 B | 53.4 M | 3.0 | 415.0 M | markup×1.15 key×1.5 longContract×1.1 | %24.3 | 2 | 2 |  |
| 3 | Erling Haalend | Manchaster City | ENG-1 | 25 | FV | 92 | 195.0 M | 770 B | 46.1 M | 2.0 | 335.0 M | markup×1.15 key×1.5 | %23.6 | 3 | 3 |  |
| 4 | Ousmane Dembelo | Paris Saint-Germein | FRA-1 | 29 | FV | 92 | 185.0 M | 860 B | 51.5 M | 3.0 | 350.0 M | markup×1.15 key×1.5 longContract×1.1 | %27.8 | 4 | 4 |  |
| 5 | Pedro Pedry | FC Barcelone | ESP-1 | 23 | OS | 91 | 170.0 M | 745 B | 42.0 M | 3.0 | 325.0 M | markup×1.15 key×1.5 longContract×1.1 | %24.7 | 5 | 6 |  |
| 6 | Michael Olisse | FC Bayren Münchem | GER-1 | 24 | KNT | 90 | 150.0 M | 685 B | 41.0 M | 3.0 | 285.0 M | markup×1.15 key×1.5 longContract×1.1 | %27.3 | 6 | 7 |  |
| 7 | Jude Bellingam | Real Madrit | ESP-1 | 23 | OS | 89 | 135.0 M | 705 B | 39.9 M | 2.0 | 235.0 M | markup×1.15 key×1.5 | %29.6 | 7 | 15 |  |
| 8 | Bukayo Sako | Arsenel | ENG-1 | 24 | KNT | 89 | 115.0 M | 585 B | 34.9 M | 1.0 | 170.0 M | markup×1.15 key×1.5 shortContract×0.85 | %30.4 | 8 | 9 |  |
| 9 | Vinicio Junyor | Real Madrit | ESP-1 | 25 | KNT | 89 | 115.0 M | 810 B | 48.6 M | 1.0 | 170.0 M | markup×1.15 key×1.5 shortContract×0.85 | %42.2 | 9 | 14 |  |
| 10 | Julian Alvares | Atletiko Madrid | ESP-1 | 26 | FV | 88 | 115.0 M | 405 B | 24.2 M | 3.0 | 220.0 M | markup×1.15 key×1.5 longContract×1.1 | %21.1 | 10 | 21 |  |
| 11 | Khvicha Kvaratskhelya | Paris Saint-Germein | FRA-1 | 25 | KNT | 88 | 115.0 M | 630 B | 37.7 M | 2.0 | 200.0 M | markup×1.15 key×1.5 | %32.8 | 11 | 23 |  |
| 12 | Desire Douet | Paris Saint-Germein | FRA-1 | 21 | KNT | 87 | 115.0 M | 365 B | 21.8 M | 4.0 | 175.0 M | markup×1.15 starter×1.2 longContract×1.1 | %19.0 | 12 | 36 |  |
| 13 | Viktor Osimhan | Galatasaroy | TUR-1 | 27 | FV | 88 | 110.0 M | 360 B | 21.3 M | 3.0 | 210.0 M | markup×1.15 key×1.5 longContract×1.1 | %19.4 | 13 | 16 |  |
| 14 | Declan Ryce | Arsenel | ENG-1 | 27 | OS | 89 | 110.0 M | 645 B | 36.5 M | 1.0 | 160.0 M | markup×1.15 key×1.5 shortContract×0.85 | %33.2 | 14 | 10 |  |
| 15 | Jamal Musialla | FC Bayren Münchem | GER-1 | 23 | OS | 88 | 110.0 M | 530 B | 30.0 M | 2.0 | 160.0 M | markup×1.15 key×1.25 | %27.2 | 15 | 19 |  |
| 16 | Lautero Martinaz | Intar Milano | ITA-1 | 28 | FV | 88 | 110.0 M | 430 B | 25.7 M | 3.0 | 210.0 M | markup×1.15 key×1.5 longContract×1.1 | %23.3 | 16 | 22 |  |
| 17 | Joao Nevas | Paris Saint-Germein | FRA-1 | 21 | OS | 87 | 110.0 M | 345 B | 19.5 M | 4.0 | 190.0 M | markup×1.15 cover×1.35 longContract×1.1 | %17.7 | 17 | 37 |  |
| 18 | Alexander Isac | Liverpoul | ENG-1 | 26 | FV | 87 | 105.0 M | 645 B | 38.6 M | 3.0 | 200.0 M | markup×1.15 key×1.5 longContract×1.1 | %36.8 | 18 | 30 |  |
| 19 | Rafael Raphinia | FC Barcelone | ESP-1 | 29 | KNT | 89 | 105.0 M | 610 B | 36.4 M | 1.0 | 130.0 M | markup×1.15 key×1.25 shortContract×0.85 | %34.7 | 19 | 12 |  |
| 20 | Federico Valverdi | Real Madrit | ESP-1 | 27 | OS | 88 | 105.0 M | 530 B | 30.0 M | 4.0 | 160.0 M | markup×1.15 starter×1.2 longContract×1.1 | %28.6 | 20 | 20 |  |
| 21 | Dario Marasic | Hayduk Split | CRO-1 | 26 | STP | 90 | 105.0 M | 74 B | 4.2 M | 1.0 | 140.0 M | markup×1.15 key×1.5 shortContract×0.85 policySell×0.92 | %4.0 | 21 | 8 |  |
| 22 | William Salibo | Arsenel | ENG-1 | 25 | STP | 88 | 100.0 M | 455 B | 25.7 M | 2.0 | 175.0 M | markup×1.15 key×1.5 | %25.7 | 22 | 17 |  |
| 23 | Florian Wirts | Liverpoul | ENG-1 | 23 | OS | 87 | 100.0 M | 630 B | 35.6 M | 2.0 | 175.0 M | markup×1.15 key×1.5 | %35.6 | 23 | 28 |  |
| 24 | Hary Kaine | FC Bayren Münchem | GER-1 | 32 | FV | 91 | 100.0 M | 815 B | 48.7 M | 1.0 | 145.0 M | satmaz:thin markup×1.15 key×1.5 shortContract×0.85 | %48.7 | 24 | 5 |  |
| 25 | Achraf Hakimy | Paris Saint-Germein | FRA-1 | 27 | BEK | 88 | 99.0 M | 740 B | 41.7 M | 2.0 | 170.0 M | markup×1.15 key×1.5 | %42.2 | 25 | 24 |  |
| 26 | Pau Cubarsy | FC Barcelone | ESP-1 | 19 | STP | 86 | 98.5 M | 335 B | 18.9 M | 3.0 | 185.0 M | markup×1.15 key×1.5 longContract×1.1 | %19.2 | 26 | 49 |  |
| 27 | Cole Palmar | Chelsee | ENG-1 | 24 | OS | 87 | 96.0 M | 460 B | 26.0 M | 4.0 | 170.0 M | markup×1.15 key×1.5 longContract×1.1 policySell×0.92 | %27.1 | 27 | 32 |  |
| 28 | Kenan Yildaz | Juventos | ITA-1 | 21 | KNT | 86 | 95.0 M | 400 B | 23.9 M | 2.0 | 165.0 M | markup×1.15 key×1.5 | %25.2 | 28 | 54 |  |
| 29 | Gianluigi Donaruma | Manchaster City | ENG-1 | 27 | K | 89 | 94.5 M | 630 B | 35.7 M | 4.0 | 180.0 M | markup×1.15 key×1.5 longContract×1.1 | %37.7 | 29 | 11 |  |
| 30 | Rodri Hernandes | Manchaster City | ENG-1 | 30 | OS | 88 | 87.5 M | 555 B | 31.4 M | 4.0 | 165.0 M | markup×1.15 key×1.5 longContract×1.1 | %35.8 | 30 | 18 |  |
| 31 | Nuno Mendez | Paris Saint-Germein | FRA-1 | 24 | BEK | 88 | 87.5 M | 665 B | 37.6 M | 1.0 | 130.0 M | markup×1.15 key×1.5 shortContract×0.85 | %42.9 | 31 | 25 |  |
| 32 | Alessandro Bastone | Intar Milano | ITA-1 | 27 | STP | 87 | 86.0 M | 375 B | 21.2 M | 4.0 | 165.0 M | markup×1.15 key×1.5 longContract×1.1 | %24.6 | 32 | 34 |  |
| 33 | Gabriel Magalhaus | Arsenel | ENG-1 | 28 | STP | 87 | 84.5 M | 470 B | 26.6 M | 4.0 | 160.0 M | markup×1.15 key×1.5 longContract×1.1 | %31.4 | 33 | 26 |  |
| 34 | Nico Pez | Comu 1907 | ITA-1 | 21 | OS | 86 | 83.5 M | 78 B | 4.4 M | 3.0 | 160.0 M | markup×1.15 key×1.5 longContract×1.1 | %5.3 | 34 | 57 |  |
| 35 | Yan Diomandi | RB Leibzig | GER-1 | 19 | KNT | 84 | 83.0 M | 220 B | 13.1 M | 2.0 | 145.0 M | markup×1.15 key×1.5 | %15.8 | 35 | 91 |  |
| 36 | Moises Caiceda | Chelsee | ENG-1 | 24 | OS | 87 | 81.5 M | 500 B | 28.3 M | 1.0 | 110.0 M | markup×1.15 key×1.5 shortContract×0.85 policySell×0.92 | %34.7 | 36 | 31 |  |
| 37 | Arda Gülar | Real Madrit | ESP-1 | 21 | OS | 85 | 81.0 M | 385 B | 21.7 M | 3.0 | 125.0 M | markup×1.15 starter×1.2 longContract×1.1 | %26.9 | 37 | 75 |  |
| 38 | Bradley Barcolla | Paris Saint-Germein | FRA-1 | 23 | KNT | 85 | 78.0 M | 280 B | 16.8 M | 4.0 | 120.0 M | markup×1.15 starter×1.2 longContract×1.1 | %21.5 | 38 | 81 |  |
| 39 | Rayan Cherky | Manchaster City | ENG-1 | 22 | OS | 85 | 77.0 M | 355 B | 20.1 M | 2.0 | 105.0 M | markup×1.15 starter×1.2 | %26.1 | 39 | 63 |  |
| 40 | Aurelien Tchuameni | Real Madrit | ESP-1 | 26 | OS | 86 | 77.0 M | 495 B | 28.0 M | 4.0 | 115.0 M | markup×1.15 starter×1.2 longContract×1.1 | %36.3 | 40 | 51 |  |
| 41 | Martin Odegard | Arsenel | ENG-1 | 27 | OS | 86 | 76.5 M | 355 B | 20.1 M | 4.0 | 110.0 M | markup×1.15 policyKeep×1.15 longContract×1.1 | %26.2 | 41 | 39 |  |
| 42 | Estevao Wilian | Chelsee | ENG-1 | 19 | KNT | 83 | 75.5 M | 145 B | 8.7 M | 4.0 | 105.0 M | markup×1.15 starter×1.1 longContract×1.1 | %11.5 | 42 | 121 |  |
| 43 | Willian Pacha | Paris Saint-Germein | FRA-1 | 24 | STP | 86 | 75.5 M | 355 B | 20.0 M | 2.0 | 105.0 M | markup×1.15 starter×1.2 | %26.6 | 43 | 58 | positionPremium |
| 44 | Warren Zaire-Emory | Paris Saint-Germein | FRA-1 | 20 | OS | 84 | 74.5 M | 235 B | 13.3 M | 3.0 | 115.0 M | markup×1.15 starter×1.2 longContract×1.1 | %17.8 | 44 | 110 |  |
| 45 | Luiz Dias | FC Bayren Münchem | GER-1 | 29 | KNT | 86 | 74.0 M | 405 B | 24.2 M | 3.0 | 125.0 M | markup×1.15 cover×1.35 longContract×1.1 | %32.6 | 45 | 45 |  |
| 46 | Nico Wiliams | Athletik Bilbao | ESP-1 | 23 | KNT | 85 | 74.0 M | 125 B | 7.5 M | 2.0 | 130.0 M | markup×1.15 key×1.5 | %10.1 | 46 | 77 |  |
| 47 | Viktor Gyokeras | Arsenel | ENG-1 | 28 | FV | 85 | 72.5 M | 265 B | 15.9 M | 2.0 | 100.0 M | markup×1.15 starter×1.2 | %21.9 | 47 | 61 |  |
| 48 | Bruno Guimaraas | Newcastel United | ENG-1 | 28 | OS | 86 | 72.5 M | 365 B | 20.6 M | 4.0 | 140.0 M | markup×1.15 key×1.5 longContract×1.1 | %28.5 | 48 | 44 |  |
| 49 | Dayot Upamekano | FC Bayren Münchem | GER-1 | 27 | STP | 86 | 72.0 M | 420 B | 23.8 M | 3.0 | 110.0 M | markup×1.15 starter×1.2 longContract×1.1 | %33.0 | 49 | 46 |  |
| 50 | Nico Schloterbeck | Borusia Dortmond | GER-1 | 26 | STP | 86 | 72.0 M | 465 B | 26.3 M | 4.0 | 135.0 M | markup×1.15 key×1.5 longContract×1.1 | %36.5 | 50 | 47 |  |
| 51 | Marcas Thuran | Intar Milano | ITA-1 | 28 | FV | 85 | 71.5 M | 290 B | 17.3 M | 2.0 | 125.0 M | markup×1.15 key×1.5 | %24.2 | 51 | 78 |  |
| 52 | Ryan Gravenbirch | Liverpoul | ENG-1 | 24 | OS | 85 | 70.5 M | 400 B | 22.6 M | 3.0 | 105.0 M | markup×1.15 policyKeep×1.15 longContract×1.1 | %32.1 | 52 | 66 |  |
| 53 | Frenkie de Yong | FC Barcelone | ESP-1 | 29 | OS | 86 | 70.0 M | 580 B | 32.8 M | 3.0 | 135.0 M | markup×1.15 key×1.5 longContract×1.1 | %46.8 | 53 | 50 |  |
| 54 | Nicolo Barelle | Intar Milano | ITA-1 | 29 | OS | 86 | 69.0 M | 310 B | 17.5 M | 2.0 | 120.0 M | markup×1.15 key×1.5 | %25.4 | 54 | 53 |  |
| 55 | Francisco Trinceo | Sportin Lizbon | POR-1 | 26 | KNT | 85 | 68.5 M | 170 B | 10.2 M | 2.0 | 98.5 M | markup×1.15 key×1.25 | %14.8 | 55 | 82 |  |
| 56 | Enzo Fernandes | Chelsee | ENG-1 | 25 | OS | 85 | 68.0 M | 325 B | 18.4 M | 4.0 | 120.0 M | markup×1.15 key×1.5 longContract×1.1 policySell×0.92 | %27.0 | 56 | 67 |  |
| 57 | Martin Zubimendy | Arsenel | ENG-1 | 27 | OS | 85 | 67.0 M | 280 B | 15.8 M | 4.0 | 97.5 M | markup×1.15 policyKeep×1.15 longContract×1.1 | %23.6 | 57 | 60 |  |
| 58 | Alexis Mac Alister | Liverpoul | ENG-1 | 27 | OS | 85 | 67.0 M | 385 B | 21.8 M | 3.0 | 100.0 M | markup×1.15 starter×1.2 longContract×1.1 | %32.5 | 58 | 64 |  |
| 59 | Rafael Leau | AC Milen | ITA-1 | 27 | KNT | 86 | 67.0 M | 335 B | 20.1 M | 1.0 | 90.5 M | markup×1.15 key×1.5 shortContract×0.85 policySell×0.92 | %29.9 | 59 | 56 |  |
| 60 | Hugo Ekitiky | Liverpoul | ENG-1 | 24 | FV | 85 | 66.5 M | 335 B | 20.0 M | 1.0 | 75.0 M | markup×1.15 policyKeep×1.15 shortContract×0.85 | %30.1 | 60 | 65 |  |
| 61 | Joshua Kimich | FC Bayren Münchem | GER-1 | 31 | OS | 87 | 66.5 M | 525 B | 29.7 M | 2.0 | 115.0 M | markup×1.15 key×1.5 | %44.6 | 61 | 33 |  |
| 62 | Dominik Soboszlai | Liverpoul | ENG-1 | 25 | OS | 86 | 66.0 M | 430 B | 24.3 M | 1.0 | 77.5 M | markup×1.15 starter×1.2 shortContract×0.85 | %36.8 | 62 | 42 |  |
| 63 | Ruben Dyas | Manchaster City | ENG-1 | 29 | STP | 86 | 65.5 M | 460 B | 26.0 M | 4.0 | 105.0 M | markup×1.15 key×1.25 longContract×1.1 | %39.7 | 63 | 41 |  |
| 64 | Phil Fodan | Manchaster City | ENG-1 | 26 | OS | 86 | 65.0 M | 415 B | 23.5 M | 1.0 | 79.5 M | markup×1.15 key×1.25 shortContract×0.85 | %36.1 | 64 | 40 |  |
| 65 | Joao Pedra | Chelsee | ENG-1 | 24 | FV | 84 | 64.5 M | 285 B | 17.0 M | 2.0 | 85.5 M | markup×1.15 key×1.25 policySell×0.92 | %26.4 | 65 | 86 |  |
| 66 | Mike Maignen | AC Milen | ITA-1 | 30 | K | 87 | 64.5 M | 400 B | 22.6 M | 2.0 | 110.0 M | markup×1.15 key×1.5 | %35.1 | 66 | 35 |  |
| 67 | Aleksandar Pavlovich | FC Bayren Münchem | GER-1 | 22 | OS | 84 | 64.0 M | 300 B | 17.0 M | 4.0 | 97.0 M | markup×1.15 starter×1.2 longContract×1.1 | %26.5 | 67 | 90 |  |
| 68 | Jules Kounda | FC Barcelone | ESP-1 | 27 | BEK | 85 | 63.0 M | 410 B | 23.2 M | 4.0 | 110.0 M | markup×1.15 cover×1.35 longContract×1.1 | %36.8 | 68 | 73 |  |
| 69 | Ibrahima Konatte | Real Madrit | ESP-1 | 27 | STP | 85 | 63.0 M | 465 B | 26.3 M | 3.0 | 91.5 M | markup×1.15 policyKeep×1.15 longContract×1.1 | %41.7 | 69 | 74 |  |
| 70 | Ferran Torras | FC Barcelone | ESP-1 | 26 | FV | 84 | 62.0 M | 365 B | 21.8 M | 4.0 | 105.0 M | markup×1.15 cover×1.35 longContract×1.1 | %35.2 | 70 | 96 |  |
| 71 | Serhou Guirasy | Borusia Dortmond | GER-1 | 30 | FV | 85 | 61.0 M | 405 B | 24.2 M | 2.0 | 105.0 M | markup×1.15 key×1.5 | %39.7 | 71 | 72 |  |
| 72 | Fermin Lopes | FC Barcelone | ESP-1 | 23 | OS | 84 | 61.0 M | 355 B | 20.1 M | 3.0 | 92.5 M | markup×1.15 starter×1.2 longContract×1.1 | %32.9 | 72 | 95 |  |
| 73 | Anthony Gordonn | FC Barcelone | ESP-1 | 25 | KNT | 84 | 60.0 M | 370 B | 22.1 M | 3.0 | 100.0 M | markup×1.15 cover×1.35 longContract×1.1 | %36.9 | 73 | 93 |  |
| 74 | Federico Dimarko | Intar Milano | ITA-1 | 28 | BEK | 85 | 60.0 M | 275 B | 15.6 M | 4.0 | 115.0 M | markup×1.15 key×1.5 longContract×1.1 | %25.9 | 74 | 79 |  |
| 75 | Mason Greenwud | Olympique Marseile | FRA-1 | 24 | KNT | 84 | 59.5 M | 255 B | 15.2 M | 3.0 | 115.0 M | markup×1.15 key×1.5 longContract×1.1 | %25.6 | 75 | 111 |  |
| 76 | Bryan Mbeuma | Manchaster Unitad | ENG-1 | 26 | KNT | 84 | 59.0 M | 580 B | 34.7 M | 3.0 | 110.0 M | markup×1.15 key×1.5 longContract×1.1 | %58.8 | 76 | 87 |  |
| 77 | Scot McTominey | SSC Napolli | ITA-1 | 29 | OS | 85 | 59.0 M | 255 B | 14.4 M | 3.0 | 110.0 M | markup×1.15 key×1.5 longContract×1.1 | %24.4 | 77 | 80 |  |
| 78 | Vangelis Pavlitis | Benfika Lizbon | POR-1 | 27 | FV | 84 | 59.0 M | 190 B | 11.4 M | 4.0 | 93.5 M | markup×1.15 key×1.25 longContract×1.1 | %19.3 | 78 | 113 |  |
| 79 | Joan Garsia | FC Barcelone | ESP-1 | 25 | K | 86 | 57.5 M | 610 B | 34.5 M | 2.0 | 99.0 M | markup×1.15 key×1.5 | %59.9 | 79 | 48 |  |
| 80 | Christian Pulisec | AC Milen | ITA-1 | 27 | KNT | 84 | 57.0 M | 250 B | 15.0 M | 3.0 | 99.5 M | markup×1.15 key×1.5 longContract×1.1 policySell×0.92 | %26.3 | 80 | 105 |  |
| 81 | Dean Huisen | Real Madrit | ESP-1 | 21 | STP | 83 | 56.0 M | 265 B | 13.8 M | 2.0 | 64.5 M | markup×1.15 | %24.6 | 81 | 132 |  |
| 82 | Josko Gvardiel | Manchaster City | ENG-1 | 24 | STP | 85 | 55.5 M | 345 B | 19.5 M | 1.0 | 62.5 M | markup×1.15 policyKeep×1.15 shortContract×0.85 | %35.1 | 82 | 62 |  |
| 83 | Sandro Tonaly | Newcastel United | ENG-1 | 26 | OS | 85 | 55.5 M | 285 B | 16.1 M | 1.0 | 68.0 M | markup×1.15 key×1.25 shortContract×0.85 | %29.0 | 83 | 69 |  |
| 84 | Ademola Lookmann | Atletiko Madrid | ESP-1 | 28 | KNT | 84 | 55.0 M | 260 B | 15.6 M | 3.0 | 87.0 M | markup×1.15 key×1.25 longContract×1.1 | %28.3 | 84 | 101 |  |
| 85 | Bruno Fernandas | Manchaster Unitad | ENG-1 | 31 | OS | 86 | 54.5 M | 670 B | 37.8 M | 4.0 | 105.0 M | markup×1.15 key×1.5 longContract×1.1 | %69.4 | 85 | 43 | wageValue |
| 86 | Angelo Stiler | VfB Stutgart | GER-1 | 25 | OS | 84 | 54.5 M | 305 B | 17.2 M | 2.0 | 94.0 M | markup×1.15 key×1.5 | %31.6 | 86 | 92 |  |
| 87 | Mile Svilor | AS Rona | ITA-1 | 26 | K | 86 | 54.5 M | 285 B | 16.1 M | 4.0 | 105.0 M | markup×1.15 key×1.5 longContract×1.1 | %29.6 | 87 | 55 |  |
| 88 | David Rayo | Arsenel | ENG-1 | 30 | K | 86 | 54.0 M | 365 B | 20.6 M | 2.0 | 84.0 M | markup×1.15 cover×1.35 | %38.2 | 88 | 38 |  |
| 89 | Jeremy Doko | Manchaster City | ENG-1 | 24 | KNT | 83 | 54.0 M | 240 B | 14.3 M | 3.0 | 92.0 M | markup×1.15 cover×1.35 longContract×1.1 | %26.6 | 89 | 118 |  |
| 90 | Eduardo Camavinge | Real Madrit | ESP-1 | 23 | OS | 83 | 53.5 M | 315 B | 16.4 M | 3.0 | 67.5 M | markup×1.15 longContract×1.1 | %30.6 | 90 | 133 |  |
| 91 | Eberechi Ezi | Arsenel | ENG-1 | 28 | OS | 84 | 53.0 M | 250 B | 14.1 M | 2.0 | 73.0 M | markup×1.15 starter×1.2 | %26.7 | 91 | 83 |  |
| 92 | Dani Olmmo | FC Barcelone | ESP-1 | 28 | OS | 84 | 53.0 M | 345 B | 19.5 M | 3.0 | 80.5 M | markup×1.15 starter×1.2 longContract×1.1 | %36.8 | 92 | 94 |  |
| 93 | Jurrien Timbar | Arsenel | ENG-1 | 25 | BEK | 84 | 52.5 M | 265 B | 15.0 M | 4.0 | 79.5 M | markup×1.15 starter×1.2 longContract×1.1 | %28.6 | 93 | 84 |  |
| 94 | Lennart Karle | FC Bayren Münchem | GER-1 | 18 | OS | 80 | 52.0 M | 145 B | 7.5 M | 3.0 | 66.0 M | markup×1.15 longContract×1.1 | %14.5 | 94 | 370 |  |
| 95 | Rodrygo Goez | Real Madrit | ESP-1 | 25 | KNT | 83 | 52.0 M | 310 B | 18.5 M | 4.0 | 66.0 M | markup×1.15 longContract×1.1 | %35.6 | 95 | 130 |  |
| 96 | Antoine Semenya | Manchaster City | ENG-1 | 26 | KNT | 83 | 51.5 M | 265 B | 15.8 M | 4.0 | 75.0 M | markup×1.15 policyKeep×1.15 longContract×1.1 | %30.7 | 96 | 119 |  |
| 97 | Trent Alexander-Arnolt | Real Madrit | ESP-1 | 27 | BEK | 84 | 51.5 M | 385 B | 21.8 M | 2.0 | 80.0 M | markup×1.15 cover×1.35 | %42.3 | 97 | 98 |  |
| 98 | Marc Cucurela | Real Madrit | ESP-1 | 27 | BEK | 84 | 51.5 M | 400 B | 22.6 M | 4.0 | 75.0 M | markup×1.15 policyKeep×1.15 longContract×1.1 | %43.9 | 98 | 99 |  |
| 99 | Elliot Andersen | Notingham Forrest | ENG-1 | 23 | OS | 83 | 51.0 M | 215 B | 12.2 M | 3.0 | 97.0 M | markup×1.15 key×1.5 longContract×1.1 | %23.8 | 99 | 123 |  |
| 100 | Cody Gakpa | Liverpoul | ENG-1 | 27 | KNT | 83 | 50.5 M | 270 B | 16.1 M | 3.0 | 76.5 M | markup×1.15 starter×1.2 longContract×1.1 | %32.0 | 100 | 120 |  |
