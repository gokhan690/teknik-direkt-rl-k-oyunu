/**
 * Denge katsayıları. Maç motoru, ekonomi ve oyuncu gelişimi ayarlarının TEK yeri burasıdır;
 * başka dosyaya "sihirli sayı" yazılmaz. Değerler `npm run balance` raporuna göre ayarlanır.
 */
export const BALANCE = {
  player: {
    /** Mevki yatkınlığı 0 olan oyuncunun o mevkideki verimi (20'de 1). */
    familiarityFloor: 0.55,
    /** CA 100 oyuncunun taban piyasa değeri ve CA başına üstel artış. */
    valueBase: 1_500_000,
    valueGrowth: 0.076,
    /**
     * CA 100 oyuncunun haftalık maaşı ve CA başına üstel artış. V3'te 9100 (8500'de altı ülkeli dünyada maaş / gelir
     * %42-44'e iniyordu: şema 18 kalibrasyonundan sonra üst düzey oyuncu sayısı ve ücret beklentisi azaldı).
     */
    wageBase: 9_100,
    wageGrowth: 0.042,
    minWage: 250,
    minValue: 5_000,
    /** Yaşa göre değer çarpanı (indeks = yaş − 27; öncesi 1). */
    ageValue: [1, 0.96, 0.9, 0.8, 0.68, 0.55, 0.42, 0.32, 0.24, 0.18, 0.14, 0.1],
    /** Kalecilerde yaş eğrisi bu kadar yıl geç başlar. */
    keeperAgeShift: 2,
  },
  /**
   * Piyasa değeri yalnızca herkesin görebildiği bilgiden doğar: yaş, mevki, süre, performans, sözleşme ve emsal
   * bedeller. Gizli potansiyel (PA) hesaba girmez; fiyat etiketinden potansiyel okunamaz.
   */
  economy: {
    /** Yaşa göre piyasanın biçtiği "gelişme beklentisi" (yetenek puanı; indeks = yaş − 16, sonrası 0). */
    promiseByAge: [21, 19.5, 14.6, 11.4, 9.1, 6.2, 4.5, 3.1, 1.6, 0.8, 0.3],
    /** Genç oyuncuda (yaş ≤ youngAge) süre payının beklentiye etkisi: `promiseMid` payında nötr, pay başına eğim. */
    youngAge: 21,
    promiseMid: 0.3,
    promiseSlope: 0.6,
    /** Performansın beklentiye etkisi (performans çarpanındaki sapmanın katı). */
    promisePerf: 0.5,
    /** Maaş beklentisinde gelişme beklentisinin payı (yaş ≤ youngAge). */
    wagePromise: 0.5,
    /**
     * Gelişme beklentisi yetenek tavanına yaklaştıkça daralır: yetenek `promiseRoom[0]`a kadar tam, `promiseRoom[1]`de
     * (iç ölçekte genel 99) sıfır. Zaten dünya seviyesindeki gencin "daha da büyüyecek" payı sınırlıdır; yüksek yetenek
     * ile tam gençlik beklentisi üstel formülde çarpılıp milyar avroluk tahminler doğurmaz.
     */
    promiseRoom: [110, 186],
    /**
     * Pazarın derinliği: tahmin, en zengin kulübün yıllık gelirinin (itibar 10000, zenginlik 1) bu payına doğru
     * yumuşakça doyar: değer = D × (1 − e^(−ham / D)). Küçük değerler neredeyse hiç değişmez (10 M: −%2); en üstte bedel
     * alıcıların ödeme gücüyle sınırlanır (gerçekte rekor bonservis ≈ en büyük kulüp gelirinin dörtte biri).
     */
    valueDepth: 0.33,
    /** Performans: ortalama puanın (×10) `perfMid`ten sapması başına değer etkisi, sınırları ve tam güven için maç sayısı. */
    perfMid: 67,
    perfScale: 0.03,
    perfRange: [-0.15, 0.3],
    perfGames: 12,
    /** Süre: yaş > youngAge oyuncuda süre payının (0..1) `minutesMid`ten (kadro ortalaması) sapması başına değer etkisi; en az bu kadar maç oynanmış olmalı. */
    minutes: 0.2,
    minutesMid: 0.42,
    minMatches: 6,
    /** Mevki grubuna göre çarpan: kaleci, stoper, bek, merkez orta saha, kanat, forvet. */
    groupValue: [0.7, 0.93, 0.93, 1, 1.07, 1.14],
    /** Sözleşme: kalan süre `contractFull` günden azsa değer kademesiz düşer; bittiği gün `contractFloor` katına iner. */
    contractFloor: 0.5,
    contractFull: 730,
    contractCurve: 1.5,
    /**
     * Emsal bedeller: her bonservisli transfer, mevki grubunun çarpanını ödenen bedel / piyasa tahmini oranına
     * doğru iter (`heatAlpha`), çarpan zamanla 1'e döner (`heatBack`). `feeNorm`: olağan satışta bedel / tahmin oranı.
     * V3: `heatBack` 0,02 → 0,05. Bedel / tahmin oranı birkaç sezon sonra ~1,0-1,15'e oturunca (feeNorm'un altı) çarpan
     * 0,02'lik dönüşle tabana (0,8) yapışıyor, değer medyanı yalnız bu yüzden %15-20 düşüyordu.
     */
    heatAlpha: 0.06,
    heatBack: 0.05,
    heatRange: [0.8, 1.25],
    feeNorm: 1.37,
    /** Tahmin aralığının yarı genişliği: taban, genç oyuncu (yaş ≤ youngAge) ve az süre (pay < 0,25 ya da veri yok) ekleri. */
    band: 0.08,
    bandYoung: 0.1,
    bandLowMinutes: 0.1,
    /**
     * İstenen bedelin sözleşme bileşeni: satıcının pazarlık gücü kalan süreyle artar. `askLongYears` yıl ve üstü
     * kalan sözleşmede ×`askLong`; bir yıldan az kalmışsa oyuncu bedelsiz gidebileceği için ×`askShort`. Gizli
     * potansiyel bedele girmez (gözlemci fiyattan potansiyel çözemez).
     */
    askLongYears: 3,
    askLong: 1.1,
    askShort: 0.85,
    /** İlk 11'deki (kilit olmayan) oyuncunun bedel çarpanı. */
    askStarter: 1.2,
    /** Profilde (1–99 ve potansiyel yıldızı) genç ve az süre almış oyuncunun tahmin aralığına eklenen genişlik. */
    rawAge: 21,
    rawApps: 10,
    rawWidth: 2,
  },
  world: {
    /** Kulüp itibarından kadro ortalaması CA: taban + itibar × eğim. */
    caBase: 55,
    caPerRep: 0.01,
    /** Kadro kademelerinin ortalamadan farkı ve yayılımı: ilk 11, rotasyon, gençler. */
    tierOffset: [6, -4, -15],
    tierSpread: [5, 5, 6],
    /** Özellik profilinin keskinliği: kilit özellik ile ilgisiz özellik arasındaki fark. */
    profileSpread: 52,
    attrNoise: 11,
    /**
     * Şema 18 özellikleri: dayandıkları özelliklerin ortalamasının payı (kalanı mevki profili) ve kendi sapmaları
     * (`attrNoise` çarpanı). Aynı genel güçteki iki oyuncunun yeni özellikleri de farklılaşır.
     */
    parentShare: 0.55,
    childNoise: 0.8,
    squadSize: 26,
    /**
     * 1 Temmuz kadrosunda, sonradan başka paket kulübüne giden oyunculara (eski kulübünde sayılanlar) kadro planının
     * üstünde tanınan yuva (`worldRoster`). Fazlası yeni kulübünde erken başlar.
     */
    startSlack: 2,
    /** Başlangıç kadrosunda yabancı oyuncu olasılığı: itibar eşiğin üstündeyse itibarla artar. */
    foreignRepFrom: 3500,
    foreignPerRep: 0.00008,
    /** Adlı oyuncunun paket potansiyel farkının (pot − ovr) yetenek puanına çevrimi. */
    namedGrowth: 2.2,
    /**
     * Ortak genel güç ölçeği (bütün ligler): iç = taban + eğim × genel (1..99).
     * Paket puanı, motorun iç puanı ve ekrandaki genel güç bu tek doğruyla çevrilir.
     */
    ovrBase: -62,
    ovrSlope: 2.5,
    /** Paketteki güçlü/zayıf yönün özellik profiline etkisi (10..200 ölçeğinde). */
    traitBoost: 22,
    foreignMax: 0.45,
    freeAgents: 70,
    /** Dış pazar (yüklenmemiş ligler varsa): sezon başına serbest yabancı, örnek alınan büyük kulüp sayısı, düzey kayması/yayılımı. */
    /** Dünya kurulurken bir kulübün maaş yükü beklenen gelirinin en çok bu payı olur (fazlası orantılı kırpılır). */
    startWageShare: 0.5,
    importsPerSeason: 8,
    /**
     * Paketteki bütün ligli ülkeler yüklüyken (altı ülkeli / havuzlu dünya) dünyanın geri kalanından sezonda gelen
     * oyuncu (`importPlayers`). Başlangıç dünyasında CA ≥ 150 oyuncuların yarısı (~40) bu ülkelerde doğmuştur;
     * gelenler en büyük kulüplerin düzeyindedir ve ~9-10 sezon CA ≥ 150 kalır. 4 ile 10. sezonda CA ≥ 150 sayısı
     * 80'den 95-104'e çıktı (yerli yükselişle birlikte fazla); 2 ile istanbul/ankara/izmir 92/86/88 (düzeltmesiz 83/63/79).
     * V3 (şema 18 kalibrasyonu, 53 özellik): 3. Paket yıldızları yaşlanırken üst düzey artık eskisinden yavaş yenileniyor;
     * 2'de altı ülkeli dünyanın değer medyanı 10 sezonda ~%25 düşüyordu. `importCaShift` 7 → 11 (tek ülkede de gelen
     * serbestlerin düzeyi; tek ülkenin en üst %1 değeri yaşlanan paket yıldızlarıyla eriyordu).
     */
    importsWorld: 3,
    importClubs: 6,
    importCaShift: 11,
    importCaSpread: 7,
    /** Stadyum kapasitesi = taban + (itibar/10000)² × ölçek. */
    stadiumBase: 4_000,
    stadiumScale: 70_000,
    /**
     * Net açıklanan sözleşmenin bütçe maliyeti tahmini: brüt = net / (1 − oran). Türkiye'de üst lig takım sporcusu
     * ücretinde gelir vergisi stopajı (GVK geçici 72) %20 alınır; damga vergisi ve SGK payı dahil değildir.
     */
    dealNetTax: 0.2,
  },
  match: {
    /**
     * İkili mücadelede yetenek farkının etkisi: p = sigmoid((A − D) / skillScale). Büyüdükçe fark önemsizleşir.
     * V3: 73 → 76. 54 özellikle karar veren özellikler daha keskin ayrıştığından aynı CA farkı daha büyük üstünlük
     * veriyordu (tek ülkede beraberlik %22,5, 0-0 %5,7, 5+ farklı maç %2,4-2,6; hedef 23-28 / 6-9 / ≤2,5).
     */
    skillScale: 76,
    /** Ev sahibinin etkin özellik çarpanı. */
    homeAdvantage: 1.062,
    /** Moralin oyuncu gücüne etkisi: moral 0 → 1 − yarısı, moral 100 → 1 + yarısı. */
    moraleEffect: 0.04,
    /** Kondisyonun etkin özelliğe etkisi: çarpan = condFloor + (1 − condFloor) × kondisyon/100. */
    condFloor: 0.72,
    /** Günlük form yayılımı (istikrarsız oyuncuda en fazla ± bu kadar). */
    formSpread: 0.05,
    /** Bölge ağırlığının uzaklıkla düşüşü (koridor, dilim). */
    falloffX: 1.6,
    falloffY: 1.0,
    /** Eylem süreleri (sn). */
    time: { pass: 4.4, dribble: 5.2, cross: 5.5, long: 6, through: 4.5, shot: 5, goal: 58, foul: 26, corner: 28, goalKick: 22, penalty: 75, injury: 70, sub: 28, offside: 18, out: 12 },
    /** Tempo ayarının (1..3) eylem süresi çarpanı ve pas isabetine etkisi. */
    tempoTime: [1.14, 1, 0.88],
    tempoRisk: 0.014,
    /** Oyuncu talimatı çarpanları (az, dengeli, çok) ve hücum yönünün kulvar değiştirme olasılıkları. */
    instr: [0.65, 1, 1.4],
    laneSwitch: 0.3,
    laneFocus: 0.18,
    /** Yüklenilen kanat: kanada açılan kısa pasın o yana gitme olasılığı; uzun topta o kanadın payı (dengelide 0,25). */
    flankBias: 0.76,
    flankLong: 0.38,
    /**
     * Dilime göre eylem ağırlıkları: [pas, uzun top, dripling, ara pası, orta, uzak şut].
     * V3: uzak şut 0,016/0,034 → 0,014/0,029. 54 özellikle şutçular daha sık uzaktan deniyordu; tek ülkede
     * takım başına şut 14,08'e çıktı (hedef ≤14). Yeni değerle 13,6; gol ve beraberlik aralıkta kaldı.
     */
    actions: [
      [0.8, 0.2, 0, 0, 0, 0],
      [0.78, 0.13, 0.08, 0, 0, 0],
      [0.72, 0.08, 0.12, 0.03, 0, 0],
      [0.6, 0.04, 0.15, 0.03, 0.05, 0.014],
      [0.4, 0, 0.16, 0.04, 0.3, 0.029],
    ],
    /** Ceza sahasında: [şut, geri pas (kesme), dripling]. */
    boxActions: [0.6, 0.22, 0.18],
    /** Pas yönü olasılıkları dilime göre: [ileri, yan, geri]. */
    passDir: [[0.8, 0.2, 0], [0.62, 0.3, 0.08], [0.52, 0.34, 0.14], [0.46, 0.36, 0.18], [0.3, 0.45, 0.25]],
    /** Hedef dilime göre ileri pasın taban başarı oranı (dilim 1..5). */
    passBase: [0.94, 0.9, 0.85, 0.6, 0.32],
    passSide: 0.94,
    passBack: 0.97,
    passSpread: 0.16,
    /** Sayısal üstünlüğün (bölgedeki savunma payı) pas ve driplinge etkisi. */
    pressEffect: 0.22,
    mentalityForward: 0.1,
    dribbleBase: 0.4,
    dribbleSpread: 0.3,
    throughBase: 0.2,
    throughSpread: 0.3,
    offsideBase: 0.16,
    offsideLine: 0.05,
    /** Ofsayt tuzağı: ofsayt olasılığına ek; tuzak aşılırsa ara pasının başarısına ek. */
    trapOffside: 0.09,
    trapBeaten: 0.02,
    /** Kontra atak: top kazanıldıktan sonraki eylem penceresi; uzun top, ara pası ve ileri pas ağırlık çarpanları. */
    counterWindow: 3,
    counterLong: 1.4,
    counterThrough: 1.25,
    counterForward: 1.25,
    /** Kontrada ileri pas/ara pası başarısına ek ve rakibin savunma hattı/oyun anlayışı basamağı başına ek. */
    counterPass: 0.01,
    counterLine: 0.02,
    /** Karşı baskı: penceresi, rakibin pas isabetinden düşen pay, rakibi uzun topa itme çarpanı, 5 dk'lık ek yorgunluk. */
    counterPressWindow: 2,
    counterPressPass: 0.05,
    counterPressLong: 1.4,
    fatigueCounterPress: 0.1,
    /** Zaman geçirme (öndeyken, basamak başına): eylem süresi artışı ve ileri pas isteğindeki düşüş. */
    wasteTime: 0.07,
    wasteForward: 0.12,
    /** YZ öndeyken zaman geçirmeye başladığı dakikalar [biraz, çok]. */
    aiWasteFrom: [80, 88],
    /**
     * YZ menajerin maç içi kararları, karakter basamağına göre (1..5). subFrom: yorgun oyuncu değişikliğine
     * başladığı dakika (sabır). chaseFrom / allInFrom: gerideyken bir / iki basamak açıldığı dakika, holdFrom:
     * öndeyken kapandığı dakika (risk). guardAt: bir kanattan kaç yeni tehlikeli girişte orayı kapattığı (uyum),
     * guardMargin: öbür kanattan en az bu kadar fazla olmalı. reactAdapt: maç içinde rakibe tepki için gereken
     * en düşük uyum. coverSub: kırmızı karttan sonra kulübedeki adam, kaydırılan oyuncudan bu kat iyiyse girer.
     */
    coach: {
      subFrom: [50, 54, 58, 63, 68],
      chaseFrom: [72, 66, 60, 55, 50],
      allInFrom: [88, 83, 78, 73, 68],
      holdFrom: [60, 66, 72, 80, 91],
      guardAt: [7, 6, 5, 4, 3],
      guardMargin: 2,
      /** Rahat fark: bu kadar farkla öndeki menajer bu dakikadan sonra bir basamak geri çekilir ve zaman geçirir. */
      comfortLead: 3,
      comfortFrom: 55,
      /**
       * Beraberliğe razı: skor eşitken ve beraberlik geçerli sonuçken (lig, grup, ilk maç; turu belirleyen kupa maçı
       * değil) riski en çok `settleRisk` olan deplasman hocası `settleFrom` dakikasından sonra bir basamak geri çekilir.
       * Eşli ölçüm (6 tohum, 22 032 maç, aynı başlangıç): beraberlik +0,37 puan, 0-0 +0,42 puan; şut ve gol değişmedi.
       */
      settleFrom: 78,
      settleRisk: 3,
      reactAdapt: 2,
      coverSub: 1.08,
      /**
       * Skora göre değişiklik planı. subCond: skor eşitken (ve öndeki menajerin savunma / orta sahasında) bu
       * kondisyonun altındaki en yorgun oyuncu değişir; subBench: yedek, çıkan oyuncunun en az bu katı olmalı.
       * Gerideki menajer fark başına chaseSubEarly dakika erken başlar (en çok iki fark), orta saha ve hücumda
       * chaseCond altındaki herkesi (yani taze adam için hemen herkesi), savunmada ancak chaseKeepDef altına
       * düşeni değiştirir ve yedeğe chaseBench katı yeter. planFrom dakikasından sonra öndeki menajer forveti
       * ancak holdKeepAtt altına düşerse çıkarır; iki farkla gerideki menajer aynı dilimde iki değişiklik yapar.
       */
      subCond: 97,
      subBench: 0.84,
      planFrom: 60,
      chaseSubEarly: 5,
      chaseCond: 99.5,
      chaseKeepDef: 80,
      chaseBench: 0.8,
      holdKeepAtt: 84,
    },
    /**
     * Rakibin pas oyununu sahada okuma (match/reading.ts). Uzun top payı = uzun top / toplam pas. Ölçüm (60 maç,
     * pas talimatı başına): maç sonu payı kısa pasta 0,033–0,073, karışıkta 0,080–0,145, uzunda 0,148–0,229
     * (%5–%95). long / short: payın uzun / kısa sayıldığı eşik; back: "uzun" kanısından dönmek için payın
     * inmesi gereken düzey. adapt: okumayı yapabilen en düşük uyum. longs: "uzun oynuyorlar" demek için görülmesi
     * gereken uzun top sayısı, passes: kısa/karışık hükmü için gereken pas sayısı (uyum basamağına göre; uyumlu
     * hoca daha az gözlemle karar verir). formPasses: maç sonunda kulübün "sahada gösterdiği" pas oyununu
     * sınıflamak için gereken en az pas (azsa talimata bakılır).
     */
    read: {
      adapt: 3,
      longs: [99, 99, 18, 13, 10],
      passes: [999, 999, 160, 130, 100],
      long: 0.15,
      short: 0.08,
      back: 0.1,
      formPasses: 100,
    },
    /** Antrenman odağının maça katkısı: duran top çalışan takımın korner etkinliği, taktik çalışan takımın genel verimi. */
    drillSetPiece: 1.12,
    drillTactical: 1.006,
    /** Genişlik: orta ağırlığına etkisi; savunan takımın genişliğinin merkez/kanat pas isabetine etkisi. */
    widthCross: 0.15,
    widthDefence: 0.015,
    /**
     * Kanat kapatma (taktikte `guard`): takım bir kanada kayar. Rakibin o kanatta ileri yarıdaki pas, çalım,
     * ara pası ve orta başarısı ilk değer kadar düşer; bedeli olarak öbür kanatta ikinci değer kadar artar.
     * Ayar kapalıyken (0) hiçbir etkisi yoktur.
     */
    guardFlank: [0.08, 0.05],
    crossBase: 0.36,
    crossSpread: 0.25,
    crossBlockedCorner: 0.27,
    keeperClaim: 0.12,
    aerialBase: 0.3,
    aerialSpread: 0.3,
    clearCorner: 0.1,
    secondBall: 0.26,
    longBase: 0.42,
    longSpread: 0.3,
    /**
     * Şut türüne göre: beklenen gol, blok olasılığı, isabet tabanı. Sıra SHOT sabitleriyle aynı. V3: penaltı dışındaki
     * xG'ler ×0,94 (şutçu ve kaleci özelliklerinin eklenmesiyle maç başına gol 2,82'ye çıkmıştı, 0,94 ile 2,64;
     * `shotSkillOffset` gole neredeyse dokunmuyor).
     */
    shotXg: [0.088, 0.028, 0.084, 0.225, 0.052, 0.76],
    shotBlock: [0.22, 0.3, 0.06, 0.03, 0.2, 0],
    shotOnTarget: [0.46, 0.33, 0.39, 0.62, 0.37, 0.9],
    shotAimSpread: 0.2,
    shotGoalSpread: 0.55,
    /**
     * Penaltıda atıcı (`pen`) ile kalecinin penaltı kurtarma becerisi (`gkPen`) arasındaki farkın gol olasılığına etkisi
     * (V3). Eşit becerilerde isabetli vuruşun golle bitme olasılığı xG / isabet tabanıdır (≈ %84; toplam ≈ %76 gol,
     * %14 kurtarış, %10 dışarı); şutçu payı (`shotSkillOffset`) penaltıda eklenmez.
     */
    penSaveSpread: 0.35,
    /** Şutçu becerisine eklenen denge payı (ortalama şutçu ↔ ortalama kaleci eşitlensin diye). */
    shotSkillOffset: 23,
    blockedCorner: 0.3,
    blockedRetain: 0.2,
    saveCorner: 0.25,
    saveRebound: 0.07,
    post: 0.05,
    /** Fırsat kalitesi çarpanları: pasla, driplingle, kesme pasla, dönen topla, dar açıdan. */
    quality: { pass: 1, dribble: 1.12, cutback: 1.3, rebound: 1.35, angle: 0.5 },
    /** Faul olasılıkları. */
    foulOnPass: 0.0255,
    foulOnDribble: 0.15,
    foulAggression: 0.5,
    cautionedFoul: 0.3,
    /** Sarı kartlı savunmacının driplinge karşı müdahale becerisi çarpanı (ikinci sarıdan çekinir). */
    cautionedTackle: 0.9,
    yellow: 0.15,
    yellowDanger: 0.1,
    red: 0.003,
    redLastMan: 0.12,
    penaltyInBox: 0.45,
    freeKickShot: 0.5,
    freeKickCross: 0.3,
    /** Korner sonuçları: kafa şutu fırsatı, ikinci korner. */
    cornerChance: 0.26,
    cornerAgain: 0.06,
    /** Sakatlık: faul başına ve 5 dakikalık dilimde oyuncu başına. */
    injuryOnFoul: 0.012,
    injuryTick: 0.0007,
    /** 5 dakikada kondisyon kaybı tabanı ve ayar etkileri. */
    fatigue: 1.05,
    fatigueTempo: 0.12,
    fatiguePress: 0.14,
    /** Baskı ayarının savunma varlığına etkisi (rakip yarı sahada). */
    pressWeight: 0.14,
    /**
     * Hareket talimatları (taktikte mevki başına `mv` = [ileri koşu, genişlik, geri dönüş, pres], 0..2; 1 etkisizdir,
     * yani eski taktikler aynen oynar). `run`: koşu basamağı başına hücum konumunun ileri kayması (dilim), `runBox`:
     * ceza sahasında top bekleme ağırlığına etkisi. `inside` / `wide`: genişlik 0'da merkeze, 2'de çizgiye kayma.
     * `back`: geri dönüş basamağı başına savunma konumunun geri kayması (dilim). `press`: pres basamağı başına rakip
     * yarı sahadaki savunma varlığı; `pressLine`: presçinin savunma konumu ileri kayar. `pressFresh`: kondisyon ilk
     * değerin altındayken ek presin katkısı sıfır, ikincinin üstünde tamdır (yorgun pres işe yaramaz). `fatigue`:
     * koşu, geri dönüş ve presin 5 dakikalık yorgunluk payı (basamak başına; az yapan dinlenir). `expose`: top
     * kaybında açıkta kalma payı (koşu basamağı başına artar, geri dönüş basamağı başına azalır; 0..1).
     */
    move: {
      run: 0.3,
      runBox: 0.25,
      /**
       * Son üçte bire koşu: [koşan başına çarpan artışı, en düşük, en yüksek]. Koşan sayısı = ileri koşu talimatlı
       * oyuncular − koşmayan hücum hattı oyuncuları; dilim 3–4'te ileri pas, ara pası ve orta isteği çarpılır.
       */
      runPull: [0.06, 0.7, 1.3],
      /**
       * Geri dönüşün savunmadaki dikey erimi: [geri dönen, yukarıda kalan] oyuncunun kendi kalesine doğru düşüş
       * katsayısı çarpanı (1 etkisiz; küçük = yerinden geriye doğru daha geniş alanı kapatır).
       */
      reach: [0.55, 1.25],
      /**
       * İleri koşunun hücumdaki geriye doğru erimi: koşan oyuncunun (koşu talimatı 2) bulunduğu yerin gerisindeki
       * bölgelerde düşüş katsayısı çarpanı (1 etkisiz). Geç koşu hem ceza sahası önünde hem içinde pas seçeneği verir.
       */
      trail: 0.5,
      /**
       * Ortanın ceza sahasındaki sayı üstünlüğüne bağlılığı: başarı olasılığına
       * `boxPresence × (hücum payı − boxPresenceMid)` eklenir; hücum payı = ceza sahası ortasında hücum varlığı /
       * (hücum + savunma varlığı). Orta değer tipik bir maçtaki paya yakın seçildi: ortalama takımda etkisiz.
       */
      boxPresence: 0.8,
      boxPresenceMid: 0.4,
      /**
       * Ceza sahası çevresinin korunması: [geri dönen oyuncu başına pay, en çok]. Geri dönenler = orta saha ve hücum
       * hattında geri dönüş talimatı 2 olanlar − 0 olanlar. Pay rakibin şut kalitesini (penaltı hariç) bu oranda,
       * ceza sahasına pas isabetini `guardPass` katıyla düşürür.
       */
      guard: [0.035, 0.18],
      guardPass: 0.5,
      /**
       * Kanada açılan pasın yönü iki yandaki hücum varlığına göre eğilir: sol payı × (1 + laneLean × (sol − sağ) /
       * (sol + sağ)). Genişliği veren oyuncunun olduğu kanat daha çok top alır; simetrik yerleşimde etkisizdir.
       */
      laneLean: 1,
      inside: 0.45,
      wide: 0.2,
      back: 0.3,
      press: 0.2,
      pressLine: 0.15,
      pressFresh: [55, 80],
      fatigue: [0.07, 0.04, 0.08],
      expose: [0.5, 0.3],
    },
    /**
     * Geçiş anı. `window`: top kaybından sonra rakibin bu kadar eylemi boyunca açıkta kalan oyuncular savunmaya
     * katılamaz (`expose`: tam açıkta kalanın savunma varlığından düşen pay). Kırılan pres: önde basan takımın
     * (pres talimatlı oyuncu sayısı `brokenFrom` ve üstü) rakibi, kendi üçüncü bölgesinde başladığı atağı top
     * kaybetmeden orta çizginin ötesine (dilim 3+) taşırsa
     * `brokenWindow` eylem boyunca basan oyuncuların orta ve geri alandaki varlığı `brokenGap` kadar düşer;
     * hızlı stoperler ve libero kaleci açığın `brokenCover` kadarını kapatır (kapama becerisi `coverMid`
     * çevresinde ölçülür, `coverScale` başına tam etki).
     */
    trans: {
      window: 2,
      /** Top kazanıldıktan sonraki ilerlemenin ölçüldüğü süre (oyun saniyesi). */
      breakSecs: 10,
      expose: 0.45,
      brokenFrom: 3,
      brokenWindow: 3,
      brokenGap: 0.3,
      brokenCover: 0.6,
      coverMid: 95,
      coverScale: 60,
      sweeper: 0.25,
    },
    /**
     * Pas riski ayarı (taktikte `risk`: 1 güvenli, 2 dengeli, 3 riskli; 2 etkisizdir). Sıra [güvenli, riskli].
     * `forward`: ileri pas isteği çarpanı; `through`: ara pası ağırlığı; `longShot`: uzak şut ağırlığı; `pass`:
     * kısa pas isabetine ek; `escape`: güvenli oyunda baskı altındayken (bölgedeki savunma payı `escapeAt`
     * üstünde) uzun topa kaçış çarpanı. `outletRun` / `outletFeet`: kontrada ilk hedef seçimi (taktikte `outlet`):
     * arkaya koşuda ara pası ve uzun top ağırlığı ile alıcının koşu becerisi öne çıkar, ayağa oyunda uzun top
     * hedef oyuncuya gider ve tutulursa kontra penceresi `outletHold` eylem uzar.
     */
    riskDial: {
      forward: [0.8, 1.12],
      through: [0.55, 1.3],
      longShot: [0.6, 1.0],
      pass: [0.012, -0.012],
      escape: 1.8,
      escapeAt: 0.56,
      outletRun: 1.25,
      outletTarget: 1.5,
      outletHold: 1,
    },
    /**
     * Rakibin "top saklama" oyununu sahada okuma: rakip en az `passes` pas yaptıysa ve bunların içinde yana ve
     * geriye oynanan kısa pasların payı `short` ve üstündeyse hoca bunu rölanti sayar. Gözü kara hoca (risk
     * `pressRisk`+) takımı dinçse (ortalama kondisyon `pressCond`+) önde basar, diğerleri yerinde bekler.
     */
    holdRead: { passes: 60, short: 0.42, pressRisk: 3, pressCond: 62 },
    /**
     * YZ hocasının maç içi plan kararları: önde baskı için en az `pressCond` ortalama kondisyon ve `pressRisk`
     * risk iştahı gerekir; öndeyken sabrı `holdPatience` ve üstü olan hoca top saklar (rölanti), riski
     * `defendRisk` ve altı olan kapanır (defans), diğerleri kontraya çekilir.
     */
    coachPlan: { pressCond: 62, pressRisk: 3, holdPatience: 4, defendRisk: 2 },
    /** Uzatma dakikası sınırları: [ilk yarı en az, en çok, ikinci yarı en az, en çok]. */
    addedTime: [1, 4, 2, 9],
    /** Biriken duraklamanın uzatmaya yansıyan payı. */
    addedShare: 0.45,
    /**
     * V3 özelliklerinin bileşik beceri dışındaki maç etkileri. Hepsi ortalama oyuncuda (iç ölçek 100) etkisizdir;
     * değer 100'ün üstündeyse olumlu, altındaysa olumsuz yönde, `(değer − 100) / 100` başına bu kadar.
     * - `discipline`: taktik disiplin, rol ve oyuncu talimatlarının (şut, dripling, ara pası eğilimi) ne kadar
     *   uygulandığı; alışkanlığın talimata karşı gelme payı da bununla düşer (`adherence` sınırları içinde).
     * - `teamPress`: takım oyunu, rakip yarı alandaki baskı varlığına çarpan (pres eşgüdümü).
     * - `concentration`: yorgunlukla (kondisyon kaybı başına) savunma becerilerinin düşüşü ya da korunması.
     * - `resolve`: geride kalan takımda en yüksek liderlik ve oyuncunun kararlılığı (yarı yarıya) bütün becerilere.
     * - `clutch`: baskı altında performans; son `clutchFrom` dakikasında skor farkı en çok 1 iken ve penaltıda
     *   şut becerisine.
     * - `sweep`: kalecinin çıkış becerisi (`gkOut`) ara pasının isabetinden düşer.
     * - `fitness`: maç içi yorulmada dayanıklılık ile doğal kondisyonun payları [dayanıklılık, doğal kondisyon].
     * - `sport`: sportmenlik (gizli 1..20, ortası 11) başına sarı kart olasılığı farkı.
     */
    attr: {
      discipline: 0.35,
      adherence: [0.6, 1.25],
      teamPress: 0.12,
      concentration: 0.18,
      resolve: 0.06,
      clutch: 0.12,
      clutchFrom: 75,
      sweep: 0.05,
      fitness: [0.7, 0.3],
      sport: 0.006,
    },
    /**
     * Alışkanlıkların maç etkisi (V3; bkz. match/habits.ts).
     * - `obey`: talimata uyma payı [en az, ortalama oyuncu, en çok, taktik disiplin katsayısı, takım oyunu katsayısı].
     *   Talimata ters alışkanlık `1 − obey` payıyla işler; bu pay `clashFrom` ve üstündeyse çatışma sayılır.
     * - `agree`: talimatla aynı yöndeki alışkanlığa ek pay.
     * - `lane` / `ay` / `expo` / `press`: koridor kayması, hücum dilimi, top kaybında açıkta kalma ve pres eki.
     * - `load`: çok koşan alışkanlığın yorulma eki. `chip` / `trick`: aşırtma ve gösterişin beceri payı.
     * - `fit` / `clash` / `fitCap`: plana uyan (ters düşen) alışkanlık başına ve çatışma başına beceri çarpanı, sınırı.
     * - `place` / `power`: plase ve sert vuruşta [isabet eki, isabetli şutun gol çarpanı].
     * - `argue`: hakemle tartışanın faulünde sarı kart eki (sportmenlik düştükçe artar).
     * - `punch`: yumruklayan kalecinin çıkış çarpanı ve topu tutmak yerine uzaklaştırma payı.
     */
    habit: {
      obey: [0.15, 0.55, 0.95, 0.45, 0.15],
      agree: 0.15,
      clashFrom: 0.3,
      lane: 0.35,
      ay: 0.3,
      expo: 0.15,
      press: 0.4,
      load: 0.06,
      chip: 0.02,
      trick: 0.05,
      fit: 0.012,
      clash: 0.01,
      fitCap: 0.04,
      place: [0.04, 0.96],
      power: [-0.04, 1.07],
      argue: 0.05,
      punch: [1.15, 0.5],
    },
  },
  tactics: {
    /**
     * YZ menajerlerinin diziliş tercihi ağırlıkları (FORMATIONS sırasıyla): 4-4-2, 4-2-3-1, 4-3-3, 4-1-4-1, 3-5-2, 5-3-2,
     * 4-4-1-1, 3-4-3, 4-3-1-2, 4-1-2-1-2, 4-2-2-2, 4-3-2-1, 4-5-1, 4-1-2-3, 4-2-4, 4-1-3-2, 3-4-2-1, 3-4-1-2, 3-1-4-2,
     * 5-4-1, 5-2-3, 5-2-1-2.
     */
    formationWeight: [10, 16, 14, 8, 7, 4, 5, 4, 3, 3, 3, 2, 3, 6, 1, 2, 5, 3, 2, 3, 2, 2],
  },
  rating: {
    base: 6.12,
    /** Olay puanlarının tabana eklenmeden önceki çarpanı (dağılımın genişliği). */
    spread: 0.85,
    /**
     * Hatta göre katsayılar: [kaleci, savunma, orta saha, hücum]. Her hat kendi işinden puan alır: savunmacı top
     * kapma, araya girme ve hava topundan; orta saha pas ve kilit pastan; hücumcu şut ve golden; kaleci kurtarıştan.
     */
    passOk: [0.004, 0.007, 0.009, 0.008],
    passFail: [0.03, 0.035, 0.04, 0.03],
    key: [0.2, 0.22, 0.22, 0.2],
    dribOk: [0.1, 0.1, 0.1, 0.1],
    dribFail: [0.05, 0.05, 0.05, 0.05],
    tackle: [0.1, 0.1, 0.1, 0.08],
    intercept: [0.05, 0.06, 0.05, 0.04],
    aerialWon: [0.05, 0.06, 0.05, 0.05],
    onTarget: [0.12, 0.12, 0.12, 0.12],
    shotOff: [0.03, 0.03, 0.03, 0.04],
    goal: [1.2, 1.1, 1.0, 0.9],
    assist: [0.6, 0.6, 0.55, 0.5],
    save: [0.24, 0.2, 0.2, 0.2],
    foul: 0.05,
    lost: [0.03, 0.03, 0.03, 0.025],
    yellow: 0.2,
    red: 1.3,
    /** Yenen gol başına. */
    conceded: [0.2, 0.16, 0.06, 0.03],
    /** Gol yememe primi (en az 60 dakika oynayana). */
    cleanSheet: [0.6, 0.45, 0.1, 0],
    /** Kaleci: rakibin beklenen golü ile yenen gol farkı başına (beklenenden az yediyse artı). */
    keeperXg: 0.3,
    win: 0.25,
    loss: 0.15,
    /** Bu dakikadan az oynayanın puanı tabana doğru çekilir. */
    fullMinutes: 30,
    /**
     * Bu dakikadan az oynayanın puanı maç raporunda görünür ama sezon ortalamasına ve form listesine yazılmaz:
     * birkaç dakikalık oyunun puanı tabana yakın çıkar (olay yok) ve ortalamayı tabana çeker.
     */
    minRated: 15,
  },
  finance: {
    /** Yıllık gelir ölçeği: taban × exp(büyüme × itibar/10000) × ülke zenginliği. */
    incomeBase: 390_000,
    incomeGrowth: 7.75,
    /** Ödeme gücü çarpanı (bkz. `payFactor`). */
    payRefIncome: 30_000_000,
    payExp: 0.55,
    payMin: 0.4,
    payMax: 7,
    startBalanceShare: 0.45,
    transferBudgetShare: 0.15,
    /** Sezon devrinde transfer bütçesi: kasanın bu payı, en çok beklenen gelirin `transferBudgetIncome` payı. */
    transferBudgetCash: 0.6,
    transferBudgetIncome: 0.25,
    wageBudgetSlack: 1.12,
    /** Beklenen yıllık gelirin kalemlere dağılımı. */
    ticketShare: 0.2,
    tvShare: 0.34,
    sponsorShare: 0.3,
    prizeShare: 0.16,
    /** İşletme gideri: beklenen gelirin payı (aylık ödenir). */
    operationsShare: 0.28,
    /** Yayın gelirinin lig içinde eşit dağıtılan kısmı; kalanı itibara göre. */
    tvEqual: 0.2,
    /** Ödül havuzunda şampiyonun payı sonuncunun bu kadar katıdır. */
    prizeTopRatio: 4,
    /** Maaş bütçesi: beklenen gelirin bu payı / 52. */
    wageBudgetShare: 0.68,
    /** Kasadaki paranın yıllık maaş bütçesine eklenen payı. */
    reserveWageShare: 0.12,
    /** Sezon sonunda sahibin müdahalesi: kasa beklenen gelirin bu katını aşarsa fazlası alınır, bu katının altına inerse açık kapatılır. */
    ownerCap: 0.9,
    ownerFloor: -0.15,
    /** Stadyum doluluğu: taban + ev sahibi itibarı + rakip itibarı + form. */
    fillBase: 0.42,
    fillHomeRep: 0.4,
    fillAwayRep: 0.12,
    fillForm: 0.06,
    /** Bilet fiyat düzeyleri (0..4): fiyat çarpanı ve seyirci çarpanı. */
    ticketPrice: [0.7, 0.85, 1, 1.15, 1.3],
    ticketCrowd: [1.12, 1.06, 1, 0.9, 0.78],
    /** Kombine: kapasitenin payı = taban + itibar payı + geçen sezonun sırası; fiyat düzeyine göre çarpan; maç başı indirim. */
    seasonBase: 0.14,
    seasonRep: 0.22,
    seasonPos: 0.08,
    seasonCrowd: [1.25, 1.12, 1, 0.85, 0.7],
    seasonDiscount: 0.8,
    /** Sponsor teklifleri [1 yıl, 3 yıl, 2 yıl + primli]: tutar çarpanı, süre, prim çarpanı; sıraya göre ±yayılım. */
    sponsorOffers: [[1.05, 1, 0], [0.97, 3, 0], [0.9, 2, 0.22]],
    sponsorPos: 0.08,
    /** Kredi: sınır (beklenen gelirin payı), yıllık faiz, aylık zorunlu anapara payı; eksi kasaya yıllık faiz. */
    debtLimit: 0.4,
    debtRate: 0.07,
    debtRepay: 0.03,
    overdraftRate: 0.12,
    /** Finansal kural: sezonluk maaş / işletme geliri bu oranı aşarsa gelecek sezonun transfer bütçesi kısılır. */
    wageRule: 0.8,
    wageRulePenalty: 0.5,
    /** Aylık kapanış geçmişi (ay). */
    monthsKept: 24,
    /**
     * Kulüp sahibinin tutumu (0 temkinli, 1 dengeli, 2 yatırımcı): sezon sonunda tavanı aşan kasanın çekilen payı
     * (satış kazancı ayrıca korunur) ve tabanın altındaki açığın sahibin cebinden kapattığı payı (kalanı banka
     * kredisine çevrilir, kredi sınırı yetmezse kulüp eksi kasayla sezona girer). `ownerMix`: kulüplerin tutuma
     * göre dağılımı (birikimli eşikler).
     */
    ownerTake: [1, 0.9, 0.75],
    ownerGive: [0.25, 0.6, 1],
    ownerMix: [0.3, 0.8],
    /** Net satış kazancının (satış − alım) kasada bırakılan payı; ertesi sezonun transfer bütçesine eklenen payı. */
    ownerKeepSales: 1,
    reinvestShare: 0.8,
    /** Kıta kupası gelirinin ertesi sezonun maaş bütçesine eklenen payı. */
    euroWageShare: 0.35,
    /**
     * Mali baskı (1) ve kriz (2): maaş/gelir oranı kural sınırını aşınca ya da borç sınırın `stressDebt` payını
     * geçince baskı; kasa tabanın altında kaldıysa ya da kural aşımı ile ağır borç birlikteyse kriz. Baskıda transfer
     * bütçesi `stressBudget[1]` ile çarpılır ve maaş bütçesi bugünkü yükte donar; krizde bütçe sıfırdır, maaş
     * bütçesi yükün `crisisWage` payına iner ve kulüp sezon içinde beklenen gelirin `crisisSell` payı kadar satış
     * yapmak zorundadır (satıcı istenen fiyatın `crisisDiscount` payına razı olur).
     */
    stressDebt: [0.5, 0.8],
    stressBudget: [1, 0.5, 0],
    crisisWage: 0.95,
    crisisSell: 0.08,
    crisisDiscount: 0.8,
  },
  facility: {
    maxLevel: 10,
    /** Antrenman/altyapı yükseltmesi: maliyet = beklenen gelir × (taban + seviye × artış); süre gün. */
    costBase: 0.05,
    costStep: 0.012,
    days: 120,
    daysStep: 15,
    /** Stadyum: kapasite artışı (oran, en az koltuk), koltuk başına maliyet = beklenen gelir payı / kapasite, süre, üst sınır. */
    stadiumGrow: 0.1,
    stadiumMinSeats: 1000,
    stadiumCost: 0.14,
    stadiumDays: 240,
    stadiumMax: 90_000,
    /** Bakım: yılda beklenen gelir × pay × (antrenman + altyapı seviyesi) / 20. */
    upkeep: 0.06,
    /** YZ: kasa beklenen gelirin bu payını aşınca, itibarının hak ettiği seviyeye kadar yatırım yapar. */
    aiCash: 0.55,
  },
  sim: {
    /**
     * Günlük kondisyon toparlanması (dayanıklılık 100 için). En az `heavyMins` dakika oynanan maçtan sonraki
     * `slowNights` gece toparlanma `slowRecovery` katına iner (bacaklar ağırdır), sonra tam hızla sürer. Bir
     * maçın yorgunluğu bir haftada tümüyle atılır (3 × 0,25 + 4 = 4,75 gecelik toparlanma) ama üç dört günde
     * atılmaz: haftada iki maç oynayan oyuncu yorgunluk biriktirir, rotasyon bu yüzden gerçek bir karardır
     * (bkz. career/rotation.ts).
     */
    recovery: 6.8,
    slowNights: 3,
    slowRecovery: 0.25,
    heavyMins: 45,
    /** Maç hazırlığı: 90 dakikada kazanılan, haftada kaybedilen. */
    sharpGain: 14,
    sharpDecay: 4,
    sharpFloor: 30,
    /**
     * Sakatlıktan dönüş: `backDays` gün boyunca maç eksiği olan oyuncunun tekrar sakatlanma riski artar (dönüş
     * gününde, maç hazırlığı tabandayken × (1 + backRisk); süre ve maç hazırlığıyla doğrusal söner).
     */
    backDays: 21,
    backRisk: 1.5,
    /**
     * Sezon öncesi kampı (1 Temmuz – lig başlangıcı): herkes tatilden en çok `prepHoliday` maç hazırlığıyla döner;
     * kampta çalışan oyuncu haftada `prepGain` kazanır (`prepCap`'e kadar). İzinli ya da sakat oyuncu kampı kaçırır.
     */
    prepHoliday: 50,
    prepGain: 6,
    prepCap: 80,
    /** Cezaya götüren sarı kart sayısı ve kırmızı kart cezaları (maç): ikinci sarı, doğrudan. */
    /** Ligde kaç sarı kartın bir maç ceza getirdiği (lig kuralına yazılır; kupalarınki `cup.yellowLimit`). */
    yellowLimit: 4,
    redBan: [1, 2],
    /** Antrenman sakatlığı: oyuncu başına haftalık olasılık (yatkınlık 10 için). */
    trainingInjury: 0.0045,
    /**
     * Hastalık (grip, mide üşütmesi…): kulüplü oyuncu başına haftalık olasılık. Hasta oyuncu 3–9 gün oynayamaz;
     * döndüğünde kondisyonu en çok `illnessCond` olur (zayıf düşer), maç hazırlığı `illnessSharp` azalır. Hastalık
     * sakatlık değildir: tekrar sakatlanma riskini (`backRisk`) artırmaz. Yardımcı antrenör dönüşten sonraki
     * `illDays` gün oyuncuyu ayrıca anar.
     */
    illness: 0.003,
    illnessCond: 78,
    illnessSharp: 6,
    illDays: 10,
    /** Sonuca göre moral değişimi: galibiyet, beraberlik, mağlubiyet. */
    moraleResult: [4, 0, -4],
    moraleDrift: 0.08,
  },
  /** Basın toplantısı: ton (0 sert/temkinli, 1 sakin, 2 iddialı/sahiplenen) → moral ve güven etkisi (soru başına). */
  press: {
    /** Maç önü moral etkisi: [favori, zayıf taraf]. */
    preMorale: [[-1, 1], [0, 0], [1, 2]],
    /** İddialı yanıt başına: maç kazanılırsa / kazanılmazsa güven değişimi. */
    promiseKept: 1,
    promiseBroken: -2,
    /** Maç sonu etkiler: [mağlubiyet, beraberlik, galibiyet]. */
    postMorale: [[-2, -1, -2], [0, 0, 0], [2, 1, 1]],
    postBoard: [[1, 0, -1], [0, 0, 0], [-1, 0, 0]],
    /** Olaya bağlı sorular: kaptan bu kadar maç üst üste ilk 11'e alınmazsa (ve her bu kadar maçta bir) sorulur. */
    benchMatches: 3,
    /** Galibiyetsiz / galibiyet serisi kaç maçta soru olur; sonra her `runEvery` maçta bir yinelenir. */
    runWinless: 3,
    runWins: 4,
    runEvery: 3,
    /** Yeni transfer kaç gün "yeni" sayılır; uzun sakatlık en az kaç gün; aynı oyuncu aynı konuda kaç günde bir sorulur. */
    signingDays: 10,
    injuryDays: 21,
    askAgainDays: 60,
    /** "Gelecek hafta oynayacak" sözü: sıradaki maçın günü; takvimde maç yoksa bu kadar gün, en çok `pledgeMaxDays`. */
    pledgeDays: 10,
    pledgeMaxDays: 21,
    /**
     * Olay sorularının etkisi, ton başına [ilgili oyuncu, öteki liderler, bütün kadro, yönetim, gazetecinin güveni].
     * Konu sırası: kaptan yedek, tutulan söz, tutulmayan söz, galibiyetsiz seri, galibiyet serisi, yeni transfer,
     * ayrılmak isteyen oyuncu, sakat yıldız; ardından gerçek maç ve transfer olayları: maç önü iddiası (yalnızca
     * hafıza kaydı, sorulmaz), tutulmayan maç iddiası, ağır mağlubiyet, kırmızı kart, satılan oyuncu, "kalacak"
     * denen oyuncunun satılması, söz günü oynayamayan oyuncu; maç içi plan değişikliği: öndeyken koruyan plana
     * geçip gol yemek (oyuncuları sorumlu tut, değerlendireceğiz, karar benimdi) ve geride/berabereyken hücum
     * planına geçip gol atmak (oyuncuların işi, değerlendireceğiz, değişiklik işe yaradı). Oyuncuya düşen pay
     * kişiliğe ve kadro rolüne göre ölçeklenir.
     */
    events: [
      [[-3, -1, 0, 1, 0], [-1, 0, 0, 0, 0], [3, 0, 0, 0, 0]],
      [[0, 0, 0, 0, -3], [0, 0, 0, 0, 0], [1, 0, 0, 0, 2]],
      [[-2, -1, 0, 0, -6], [0, 0, 0, 0, -2], [2, 0, 0, -1, 4]],
      [[0, 0, -1, 1, 0], [0, 0, 0, 0, 0], [0, 0, 1, -1, 0]],
      [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 1, 0, 0]],
      [[-1, 0, 0, 0, 0], [0, 0, 0, 0, 0], [2, 0, 0, 0, 0]],
      [[-3, 1, 0, 0, 0], [0, 0, 0, 0, 0], [3, 0, 0, 0, 0]],
      [[-1, 0, 1, 0, 0], [0, 0, 0, 0, 0], [2, 0, -1, 0, 0]],
      [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
      [[0, 0, -1, 0, -2], [0, 0, 0, 0, -1], [0, 0, 1, -1, 2]],
      [[0, 0, -2, 1, 0], [0, 0, 0, 0, 0], [0, 0, 1, -1, 0]],
      [[-3, 0, 0, 1, 0], [0, 0, 0, 0, 0], [2, 0, 0, 0, -1]],
      [[0, -1, 0, 1, 0], [0, 0, 0, 0, 0], [0, 1, 0, -1, 1]],
      [[0, 0, 0, -2, -3], [0, 0, 0, 0, -1], [0, 0, 0, 0, 2]],
      [[-2, 0, 0, 0, -2], [0, 0, 0, 0, 0], [1, 0, 0, 0, 1]],
      [[0, -1, -1, 0, 0], [0, 0, 0, 0, 0], [0, 1, 1, -1, 1]],
      [[0, 1, 1, 0, 0], [0, 0, 0, 0, 0], [0, -1, 0, 1, -1]],
    ],
    /**
     * Kaptan sözü: söz günü maçına sakatlık, ceza ya da milli takım yüzünden çıkamayan oyuncu en çok bu kadar gün
     * içinde dönecekse söz dönüşündeki ilk maça ertelenir, yoksa düşer.
     */
    pledgeExcuseDays: 21,
    /** Takip sorusu (tutulan / tutulmayan söz vb.) yanıtlanmazsa bu kadar gün sırada bekler; aynı gazeteci sonraki toplantıda sorar. */
    followDays: 30,
    /** Maç önü iddiası ("kazanacağız"): iddiayı duyan gazetecinin güveni [kazanıldı, kazanılamadı]; hafızada tutulan kayıt sayısı. */
    promiseTrust: [2, -3],
    promiseKeep: 3,
    /** Ağır mağlubiyet sorusu en az bu farkla kaybedilince sorulur. */
    heavyMargin: 3,
    /** Satılan oyuncu sorusu: kadronun en güçlü `soldTop` oyuncusu ayarındaysa (ya da bonservis haber eşiğini geçtiyse). */
    soldTop: 5,
    /** "Kalacak" sözü: oyuncu bu kadar gün kulüpte kalırsa tutulmuş sayılır; gazetecinin güveni [tutuldu, tutulmadı]. */
    stayDays: 120,
    stayTrust: [3, -6],
    /**
     * Aynı açıklamayı farklı dinleyen gruplar: yeni transfer (`newDays` gün), kadro dışı kalan yıldız (rolü ≤ 1 ya da
     * kadronun en güçlü `starTop` oyuncusundan biri; sağlam olduğu hâlde ilk 11'de yok), genç oyuncu (en çok `youthAge` yaş),
     * kaptan (yeni transfer değilse; soyunma odası adına dinler: iddiayı sahiplenir, temkine aldırmaz; maç sonunda
     * takımı eleştiren yanıtı ağır alır, sahiplenmeyi olağan sayar).
     * Kadro geneline dönük yanıtın tonu başına ek moral, [grup][ton]: maç önü (temkinli, sakin, iddialı) ve maç
     * sonu (eleştir, sakin, sahiplen). Pay kişiliğe ve role göre ölçeklenir.
     */
    newDays: 45,
    starTop: 5,
    youthAge: 21,
    audiencePre: [[-1, 0, 2], [0, 0, -2], [1, 0, -1], [0, 0, 1]],
    audiencePost: [[-1, 0, 1], [2, 0, -2], [-2, 0, 2], [-2, 0, 0]],
    /** Bir toplantıda bir grubun toplam payı (ölçeklenmeden önce) en çok bu kadar olur. */
    audienceMax: 3,
    /** Sözün sonucu: [oyuncu, öteki liderler, profesyonelliği düşük takım arkadaşları, yönetim, gazetecinin güveni]. */
    pledgeKept: [4, 1, 0, 0, 8],
    pledgeBroken: [-8, -2, -1, -1, -12],
    /** Tutulmayan sözü kişisel alan takım arkadaşı: profesyonelliği bu değerin altında olanlar. */
    grudgePro: 9,
    /** Tutulmayan sözde oyuncunun ölçekli tepkisi bu kadar ağırsa (ya da söz ikinci kez tutulmadıysa) ayrılmak ister. */
    wantAwayAt: -11,
    /** Oyuncu tutulmayan sözü bu kadar gün hatırlar: o sürede yeni söze inanmaz. */
    memoryDays: 365,
    /** Gazetecinin güveni: başlangıç, "güvenmiyor" ve "güveniyor" eşikleri. Güvenmeyen gazeteci yönetime dönük olumsuz etkiyi ikiye katlar. */
    trustStart: 50,
    hostile: 35,
    friendly: 65,
    /** Kişisel tepki ölçeği: kadro rolü (kilit oyuncu … genç), kaptanlık payı, gizli özellik puanı başına adım, sınırlar. */
    roleNeg: [1.3, 1.15, 1, 0.85, 0.7],
    rolePos: [0.8, 0.9, 1, 1.15, 1.3],
    captainNeg: 0.2,
    traitStep: 0.04,
    scaleMin: 0.4,
    scaleMax: 1.9,
  },
  /** Haber olacak en düşük bonservis. */
  news: { feeMin: 2_000_000 },
  /** Milli takımlar. */
  intl: {
    squad: 23,
    keepers: 3,
    /** Eleme döngüsü kaç sezon sürer; turnuva döngünün son yazında oynanır. */
    cycle: 2,
    /** Bu sayıya kadar ülke elemeyi çift devreli oynar; daha kalabalık gruplar tek devreli. */
    doubleMax: 6,
    /**
     * Sezon içindeki milli aralar: [ay, gün]; her arada bir eleme maç günü oynanır. 2026'dan başlayan resmî takvim
     * (ligler): eylül sonu – ekim başında tek uzun ara (iki maç günü buraya düşer), kasım ve mart araları.
     */
    breaks: [[9, 23], [10, 1], [11, 11], [3, 25]],
    /** Aralara sığmayan eleme maç günleri turnuvasız yazın oynanır: en erken başlangıç [ay, gün] (resmî haziran arası). */
    summer: [6, 10],
    /** Turnuva yazı: yarı finallerin en erken günü [ay, gün]; final bir maç arası sonra. */
    finals: [6, 16],
    /** Yaz maç günleri arası en çok gün. */
    summerGap: 5,
    /** Yaz maçından sonra milli oyuncunun izni (gün): eleme maçı / turnuva maçı. İzin bitene kadar kulübünde oynayamaz, çalışamaz. */
    restQual: 14,
    restFinals: 28,
    // --- ligler başlangıç ---
    /** Dünya turnuvası: konuk sayısı, çeyrek finallerin en erken günü [ay, gün], turnuva maçından sonraki izin (gün). */
    worldGuests: 4,
    worldFinals: [6, 10],
    restWorld: 31,
    /** Konuk ülkenin kadrosunda dünyada bulunmayan oyuncuların sayıldığı itibar düzeyi (tahmin: güçlü bir üst lig ortası). */
    guestRep: 7600,
    // --- ligler son ---
    /** Milli aradaki maç gününden sonra aranan en çok boş gün. */
    restAfter: 3,
    injury: 0.006,
    missingCa: 40,
    historyKept: 30,
  },
  /** Ödüller ve kariyer kayıtları. */
  records: {
    /** Ayın oyuncusu için gereken en az puanlı maç (son 5 içinde). */
    monthMinGames: 3,
    monthKept: 24,
    careerKept: 40,
  },
  /** Personel. Görev sırası: yardımcı, antrenör, gözlemci, sağlıkçı. */
  staff: {
    /** Kulüp başına en çok ve dünya kurulurken verilen kişi sayısı. */
    slots: [1, 3, 3, 2],
    initial: [1, 2, 2, 1],
    extraScoutRep: 6000,
    /** Kulüp personelinin niteliği: taban + itibar payı, sapma. */
    skillBase: 5,
    skillRep: 10,
    skillSd: 2.2,
    /** Havuz: görev başına boşta kişi, ortalama nitelik ve sapma. */
    pool: 10,
    poolSkill: 9,
    poolSd: 3.6,
    /** Haftalık maaş = taban × nitelik² / 100 × görev katsayısı (adıma yuvarlanır). */
    wageBase: 1500,
    roleWage: [1.5, 1, 0.8, 0.9],
    wageStep: 50,
    severanceWeeks: 8,
    retireAge: 66,
    /** Antrenörlerin gelişime, sağlık ekibinin sakatlık süresine en çok etkisi (±). */
    coachGrowth: 0.15,
    physioDays: 0.2,
    /** Yardımcı: bu niteliğin altında öneri vermez; bu niteliğin üstünde en iyi tonu bilir. */
    adviceMin: 7,
    adviceSharp: 13,
  },
  /** Kadro dinamikleri: moralin haftalık yöneldiği hedef = taban + etkenler; sözler ve konuşmalar. */
  dynamics: {
    base: 60,
    targetMin: 8,
    targetMax: 95,
    /** Forma süresi: etkenin sayılması için kulübün oynamış olması gereken maç ve kulüpteki en az gün. */
    minPlayed: 6,
    minDays: 45,
    /** (oynadığı oran − rolün beklediği oran) × ölçek; alt ve üst sınır. */
    playingScale: 30,
    playingMin: -12,
    playingMax: 6,
    /** Son 5 lig maçının puanı (0..15) − orta × ölçek. */
    resultsMid: 7,
    resultsScale: 0.4,
    /** Maaş sırası yetenek sırasından bu kadar gerideyse / ilerideyse. */
    wageGap: 5,
    wageLow: -4,
    wageHigh: 2,
    /** Liderlerin ortalama morali − taban, bu oranla takıma yansır. */
    leaderShare: 0.15,
    leaderMax: 5,
    /** Uyum (0..100) − 50, bu oranla. */
    cohesionShare: 0.08,
    hope: 3,
    wantAway: -10,
    listed: -5,
    /** Sözleşmesi bu kadar gün içinde biten (genç/yedek olmayan) oyuncunun belirsizliği. */
    contractDays: 180,
    contract: -3,
    /** Ayrılma isteği: moral ve hedef bu değerlerin altındaysa doğar; ikisi de üstündeyse söner. */
    awayMorale: 32,
    awayTarget: 48,
    settleMorale: 60,
    settleTarget: 55,
    /** Lider sayısı ve etkili oyuncu sayısı. */
    leaders: 3,
    influential: 5,
    /** Sözler: süre (gün) [forma, sözleşme, ayrılma], forma sözü için gereken maç, tutulunca / tutulmayınca moral. */
    promiseDays: [60, 45, 120],
    promiseApps: 4,
    promiseKept: 8,
    promiseBroken: -15,
    /** Birebir görüşme: aynı oyuncuyla iki görüşme arası en az gün. */
    talkCooldown: 21,
    /** Övgü: form ortalaması (×10) eşikleri ve etkileri. */
    praiseForm: [70, 64],
    praise: [4, 2, 0],
    /** Eleştiri: kötü formda profesyonel oyuncu / diğerleri / haksız eleştiri. */
    criticiseForm: 64,
    criticisePro: 12,
    criticise: [3, -3, -5],
    /** Söz verince anlık moral [forma, sözleşme, ayrılma]. */
    promiseNow: [6, 5, 6],
    /** İkna: sadakat + profesyonellik + zar(0..10) bu eşiği geçerse kalır. */
    persuadeNeed: 26,
    persuade: [8, -3],
    /** Sözleşme sözü yalnızca bitişine bu kadar gün kalmışsa verilebilir. */
    contractTalkDays: 550,
    /**
     * Takım konuşması: [an][bağlam][ton] → moral. An: maç önü, devre, maç sonu. Bağlam: maç önü favori/denk/zayıf;
     * devre ve maç sonu geride/berabere/önde. Ton: 0 sakin, 1 yüreklendir, 2 sert, 3 öv.
     */
    team: [
      [[1, 0, 2, -1], [1, 2, 0, 0], [2, 3, -2, 0]],
      [[0, 2, 3, -3], [1, 2, 1, -1], [2, 1, -2, 2]],
      [[0, 1, 2, -3], [1, 1, 0, 0], [1, 1, -3, 3]],
    ],
    /** Devre arası etkisi yalnızca o maçta geçerlidir ve bu katsayıyla büyür. */
    halfScale: 2,
    /** Maç önünde favori sayılmak için itibar farkı. */
    favGap: 300,
  },
  /** Yönetim güveni, menajer değişimi ve iş piyasası. */
  /**
   * YZ menajerin maç planı (career/matchPlan.ts). edgeScale: ilk 11 gücü oranındaki farkın mentaliteye çevrimi
   * (tam uyumlu menajerde); riskLean: risk iştahının (−1..1) mentalite itişi; homeLean: saha itişi.
   * adaptFrom: rakibe göre pres, hat ve kanat ayarı için gereken en düşük uyum. closeEdge: rakibe basmak için
   * kadronun en fazla bu kadar zayıf olabileceği; deepEdge: derine yerleşmek için gereken güç açığı.
   * tiredCond: ilk 11 ortalama kondisyonu bunun altındaysa tempo ve pres düşer. weakFlank: rakibin iki beki
   * arasındaki güç farkı bu oranı aşarsa zayıf olana yüklenilir (uyum basamağına göre; düşük uyum bakmaz).
   */
  plan: {
    edgeScale: 5,
    riskLean: 0.5,
    homeLean: 0.05,
    adaptFrom: 3,
    closeEdge: 0.04,
    deepEdge: 0.07,
    tiredCond: 86,
    weakFlank: [9, 9, 0.1, 0.07, 0.045],
    /** Oyun planı sağa çevrilir: sağ kanat oyuncuları soldakilerden bu oranda iyiyse (yüklenilen kanat yoksa). */
    sideMargin: 1.05,
    /**
     * Rövanş: ilk maçta bu kadar farkla öndeki menajer skoru korur (temkinli menajer tek farkta da);
     * gerideki menajer fark kadar (en çok legChaseMax) açılır. lessonDanger: ilk maçta bir kanattan en az bu
     * kadar tehlikeli giriş olduysa ve öbür kanattan lessonMargin fazlaysa uyumlu menajer rövanşta ders alır
     * (yediği kanadı kapatır, bulduğu kanada yüklenir).
     */
    legProtect: 2,
    legChaseMax: 2,
    lessonDanger: 5,
    lessonMargin: 3,
    /**
     * Rakip gözlemi (career/observe.ts): kulübün sahada gösterdiği oyun en çok `seenMax` maç saklanır. Maç önü
     * tahmini, analiz ekibinin (gözlemciler) niteliğine göre son `seenDepth` maça bakar: [gözlemci yok, ortalama
     * nitelik < 8, < 14, daha iyi]. Bir eğilim, bakılan maçların yarısından fazlasında görüldüyse tahmin sayılır.
     */
    seenMax: 5,
    seenDepth: [1, 2, 3, 5],
  },
  /**
   * Rotasyon kararı: iki maç arası en çok `gapDays` günse karar kullanıcının önüne gelir. `tiredAt`: sonraki
   * maça bu kondisyonun altında girecek oyuncu "yorgun" sayılır; "yorgunları dinlendir" seçeneği en çok
   * `restMax` oyuncuyu dinlendirir. `minSquad`: dinlendirme sonrası maç kadrosunda kalması gereken oyuncu sayısı.
   */
  rotation: {
    gapDays: 4,
    tiredAt: 90,
    restMax: 5,
    minSquad: 14,
    /** Yedeğin asa göre "belirgin" sayılan tarz farkı (özellik grubu ortalaması, 10..200 ölçeğinde). */
    styleGap: 8,
    /** Rotasyonun karşılığı (son kararın sonucu) ana sayfada sonraki maçtan sonra bu kadar gün gösterilir. */
    payoffDays: 6,
  },
  board: {
    /** Aylık: beklenen sıradan her basamak sapma için güven değişimi ve sınırları. */
    perPlace: 1.2,
    maxGain: 5,
    maxDrop: 9,
    /** Sezon sonu: basamak başına değişim ve sınır; kupa şampiyonluğu primi. */
    seasonPerPlace: 3,
    seasonMax: 25,
    cupBonus: 12,
    /** Ay kontrolünden önce oynanmış olması gereken en az lig maçı. */
    minGames: 8,
    /** Güven bu değerin altına inerse uyarı / kovulma (sezon içi ve sezon sonu). */
    warnAt: 35,
    fireAt: 18,
    fireAtSeason: 30,
    /** Yeni menajere tanınan süre (gün). */
    grace: 150,
    /** Boş koltuk bu kadar gün sonra YZ menajerle dolar. */
    vacancyDays: 14,
    /** Kullanıcının başvurabileceği kulüp: kulüp itibarı ≤ menajer itibarı × oran. */
    jobRepRatio: 1.08,
    /** Kovulunca menajer itibarı bu oranla çarpılır; kapısı açılan kulüp sayısı. */
    firedRep: 0.88,
    firedOffers: 3,
    /** Sezon sonunda menajer itibarı, performansın karşılığına bu oranda yaklaşır. */
    repDrift: 0.3,
    /** Boştaki menajer havuzu: kulüp sayısına oranı; emeklilik yaşı. */
    pool: 0.2,
    retireAge: 68,
    /**
     * Sezon sonu kıta kupası değerlendirmesi: beklenen aşamadan her basamak sapma için güven değişimi ve sınırı.
     * Beklenti sezon başında kupadaki itibar sırasından doğar: sıra, o aşamaya kalan takım sayısının `euroShare`
     * katı içindeyse o aşama beklenir (16 takımlı lig aşamasında 1. sıra final, 2. sıra yarı final …).
     */
    euroPerStage: 4,
    euroMax: 12,
    euroShare: 0.5,
    /**
     * Sezon sonu bütçe değerlendirmesi (yalnızca kullanıcı; YZ kulüplerinde bütçeyi menajer yönetmez): haftalık
     * maaş faturası sezon başında tanınan bütçenin içindeyse prim, bütçeyi aştıysa ceza, maaş/gelir kuralı
     * çiğnendiyse daha ağır ceza.
     */
    budgetKept: 2,
    budgetOver: -4,
    budgetRule: -6,
  },
  /**
   * Kart ve ceza düzeni (bkz. player/discipline.ts). `carryRed`: kırmızı karttan kalan ceza yeni sezona taşınır mı
   * (kapsam sırasıyla: lig, ulusal kupalar, kıta kupaları). `wipeAfterTies`: kıta kupasında bu kadar eşleşmeli
   * eleme turu (4 = çeyrek final) bitince tek sarılar silinir; ön eleme bitince de silinir.
   */
  discipline: {
    carryRed: [true, true, true],
    wipeAfterTies: 4,
  },
  /**
   * Kupalar: penaltı atışlarında tek vuruşun isabet olasılığı. Atan oyuncunun vuruş becerisi (duran top,
   * bitiricilik, soğukkanlılık) ile karşısındaki kalecinin kurtarış becerisi (refleks, bire bir, çeviklik)
   * taban değerlerden saptıkça olasılık oynar.
   */
  cup: {
    /** Kupa türüne göre kaç sarı kartın bir maç ceza getirdiği (ulusal kupa, süper kupa, üç kıta kupası). */
    yellowLimit: [2, 2, 3, 3, 3],
    /**
     * Kıta kupalarına katılım, ülke sırasına göre (sıradan sonraki ülkeler son satırı kullanır). Harf kupadır
     * (A üst, B orta, C alt); büyük harf doğrudan lig aşaması, küçük harf ön eleme. K / k orta kupadaki ulusal
     * kupa şampiyonu yeridir. Yerler lig sırasıyla dolar. 2026/27 erişim listesine göre: ilk dört ülkenin ilk
     * dört kulübü üst kupanın lig aşamasına doğrudan girer, beşinci ülkenin dördüncüsü ön eleme oynar; orta
     * kupaya kupa şampiyonu ve ligin sıradaki kulübü, alt kupaya sonraki kulüp(ler) girer. Altı ülkelik dünyada
     * üç kupanın da kurulabilmesi için orta ve alt kupanın yerleri ölçeklenmiştir (gerçekte alt kupaya ülke
     * başına bir kulüp, ön elemeden girer).
     */
    access: ['AAAAKBCc', 'AAAAKBCc', 'AAAAKBCc', 'AAAAKBCc', 'AAAaKbCc', 'AAaKbCc'],
    /** Arka plan ülkesinden dünyaya alınan kulüp sayısı (erişim satırındaki yer sayısı kadar). */
    backgroundClubs: 8,
    // --- ligler başlangıç ---
    /**
     * Kıta havuzu (hafif kıta ülkeleri) dünyadayken kullanılan erişim tablosu, ülke sırasına göre: 2026/27 erişim
     * listesinin tek play-off turuna indirgenmiş hâli. Harfler: A üst kupanın lig aşaması; a üst kupa play-off'u
     * (lig yolu), m üst kupa play-off'u (şampiyonlar yolu); B orta kupanın lig aşaması, K ulusal kupa şampiyonunun
     * orta kupadaki lig aşaması yeri; b orta kupa play-off'u, k kupa şampiyonunun orta kupa play-off yeri; c alt
     * kupa play-off'u. Toplamlar resmî düzendeki gibidir: üst kupa 29 doğrudan + 14 play-off (7 kazanan), orta kupa
     * 17 doğrudan + 24 play-off (12 kazanan) + üst kupadan düşen 7, alt kupa 48 play-off (24 kazanan) + orta kupadan
     * düşen 12; her lig aşaması 36 takımdır. Ara eleme turları oynanmaz: erken turlardan başlayan şampiyonlar
     * (23. sıradan sonrası) alt kupa play-off'undan girer. Sıradan sonraki ülkeler son satırı kullanır.
     */
    accessFull: [
      'AAAAAKBc', 'AAAAAKBc', 'AAAAKBc', 'AAAAKBc', 'AAAaKBc', 'AAaKBc', 'AaKBc', 'AaKbc', 'AKbcc', 'AKbcc',
      'Akbcc', 'Akbcc', 'mkbc', 'mkbc', 'mkbc', 'mkc', 'mkc', 'mkc', 'mkc', 'mkc', 'mkc', 'mkc',
      'kcc', 'kcc', 'kcc', 'kcc', 'cc',
    ],
    /** Kıta havuzlu dünyada lig aşamasının takım sayısı (yeterli kulüp yoksa en büyük çift sayıya iner). */
    phaseSize: 36,
    /** Hafif kıta ülkesinin kısa liginde kulüp başına en az maç (çift devre bu sayıya varana dek tekrarlanır). */
    lightMatches: 10,
    /** Kıta havuzu kulübündeki oyuncunun saklanan sezon geçmişi satırı (öbür oyuncularda 80). */
    lightHistory: 6,
    /**
     * Kıta havuzlu dünyada başlangıç ülke katsayısı: gerçek sıraya (paketteki `coefRank`) göre sezonluk değer,
     * [sıra, değer] noktaları arasında doğrusal. Beş sezonluk geçmiş bu değerle doldurulur; böylece tek sezonun
     * sonucu sıralamayı altüst etmez. Ölçek oyunun sezonluk katsayı ölçeğidir (2025 sıralamasındaki puanların
     * oranı korunur: 1. sıra 115,2; 10. sıra 43,9; 30. sıra 19,6).
     */
    coefSeed: [[1, 1650], [5, 1050], [10, 630], [15, 500], [25, 335], [30, 280], [38, 170], [55, 40]],
    /**
     * Kıta havuzlu dünyada katsayı puanı: ön eleme maçlarının puanı bu oranla sayılır; üst kupanın lig aşamasına
     * katılan kulüp başına ek puan (galibiyet 2 puan ölçeğinde).
     */
    coefQualShare: 0.5,
    coefTopBonus: 6,
    /** Lig aşaması kurasında torbalar: aynı ülkeden rakip sayısı sınırı ve yerel arama adımı. */
    potCap: 2,
    potSearch: 400,
    // --- ligler son ---
    /** Kıta kupası maç kuralları: değişiklik hakkı ve yedek kulübesi. */
    contSubs: 5,
    contBench: 12,
    /** Kıta kupası listesi: en çok oyuncu; bu yaşa kadar olanlar listeye girmeden oynar. */
    listSize: 25,
    listYouthAge: 21,
    /**
     * Kıta kupası gelirleri (€), kupaya göre [üst, orta, alt]: ön eleme katılımı, lig aşaması katılımı, lig
     * aşamasında galibiyet ve beraberlik, geçilen eleme turu başına (tur sırasıyla çarpılır), şampiyonluk.
     */
    moneyQual: [400_000, 250_000, 150_000],
    // --- b9 başlangıç ---
    // Üst kupanın lig aşaması 16 kulüp × 6 maçtan 22 kulüp × 8 maça çıktı (2026/27 düzeni). Toplam ödül havuzu
    // aynı kalsın diye üst kupanın katılım payı 14 → 9,5 milyon; maç başı ödül, gerçekte 6 maçtan 8 maça
    // geçişteki oranla (×0,75) 1,8 → 1,35 milyon ve 0,6 → 0,45 milyon oldu. Orta ve alt kupa değişmedi.
    moneyEntry: [9_500_000, 4_000_000, 2_800_000],
    moneyWin: [1_350_000, 450_000, 350_000],
    moneyDraw: [450_000, 150_000, 120_000],
    // --- b9 son ---
    moneyRound: [5_000_000, 1_200_000, 700_000],
    moneyWinner: [6_000_000, 2_500_000, 1_500_000],
    /** Sezon sonu itibar: kıta puanı (galibiyet 2, beraberlik 1, eleme maçı +1) başına itibar, kupaya göre. */
    // b9: üst ve orta kupada lig aşaması 6 maçtan 8 maça çıktı; sezonluk itibar kazancı aynı kalsın diye ×6/8.
    repPerPoint: [7, 4, 3],
    /** Transfer çekiciliği: o sezon kıta kupasında oynayan kulübün itibarına eklenen pay, kupaya göre. */
    appeal: [450, 250, 150],
    penBase: 0.76,
    penAttr: 120,
    penPerAttr: 0.002,
    penKeeper: 110,
    penPerKeeper: 0.0015,
    /** Kalede kimse yoksa sayılan kurtarış becerisi; olasılığın alt ve üst sınırı. */
    penNoKeeper: 10,
    penMin: 0.45,
    penMax: 0.95,
    /** Kondisyonu sıfır olan oyuncunun beceri kaybı (oran); seri sonu tur sınırı. */
    penTired: 0.12,
    penMaxRounds: 40,
    /**
     * Uzatma: turu belirleyen maçta (tek maç ya da rövanş) toplam skor eşitse iki 15 dakikalık devre oynanır,
     * eşitlik sürerse penaltılara gidilir. Kupa türüne göre (ulusal kupa, süper kupa, üç kıta kupası, yükselme
     * play-off'u): süper kupada uzatma yoktur, doğrudan penaltılar atılır. extraSubs: uzatmada tanınan ek
     * değişiklik hakkı.
     */
    extraTime: [true, false, true, true, true, true],
    extraSubs: 1,
  },
  /** Hızlı sonuç modeli (tam motorla oynanmayan ligler): gol sayısı takım gücünden Poisson dağılımıyla çıkar. */
  quick: {
    /**
     * Takım başına ortalama gol, CA farkı başına etki (üstel), ev sahibi avantajı. `level`: iki takımın ortalama
     * gücü `levelMid`'in üstündeyse gol beklentisi artar (CA başına, üstel). Tam motorla aynı fikstürlerde ölçülen
     * eğilime göre ayarlıdır (3672 maç): tam motorda gol farkı CA farkı başına 0,076, toplam gol ortalama CA başına
     * +0,011 değişir, ev / deplasman gol oranı 1,40'tır. Eski değerlerle (strength 0,024, home 0,22, düzey etkisi
     * yok) hızlı motor güç farkına yarı yarıya duyarlıydı (eğim 0,036) ve üst liglerde maç başına ~0,3 gol eksik
     * üretiyordu. Tam eşleşme strength 0,05 ister; o değerde altı ülkeli denge koşusunda maaş / gelir oranı
     * 44,5'e (alt sınır 45) düştüğü için 0,04'te bırakıldı (eğim ~0,06; kadro gücü ↔ puan korelasyonu 0,62 → 0,73).
     */
    goals: 1.28,
    strength: 0.04,
    level: 0.004,
    levelMid: 115,
    home: 0.27,
    /** Kadro seçiminde kondisyonun ağırlığı (0..1). */
    condWeight: 0.4,
    /**
     * Maçın kondisyon maliyeti [en az, en çok] (planın yüküyle ve dayanıklılıkla çarpılır, bkz. sim/planLoad.ts), maç
     * başı sakatlık ve sarı kart olasılığı (oyuncu başına). `injury` 0,022 iken aynı 900 fikstürde hızlı sonuç maç
     * başına 0,49, tam motor 0,57 sakatlık üretiyordu (bkz. tests/balance/engineCompare.test.ts); oranla yükseltildi.
     */
    cond: [22, 32],
    injury: 0.025,
    /**
     * Zaman dilimli akış. `halfGoals`: ilk / ikinci yarının gol çarpanı. `planFrom`: bu dakikadan sonra skor
     * duruşu belirler; geride olan yüklenir (`chaseFor` kendi golü, `chaseAgainst` kontradan yediği; logaritmik,
     * fark başına, en çok 2 gol), önde olan korur (`holdFor` kendi golünden, `holdAgainst` yediğinden düşer).
     * `shiftFor` / `shiftAgainst`: hücumcu (+) ya da savunmacı (−) her değişikliğin kendi ve rakip golüne etkisi.
     * `manFor` / `manAgainst`: eksik oyuncu başına kendi golünden düşen, rakibe eklenen. `gloves`: kalede saha
     * oyuncusu varken rakibe eklenen. `fresh`: giren oyuncunun `freshFor` dakika boyunca güç artışı.
     */
    halfGoals: [0.95, 1.05],
    /**
     * Oyun planının hızlı maçtaki karşılığı (bkz. sim/quick.ts `quickStyle`). Plan adına değil taktiğin ayarlarına
     * bakar; etkiler logaritmiktir ve iki kaleye birlikte işler (kimseye güç primi yok). `mix`: üç ölçünün
     * karışımı [mentalite, koşu talimatı, risk → açıklık | tempo, pas, risk → hız | pres, hat, pres talimatı,
     * karşı pres → baskı]. `open` / `pace`: tam açık ya da tam hızlı oyunun iki kaledeki gol beklentisine etkisi.
     * `press`: diri önde baskının kazandırdığı ve arkada bıraktığı; yorgun takımda kazanç düşer, açık büyür
     * (`tire`: maç içinde dakika başına kondisyon kaybı varsayımı). `counter`: kontra bekleyen takımın açılan
     * rakibe karşı kazancı. `cond`: planın kondisyon maliyetine en çok etkisi; `effort`: bu etkinin karışımı
     * [baskı, açıklık, hız].
     */
    style: {
      mix: [0.5, 0.35, 0.15, 0.5, 0.25, 0.25, 0.5, 0.2, 0.15, 0.15],
      open: 0.07,
      pace: 0.06,
      press: 0.05,
      counter: 0.06,
      tire: 0.2,
      cond: 0.12,
      effort: [0.6, 0.2, 0.2],
    },
    planFrom: 60,
    chaseFor: 0.12,
    chaseAgainst: 0.16,
    holdFor: 0.14,
    holdAgainst: 0.08,
    shiftFor: 0.05,
    shiftAgainst: 0.04,
    manFor: 0.22,
    manAgainst: 0.25,
    gloves: 0.5,
    fresh: 0.05,
    freshFor: 30,
    /** Geride kalan takımın ikinci yarıda sarı kart artışı (gol farkı başına, en çok 2). */
    cardTrail: 0.12,
    /** Sportmenlik (gizli 1..20, ortası 11) puanı başına sarı kart eğilimi farkı (V3; tam motordaki `attr.sport`). */
    cardSport: 0.03,
    /**
     * Mevkiye göre 90 dakika başına ağırlıklar (sıra POS sabitleriyle aynı: GK, DL, DC, DR, WBL, WBR, DM, ML, MC,
     * MR, AML, AMC, AMR, ST). Tam motorlu liglerin ölçülen dağılımından alınır: gol ve asist payı (göreli), şut ve
     * sarı kart (mutlak). `goalPos` yalnızca akan oyun gollerini dağıtır: penaltı ve serbest vuruş golleri (bkz.
     * `penGoal`, `freeKickGoal`) ayrıca atıcıya yazıldığı için santrforun payı buradan düşülmüştür (tam motorda duran
     * top gollerinin %69'unu santrforlar atar). Birleşik motorda (planlar + ödüller, veri 2026.12.1 kadroları) aynı
     * 1800 fikstürde iki motorun akan oyun gol / asist payları mevki mevki eşitlenerek ölçüldü (bir yineleme; kalan fark
     * gol ≤0,4, asist ≤0,6 puan): tam motorda akan oyun gollerinin hat payı savunma 20 / orta saha 23 / hücum 56,
     * santrfor %34; asistlerin savunma 29 / orta saha 38 / hücum 33.
     */
    goalPos: [0.0005, 0.092, 0.074, 0.092, 0.102, 0.102, 0.061, 0.105, 0.13, 0.105, 0.191, 0.204, 0.191, 0.157],
    assistPos: [0.0031, 0.096, 0.043, 0.096, 0.101, 0.101, 0.066, 0.134, 0.123, 0.134, 0.143, 0.133, 0.143, 0.147],
    shotPos: [0, 0.86, 0.6, 0.86, 0.9, 0.9, 0.72, 1.19, 1.36, 1.19, 1.61, 1.8, 1.61, 2.2],
    yellowPos: [0.012, 0.195, 0.188, 0.195, 0.207, 0.207, 0.233, 0.268, 0.257, 0.268, 0.271, 0.292, 0.271, 0.31],
    /** Beceri etkisi: (beceri − skillMid) / bölen kadar çarpan artışı (gol: bitiricilik ağırlıklı, asist: pas ağırlıklı). */
    skillMid: 120,
    goalSkill: 30,
    assistSkill: 70,
    /**
     * Duran top golleri: gollerin penaltıdan ve doğrudan serbest vuruştan gelen payı (tam motorun 300 maçlık
     * ölçümü: %7,5 ve %3,1). Bu goller takımın penaltıcısına / serbest vuruşçusuna yazılır, asistsizdir.
     */
    penGoal: 0.075,
    freeKickGoal: 0.031,
    /**
     * Golün asistli olma olasılığı (duran top golleri hariç akan oyun golleri için; tam motorda bütün gollerin
     * 0,84'ü asistlidir: 0,84 / (1 − 0,106) ≈ 0,94).
     */
    assistRate: 0.94,
    /**
     * İstatistiğe yazılan dakikaya eklenen uzatma dakikaları: [ilk yarının sonunda sahada olan, normal süreyi sahada
     * bitiren] (tam motorun ölçülen ortalaması 3,3 ve 4,1 dakika).
     */
    added: [3, 4],
    /** Sarı kart görenin ikinci sarıyı da görme olasılığı; 90 dakika başına doğrudan kırmızı; kırmızının puan cezası (×10). */
    secondYellow: 0.03,
    red: 0.0045,
    ratingRed: 10,
    /** Kullanılan oyuncu değişikliği sayısının ağırlıkları (0..5), devre arası değişikliği olasılığı, dakika [ortalama, yayılım]. */
    subsUsed: [0.05, 0.15, 0.33, 0.3, 0.12, 0.05],
    /**
     * Değişiklik planı: planlanan her değişikliğin devre arasında / 60-75 arasında yapılma olasılığı (kalanlar
     * 75'ten sonra girer); satırlar skor durumu: berabere, geride, önde. Sabırsız menajer erken değiştirir
     * (`subPatience`, sabır puanı başına). Geride olan menajer `chaseExtraSub` olasılıkla planına bir değişiklik
     * ekler; uzatmada `subExtra` olasılıkla bir değişiklik daha düşünülür.
     */
    subPlan: [[0.15, 0.72], [0.28, 0.82], [0.07, 0.58]],
    subPatience: 0.12,
    chaseExtraSub: 0.2,
    subExtra: 0.6,
    /** Son yarım saatte hatta göre oyundan çıkma çarpanı (satırlar: berabere, geride, önde; sütunlar: kaleci, savunma, orta saha, hücum). */
    subOffMode: [[1, 1, 1, 1], [1, 1.35, 1, 0.55], [1, 0.6, 1, 1.5]],
    /** Sarı kartlı oyuncunun oyundan alınma çarpanı; duruşa göre mevki değiştiren (hücumcu / savunmacı) değişiklik olasılığı. */
    subOffBooked: 1.4,
    shape: 0.6,
    /** Hatta göre oyundan çıkma ağırlığı (kaleci, savunma, orta saha, hücum). */
    subOffLine: [0.01, 0.6, 1.15, 1],
    /** Maç puanı ×10: taban, oyuncunun takım ortalamasından CA farkı başına, gol farkı başına, gol ve asist başına, yayılım. */
    rating: 66,
    ratingPerCa: 0.12,
    ratingPerGoalDiff: 1.5,
    ratingGoal: 6,
    ratingAssist: 3,
    ratingSpread: 5,
  },
  develop: {
    /** Haftalık gelişim = oran × (PA − CA) × yaş çarpanı × çevre çarpanları. */
    growthRate: 0.0058,
    /** Yaşa göre gelişim çarpanı (indeks = yaş − 15; sonrası 0). */
    growthByAge: [1, 1, 1, 1, 0.95, 0.85, 0.72, 0.58, 0.44, 0.3, 0.2, 0.12, 0.06],
    /** Düşüş başlangıç yaşı ve yıl başına hızlanma (haftalık CA kaybı = (yaş − başlangıç + 1) × oran). */
    declineAge: 31,
    declineRate: 0.021,
    keeperAgeShift: 3,
    /**
     * Gelişimin CA kazancını özellik puanına çeviren bölen (puan = kazanç / caPerPoint). Bir puanın gerçek CA katkısı
     * (mevki ağırlığıyla dağıtılan puan): 29 özellikte büyümede 0,077, düşüşte 0,069; şema 18'in 53 özelliğinde 0,050
     * ve 0,047 (ağırlık daha çok özelliğe yayıldı). 0,08'de kalınca gelişim üçte bir yavaşlıyor, dünyanın üst düzeyi
     * eriyordu. Ölçülen katkıya eşit değer (0,052) ise tek ülkede CA'yı 10 sezonda %5 şişiriyordu. 0,060: etkin hız
     * ölçülenin ~0,83'ü; üç dünya (tek ülke, altı ülke, havuz) CA kayması ±%1,5 içinde (`develop.test.ts` bu oranı korur).
     */
    caPerPoint: 0.06,
    /** Emeklilik: bu yaştan itibaren yıllık olasılık her yaş için bu kadar artar. */
    retireAge: 34,
    retireStep: 0.2,
  },
  reputation: {
    /** Sezon sonunda itibar, lig sırasının karşılık geldiği itibara bu oranda yaklaşır. */
    drift: 0.22,
    /** Çıkan kulübün itibarı en az (yeni lig tabanı − bu); düşenin en çok (yeni lig tavanı + bu). */
    promotedGap: 150,
    relegatedGap: 500,
  },
  /**
   * Alışkanlıklar (V3). Üretim: yatkınlık çarpanı ve üst sınırı, çekiliş sırasındaki sapma. Antrenman: haftalık
   * ilerleme (100'de tamamlanır), yaş kademesine göre hız (≤21, ≤25, ≤29, 30+), bırakmanın göreli hızı.
   */
  habit: {
    /** Mevkiye uyan her alışkanlığın yatkınlık tabanı (bkz. player/habits.ts `habitAffinity`). */
    base: 0,
    chanceScale: 1,
    maxChance: 0.7,
    orderNoise: 0.2,
    trainStep: 7,
    trainAge: [1.3, 1, 0.75, 0.5],
    unlearnRate: 0.7,
    /** Başka kulübün oyuncusunun alışkanlıklarının görünmesi için gereken tanınma (0..100). */
    knownToSee: 40,
  },
  /**
   * Kişilik (V3, player/personality.ts). Gizli özellikler 1..20; etkiler (değer − 11) / 10 sapmasıyla ölçeklenir
   * (ortalama oyuncuda 0, uçlarda yaklaşık ±1). Katsayılar sapma başına payı verir.
   */
  personality: {
    /** Büyük maçta (final, yarı final, süper kupa, kıta kupası, ligin en itibarlı `bigTop` kulübünden ikisi) form payı. */
    bigMatch: 0.05,
    bigTop: 4,
    /** Sözleşme talebi: para önceliği; kendi kulübünde sadakat indirimi; ayrılırken sadakat primi; küçük kulübe hırs direnci. */
    money: 0.1,
    loyalStay: 0.08,
    loyalMove: 0.08,
    ambitionDrop: 0.5,
    /** Pazarlık sabrı: para önceliği yüksek oyuncu daha az tur bekler. */
    moneyPatience: 1,
    /** Başka kulübü düşünme eşiği (çekicilik oranı): hırslı daha yükseğe bakar, sadık kulübünden zor kopar. */
    ambitionRatio: 0.06,
    loyalRatio: 0.06,
    /** Çok talipli transfer: kazanç, forma ve kulüp düzeyi ağırlıklarının kişilikle eğilmesi. */
    choiceMoney: 0.35,
    choiceLevel: 0.35,
    choiceMinutes: 0.3,
    /** Gelişim: hırsın payı (23 yaş ve altı); yeni ülkede alışma döneminde adaptasyonun payı. */
    devAmbition: 0.05,
    devAdapt: 0.1,
    /** Soyunma odası: yedek kalmaya tolerans (forma süresi şikâyeti), para (maaş kıyası), hırs (sonuçlar). */
    bench: 0.5,
    wageMood: 0.5,
    resultsAmbition: 0.3,
    /** Uyum: kadronun ortalama uyumu takım uyumuna (0..100) puan olarak; oyuncunun uyumu liderlere ve takım havasına duyarlılığı. */
    harmonyCohesion: 6,
    harmonyShare: 0.4,
    /** Sadakat: ayrılma isteği eşiği (moral) sapma başına bu kadar aşağı. */
    loyalAway: 6,
    /** Yeni ülkeye gelen oyuncunun alışma dönemi (gün) ve en düşük adaptasyonda moral etkisi. */
    settleDays: 180,
    settle: -8,
    /** Basın: medyayla ilişkinin olumsuz sözün etkisini azaltan, olumluyu artıran payı (basın `traitStep` ölçeğinde). */
    media: 0.6,
    /** Takım arkadaşının uyumu bu değerin altındaysa basındaki kırgınlığı taşır. */
    grudgeHarmony: 6,
    /** Oyuncu profilinde kişiliğin görünmesi için gereken tanınma; düşük / yüksek bant sınırları. */
    knownToSee: 60,
    bands: [8, 14],
  },
  youth: {
    /** Kulüp başına yıllık genç sayısı [en az, en çok]. */
    intake: [2, 4],
    /** Genç CA'sı: kulüp CA düzeyinin bu oranı ± yayılım; PA = CA + [en az, en çok] + tesis etkisi. */
    caRatio: 0.6,
    caSpread: 7,
    paGain: [20, 72],
    facilityBonus: 1.6,
    /** U19: yıllık yeni genç sayısı, başlangıç kadrosu, kadro üst sınırı, ayrılma yaşı. */
    u19Intake: [4, 6],
    u19Start: 12,
    u19Max: 22,
    u19MaxAge: 19,
    /** U19'a 15–16 yaşında gelen gencin CA'sı: 16–18 yaş üretimine göre yaş başına bu kadar düşük başlar. */
    u19AgeStep: 3,
    u19Offset: -10,
    /**
     * Hafif kıta kulübünün sezonluk yurt içi takviyesi (`lightSignings`): sayı [en az, en çok], yaş aralığı, düzeyin
     * (itibar düzeyi ya da daha yüksekse kadro düzeyi) kayması ve yayılımı.
     */
    lightSigns: [2, 3],
    lightSignAge: [21, 27],
    lightSignShift: -2,
    lightSignSpread: 6,
    /** A takıma çıkarılabilecek en küçük yaş; YZ en az bu yaştakileri çıkarır. */
    promoteAge: 16,
    aiPromoteAge: 17,
    /** U19 ligi hızlı sonuç: takım başına ortalama gol, güç farkının etkisi, ev sahibi avantajı. */
    u19Goals: 1.4,
    u19Strength: 0.035,
    u19Home: 0.12,
  },
  training: {
    /** Yoğunluk [hafif, olağan, yoğun]: gelişim, antrenman sakatlığı, gece toparlanması, maç hazırlığı kaybı çarpanları. */
    growth: [0.88, 1, 1.12],
    injury: [0.6, 1, 1.5],
    recovery: [1.1, 1, 0.9],
    sharpDecay: [1.3, 1, 0.75],
    /** Takım ve bireysel odak: gelişen özelliğin seçiminde o grubun ağırlık çarpanı. */
    teamFocus: 1.8,
    playerFocus: 2.5,
    /** Konu odağında (hücum, savunma, duran top, taktik) mevkinin ağırlık vermediği özelliğin taban ağırlığı. */
    topicFloor: 2,
    /** Mevki öğrenme: haftalık bir basamak kazanma olasılığı; yaş (≤23, ≤28, üstü), aynı hat ve çok yönlülük çarpanları. */
    retrainChance: 0.3,
    retrainAge: [1.3, 1, 0.6],
    retrainSameLine: 1.5,
    /** Antrenman yükü göstergesi: (100 − kondisyon) × yoğunluğun sakatlık çarpanı; [orta, yüksek] eşikleri. */
    loadLevels: [12, 26],
  },
  scouting: {
    /** Başlangıç bilgisi: kendi ligi, ülkedeki diğer lig, serbest oyuncu, sonradan ortaya çıkan oyuncu. */
    knownLeague: 55,
    knownNation: 35,
    knownFree: 30,
    knownNew: 20,
    /** Bilgi bu düzeye ulaşınca özellikler tam görünür; altında her `step` puan için ±1 belirsizlik. */
    exact: 90,
    step: 15,
    /** Görev süreleri (gün): oyuncu, lig, genç yetenekler, serbest oyuncular. */
    days: [10, 28, 35, 21],
    /** Havuz görevlerinde haftada izlenen oyuncu sayısı ve izlemenin bilgi katkısı; raporda önerilen oyuncu sayısı. */
    perWeek: 6,
    gain: 40,
    reportSize: 5,
    reportsKept: 12,
    /** Rakip olarak izlenen oyuncunun bilgi artışı ve üst sınırı. */
    matchGain: 6,
    matchCap: 85,
  },
  transfer: {
    /** YZ kulübünün dönem içinde bir günde harekete geçme olasılığı. */
    aiDaily: 0.11,
    /** Mali krizdeki (zorunlu satışlı) YZ kulübünün dönem açıkken bir gün satış denemesi olasılığı. */
    forcedDaily: 0.2,
    /** Aday taramasında bakılan rastgele oyuncu sayısı. */
    sample: 70,
    /** Satıcının istediği bedel = değer × bu çarpan (kilit oyuncuda ×keyFactor, listedeyse ×listedFactor). */
    asking: 1.15,
    keyFactor: 1.5,
    listedFactor: 0.75,
    /** Oyuncu, itibarı mevcut kulübünün bu oranından düşük kulübe gitmez. */
    minRepRatio: 0.85,
    squadMin: 21,
    squadMax: 30,
    /** Fesih bedeli: kalan maaşın bu payı. */
    releaseShare: 0.25,
    /** Teklifin yanıtlanma süresi (gün). */
    responseDays: 2,
    /** Bedel pazarlığında satıcının en fazla karşı teklif sayısı. */
    maxRounds: 3,
    /** Satıcının gözünde taksitin değeri: 12 aya kadar / daha uzun vadede. */
    laterWorth: [0.9, 0.8],
    /** Satıcının gözünde koşullu maddelerin değeri: bonus tutarının ve (sonraki satış payı × oyuncu değeri)nin payı. */
    bonusWorth: 0.5,
    sellOnWorth: 0.3,
    /** Satıcı, istediği bedelin en az bu payını peşin ister. */
    minUpfront: 0.35,
    /** Taksitli tutarın alıcının transfer bütçesinden düşülen payı. */
    laterBudgetShare: 0.5,
    maxMonths: 24,
    maxSellOn: 50,
    /** Maç sayısı bonusu için gereken maç. */
    bonusApps: 20,
    /** Kiralama: satıcının kabul ettiği en düşük maaş payı (%) ve kulüp başına sınırlar. */
    loanMinShare: 50,
    loansIn: 3,
    loansOut: 5,
    /** Ön anlaşma: sözleşmenin bitimine en çok bu kadar gün kalmış oyuncuyla yapılır. */
    preContractDays: 183,
    /** YZ alıcının ödemeye razı olduğu en yüksek bedel: değer × (taban + yayılım × u). */
    aiMaxBase: 1.0,
    aiMaxSpread: 0.45,
    /** YZ kulübünün dönem içinde günlük kiralık gönderme ve ön anlaşma arama olasılığı. */
    aiLoanChance: 0.1,
    aiPreChance: 0.3,
    /**
     * Yedek hazırlığı (transfer/readiness.ts): oyuncu gidince en iyi 11'in toplam puan kaybı (iç ölçek, 2 ≈ 1 genel
     * puan) bu eşiğe kadar "hazır", ikinci eşiğe kadar "riskli", üstü "açıkta". Dönemin son `deadlineDays` gününde
     * listedeki oyuncuyla pazarlığa vakit kalmaz. Yedeği hazır olmayan satıcı bedeli [riskli, açıkta] çarpanıyla
     * yükseltir; son günlerde açıkta kalacaksa hiç satmaz.
     */
    readyLoss: 6,
    exposedLoss: 14,
    deadlineDays: 3,
    coverPremium: [1.12, 1.35],
    /**
     * Son gün teklifi: dönemin son günlerinde bir mevkide eksiği olan (ya da belirgin iyisini arayan) YZ kulübü her gün bu olasılıkla
     * kullanıcının oyuncusuna (as oyuncu dahil) değerin [alt, üst] katı arasında teklif yapar.
     */
    deadlineOffer: 0.12,
    deadlineBid: [1.15, 1.5],
    /**
     * Rakip kulübün oyuncu hakkındaki bilgisi (0..100): taban [aynı lig, aynı ülke, yurt dışı], sahaya çıktıkça
     * gelen görünürlük (maç başına, üst sınırlı) ve izleme listesindeki haftalık artış. Potansiyel tahmini gerçek
     * değerden en çok `paWidth` puan sapar; sapma bilgiyle daralır, genç ve az oynamış oyuncuda genişler,
     * olgun oyuncuda (potansiyeli zaten ortada) daralır. Gizli potansiyeli hiçbir kulüp (kullanıcı dahil) tam
     * okuyamaz: kendi oyuncusunda ya da tam tanıdığı oyuncuda bile sapma `paWidth × ownWidth` altına inmez.
     */
    insight: {
      know: [55, 40, 20],
      ownWidth: 0.25,
      appsGain: 0.5,
      appsCap: 15,
      paWidth: 30,
      youngAge: 21,
      young: 1.3,
      lowApps: 10,
      lowMinutes: 1.35,
      primeAge: 26,
      prime: 0.4,
      watchMax: 5,
      watchGain: 9,
      watchLook: 8,
      watchChance: 0.5,
    },
    /**
     * Kulüp politikası (0 kümede kalma, 1 istikrar, 2 gelişim, 3 şampiyonluk): aday puanında potansiyelin ağırlığı,
     * yaş indiriminin başladığı yaş ve yıl başına indirim, tecrübe primi (29 yaş üstü, yıl başına; üst sınırlı).
     * Yaş tek başına ret nedeni değildir: maaş, sözleşme süresi, kadro ihtiyacı ve politika birlikte tartılır.
     */
    policy: {
      potential: [0.05, 0.3, 0.45, 0.15],
      ageFrom: [35, 31, 28, 32],
      agePenalty: [1.5, 1.5, 2, 1.5],
      experience: [0.6, 0, 0, 0.2],
      experienceCap: 3,
      /** Bedelin bütçeye ve maaşın maaş payına oranının puandaki ağırlığı; 31+ yaşta bedel ek ağırlık alır (geri satışı yok). */
      price: 6,
      wage: 3,
      oldPrice: 3,
      /** Politikanın tablo sırasından okunması için gereken maç sayısı; düşme hattına yakınlık (sıra). */
      minPlayed: 8,
      nearDrop: 2,
      /** Yaşa göre önerilen sözleşme süresi sınırları: [33+, 30+, diğer] için [en az, en çok]. */
      years: [[1, 1], [1, 2], [2, 4]],
      /**
       * Aday sırası (YZ alımı): tanınmayan oyuncunun belirsizlik indirimi (bilgi 0'da bu kadar CA puanı; izledikçe
       * küçülür), hocanın rol ihtiyacı (kalite takviyesinde gruptaki en iyiyi geçen her CA puanının değeri, tavanı),
       * sportif hedef (politikaya göre bugünkü yeteneğin ek ağırlığı) ve kısa vadeli ihtiyaç (sayıca eksik kadroda
       * şampiyonluk / kümede kalma kulübünün yaş indiriminin çarpanı).
       */
      unknown: 8,
      upgrade: 0.5,
      upgradeCap: 6,
      nowWeight: [0.12, 0, 0, 0.12],
      shortTerm: 0.35,
      /**
       * Hocanın oyununa uygunluk (bkz. transfer/fit.ts): topa sahip olan takım merkez orta sahada baskı altında pas
       * yapabilen oyuncuyu, kontra oynayan takım orta saha / kanat / forvette koşucuyu öne alır. Profil özelliklerinin
       * oyuncunun kendi saha özellikleri ortalamasından farkı (özellik puanı, 10..200 ölçeği) × `styleFit` = aday
       * puanına eklenen CA puanı; `styleCap` ile iki yönde sınırlanır. Uygunluk yeteneğin yerini tutmaz: en çok
       * birkaç CA puanlık farkı çevirir.
       */
      styleFit: 0.25,
      styleCap: 4,
    },
    /**
     * Sağlık kontrolü (bkz. transfer/medical.ts). Sakatlığının bitmesine `failDays` günden çok kalan oyuncu
     * kontrolden kalır (alıcı çekilir); `doubtDays` günden çok kalan ya da sakatlığa yatkın (`proneFrom`+, 1..20) ve
     * `proneAge` yaşını geçmiş oyuncu "şüpheli" çıkar: ikinci muayene `secondOpinionDays` gün sürer, dönemin bitmesine
     * bundan az kaldıysa alıcı riski almaz ve çekilir.
     */
    medical: { failDays: 45, doubtDays: 10, proneFrom: 17, proneAge: 31, secondOpinionDays: 2 },
    /**
     * Çok talipli transferde oyuncunun seçimi. Kariyer hedefi: 0 kazanç, 1 forma süresi, 2 üst düzey kulüp.
     * `weights[hedef]` = [maaş, forma süresi, kulüp düzeyi] ağırlıkları. `roleShare`: vaat edilen role göre forma
     * payı; `rankShare`: kadrodaki yetenek sırasına göre (ilk 11, ilk 16, gerisi) gerçekçi forma payı.
     */
    choice: {
      weights: [[0.6, 0.2, 0.2], [0.4, 0.4, 0.2], [0.3, 0.2, 0.5]],
      /** Maaş puanı = (paket / en yüksek paket) ^ wageCurve: belirgin maaş farkı orantısından fazla sayılır. */
      wageCurve: 1.5,
      roleShare: [1, 0.85, 0.5, 0.2, 0.35],
      rankShare: [1, 0.6, 0.25],
      roleWeight: 0.6,
      /** Kullanıcının teklifine çıkabilecek rakip sayısı, taranacak kulüp sayısı ve rakibin standart maaşa ekleyebileceği pay. */
      maxRivals: 2,
      rivalLook: 3,
      rivalRaise: 0.15,
      /** Rakip çıkması için oyuncunun rakip kadro ortalamasına en çok bu kadar uzak olması gerekir. */
      rivalGap: 4,
    },
  },
  contract: {
    /** Kadro rolüne göre sezonda beklenen ilk 11 maçı (yıldız, ilk 11, rotasyon, yedek, genç). */
    expectedApps: [30, 26, 15, 6, 3],
    /** Mevki grubuna göre ilk 11 maçı başına beklenen gol. */
    goalsPerApp: [0, 0.03, 0.03, 0.08, 0.15, 0.35],
    /** Standart sözleşmede yıllık paketin maç başı ücrete ve gol primine ayrılan payı. */
    appFeeShare: 0.08,
    goalBonusShare: 0.05,
    /** Oyuncunun açılış talebi = beklenti × (askBase + askSpread × u); her turda beklentiye yaklaşır. */
    askBase: 1.1,
    askSpread: 0.1,
    askRounds: 2,
    /** Vaat edilen rol hak ettiğinden kötüyse / iyiyse beklentinin rol kademesi başına değişimi. */
    roleWorse: 0.08,
    roleBetter: 0.03,
    /** Yaşlı oyuncuya istediğinden kısa sözleşme: yıl başına ek beklenti. */
    yearsShort: 0.04,
    /** Düşük serbest kalma bedeli oyuncunun işine gelir: değer × 1,5'in / × 3'ün altındaysa indirim. */
    clauseLow: 0.06,
    clauseMid: 0.03,
    /** İlgilenmediği (itibarı düşük) kulüpten isteyeceği fazla. */
    notInterested: 1.3,
    /** Beklentinin bu oranının altındaki öneri hakaret sayılır (sabır iki azalır). */
    insult: 0.7,
    /** Sabır (öneri hakkı) aralığı; profesyonellik ve mizaca göre. */
    patience: [3, 5],
    /** Masadan kalkan oyuncuyla yeniden görüşmek için beklenecek gün. */
    cooldownDays: 30,
    /** Aynı kulüpte yenilemede ve 31 yaş üstünde mevcut maaşın kabul edilen alt oranı; başka kulübe geçerken istenen artış. */
    renewFloor: 0.95,
    veteranFloor: 0.8,
    moveRaise: 1.05,
    /** Rol vaadi: sezonun bu kadar maçından sonra, rolün beklediği ilk 11 oranının altında kalan oyuncunun aylık moral kaybı. */
    promiseAfter: 8,
    promiseShare: [0.6, 0.45],
    promiseMorale: 6,
  },
} as const;
