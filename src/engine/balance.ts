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
    /** CA 100 oyuncunun haftalık maaşı ve CA başına üstel artış. */
    wageBase: 8_500,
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
     */
    heatAlpha: 0.06,
    heatBack: 0.02,
    heatRange: [0.8, 1.25],
    feeNorm: 1.37,
    /** Tahmin aralığının yarı genişliği: taban, genç oyuncu (yaş ≤ youngAge) ve az süre (pay < 0,25 ya da veri yok) ekleri. */
    band: 0.08,
    bandYoung: 0.1,
    bandLowMinutes: 0.1,
    /**
     * Sahibi kulübün genç oyuncusuna biçtiği prim: potansiyel farkına gürültü eklenip kaba basamaklara bölünür;
     * istenen bedel potansiyeli sezdirir ama ele vermez.
     */
    rateAge: 23,
    rateNoise: 14,
    rateStep: 16,
    ratePremium: [1, 1.18, 1.4],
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
    squadSize: 26,
    /** Başlangıç kadrosunda yabancı oyuncu olasılığı: itibar eşiğin üstündeyse itibarla artar. */
    foreignRepFrom: 3500,
    foreignPerRep: 0.00008,
    /** Adlı oyuncunun paket potansiyel farkının (pot − ovr) yetenek puanına çevrimi. */
    namedGrowth: 2.2,
    /** Adlı oyuncunun paket gücünden (ovr 1..99) yetenek: taban + ovr × eğim. */
    ovrBase: -62,
    ovrSlope: 2.5,
    /** Lig ortalamasının (en iyi 11) bu kadar üstünde eğim `ovrTopSlope` olur (yıldızlar sıkıştırılır). */
    ovrKneeGap: 40,
    ovrTopSlope: 1.25,
    /** Paketteki güçlü/zayıf yönün özellik profiline etkisi (10..200 ölçeğinde). */
    traitBoost: 22,
    foreignMax: 0.45,
    freeAgents: 70,
    /** Dış pazar (yüklenmemiş ligler varsa): sezon başına serbest yabancı, örnek alınan büyük kulüp sayısı, düzey kayması/yayılımı. */
    /** Dünya kurulurken bir kulübün maaş yükü beklenen gelirinin en çok bu payı olur (fazlası orantılı kırpılır). */
    startWageShare: 0.5,
    importsPerSeason: 8,
    importClubs: 6,
    importCaShift: 7,
    importCaSpread: 7,
    /** Stadyum kapasitesi = taban + (itibar/10000)² × ölçek. */
    stadiumBase: 4_000,
    stadiumScale: 70_000,
  },
  match: {
    /** İkili mücadelede yetenek farkının etkisi: p = sigmoid((A − D) / skillScale). Büyüdükçe fark önemsizleşir. */
    skillScale: 73,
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
    /** Dilime göre eylem ağırlıkları: [pas, uzun top, dripling, ara pası, orta, uzak şut]. */
    actions: [
      [0.8, 0.2, 0, 0, 0, 0],
      [0.78, 0.13, 0.08, 0, 0, 0],
      [0.72, 0.08, 0.12, 0.03, 0, 0],
      [0.6, 0.04, 0.15, 0.03, 0.05, 0.016],
      [0.4, 0, 0.16, 0.04, 0.3, 0.04],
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
      reactAdapt: 2,
      coverSub: 1.08,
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
    /** Şut türüne göre: beklenen gol, blok olasılığı, isabet tabanı. Sıra SHOT sabitleriyle aynı. */
    shotXg: [0.094, 0.03, 0.09, 0.24, 0.055, 0.76],
    shotBlock: [0.22, 0.3, 0.06, 0.03, 0.2, 0],
    shotOnTarget: [0.46, 0.33, 0.39, 0.62, 0.37, 0.84],
    shotAimSpread: 0.2,
    shotGoalSpread: 0.55,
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
    foulOnPass: 0.024,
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
    /** Uzatma dakikası sınırları: [ilk yarı en az, en çok, ikinci yarı en az, en çok]. */
    addedTime: [1, 4, 2, 9],
    /** Biriken duraklamanın uzatmaya yansıyan payı. */
    addedShare: 0.45,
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
     * ayrılmak isteyen oyuncu, sakat yıldız. Oyuncuya düşen pay kişiliğe ve kadro rolüne göre ölçeklenir.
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
    ],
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
    /** Sezon içindeki milli aralar: [ay, gün]; her arada bir eleme maç günü oynanır. */
    breaks: [[9, 5], [10, 13], [11, 14], [3, 24]],
    /** Aralara sığmayan eleme maç günleri turnuvasız yazın oynanır: en erken başlangıç [ay, gün]. */
    summer: [6, 3],
    /** Turnuva yazı: yarı finallerin en erken günü [ay, gün]; final bir maç arası sonra. */
    finals: [6, 16],
    /** Yaz maç günleri arası en çok gün. */
    summerGap: 5,
    /** Yaz maçından sonra milli oyuncunun izni (gün): eleme maçı / turnuva maçı. İzin bitene kadar kulübünde oynayamaz, çalışamaz. */
    restQual: 14,
    restFinals: 28,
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
     * kupa şampiyonu yeridir. Yerler lig sırasıyla dolar. 2026/27 düzeninin altı ülkelik dünyaya ölçeklenmişidir.
     */
    access: ['AAAaKBbC', 'AAAaKBbC', 'AAaaKBbC', 'AAaaKBbC', 'AakbCCC', 'AakbC'],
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
    moneyEntry: [14_000_000, 4_000_000, 2_800_000],
    moneyWin: [1_800_000, 450_000, 350_000],
    moneyDraw: [600_000, 150_000, 120_000],
    moneyRound: [5_000_000, 1_200_000, 700_000],
    moneyWinner: [6_000_000, 2_500_000, 1_500_000],
    /** Sezon sonu itibar: kıta puanı (galibiyet 2, beraberlik 1, eleme maçı +1) başına itibar, kupaya göre. */
    repPerPoint: [9, 5, 3],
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
  },
  /** Hızlı sonuç modeli (tam motorla oynanmayan ligler): gol sayısı takım gücünden Poisson dağılımıyla çıkar. */
  quick: {
    /** Takım başına ortalama gol, CA farkı başına etki (üstel), ev sahibi avantajı. */
    goals: 1.28,
    strength: 0.024,
    home: 0.22,
    /** Kadro seçiminde kondisyonun ağırlığı (0..1). */
    condWeight: 0.4,
    /** Maçın kondisyon maliyeti [en az, en çok], maç başı sakatlık ve sarı kart olasılığı (oyuncu başına). */
    cond: [22, 32],
    injury: 0.004,
    /**
     * Mevkiye göre 90 dakika başına ağırlıklar (sıra POS sabitleriyle aynı: GK, DL, DC, DR, WBL, WBR, DM, ML, MC,
     * MR, AML, AMC, AMR, ST). Tam motorlu liglerin ölçülen dağılımından alınır: gol ve asist payı (göreli), şut ve
     * sarı kart (mutlak).
     */
    goalPos: [0.0005, 0.085, 0.076, 0.085, 0.095, 0.095, 0.085, 0.114, 0.135, 0.114, 0.149, 0.135, 0.149, 0.171],
    assistPos: [0.002, 0.09, 0.05, 0.09, 0.099, 0.099, 0.092, 0.134, 0.125, 0.134, 0.142, 0.132, 0.142, 0.137],
    shotPos: [0, 0.86, 0.6, 0.86, 0.9, 0.9, 0.72, 1.19, 1.36, 1.19, 1.61, 1.8, 1.61, 2.2],
    yellowPos: [0.01, 0.16, 0.154, 0.16, 0.17, 0.17, 0.191, 0.22, 0.211, 0.22, 0.222, 0.239, 0.222, 0.254],
    /** Beceri etkisi: (beceri − skillMid) / bölen kadar çarpan artışı (gol: bitiricilik ağırlıklı, asist: pas ağırlıklı). */
    skillMid: 120,
    goalSkill: 30,
    assistSkill: 70,
    /** Golün asistli olma ve ikinci yarıda atılma olasılığı. */
    assistRate: 0.82,
    secondHalfGoals: 0.55,
    /** Sarı kart görenin ikinci sarıyı da görme olasılığı; 90 dakika başına doğrudan kırmızı; kırmızının puan cezası (×10). */
    secondYellow: 0.035,
    red: 0.0045,
    ratingRed: 10,
    /** Kullanılan oyuncu değişikliği sayısının ağırlıkları (0..5), devre arası değişikliği olasılığı, dakika [ortalama, yayılım]. */
    subsUsed: [0.05, 0.15, 0.33, 0.3, 0.12, 0.05],
    subHalfTime: 0.1,
    subMinute: [68, 10],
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
    /** Bir özellik puanının (10..200 ölçeğinde 1) CA'ya ortalama katkısı. */
    caPerPoint: 0.08,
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
     * olgun oyuncuda (potansiyeli zaten ortada) daralır.
     */
    insight: {
      know: [55, 40, 20],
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
    },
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
