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
    // Bilinen 106 oyuncunun güncel piyasa değeriyle ölçüldü: kaleci ~1,5 kat yüksek, merkez orta saha düşüktü (eski: 0.7, 0.93, 0.93, 1, 1.07, 1.14).
    groupValue: [0.56, 0.93, 0.97, 1.1, 1.05, 1.12],
    /** Sözleşme: kalan süre `contractFull` günden azsa değer kademesiz düşer; bittiği gün `contractFloor` katına iner. */
    contractFloor: 0.5,
    contractFull: 730,
    contractCurve: 1.5,
    /**
     * Emsal bedeller: her bonservisli transfer, mevki grubunun çarpanını ödenen bedel / piyasa tahmini oranına
     * doğru iter (`heatAlpha`), çarpan zamanla 1'e döner (`heatBack`). `feeNorm`: olağan satışta bedel / tahmin oranı.
     * V3: `heatBack` 0,02 → 0,05. `feeNorm` 1,37 → 1,17: güncel kadroyla iki dünyada üçer sezonda ~4.600 satışta ölçülen
     * oranın ortalaması 1,15-1,18 (kırpılmış oranın 1 verdiği nokta). Eski değerde her olağan satış çarpanı aşağı itiyor,
     * çarpan her dönem tabana (0,8) iniyor, gücü değişmeyen oyuncunun değeri yalnız bu yüzden yılda ~%10 düşüyordu.
     */
    heatAlpha: 0.06,
    heatBack: 0.05,
    heatRange: [0.8, 1.25],
    feeNorm: 1.17,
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
    /**
     * Adlı (paketteki) oyuncunun özellik profili (`generate.ts NamedShape`; paket üretim sürümü 3). Genel güç değişmez, yalnız dağılım:
     *  - `noise`: rastgele sapmanın payı (hakkında bilgi olmayan yanı uçlara savurma; tam sapma bilinen oyuncuyu tanınmaz yapıyordu).
     *  - `soft`: güçlü/zayıf yönün uzantısı olan özelliklere geçen pay (`boost` × bu; [şema 17, şema 18]: yeni özellik dayanağından zaten pay alır). `boost`: adlı oyuncuda `traitBoost` yerine geçer.
     *  - Yaş: `oldFrom` üstündeki her yıl (en çok `oldSpan`; kaleci `keeperShift` geç) beden −`oldBody`, akıl +`oldMind`; `youngTo`
     *    altındaki her yıl (en çok `youngSpan`) beden +`youngBody`, akıl −`youngMind`.
     *  - `basicAttrs`, `basicGap`: saha oyuncusunun temel özellikleri genel gücünden bu kadar aşağıdaysa kalan fark yarıya iner.
     *  - `pair`: ayrılmaz ikililer (hız–hızlanma ortalarına, kayarak müdahale top kapmaya) aradaki farkın bu payı kadar yaklaşır.
     *  - `offRoleAttrs`, `offRole`: mevkisinde (ve doğal oynadığı öteki mevkilerde) ağırlığı olmayan uzmanlık özelliğinden düşülen puan.
     */
    namedShape: {
      noise: 0.55,
      boost: 28,
      soft: [0.5, 0.2],
      oldFrom: 29,
      oldSpan: 8,
      oldBody: 1.2,
      oldMind: 1.6,
      keeperShift: 3,
      youngTo: 23,
      youngSpan: 6,
      youngBody: 0.8,
      youngMind: 1.6,
      basicGap: 16,
      pair: 0.6,
      offRole: 38,
      offRoleAttrs: ['finishing', 'longShots', 'crossing', 'tackling', 'marking', 'heading', 'setPieces', 'slidingTackle', 'corners'],
      basicAttrs: ['passing', 'firstTouch', 'ballControl', 'technique', 'decisions', 'composure', 'teamwork', 'workRate', 'concentration', 'bravery', 'determination', 'balance'],
      bodyAttrs: ['pace', 'acceleration', 'stamina', 'agility', 'jumping', 'naturalFitness'],
      mindAttrs: ['decisions', 'composure', 'positioning', 'teamwork', 'concentration', 'leadership', 'anticipation', 'discipline', 'pressure'],
    },
    squadSize: 26,
    /** Güncel kadro kipinde üretilen dolgu oyuncusunun yetenek tavanı: kulübün bu sıradaki (güce göre) gerçek oyuncusu. */
    fillRankCurrent: 18,
    /**
     * Yalnız kulüp + rol dayanaklı güç tahmininin, yaşı bilinen genç oyuncuda indiği CA (≤16, 17, 18, 19 yaş). Ölçü: pakette yılı bilinen
     * 8.304 oyuncunun kulüp ilk 11 düzeyine ortanca uzaklığı (−36, −34, −26, −21) ile tahminin sabit uzaklığının (−18) farkı.
     */
    youngEstimateCut: [18, 16, 8, 3],
    /**
     * Güncel kadro dünyasında, doğum yılı hiçbir kaynakta bulunmayan adlı oyuncunun başlangıç yılına göre yaşı (normal dağılım). Ölçü: yılı
     * pakette olmayıp sonradan bulunan 658 oyuncu (çoğu altyapıdan yeni çıkmış): başlangıçta ortalama 20,7 yaş, sapma 2,5; yıl farkı olarak ~0,5 fazlası.
     */
    guessAge: { mean: 21.2, sd: 2.6, min: 17, max: 30 },
    /**
     * Paketin ilk yaş tahmini: kadro katmanı olmayan dünyada yaş, HER dünyada potansiyel buradan gelir. Yaş sonradan düzelince (gerçek tarih
     * ya da `guessAge`) potansiyel oynamaz (`packPlayer.ts potentialBirth`).
     */
    firstGuessAge: { mean: 26, sd: 4, min: 17, max: 36 },
    /**
     * Kişisel kanıtı olmayan (yalnız kulüp + rol) ya da kayıtlarına göre uzun süredir oynamayan tahmini oyuncu (`packPlayer.ts idleEstimate`)
     * kulübün paketteki bu sıradaki oyuncusundan güçlü başlayamaz; PA değişmez. `idleApps`: son iki sezon + sürmekte olan sezonun lig maçı
     * sınırı (üç sezon da biliniyorsa); `idleRecent`: son sezon + sürmekte olan sezon; `idleMinAge`: daha gencine uygulanmaz.
     */
    estimateCapRank: 18,
    idleApps: 20,
    idleRecent: 5,
    idleMinAge: 22,
    /**
     * V4.1 (başlangıç kadrosu): 1 = kadro planına (`squadSize`) sığmayan, U19'a gitmeyen gerçek oyuncu başlangıç dünyasından
     * düşmez; kulübünün rezerv (kadro dışı) listesinde başlar (`club.reserve`, `youth/reserve.ts`). Rezervler kadro sınırına,
     * maça ve kayda sayılmaz ama sözleşmeli ve maaşlıdır. 0 = eski davranış (düşer).
     */
    startReserve: 1,
    /**
     * Güncel kadro kipi (`world/regulars.ts`): bu sezon en az `regularApps` lig maçı olan gerçek oyuncu, oynamayan (hiç, en çok `benchApps` maç ya
     * da sezonu ve başka kanıtı bilinmeyen) en zayıf yedeğin yerine kadroya girer. En güçlü `regularCore` oyuncu çıkmaz. Az da olsa oynamış yedek
     * `benchCost`, başka hattaki yedek `lineCost` CA daha güçlü sayılır (önce hiç oynamayan ve aynı hattaki çıkar); düzenli oynayanın maçının
     * `benchShare`de biri kadar oynamış olan da az oynamış sayılır. Başka hattan ancak o hatta `lineMin`den (kaleci, savunma, orta saha, hücum)
     * çok oyuncu varsa çıkar. Düzenli oynayandan `regularGap` + onun maç sayısı kadar CA'dan daha güçlü yedek yer vermez (uzun sakatlığı olan
     * güçlü oyuncu). Yabancı sınırını aşan kulüpte ilk 11 ve düzenli oynayan yabancılar en son çıkar. `halfApps`: yarım sezonda oynanabilen en çok
     * lig maçı; bu yıl başlayan kariyer satırında bundan fazlası varsa oyuncu ara transferde gelmiştir (`regulars.ts seasonApps`).
     */
    regularApps: 5,
    halfApps: 18,
    benchApps: 2,
    benchShare: 3,
    regularCore: 14,
    benchCost: 10,
    lineCost: 10,
    lineMin: { G: 3, D: 8, M: 7, F: 5 },
    regularGap: 25,
    /** YZ kulübünün rezerv listesinde sezon devrinden sonra tutacağı en çok oyuncu: ilk devirde, ikincide; sonra 0 (fazlası serbest kalır). */
    reserveKeep: [10, 4],
    /** Rezerv oyuncunun başlangıç maaşı, kadro kademesindeki emsalinin bu oranı (%): kadro dışı oyuncu yedek kademesi ücreti alır. */
    reserveWagePct: 60,
    /** Rezerv listesinin toplam ücreti, kulübün A takım maaş yükünün en çok bu yüzdesi (%) olur (orantılı küçülür). */
    reserveWageCap: 15,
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
    startWageShare: 0.55,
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
    /**
     * Başlangıç kadrosunun kulübe katılım günü (`world/joinDay.ts`; paketteki tarih yoksa): katılımın yaz döneminde olma payı,
     * her fazladan yılın olasılığı (pakette yılı bilinen kadroların eğimi: 2025 → 2024 → 2023 her yıl ≈ ×0,6), sözleşmesini
     * kulüpte yenilemiş olma payı, en çok yıl, en erken katılım yaşı ve altyapıdan sayılan en büyük yaş.
     */
    join: { summer: 0.8, stay: 0.6, renewed: 0.35, maxYears: 10, minAge: 15, academyAge: 19 },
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
    time: { pass: 4.4, dribble: 5.2, cross: 5.5, long: 6, through: 4.5, shot: 5, goal: 58, foul: 26, corner: 28, goalKick: 22, penalty: 75, injury: 70, sub: 28, offside: 18, out: 12, varCheck: 80 },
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
    /**
     * DENGE-3: baskının pas isabetine etkisi `pressTempo` × (dizilişin dengeli temposu − o anki tempo) kadar artar (yavaş dolaşan
     * rölanti daha kolay baskı yer, hızlı oynayan kontra azalır; 0 = tempo etkisiz). Dengeli tempoda sıfırdır.
     */
    pressTempo: 0.6,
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
       * M3a: bu kadar (ya da daha çok) geride kalan hoca son bölümde "hepsini ya da hiçbirini" oynamaz: zihniyeti iki değil bir
       * basamak yükselir, sıkı baskıya (ön alan baskı planı) geçmez. Rahat farkla öndeki hoca da (`comfortLead`, `comfortFrom`)
       * oyun planını karakterine göre top saklamaya, kapanmaya ya da kontraya çevirir (önceden yalnız zihniyet bir basamak düşüyordu).
       * Ölçüm (16 dünya, 9 248 lig maçı, aynı kadrolar): 5+ farklı maç %2,03 → %1,75; beraberlik %23,51 → %23,53; gol 2,564 → 2,545.
       */
      giveUpLead: 3,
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
    /**
     * V4.1 / M1b — taktik ayarlarına duyarlılık (kullanıcı ve YZ aynı kanaldan):
     * - `lineThru`: [derin, yüksek]; savunanın hattı basamak başına (2 = etkisiz) ara pası isteğini bu oranda azaltır (derin
     *   hat arkasını korur) ya da artırır (yüksek hat arkada boşluk bırakır), `lineThruP` ara pasının başarısını; `lineGap`: geride kurulan hat ceza sahası önüne (dilim 4,
     *   orta) ileri pasın başarısını basamak başına artırır (hatlar arası boşluk).
     * - `guardThru`: geri dönen orta saha / hücum oyuncuları (`guard` payı) ara pası isteğini bu katla düşürür (koşucu takip edilir).
     * - `block` / `blockMid`: savunma bloğunun derinliği (savunma varlığının rakibin son iki dilimindeki payı; tipik
     *   maçta ortanca `blockMid`) ceza sahasına pas, ara pası ve orta başarısını `block × (pay − blockMid)` kadar düşürür.
     * - `crowdLane` / `crowdMid`: hedef dilimde savunmanın merkez payı (tipik `crowdMid`) arttıkça merkezdeki top sahibi
     *   kanada, kanattaki top sahibi daha az içeri açar (kulvar değiştirme olasılığına `crowdLane × (pay − crowdMid)`).
     * - `presLane` / `presMid` (M3a): hedef dilimde kendi takımın kanat koridorlarındaki varlık payı (tipik `presMid`) arttıkça
     *   merkezdeki top sahibi kanada daha sık açar, kanattaki top içeri daha az girer (kulvar değiştirme olasılığına
     *   `presLane × (pay − presMid)`). Kanatta duran oyuncu kanada top çeker; merkezde yığılan takım içeride oynar. Savunmanın
     *   kalabalık payı (`crowdLane`) ile toplanır: biri rakibin nereyi tuttuğunu, öbürü kendi adamların nerede durduğunu söyler.
     * - `edgeCross` / `edgeMid` (M3a): kanat koridorundaki top sahibinin hücumda çizgiye uzaklığı (tipik `edgeMid`; 0 merkez, 1 çizgi)
     *   orta isteğini `1 + edgeCross × (uzaklık − edgeMid)` katıyla değiştirir (alt sınır 0,3): çizgide duran oyuncu ortalar, içeride
     *   (yarı alanda) duran içeri kat eder ya da şuta gider. Geniş dizilen takım daha çok orta yapar, dar dizilen daha az.
     * - `harass` / `harassMax`: merkez orta sahada pres hareketli oyuncu başına (en çok `harassMax`), rakibin kendi yarı
     *   alanında ve orta sahada merkez orta sahacısına attığı pasın başarısından düşen pay.
     * - `second`: rakip uzun topta ilk topu kazandıktan hemen sonra (`coachAi.secondWindow` eylem) geri dönenlerin
     *   (`guard` payı) ikinci topu kapma etkisi: o anki kısa pasın başarısından `second × guard` düşer.
     * - `boxTargets`: ceza sahasındaki hücum payı (`move.boxPresenceMid` çevresinde) orta ve ara pası isteğini
     *   `1 + boxTargets × (pay − orta)` katıyla değiştirir: ceza sahasında bekleyen adam çoksa top oraya daha sık gider.
     * - `pin` (M1c): sahada iki (ya da daha çok) santrfor varsa iki stoperi de bağlar; stoperler ceza sahası önüne (dilim 4)
     *   çıkamaz: o dilimdeki stoper varlığının `pin` kadarı baskıdan düşer (hatlar arası boşluk açılır).
     * - `pinBox` (M1c): aynı bağlama ceza sahasında: orta ve ara pası isteği ile orta başarısındaki hücum payında savunma
     *   varlığından stoperlerin `pinBox` kadarı düşer (en çok yarısı; topa giden boşta stoper kalmaz).
     * - `skill` / `skillMin` (P1b): hat (`lineThru`, `lineThruP`, `lineGap`), blok (`block`) ve geri dönüşün (`guardThru`)
     *   etkisi savunmanın kapama becerisi ile rakibin koşu / ara pası becerisi arasındaki farka göre ölçeklenir: çarpan
     *   `1 + skill × (fark / 100)`, [`skillMin`, 2 − `skillMin`] aralığında. Koruyan ayar (derin hat, kalın blok, geri
     *   dönüş) iyi savunmada daha çok, zayıf savunmada daha az korur; açık bırakan ayar (yüksek hat, ince blok) zayıf
     *   savunmaya daha pahalıdır. Eşit takımlarda çarpan 1'e yakındır; dar aralık, büyük güç farkında etkiyi doyurur
     *   (farkı açılan maçları çoğaltmaz). Ölçekleme olmadan derine çekilen zayıf takım güçlü rakibin ara pası ve ceza
     *   sahası girişini becerisinden bağımsız kesiyordu: 32 dünya × 578 maçta kadro gücü farkı ↔ puan korelasyonu
     *   0,308 (V3: 0,334), bu kollar kapalıyken 0,359; 6 tohum × 10 sezonda lig korelasyonu 0,70 → 0,74 (V3 0,77).
     */
    tact: {
      lineThru: [0.17, 0.15],
      lineThruP: [0.02, 0],
      lineGap: 0.03,
      guardThru: 1.5,
      block: 0.6,
      blockMid: 0.44,
      crowdLane: 6,
      crowdMid: 0.45,
      presLane: 5,
      presMid: 0.565,
      edgeCross: 2,
      edgeMid: 0.4,
      harass: 0.04,
      harassMax: 2,
      second: 0.4,
      boxTargets: 2,
      pin: 1,
      pinBox: 1,
      skill: 3,
      skillMin: 0.6,
    },
    crossBase: 0.36,
    crossSpread: 0.25,
    crossBlockedCorner: 0.25,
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
       * katsayısı çarpanı (1 etkisiz; küçük = yerinden geriye doğru daha geniş alanı kapatır). Paket 6'da 0,55'ten 0,75'e çıktı:
       * `guard` üst sınırıyla birlikte geri dönüş bedelsiz kazandırıyordu (60. dakikada bir farkla öndeyken Defans planına geçmek
       * dengeliye göre +0,15 puan).
       */
      reach: [0.75, 1.25],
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
       * ceza sahasına pas isabetini `guardPass` katıyla düşürür. Üst sınır Paket 6'da 0,18'den 0,08'e indi (bkz. `reach`).
       */
      guard: [0.035, 0.08],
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
      /**
       * Zihniyet basamağı başına hücum konumu (`mentAtk`) ve savunma konumu (`mentDef`: [dengelinin altı, üstü]); savunma hattı
       * basamağı başına savunma konumu (`line`). Birim: sahanın altı diliminden biri.
       */
      mentAtk: 0.18,
      mentDef: [0.2, 0.1],
      line: 0.3,
      pressFresh: [55, 80],
      fatigue: [0.07, 0.04, 0.08],
      expose: [0.5, 0.3],
    },
    /**
     * Tek ön libero (diziliş çiftlerinin ayrışması): dizilişte tek DM varsa hattın önünü yalnız o kapatır. `depth`: bu
     * oyuncunun hücumdaki konumu bu kadar dilim geride kalır (çift ön liberoda iki kişi yükü bölüştüğü için yok).
     * `hub`: kendi yarı sahada (dilim 0–2) topa bağlanma varlığı çarpanı; savunmadan çıkan top önce ona gider.
     */
    holder: { depth: 0.8, hub: 1.6 },
    /**
     * İkinci diziliş (top rakipteyken ayrı yerleşim; şema v22): bedeli oyuncu başına ek koşudan (`SlotShape.travel`, dilim
     * birimi) okunur, tek dizilişte hepsi 0'dır. `late`: top kaybında açıkta kalma payına eklenen (geç yerleşme); `tire`:
     * maç içi yorulmaya eklenen pay; `lag` / `lagWindow`: topu geri kazanan takımın ilk eylemlerinde ileri pasların
     * isabetinden düşen pay (geri çekilenler hücum yerine henüz varmamıştır; takımın ortalama ek koşusuyla çarpılır).
     */
    second: { late: 0.2, tire: 0.08, lag: 0.05, lagWindow: 3 },
    /**
     * Rakibe özel talimat (şema v23, bkz. match/watch.ts). `talent`: takipçi seçiminde yatkınlığın mesafeye karşı payı; `pull`:
     * takipçinin savunma yerinin hedefe kayan payı; `tied`: takipçinin savunma varlığından düşen pay (başka yere yetişemez);
     * `shy`: markajdaki oyuncunun top alma payından takım arkadaşlarına kayan; `tight`: ona giden pasın isabetinden, `press`: üstüne
     * basılan oyuncunun pas, orta, ara pası ve çalım başarısından düşen; `shotTight` / `shotPress`: izlenen oyuncunun şutunun
     * kalite çarpanı; `foul`: takipçinin faul çarpanına, `tire`: yorulmasına eklenen.
     */
    watch: { talent: 0.6, pull: 0.5, tied: 0.7, shy: 0.35, tight: 0.025, press: 0.035, shotTight: 0.72, shotPress: 0.93, foul: 0.4, tire: 0.2 },
    /**
     * Hava (şema v23; `WEATHER` sırasıyla açık, yağmur, kar, sıcak, rüzgâr): iki takıma da aynı işler. Kısa pas, uzun top, orta ve çalımın
     * başarısına eklenen; yorulmanın, kaleciden dönen topun ve uzak şut kalitesinin çarpanı. Islak ve karlı zemin kısa pası bozar (uzun
     * oyuna göreli üstünlük), rüzgâr havadan oyunu bozar, sıcak yorar.
     */
    weather: {
      pass: [0, -0.01, -0.025, 0, 0], long: [0, 0, -0.01, 0, -0.035], cross: [0, -0.01, -0.02, 0, -0.035], dribble: [0, -0.012, -0.025, 0, 0],
      tire: [1, 1.03, 1.07, 1.12, 1.02], rebound: [1, 1.25, 1.15, 1, 1], longShot: [1, 1, 0.95, 1, 0.88],
    },
    /**
     * Video hakem (şema v23): ofsaytın ağlara giden toptan sonra VAR'la anlaşılma payı ve hakemin verdiği penaltının geri alınma
     * olasılığı. VAR'ın verdiği penaltı aynı sıklıktadır (`match/var.ts VAR_GIVEN`): toplam gol ve penaltı sayısı değişmez.
     */
    varCheck: { offsideGoal: 0.05, penaltyOff: 0.2 },
    /**
     * Duran top düzeni (şema v23, `Tactic.pieces`; 0 = karışık, hepsi etkisiz). `edge[hücum][savunma]`: kornerden kafa şutunun
     * kalitesine eklenen pay (ön direk adam adama savunmayı, arka direk alan savunmasını zorlar; tersi savunmanın lehine). `few` / `many`: öne az /
     * çok adam giden kornerde aynı pay; `rebound`: az adam gidince ceza sahası önünde beklenen dönen topun payı; `breakOut`: çok adam
     * gidince uzaklaşan topla rakibin kontraya çıkma olasılığı. Kısa korner: `shortOk` olasılıkla takım kanatta topla kalır.
     * `fk[tür]`: ceza sahası önündeki serbest vuruşta [şut, orta] çarpanı.
     */
    pieces: {
      edge: [[0, 0, 0], [0, 0.35, -0.35], [0, -0.35, 0.35]],
      few: -0.35, many: 0.35, rebound: 0.12, breakOut: 0.5, shortOk: 0.8,
      fk: [[1, 1], [0.35, 2.6], [1.45, 0.5]],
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
      /**
       * M3b-2: hücum bedeli yalnız geçişte. Top rakip yarı sahada kaybedilince savunan takımın (= az önce hücum
       * eden) açığı: hücum görevi `duty`, bek bindirmesi `overlap`, zihniyet ≥4 her basamak için `ment`
       * (oyuncu başına, `norm`'a bölünür, en çok 1). Zihniyet 3'ün altında kalan her basamak açığı `close` kadar
       * kapatır (en az `min`): geride kalanlar yalnız kendi yarı sahalarına gelen ileri pasları güçleştirir. Kontra zincirinin ilk
       * `window` eyleminde doğrusal söner; ileri pasa `pass`, ara pasına (savunma arkası) `thru` eklenir. Yerleşik savunmaya dokunmaz.
       */
      hole: { duty: 0.4, overlap: 0.4, ment: 0.4, close: 0.3, min: -1, norm: 6, window: 4, pass: 0.12, thru: 0.12 },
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
      pass: [0.033, -0.018],
      escape: 1.8,
      escapeAt: 0.56,
      outletRun: 1.25,
      outletTarget: 1.5,
      outletHold: 1,
    },
    /**
     * Rakibin "top saklama" oyununu sahada okuma: rakip en az `passes` pas yaptıysa ve bunların içinde yana ve
     * geriye oynanan kısa pasların payı rölanti sayılacak kadar yüksekse hoca bunu rölanti sayar. Karar kanıta
     * bakar (V4.1): görülen payın örnekleme belirsizliği `z` standart sapma kadar düşülür ve alt sınır `floor`
     * ve üstüyse rölanti okunur. Pas az iken pay gürültülüdür (atak oynayan rakibin ilk dakikalardaki tesadüfi
     * yüksek payı rölanti sayılmaz), pas çoğaldıkça sınır `floor`a iner (kalıcı biçimde rölanti oynayan rakip,
     * payı eski sabit eşiğin hemen altında kalsa da okunur). Atak oynayan rakibin payı ~0,31, rölantinin ~0,47.
     * Gözü kara hoca (risk `pressRisk`+) takımı dinçse (ortalama kondisyon `pressCond`+) önde basar, diğerleri yerinde bekler.
     */
    holdRead: { passes: 60, floor: 0.36, z: 1.5, pressRisk: 3, pressCond: 62 },
    /**
     * YZ hocasının maç içi plan kararları: önde baskı için en az `pressCond` ortalama kondisyon ve `pressRisk`
     * risk iştahı gerekir; öndeyken sabrı `holdPatience` ve üstü olan hoca top saklar (rölanti), riski
     * `defendRisk` ve altı olan kapanır (defans), diğerleri kontraya çekilir. `leadClose`: bir ya da iki farkla öndeki
     * hocanın kapanma planına geçtiği en erken dakika (0 = geçmez; şimdi 75; rahat farkta `comfortLead` plan yine değişir).
     * Ölçüm (7 dünya, 25 466 lig maçı, 12 lig): kapanma planı rakibin beklenen golünü ~%45 düşürüp kendi hücumundan ~%15
     * veriyordu (plan laboratuvarı); öndeki için bedelsizdi. DENGE-1 `leadClose` = 0 ile geçici çözdü; DENGE-2 kapanmaya bedel getirip (aşağıdaki `closing`)
     * 75'e (geç kapanma; risk iştahına göre `holdFrom` ile birlikte) geri döndü.
     */
    coachPlan: { pressCond: 62, pressRisk: 3, holdPatience: 4, defendRisk: 2, leadClose: 75 },
    /**
     * Kapanmanın ve açılmanın bedeli (DENGE-2, DENGE-3; Paket 6'da tek kurala indi): takım O AN nasıl duruyorsa onun bedelini öder.
     * Derinlik = `lineDepth` × geri çekilen hat basamağı + `mentDepth` [zihniyet 1, zihniyet 2] + `tempoDepth` × yavaşlatılan tempo basamağı +
     * `pressDepth` × azaltılan pres basamağı (az preste top rakipte rahat dolaşır), dizilişin kendi dengeli duruşuna göre. Kapanana: ileri
     * paslarının isabetinden `stretch` (kontra penceresinde ek `stretchBreak`) düşer. Rakibine: orta sahadan son üçte bire ileri pasına `cede`
     * eklenir (saha ve top verilir). `rel = 1 + (kendi − rakip güç) / relScale`, [`relMin`, `relMax`]:
     * zayıf takım güçlüye karşı kapanırken az öder. `overreach`: dengelinin üstündeki her zihniyet basamağında ileri pasın isabetinden düşen pay.
     * Eskiden maç içinde sonradan eklenen derinlik 2,5 kat ödüyordu: 60. dakikada bir farkla öne geçip kapanan takım dengelide kalana göre
     * maç başına 0,10–0,23 puan yitiriyordu. Bedel ne zaman geçildiğine bakmaz (`match/dials.test.ts`).
     */
    closing: {
      lineDepth: 0.6,
      mentDepth: [0.4, 0.44],
      tempoDepth: 0.34,
      pressDepth: 0.34,
      relScale: 20,
      relMin: 0,
      relMax: 1.12,
      cede: 0.05,
      stretch: 0.05,
      stretchBreak: 0.15,
      overreach: 0.011,
    },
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
      fitness: [0.7, 0.3],
      sport: 0.006,
    },
    /**
     * Alışkanlıkların maç etkisi (V3; bkz. match/habits.ts).
     * - `obey`: talimata uyma payı [en az, ortalama oyuncu, en çok, taktik disiplin katsayısı, takım oyunu katsayısı].
     *   Talimata ters alışkanlık `1 − obey` payıyla işler; bu pay `clashFrom` ve üstündeyse çatışma sayılır.
     * - `agree`: talimatla aynı yöndeki alışkanlığa ek pay.
     * - `lane` / `ay` / `expo` / `press`: koridor kayması, hücum dilimi, top kaybında açıkta kalma ve pres eki.
     * - `load`: çok koşan alışkanlığın yorulma eki. `trick`: gösterişin beceri payı (aşırtma: `gk.chip`, M2b).
     * - `fit` / `clash` / `fitCap`: plana uyan (ters düşen) alışkanlık başına ve çatışma başına beceri çarpanı, sınırı.
     * - `place` / `power`: plase ve sert vuruşta [isabet eki, isabetli şutun gol çarpanı].
     * - `argue`: hakemle tartışanın faulünde sarı kart eki (sportmenlik düştükçe artar).
     * - `link`: oyunu yönlendirenin (dictatesTempo) orta alan dilimlerindeki (1–3) pas istasyonu varlığına ek pay (M2).
     * - `simpleLong`: basit oynayanın (playsSimple) uzun top eğilimi çarpanı: güvenli kısa pası seçer (M2).
     * - M2b mekanizmaları: `mark` sıkı markaj (tightMarking) ve `slide` kayarak müdahale (slidingTackles) oyuncusunun
     *   savunma varlığı eki (topa / adama daha çok girer); `lateBox` geç koşunun (lateRuns) ceza sahasına varış eki;
     *   `reckless` daldıranın (divesIn) faulünde sarı kart eki; `turn` yön değiştirenin (changesDirection) dripling
     *   başarısı eki (çeviklik farkıyla ölçeklenir); `earlyDeep` erken ortacının (crossesEarly) son dilimden önce orta
     *   eğilimi çarpanı.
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
      trick: 0.05,
      fit: 0.012,
      clash: 0.01,
      fitCap: 0.04,
      place: [0.04, 0.96],
      power: [-0.04, 1.07],
      argue: 0.05,
      link: 0.3,
      simpleLong: 0.7,
      mark: 0.2,
      slide: 0.15,
      lateBox: 0.45,
      reckless: 0.1,
      turn: 0.05,
      earlyDeep: 1.8,
    },
    /**
     * Kaleci kararları (V4.1 / M2; bkz. match/keeper.ts). Diziler hatta göre [derin, orta, yüksek]. Ortalama kalecide
     * (beceriler 100, alışkanlık yok) toplam gol, şut ve kart V4 düzeyinde kalacak biçimde ayarlandı (ölçüm: M2 raporu).
     * - `rush` (arkaya atılan top): çıkma tabanı, süpürücü alışkanlığı / libero rolü eki, çıkış becerisi katsayısı,
     *   sınırlar; topa önce ulaşma tabanı, beceri farkı payı ve ölçeği; ceza sahası dışında müdahale payı; yarışı
     *   kaybedince faul tabanı ve kişilik payı; faulde kırmızı kart [ceza sahası dışı, içi]; açıkta kalan kaleye şutun
     *   kalite çarpanı; kaleci çıkmazsa karşı karşıya kalitesi; dışarıda kazanılan topun takımda kalma payı.
     * - `air` (yüksek top): çıkış tabanı, beceri ve orta kalitesi katsayıları, süpürücü çarpanı hat yüksekliğine göre
     *   [derin, orta, yüksek] (M2b: süpürücü yüksek hatta çizgiden daha uzakta durur), yumruklayan / korner çarpanları,
     *   sınırlar; yumruk payı [taban, alışkanlık, korner, top tutma katsayısı]; tutma ve yumruk başarı tabanı, beceri
     *   payı, korner kalabalığı; ıskada boş kaleye kafanın kalite çarpanı.
     * - `one` (karşı karşıya): açıyı kapatma tabanı, süpürücü / rol / hat ekleri, beceri katsayısı; çalımlanma tabanı,
     *   payı ve ölçeği; açıyı kapatınca ve çizgide kalınca fırsat kalitesi, çizgide kalan kalecide karşı karşıya
     *   becerisinin payı (kalanı şut kurtarma); çalımlanınca boş kaleye şutun kalitesi ve kalecinin faul payı.
     * - `build` (oyun kurma): pas talimatına göre kısa kurma tabanı [kısa, karışık, uzun], geriden kuran / libero / hızlı
     *   oyuna sokan ekleri, beceri katsayısı, rakip presi ve bölge baskısı katsayıları.
     * - `dist` (dağıtım): hızlı oyuna sokma tabanı, alışkanlık / kontra / geriden kuran ekleri, beceri katsayısı; hızlı
     *   atışın isabet tabanı ve beceri payı; ardından ceza sahası girişi ve şutun "hızlı başlatmadan" sayıldığı süre (sn, ölçüm).
     * - `errWindow`: kendi üçüncü bölgedeki top kaybından sonra yenen golün "kurma hatası" sayıldığı eylem sayısı (ölçüm).
     * - `chip` (M2b, forvetin karşı karşıyada aşırtması; aşırtma alışkanlığı olan forvet): deneme olasılığı [kaleci
     *   çizgide, açıyı kapatmaya çıktı]; gol tabanı aynı sırayla; beceri farkı katsayısı; kaçan aşırtmayı kalecinin
     *   tutma payı (gerisi auta gider).
     */
    gk: {
      rush: {
        base: [0.12, 0.28, 0.42],
        sweeper: 0.3,
        role: 0.12,
        attr: 0.6,
        clamp: [0.02, 0.95],
        win: [0.58, 0.54, 0.48],
        spread: 0.3,
        scale: 30,
        outside: [0.08, 0.35, 0.7],
        foul: 0.1,
        foulAttr: 0.5,
        foulRed: [0.25, 0.05],
        stranded: 1.9,
        home: [0.88, 1, 1.12],
        clearOwn: 0.6,
      },
      air: {
        come: 0.15,
        attr: 0.8,
        delivery: 0.5,
        sweeper: [1.05, 1.15, 1.25],
        puncher: 1.2,
        corner: 0.8,
        clamp: [0.03, 0.5],
        punch: [0.25, 0.45, 0.15, 0.6],
        claimOk: 0.86,
        punchOk: 0.92,
        spread: 0.35,
        crowd: 0.06,
        missQ: 1.8,
      },
      one: {
        close: 0.45,
        sweeper: 0.25,
        role: 0.1,
        line: [-0.1, 0, 0.1],
        attr: 0.6,
        round: 0.12,
        roundSpread: 0.15,
        scale: 30,
        closeQ: 0.82,
        stayQ: 1,
        stayMix: 0.4,
        roundQ: 2.4,
        roundFoul: 0.15,
      },
      build: {
        base: [0.85, 0.72, 0.5],
        builder: 0.15,
        role: 0.06,
        quick: 0.08,
        attr: 0.5,
        press: 0.1,
        pressure: 0.3,
      },
      dist: {
        base: 0.18,
        quickHabit: 0.35,
        counter: 0.12,
        builder: 0.06,
        attr: 0.4,
        ok: 0.85,
        spread: 0.3,
        window: 20,
      },
      errWindow: 4,
      chip: {
        try: [0.12, 0.6],
        goal: [0.16, 0.5],
        spread: 0.35,
        catch: 0.5,
      },
    },
  },
  tactics: {
    /**
     * YZ menajerlerinin diziliş tercihi ağırlıkları (FORMATIONS sırasıyla): 4-4-2, 4-2-3-1, 4-3-3, 4-1-4-1, 3-5-2, 5-3-2,
     * 4-4-1-1, 3-4-3, 4-3-1-2, 4-1-2-1-2, 4-2-2-2, 4-3-2-1, 4-5-1, 4-1-2-3, 4-2-4, 4-1-3-2, 3-4-2-1, 3-4-1-2, 3-1-4-2,
     * 5-4-1, 5-2-3, 5-2-1-2.
     */
    formationWeight: [10, 16, 14, 8, 7, 4, 5, 4, 3, 3, 3, 2, 3, 6, 1, 2, 5, 3, 2, 3, 2, 2],
    /** Ana ekran uyarısı: maç kadrosu dışındaki oyuncu, ilk 11'dekinden onun mevkisinde en az bu kadar puan iyi (`views/leftOut.ts`). */
    leftOutGap: 3,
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
    // Beta: 7 iken en zengin ~15 kulübün tahmini yıldız maaşları gerçek düzeyin 1,5–2 katıydı (haftalık 700–900 bin €).
    payMax: 4.5,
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
    /**
     * V4.1 / P1c: maaş yükü sürdürülebilir bütçenin (gelir × `wageBudgetShare` + birikim payı + kıta payı) üstündeki
     * kulübün yeni maaş bütçesi yükün bu payıdır (en az sürdürülebilir bütçe): yük her sezon kademeli iner.
     */
    wageGlide: 0.95,
    /**
     * V4.1 / EKONOMI: maaş bütçesi, planlanan gelirden işletme ve tesis bakımı düşüldükten sonra kalanın bu payını aşamaz
     * (kalan pay alım bedeline, faize ve beklenmeyen açığa ayrılır).
     */
    wageHeadroom: 0.95,
    /** Geçen sezonun gerçekleşen geliri bütçeye yalnız en az bu kadar günlük (tam) bir sezonsa dayanak olur. */
    planMinDays: 300,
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
    /**
     * Uzun vadeli (yapılandırılmış) borç: yıllık faiz ve yıllık anapara (borcun payı), yıllık ödemenin gelire bağlı üst sınırı
     * ve en az anapara (beklenen gelirin payı). Bkz. `finance/longDebt.ts`. Paketteki tutar çoğunlukla bilançodaki toplam
     * yükümlülüktür (öteki tanımlar: `scripts/borc-lib.mjs`):
     * bileşenleri okunabilen beş bilançoda faizli kısım (banka kredisi, kiralama, ortak cari hesabı) toplamın ortalama %15'idir,
     * kalanı faizsiz ve dönen borçtur; faiz bu yüzden kredi faizinin (%7) o kadarıdır: %1. Üst sınır / faiz = 7: borç ancak
     * gelirin 7 katını aşarsa kendiliğinden büyür (paketteki en ağır oran 3,4). Yük en çok gelirin %7'si: bütçe daralır.
     * Ölçüm (kriz sezonu, bütün kulüpler): altı ülkeli dünyada sekiz borçlu kulüpte 5 sezonda 0. Avrupa geliri olmayan yalnız
     * Türkiye dünyasında 8-10 sezonluk sekiz tohumda borçlu 6, borçsuz 5: sayı yakındır ama borçlu büyük kulüplerin kasası
     * yıllar içinde belirgin erir, orada kriz olasılığı vardır. Borçlu kulüp 8'den 131'e çıkınca (güncel kadro, aynı tohum, borçlu/
     * borçsuz yan yana): altı ülke 3 sezon ve bütün kulüplerle Türkiye dünyası 5 sezon kriz 0, büyüyen borç 0; ortalama kasa %8-10 az.
     */
    longDebtRate: 0.01,
    longDebtRepay: 0.02,
    longDebtCap: 0.07,
    longDebtFloor: 0.005,
    /**
     * Yapılandırma (`finance/restructure.ts`): olağan planın (yukarıdaki dört sayı) yanında uzun ve kısa vade: yıllık faiz, anapara
     * payı, gelire bağlı üst sınır ve en az anapara. Uzun vadede yıllık ödeme düşer, faiz ve toplam ödeme artar; kısada tersi.
     * Uzun planda da faiz üst sınırın altında kalır (0,05 / 0,013 = 3,8 yıllık gelir; paketteki en ağır oran 3,4): borç büyümez.
     */
    longPlans: [[0.013, 0.008, 0.05, 0.003], [0.008, 0.04, 0.1, 0.01]],
    /** Yapılandırma masrafı (kalan borcun payı); krizde vade uzatmak için banka kredisinin sınıra oranı en çok; YZ'nin olağan vadeye dönmeden beklediği sezon. */
    longPlanFee: 0.005,
    longPlanLoan: 0.5,
    longPlanBack: 2,
    /** Finansal kural: sezonluk maaş / işletme geliri bu oranı aşarsa gelecek sezonun transfer bütçesi kısılır. */
    wageRule: 0.8,
    wageRulePenalty: 0.5,
    /**
     * Mali ceza basamakları (`finance/penalty.ts`): üst üste ikinci aşımda ya da krizde bir dönem transfer yasağı, üçüncüden başlayarak
     * puan silme. Silinen puan [en az, en çok]; aşımın her `penaltyStep` payı ve üçüncüden sonraki her sezon en az tutar kadar artar.
     * Ölçüm (222 kulüp, dört tohum, ikişer-dörder sezon): sezonda en çok bir kulüp aşar, üst üste aşan yok; ceza seyrektir.
     */
    penaltyPoints: [3, 9],
    penaltyStep: 0.15,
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
    /**
     * YZ'nin bütçe kaydırması (`finance/budgetShift.ts`): boş maaş payı bütçenin `aiShiftRoom` payının altına inince harcanabilir
     * transfer bütçesinin `aiShiftShare` payı maaşa kayar (sezonda bir kez).
     */
    aiShiftRoom: 0.03,
    aiShiftShare: 0.15,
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
      // V4 basın masası konuları (career/pressDesk.ts `DESK`, 23..32): transfer söylentisi, oyuncumuza talip, yalanlanıp
      // imzalanan transfer, "satılık değil" denip satılan oyuncu, gerçekleşmeyen transfer, genç oyuncuya süre,
      // transfer planı, sezon hedefi, tutulmayan açık söz (etkisi `desk.chain`), ertelenen açık söz.
      [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
      [[2, 0, 0, 0, 0], [0, 0, 0, 0, 0], [-2, 0, 0, 1, 0]],
      [[0, 0, 0, 0, -1], [0, 0, 0, 0, 0], [0, 0, 0, 0, 2]],
      [[0, -1, 0, 1, -1], [0, 0, 0, 0, 0], [0, 1, 0, -1, 2]],
      [[0, 0, 0, 0, -1], [0, 0, 0, 0, 0], [0, 0, 0, 0, 1]],
      [[-2, 0, 0, 0, 0], [0, 0, 0, 0, 0], [2, 0, 0, 0, 0]],
      [[0, 0, 1, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
      [[0, 0, 0, -1, 0], [0, 0, 0, 0, 0], [0, 0, 1, 0, 0]],
      [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
      [[-1, 0, 0, 0, 0], [0, 0, 0, 0, 0], [1, 0, 0, 0, 0]],
    ],
    /**
     * V4 basın masası: gazeteci uzmanlıkları, transfer haberi aşamaları ve açık söz zinciri (career/pressDesk.ts).
     * Etkiler bilerek küçüktür: basın bir denge kolu değildir. Uzmanlık sırası: kulüp muhabiri, transfer takipçisi,
     * taktik yorumcu, ulusal gazeteci.
     */
    desk: {
      /** Uzmanlığın ton tepkisi (gazetecinin güveni), [uzmanlık][ton]: masa konularında yanıtın tablo payına eklenir. */
      toneTrust: [[-1, 0, 1], [1, -2, 1], [-1, 1, 0], [1, -1, 0]],
      /** Masa konularında etki ölçeği (yarım birim; 2 = ×1), [uzmanlık]: yönetime ve ilgili oyuncuya düşen pay. */
      boardReach: [2, 2, 2, 4],
      roomReach: [4, 2, 2, 2],
      /** Aynı konuda önceki yanıtın hatırlandığı süre (gün) ve ters yöndeki yanıtın güven bedeli, [uzmanlık]. */
      recallDays: [240, 120, 60, 30],
      flipTrust: [-1, -3, -2, -2],
      /** Kısa listedeki oyuncunun haftalık söylenti olasılığı; söylenti bu kadar gün ilerlemezse söner. */
      rumourChance: 0.35,
      rumourDays: 30,
      /** Planlı (gerçek takvim) geçişin talibi, katılma gününe bu kadar gün kala "ilgi" olarak duyulur. */
      rumourLead: 14,
      /** Kapanan haber bu kadar gün listede kalır; sönen söylentinin oyuncusu için bu kadar gün yeni söylenti çıkmaz. */
      storyKeepDays: 30,
      rumourQuiet: 120,
      /** Yalanlanan transferin imzalanması / gerçekleşmesi: gazetecinin güveni. */
      contradictTrust: -4,
      /** Soruların açılma eşikleri: sezonda oynanan maç sayısı (genç oyuncu, transfer planı, sezon hedefi: en az / en çok). */
      youthFrom: 5,
      planFrom: 3,
      targetFrom: 4,
      targetTo: 10,
      /** Aynı soru bu kadar günde bir sorulur. */
      askEvery: 90,
      /** Oyuncuya süre sözü: oynayabilir durumda olduğu bu kadar maç içinde süre almalı. Transfer sözü: bu kadar gün. */
      vowMatches: 3,
      signDays: 30,
      /** Sezon hedefi sözü: yönetimin beklediği sıranın bu kadar üstü. */
      targetStep: 2,
      /**
       * Sözün sonucu: [oyuncu, yönetim, gazetecinin güveni] (oyuncu payı kişiliğe göre ölçeklenir; yönetim payı yalnız
       * lig hedefinde işler).
       */
      vowKept: [3, 2, 4],
      vowBroken: [-3, -2, -4],
      /**
       * Tutulmayan söz sorusuna yanıt, ton başına [oyuncu, kaptan, yönetim, gazetecinin güveni]: geçiştir, açıkla,
       * sahiplen. Geçiştirilen soru yeniden sorulur; her geçiştirmede bedel katlanır (× geçiştirme sayısı), en çok
       * `maxDodges` kez; sonra gazeteci konuyu haber yapar ve kapatır.
       */
      chain: [[-1, -1, -1, -3], [0, 0, 0, -1], [1, 1, 0, 2]],
      maxDodges: 3,
    },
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
    /** Milli takım hocalığı (kullanıcının kulüp işinin yanında yürüyen görev; `intl/job.ts`). */
    job: {
      /** Teklif için gereken itibar: ülkenin en iyi 11'inin oynadığı kulüplerin ortalama itibarının bu payı. */
      repShare: 0.88,
      /** Kariyerin bu kadar gününden önce teklif gelmez. */
      firstDay: 150,
      /** Yardımcı yalnız yaygın dizilişlerden seçer: `tactics.formationWeight` ağırlığı en az bu kadar olanlar. */
      commonFormation: 4,
      /** Aylık teklif olasılığı: olağan ay ve yeni eleme döngüsünün başı (federasyonların hoca aradığı yaz). */
      offerChance: 0.12,
      offerSummer: 0.5,
      /** Hangi ülkenin teklif edeceğinin ağırlığı: kulübünün ülkesi ve beklentisinin gerisinde kalan ülke öne çıkar. */
      homeWeight: 3,
      crisisWeight: 2,
      /** Teklif bu kadar gün geçerlidir; ret, ayrılık ya da düşen teklif sonrası bu kadar gün yeni teklif gelmez. */
      offerDays: 21,
      quietDays: 180,
      /** Federasyonun güveni: başlangıç, uyarı, görevden alma (en az `grace` maçtan sonra) ve döngü sonunda yenileme eşiği. */
      confidence: 60,
      warnAt: 35,
      fireAt: 20,
      grace: 4,
      renewAt: 40,
      /** Güven değişimi: beklenen puandan sapmanın her puanı; döngü sonunda beklenen sıradan sapmanın her basamağı (en az `minGames` maç). */
      perPoint: 5,
      perRank: 5,
      minGames: 3,
      /** Turnuva kazanmanın ve finali kaybetmenin güvene ve menajer itibarına etkisi [kıta, dünya]. */
      title: 20,
      final: 8,
      repTitle: [150, 250],
      repFinal: [60, 100],
      /** Görevden alınan menajerin itibarı bu katsayıyla düşer. */
      repFired: 0.98,
      /**
       * Kendi kulübünü kayırmanın bedeli. Yardımcının kadrosunda orta sıranın üstünde olan sağlam kendi oyuncusunu çağırmamak:
       * oyuncu başına güven, en çok toplam ve oyuncunun morali. Kadronun en zayıfından `favourGap` puan daha zayıf kendi
       * oyuncusunu çağırmak: oyuncu başına güven ve en çok toplam.
       */
      leftOut: 3,
      leftOutMax: 9,
      leftOutMorale: 6,
      favour: 2,
      favourMax: 6,
      favourGap: 5,
      /** Milli maçta yedek sayısı ve değişiklik hakkı; saklanan güven notu. */
      bench: 12,
      subs: 5,
      /** Maç motorundaki sakatlık olasılığının çarpanı: milli maçtaki sıklık hızlı modelin `injury` sıklığıyla aynı olsun. */
      injury: 0.2,
      notes: 14,
    },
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
    slots: [1, 3, 3, 2, 1],
    initial: [1, 2, 2, 1, 0],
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
    roleWage: [1.5, 1, 0.8, 0.9, 1.6],
    wageStep: 50,
    /** Üç ayrı niteliğin genel nitelikten en çok sapması (ortalama her zaman genel niteliktir). */
    attrSpread: 4,
    /** Sözleşme en çok kaç sezon; işten çıkarma tazminatı: kalan her sezon için hafta (kalan süreyi aşmaz). */
    yearsMax: 3,
    severanceWeeks: 8,
    retireAge: 66,
    /** Antrenörlerin gelişime (hücum, savunma, gençler ayrı) ve sağlık ekibinin sakatlık süresine en çok etkisi (±). */
    coachGrowth: 0.15,
    physioDays: 0.2,
    /** Sağlık ekibi: antrenman sakatlığı olasılığına ve gece toparlanmasına en çok etkisi (±). */
    physioPrevent: 0.15,
    physioFitness: 0.04,
    /** A takımda bu yaşa kadar gelişimi gençlik antrenörlüğü belirler. */
    youthAge: 20,
    /** Gözlemcinin potansiyel okuması: potansiyel tahminindeki sapmaya en çok etkisi (±). */
    scoutEye: 0.2,
    /** Yardımcının taktik bilgisi: oyuncunun yeni mevkiyi öğrenme hızına en çok etkisi (±). */
    assistantRetrain: 0.2,
    /** Yeni sözleşmede istenen maaş: uzun söz veren kulüpten biraz az, bir sezonluk sözleşmede biraz çok. */
    yearWage: [1.1, 1, 0.95],
    /** Kulüpler arası geçiş: tazminat (kalan sözleşme bedelinin payı, en az hafta) ve önerilen maaş çarpanı. */
    buyoutShare: 0.5,
    buyoutMinWeeks: 8,
    /** Kulübüne geleli bu kadar hafta olmayan çalışan kulüp değiştirmez; sezonun bitmesine bu kadar hafta kala imzalanan sözleşme gelecek sezondan sayılır. */
    settleWeeks: 26,
    lateWeeks: 10,
    poachWage: 1.25,
    /** Kişi, itibarı kendi kulübünün en az bu katı olan kulübe gider; aday listesinde görev başına gösterilen başka kulüp çalışanı. */
    joinRep: 0.9,
    poachShown: 10,
    /** Kullanıcının çalışanına ayda bir teklif: olasılık = nitelik farkı × çarpan (tavanlı); yanıt süresi (gün). */
    bidChance: 0.03,
    bidMax: 0.15,
    bidDays: 14,
    /** YZ kulübü: biten sözleşmede kulübün düzeyinden bu kadar zayıf/iyi olan ayrılabilir; olasılıkları. */
    aiGap: 3,
    aiRelease: 0.6,
    aiAmbition: 0.5,
    /** YZ kulübünün sezon başında küçük kulüpten çalışan alma olasılığı ve gereken nitelik farkı. */
    aiPoach: 0.35,
    aiPoachGain: 3,
    /** Sportif direktörün önerileri (`views/director.ts`; yalnız görünüm). */
    director: {
      /** En çok kaç ihtiyaca aday arar; ihtiyaç başına en çok kaç adayın bedelini hesaplar; üçüncü aday için gereken ilişki. */
      needs: 3,
      checks: 30,
      moreTargets: 12,
      /** Az tanınan adayın gücünü en çok bu kadar yanlış tartar (CA) ve bedel tahmininin en geniş payı. */
      blur: 14,
      priceMargin: 0.35,
      /** Bütçenin en çok bu katı değerdeki oyuncuya bakar; bedelin puandaki yükü ve gencin potansiyel payı. */
      reachOver: 1.3,
      priceLoad: 6,
      upside: 0.35,
      /** Adayın en büyük yaşı ve rotasyon oyuncusuna yenileme önermeyi bıraktığı yaş. */
      targetAge: 32,
      oldAge: 33,
    },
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
    /**
     * Güç farkının mentaliteyi iterken üstün tarafa uygulanan payı (P1e; 1 = simetrik). Zayıf taraf güç farkı kadar
     * kapanır; üstün taraf yalnızca belirgin farkta açılır (0,5: hafif farkta mentalite değişmez, `coach.test`
     * "zayıf rakibe açılır" iddiası sürer; 0,3'te bozulur). Maç düzeyinde 16 dünya × 578 maçta (aynı kadrolar): maç
     * başına puan ↔ güç farkı korelasyonu 0,340 → 0,346, 5+ farklı maç %2,24 → %2,09, beraberlik %23,1 → %23,0, gol
     * 2,61 → 2,59 (0'da: 0,349 / %1,94 / %23,2 / 2,57; V3: 0,336 / %1,75 / %23,9 / 2,67).
     */
    strongerLean: 0.5,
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
    /**
     * YZ hocasının kıta kupası haftası rotasyonu (V4 / D9): kıta kupası maçına `gapDays` gün ya da daha az kalmış /
     * geçmiş lig ve ulusal kupa maçında, kondisyonu `tiredAt` altındaki oyuncunun seçimdeki kondisyonu eksiğinin bu
     * katı kadar daha düşük sayılır (yorgun as yerine yakın değerdeki dinç yedek oynar). 0 = etkisiz.
     */
    aiCongestRest: 2,
  },
  /**
   * Deplasman yolculuğu (V4 / D9): maç kadrosundaki (ilk 11 + kulübe) oyuncuların maçtan sonra kaybettiği kondisyon
   * puanı, uzaklık sınıfına göre [iç saha, aynı ülke, yakın yurt dışı, uzak yurt dışı]. Aynı ülke içi yolculuk lig
   * dengesini kaydırmamak için 0'dır; yük yalnızca kıta kupası deplasmanında (ve tarafsız sahadaki finalde iki
   * takımda, yakın sınıfla) işler. `nearDeg`: iki ülkenin başkentleri arasında "yakın" sayılan en büyük uzaklık
   * (derece; boylam farkı 2/3 ağırlıkla sayılır, ~110 km/derece). Konumlar `comp/travel.ts` içindedir.
   */
  travel: {
    cond: [0, 0, 2, 3],
    nearDeg: 12,
  },
  /**
   * Kısa dinlenme ve erteleme (V4.1 / D9.4). `minGap`: bir kulübün iki maçı arasında olması gereken en az gün (oyun
   * varsayımı, kaynaklı kural değil: perşembe → pazar 3 gün geçer, perşembe → cumartesi 2 gün geçmez); kupa maçı bunu
   * bozuyorsa lig maçı uygun ilk güne ertelenir; böyle gün yoksa ve kulüp iki gün üst üste oynayacaksa arası `hardGap` güne
   * inebilir. `maxShift`: erteleme en çok kaç gün ileri gider; `horizon`: kaç gün
   * sonrasına kadarki maçlar her gün denetlenir. Sakatlık: oyuncunun son ağır maçından bu yana 1, 2, 3, 4 gün geçmişse
   * maç içi sakatlık olasılığı `injShort[gün − 1]` oranında artar; son ağır maçı kıta kupası deplasmanıysa ve 4 gün ya
   * da daha az geçmişse yolculuk sınıfına göre ([iç saha, aynı ülke, yakın, uzak]) `injTravel` kadar daha artar.
   */
  rest: {
    minGap: 3,
    hardGap: 2,
    maxShift: 21,
    horizon: 28,
    injShort: [0.3, 0.2, 0.1, 0.05],
    injTravel: [0, 0, 0.05, 0.1],
  },
  /**
   * Hazırlık maçları (bkz. `comp/friendlies.ts`, `sim/friendly.ts`). Bütün kulüpler aynı turlarda oynar. `days`: turların günü,
   * kupa takviminin çapasına (1 Ağustos ve sonrasının ilk pazartesisi) göre: 2026'da 11, 21 ve 29 Temmuz, 6 Ağustos.
   * `before`: ilk resmî maçtan önce en az bu kadar gün kalır (4–5 günde kondisyon tam toparlanmıyordu). Eşleşme: itibar `repSpread` kadar oynatılıp
   * sıralanır, rakip sonraki `window` kulüp içinden seçilir; aynı ligden rakip `sameLeague` sıra uzak sayılır;
   * iki kulüp aynı yaz ikinci kez karşılaşıyorsa tur en çok `tries` kez yeniden çekilir. `injury`: maç içi sakatlık olasılığı resmî maçınkinin bu katıdır.
   * Seyirci resmî maçınkinin `crowd` katı, bilet `price` katıdır; gelir iki kulübe eşit bölünür. Maç hazırlığı kazancı
   * resmî maçınkinin (`sim.sharpGain`) `sharp` katıdır ve kampın tavanını (`sim.prepCap`) geçemez: ilk lig maçına kimse kamptan
   * hazır çıkmaz, kampa geç katılanın (turnuvadan dönen, yeni gelen) açığı hazırlık maçlarıyla kapanmaz.
   */
  friendly: {
    days: [-23, -13, -5, 3],
    before: 6,
    repSpread: 700,
    window: 24,
    sameLeague: 20,
    tries: 8,
    injury: 0.5,
    sharp: 0.1,
    crowd: 0.5,
    price: 0.25,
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
    /** İlk değerlendirmeden önce oynanmış olması gereken en az lig maçı (`managers.ts boardFirst`; sonrakiler ay başında). */
    minGames: 4,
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
    /**
     * Tehlike bölgesi (`board.ts dangerZone`): düşmenin olduğu ligde düşen yerler, olmayan ligde son `bottomPlaces` sıra. Hiçbir
     * kulübün hedefi bu bölgenin içinde olamaz. Aylık notta bölgede olmak `zoneDrop`, düşme hattının hemen üstünde olmak `nearDrop`
     * eksi yazar; sezonu bölgede bitirmek `zoneSeason` eksi yazar (düşme play-off'unu kazanıp ligde kalan kulüp hariç).
     * `zoneSeason` 0'dır: hedef bölgenin üstünde olduğu için bölgede biten sezon zaten basamak başına `seasonPerPlace` düşürür; ek ceza
     * YZ kulüplerinde sezon sonu kovulmalarını yığıyordu (10 tohum × 10 sezon, sezon sonu boş koltuk ortalaması: 2 → 4,77, 1 → 4,44,
     * 0 → 4,15; yayındaki sürüm 3,37). `zoneDrop` bu sayıyı değiştirmez (5 → 3: 4,15'e karşı 4,12), yalnız sezon içi kovulmayı.
     */
    bottomPlaces: 3,
    zoneDrop: 5,
    nearDrop: 1,
    zoneSeason: 0,
    /** Sezonun ilk aylık notlarında (bu kadar maçtan önce) sıra henüz oturmamıştır: en büyük aylık düşüş `earlyDrop`. */
    fullGames: 8,
    earlyDrop: 4,
    /** İlk değerlendirmeden sonraki bu kadar gün içinde gelen ay başı değerlendirmesi atlanır (gün). */
    firstGap: 14,
    /**
     * Ulusal kupada erken tur (en az `cupEarlyTies` eşleşmeli) sürprizi: alt ligden bir takıma elenmek / üst ligden bir takımı elemek.
     * Aylık değerlendirmede yazılır.
     */
    cupEarlyTies: 4,
    cupShock: -4,
    cupFeat: 2,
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
    /**
     * Kupa türüne göre kaç sarı kartın bir maç ceza getirdiği (ulusal kupa, süper kupa, üç Avrupa kupası; 5 ve 6 play-off'tur, ligin
     * kuralını kullanır; Asya, Güney Amerika, Kuzey Amerika).
     */
    yellowLimit: [2, 2, 3, 3, 3, 0, 0, 2, 3, 2],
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
     * Kıta havuzu (hafif kıta ülkeleri) dünyadayken kullanılan erişim tablosu, ülke sırasına göre (2026/27 erişim listesi).
     * Harf kupayı ve girilen turu gösterir (`comp/europePlan.ts`); sıradan sonraki ülkeler son satırı kullanır:
     * - üst kupa: A lig aşaması; M / Q unvan sahiplerinden boşalan iki lig aşaması yeri (şampiyonlar / lig yolu); m play-off
     *   (şampiyonlar yolu); q üçüncü, r ikinci tur (lig yolu); p ön turlar (şampiyonlar yolu);
     * - orta kupa: B lig aşaması, K ulusal kupa şampiyonunun lig aşaması yeri; k play-off, h üçüncü, g ikinci, f birinci tur
     *   (kupa şampiyonu); t ikinci tur (lig sırası);
     * - alt kupa: c play-off.
     * Toplamlar resmî düzendeki gibidir: üst kupa 29 doğrudan + 7 play-off kazananı, orta kupa 13 + 12 + üst kupadan düşen 11,
     * alt kupa 24 + orta kupadan düşen 12; her lig aşaması 36 takımdır.
     *
     * Basitleştirildi: dünyada gerçekteki ≈240 yerine 132 kupa kulübü vardır (hafif ülkeler paketteki kulüp sayısı kadar yer
     * alır). Bu yüzden (1) harf en erken turu gösterir, kulüp sayısı yetmeyen turda kulüp bir sonraki turdan girer
     * (şampiyonlar yolunda 16–23. sıra ve orta kupada 16–21. sıranın kupa şampiyonları ile lig üçüncüleri üçüncü turdan);
     * (2) alt kupanın kendi ön turları yoktur, kulüpleri play-off'tan girer; (3) orta kupada şampiyonlar yolu ayrı çekilmez.
     */
    accessFull: [
      'AAAAAKBc', 'AAAAAKBc', 'AAAAKBc', 'AAAAKBc', 'AAAqKBc', 'AAqKtc', 'AQKtc', 'Aqktc', 'Aqktc', 'Arktc',
      'Mqktc', 'mqktc', 'mrhc', 'mrhc', 'mrhc', 'pgc', 'pgc', 'pgc', 'pgc', 'pgc', 'pfc', 'pfc',
      'pfc', 'pfc', 'pfc', 'pfc', 'pf',
    ],
    /** Kupa başına play-off eşleşmesi [üst, orta, alt]; üst kupada bunların kaçı lig yolundadır. */
    poTies: [7, 12, 24],
    leagueTies: 2,
    /** Play-off'a ön tur oynamadan giren kulüp: üst kupanın şampiyonlar yolu, orta kupa. */
    poDirect: [4, 5],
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
    /** Avrupa kupası listesi: en çok oyuncu; bu yaşa kadar olanlar listeye girmeden oynar. */
    listSize: 25,
    /** Avrupa dışı kıta kupasının listesi: yetişmiş oyuncu şartı yoktur, sınırı geniştir (tahmin: kupadan kupaya 35–50). */
    listSizeRegion: 35,
    listYouthAge: 21,
    /**
     * Kıta kupası gelirleri (€), kupaya göre [üst, orta, alt]: ön eleme katılımı, lig aşaması katılımı, lig
     * aşamasında galibiyet ve beraberlik, geçilen eleme turu başına (tur sırasıyla çarpılır), şampiyonluk.
     */
    moneyQual: [400_000, 250_000, 150_000, 0, 0, 0],
    // --- b9 başlangıç ---
    // Üst kupanın lig aşaması 16 kulüp × 6 maçtan 22 kulüp × 8 maça çıktı (2026/27 düzeni). Toplam ödül havuzu
    // aynı kalsın diye üst kupanın katılım payı 14 → 9,5 milyon; maç başı ödül, gerçekte 6 maçtan 8 maça
    // geçişteki oranla (×0,75) 1,8 → 1,35 milyon ve 0,6 → 0,45 milyon oldu. Orta ve alt kupa değişmedi.
    // Avrupa dışı üç kupa (Asya, Güney Amerika, Kuzey Amerika) aynı dizilerin 3–5. sırasındadır: dolar tutarları 0,87 ile avroya çevrilip
    // yuvarlandı. Asya: katılım 0,8 M$, galibiyet 0,1 M$. Güney Amerika: grupta iç saha maçı başına 1 M$ (üç maç), galibiyet 0,34 M$.
    // Kuzey Amerika'nın tur tablosu bulunamadı: yalnız şampiyonun toplamı (5 M$'ın üstü) kaynaklı, turlara dağılımı tahmindir.
    moneyEntry: [9_500_000, 4_000_000, 2_800_000, 700_000, 2_600_000, 90_000],
    moneyWin: [1_350_000, 450_000, 350_000, 90_000, 300_000, 0],
    moneyDraw: [450_000, 150_000, 120_000, 0, 0, 0],
    // --- b9 son ---
    moneyRound: [5_000_000, 1_200_000, 700_000],
    /** Şampiyonluk primi; Avrupa dışı kupalarda finalist priminin üstüne eklenen pay (Asya 10 − 4, Güney Amerika 25 − 7 M$). */
    moneyWinner: [6_000_000, 2_500_000, 1_500_000, 5_200_000, 15_700_000, 2_900_000],
    /**
     * Avrupa dışı kupalarda (Asya, Güney Amerika, Kuzey Amerika) eleme turuna çıkmanın primi, tur sırasıyla; son sayı finalisttir. Asya ve
     * Güney Amerika'da gruptan çeyrek finale çıkılır: ilk sayı gerçekteki son 16 ve çeyrek final primlerinin toplamıdır.
     */
    moneyReach: [[520_000, 520_000, 3_500_000], [2_550_000, 2_000_000, 6_100_000], [0, 180_000, 350_000, 870_000]],
    /** Dörderli grup kurasında aynı ülkeyi ayırmak için en çok deneme. */
    groupTries: 60,
    /** Sezon sonu itibar: kıta puanı (galibiyet 2, beraberlik 1, eleme maçı +1) başına itibar, kupaya göre. */
    // b9: üst ve orta kupada lig aşaması 6 maçtan 8 maça çıktı; sezonluk itibar kazancı aynı kalsın diye ×6/8.
    // Avrupa dışı kupalar: Güney Amerika'nınki orta kupa, öbür ikisi alt kupa düzeyindedir (tahmin).
    repPerPoint: [7, 4, 3, 3, 4, 3],
    /**
     * V4.1 / P1c: kıta kazancı ülkenin en üst lig basamağının (`repTop`) bu kadar üstünde doyar (`cup.ts
     * applyEuropeReputation`); daha yukarısı yalnız lig sırasından gelir.
     */
    repHead: 150,
    /** Transfer çekiciliği: o sezon kıta kupasında oynayan kulübün itibarına eklenen pay, kupaya göre. */
    appeal: [450, 250, 150, 150, 250, 150],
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
     * play-off'u; Avrupa dışı kupalar `comp/regions.ts`): süper kupada uzatma yoktur, doğrudan penaltılar atılır. extraSubs: uzatmada tanınan ek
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
     * [baskı, açıklık, hız]. `shift`: iki diziliş arasında bir dilimlik ortalama ek koşunun kondisyon maliyetine payı
     * (tam motordaki `match.second.tire` ve mevki yükü farkıyla ölçülmüştür).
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
      shift: 0.12,
    },
    /**
     * Kaleci ve diziliş (sim/quick.ts `keeperEffect`, `shapeEffect`). Tam motorda rastgele diziliş, kaleci gücü, süpürücü
     * alışkanlığı ve savunma hattıyla oynanan 12.540 maçtan (25.080 takım) Poisson bağlanımıyla ölçüldü: kaleci puanı başına
     * yenen gol −0,0065 (gücün on birde biri zaten 0,0018 sayar), süpürücü önde savunmada −0,05, öbür hatlarda etkisiz;
     * hücum varlığı ve boşluk katsayıları hata payı ±0,013–0,019. `mid`: rakip hocaların seçtiği dizilişlerin
     * ortalaması; böylece gol ortalaması değişmez.
     */
    keeper: { skill: 0.0045, mid: 0, sweeper: [0, 0, -0.05] },
    shapeMap: {
      attack: [
        [0, 0.35, 0, 0, 0.5, 0, 0, 0.7, 0, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0.15, 0, 0.45, 0, 0, 1, 0, 0],
        [0, 0, 0, 0.35, 0, 0.5, 0, 0, 0, 0.7, 0, 0, 1, 0],
      ],
      cover: [
        [0, 0.7, 0, 0, 0.7, 0, 0, 0.3, 0, 0, 0.1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0.55, 0, 0.2, 0, 0, 0, 0, 0],
        [0, 0, 0, 0.7, 0, 0.7, 0, 0, 0, 0.3, 0, 0, 0.1, 0],
      ],
      third: 0.3,
    },
    /** Havanın gol beklentisine etkisi (log; iki takıma aynı; `WEATHER` sırasıyla). Tam motorda ölçüldü. */
    weatherGoal: [0, -0.01, -0.035, 0, -0.025],
    shapeGoal: { front: 0.21, wing: 0.11, centre: 0.105, gapWing: 0.105, gapCentre: 0.135, mid: 0.727 },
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
     * Ön libero / kapanış değişikliklerinden sonra (12 dünya × 300 fikstür) tam motorda gollerin (duran toplar dahil)
     * hat payı savunma 16,8 / orta saha 18,3 / hücum 64,9'a kaydı (hızlı motor 20,7 / 20,3 / 59,1 veriyordu: test
     * dünyasında hücum farkı 0,104); `goalPos` mevki mevki bu orana göre yeniden ölçeklendi (hızlı: 17,0 / 18,0 / 64,9).
     */
    goalPos: [0.0005, 0.07, 0.057, 0.078, 0.083, 0.083, 0.046, 0.095, 0.116, 0.095, 0.2, 0.214, 0.193, 0.175],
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
     * 0,84'ü asistlidir: 0,84 / (1 − 0,106) ≈ 0,94). 12 dünya × 300 fikstürlük yeni ölçümde tam motor 0,809, hızlı motor
     * 0,842 veriyordu (fark önceki sürümde de vardı): 0,94 × 0,809 / 0,842 ≈ 0,90.
     */
    assistRate: 0.9,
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
    /**
     * Gizli gelişim profili (V8; `player/devProfile.ts`). Tasarım hedefi (gerçek dünya istatistiği değil): her genç yıldız
     * olmaz; geç gelişen, erken zirve yapan ve potansiyeline ulaşamayan oyuncular bulunur. PA tavandır, hedef değil.
     *  - `timingOdds`: olgunlaşma zamanı −2 (çok erken) … +3 (çok geç) için birikimli olasılık (−2, −1, 0, +1, +2, +3).
     *  - `reachMean/reachSd/reachMin/reachStep`: ulaşma eğilimi (haftalık gelişim hızı çarpanı) normal dağılımı; 1/`reachStep` adımla
     *    5 bite sığar (en çok `reachMin + 31 × reachStep`).
     *  - `spurt`: yıllık sıçrama çarpanı aralığı (gelişim duraklar ve atılır; ortalama 1) ve en son yaşı.
     *  - `durability`: düşüş hızı çarpanı aralığı (kişiye özel dayanıklılık).
     *  - `earlyDecline/lateDecline`: olgunlaşma zamanının her yılı için düşüşün başladığı yaşın kayması (erken zirve erken düşer).
     *  - `lineGrow/lineDecline`: mevkiye (P sırası) göre gelişim eğrisinin kayması ve düşüş başlangıç yaşının kayması (yıl):
     *    kaleci ve stoper geç, kanat erken olgunlaşır.
     *  - `formPivot/formSpan/formGain/formAge/formMin`: genç oyuncunun son maç puanları (×10) eşiğin üstündeyse hızlanır, altındaysa
     *    yavaşlar (en çok ±`formGain`); en az `formMin` puanlı maç ve en çok `formAge` yaş.
     *  - `injured`: sakatlıkla geçen haftada gelişim çarpanı [kalan gün ≥ 60, ≥ 21, daha az].
     *  - `trendKeep`: gözlenebilir gelişim eğilimi (`trend`) haftalık sönüm payı (payda 52: yıllık kayan toplam).
     */
    profile: {
      timingOdds: [0.07, 0.22, 0.72, 0.87, 0.96, 1],
      reachMean: 1.06,
      reachSd: 0.38,
      reachMin: 0.3,
      reachStep: 0.05,
      spurt: [0.55, 1.45],
      spurtAge: 25,
      durability: [0.75, 1.25],
      earlyDecline: 2.5,
      lateDecline: 1.5,
      lineGrow: [2, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1, 0, -1, 0],
      lineDecline: [0, 0, 1, 0, -1, -1, 1, 0, 0, 0, -1, 0, -1, 0],
      formPivot: 65,
      formSpan: 10,
      formGain: 0.12,
      formAge: 24,
      formMin: 3,
      injured: [0.45, 0.65, 0.85],
      trendKeep: 51,
    },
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
     * (itibar düzeyi ya da daha yüksekse kadro düzeyi) kayması ve yayılımı. Kayma 5 idi: küçük liglerde değerler gerçeğe indikten sonra
     * (`valueModel.leagueMarket`) bedel artık güçlü adayı elemiyordu; gelenin düzeyi eskisiyle aynı kalsın diye 2.
     */
    lightSigns: [2, 3],
    lightSignAge: [21, 27],
    lightSignShift: 2,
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
    /**
     * Gün gün program (şema v22, bkz. player/weekPlan.ts). İş sırası: dinlenme, toparlanma, teknik, fizik, hücum, savunma, duran
     * top, taktik, maç hazırlığı, maç günü. growth / injury / sharp: günün haftalık toplama katkısı; `normal`: tek maçlı hazır
     * haftanın toplamları (o hafta "Normal" yoğunluğa denktir). recovery: o geceki toparlanma çarpanı. growthSlope / sharpSlope:
     * toplam normalin iki katına çıkınca çarpanın değişimi; aralıklar çarpanın sınırlarıdır. drillDays: duran top ya da taktik
     * işinin maça yansıması için haftalık en az gün.
     */
    day: {
      growth: [0, 0.1, 1, 1.5, 1, 1, 0.6, 0.7, 0.4, 0.9],
      injury: [0, 0.2, 1.2, 1.8, 1.3, 1.3, 0.7, 0.8, 0.5, 0.9],
      sharp: [0, 0.3, 1, 0.9, 1.1, 1.1, 0.8, 1, 1.6, 1],
      recovery: [1.13, 1.16, 0.92, 0.8, 0.9, 0.9, 0.99, 0.98, 1.01, 1],
      normal: [4.6, 5.4, 5.8],
      growthSlope: 0.3,
      growthRange: [0.75, 1.15],
      injuryRange: [0.3, 2.2],
      sharpSlope: 0.5,
      sharpRange: [0.75, 1.4],
      drillDays: 3,
    },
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
    /** Görev süreleri (gün): oyuncu, lig, genç yetenekler, serbest oyuncular, süzgeçli arama (kendi ülkesinde, orta çevreyle). */
    days: [10, 28, 35, 21, 21],
    /** Süzgeçli arama: yurt dışında ya da ülke seçilmeden süre çarpanı; çevrenin süreyi en çok kısaltacağı ve uzatacağı çarpan. */
    abroad: 1.5,
    reachMin: 0.7,
    reachMax: 1.5,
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
    /** Zorunlu satışta bir turda bakılan en değerli oyuncu sayısı ve alıcı çıkmazsa inilecek en çok tur (dilim) sayısı. */
    forcedLook: 6,
    forcedDepth: 3,
    /** Aday taramasında bakılan rastgele oyuncu sayısı. */
    sample: 400,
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
    /** Satıcının gözünde maç sayısı bonusunun değeri (tutarın payı). */
    bonusWorth: 0.5,
    /**
     * Sonraki satış payının değeri (`transfer/sellOn.ts`): pay × bugünkü değer × beklenen sonraki satış (bugünkü değere oran).
     * Önceden her oyuncuda sabit 0,3'tü: 19 yaşındaki yetenekle 33 yaşındaki oyuncunun payı aynı ediyordu.
     * Ölçüm (altı ülke, 7 sezon, 1.585 bedelli transfer; alan kulübün aynı oyuncuyu sonraki bedelli satışı): satılma payı ≤19 yaş
     * 0,50 · 20–21 0,58 · 22–23 0,58 · 24–26 0,46 (yılda %10 iskontoyla 0,41 · 0,47 · 0,46 · 0,39); satıldığı günkü bedel / alındığı
     * günkü değer 1,60 · 1,45 · 1,31 · 1,14 · 27–29 yaş 0,91.
     * - `chance`: 16 yaşından başlayarak yaşa göre bedelli satılma beklentisi (iskontolu ve iskontosuz ölçümün arası). 27 yaş ve üstü ayrıca
     *   ölçüldü (beş koşu, 5–7 sezon, 4.901 bedelli alım; sonraki bedelli satış / alındığı günkü değer, yılda %10 iskontolu): 27 yaş 0,31 ·
     *   28 0,36 · 29 0,48 · 30–32 0,44 · 33 0,29 · 34 0,16 · 35+ 0,04. 27–29 yaş bu ölçüme oturur; 30–34 yaşta ölçümün üçte biri
     *   ile yarısı arası sayılır (35+ zaten sıfıra yakın): orada payın bedeli neredeyse düşürmemesi istenen davranıştır.
     * - `growthBase` + `growthPerCa` × algılanan gelişim açığı (CA): satıldığı günkü bedelin bugünkü değere oranı, en çok `growthMax`.
     * - `sizeWeight`, `sizeRange`: alıcı satıcıdan büyüdükçe oyuncunun yeniden satılması seyrekleşir (ölçüm: ≤23 yaş 0,54'e karşı
     *   0,68; 24–29 yaş 0,27'ye karşı 0,50); çarpan = 1 − ağırlık × (alıcının itibarı / satıcınınki − 1).
     * - `damp`: belirsizlik indirimi ve kötüye kullanım sınırı; p payının ederi p × (1 − damp × p). Payı alacak kulüp satışı zorlayamaz: yüksek
     *   payla ucuza alan kulüp oyuncuyu hiç satmayabilir. (YZ kulübünün satma kararı paya bakmaz; bu katsayı ondan ölçülmedi.) Pay %50'ye
     *   kadar hep artar ama en çok 0,3 × beklenen satış eder: hiçbir oyuncuda bedelden değerin %37'sinden fazlası düşmez.
     */
    sellOn: {
      chance: [0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.53, 0.5, 0.46, 0.42, 0.38, 0.37, 0.35, 0.32, 0.2, 0.18, 0.16, 0.13, 0.08, 0.04],
      growthBase: 0.85,
      growthPerCa: 0.035,
      growthMax: 2,
      sizeWeight: 0.25,
      sizeRange: [0.85, 1.1],
      damp: 0.8,
    },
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
    /** Kullanıcının reddettiği ya da yanıtsız bıraktığı tekliften sonra aynı oyuncuya bu kadar gün yeni bonservis teklifi gelmez (satış listesindekine gelir). */
    offerCooldown: 45,
    /** Dönemin kapanmasına bu kadar gün kala gelen kutusuna tek bir hatırlatma düşer. */
    closingNotice: 7,
    /**
     * YZ kulübü kış döneminde kadrosunun en yetenekli bu kadar oyuncusunu olağan bedelle satmaz (`pricing.ts keepsStar`): yalnız
     * nakit sıkıntısı, serbest kalma bedeli, oyuncunun ayrılma isteği ya da kulübün kendi satış listesi kapıyı açar. Alıcının kim olduğu fark etmez.
     */
    winterStars: 2,
    /**
     * Kariyerin ilk kışı: başlangıç kadrosunda herkes "bugün katıldı" sayıldığı için ilk yaz YZ bonservisli alım yapmaz (kadrolar gerçek
     * yaz transferlerini zaten içerir), yazın kapanmayan mevki eksikleri tek ayda ilk Ocak'a yığılıyordu (olağan Ocak'ın iki katı).
     * YZ kulübü ilk kışta bonservisli alım ve olgunluk satışı fırsatlarının yalnız bu payını kullanır; kalan eksikler ilk yaz penceresine kalır.
     */
    firstWinterDeals: 0.4,
    /**
     * YZ kulübü aynı dönemde aynı mevki grubuna ikinci kez pahalı oyuncu almaz: ikinci bedel, o dönem o gruba ödenen en yüksek bedelin
     * `share` katını aşamaz; `floor` altındaki bedel (kadro tamamlama) serbesttir. `days`: en uzun dönem (yaz) kadar geriye bakılır.
     */
    sameGroup: { share: 0.5, floor: 10_000_000, days: 65 },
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
      /**
       * Algılanan potansiyelin nüfus önseli: yaşa göre (16'dan başlar, son değer sonrası yaşlara da uygulanır) bir oyuncunun
       * potansiyeli ile bugünkü yeteneği arasındaki beklenen fark (CA puanı). Yalnız yaşı bilen bir gözlemcinin tutacağı
       * beklentidir (hiçbir tek oyuncunun gizli potansiyeline bakılmaz); kanıt (süre kaydı, gözlenen gelişim hızı)
       * bu beklentiyi `value.ts` ile aynı kanıt çarpanıyla ölçekler. Değerler üç ayrı tohumun ilk dört sezonunun yaş
       * ortalamasıdır (n ≈ 17 000): 28 yaş üstünde dünya başında fark 0, ilerleyen sezonlarda 1–3'e çıkar (gelişim
       * potansiyele tam ulaşmadan durur), tablo ikisinin ortasını tutar.
       */
      paPrior: [32, 30, 26, 23.5, 19.5, 15, 12, 10, 8, 6.8, 5.2, 3.6, 2.6, 1.6, 1, 1, 1.3, 2, 2.6],
      /**
       * Bireysel ayrım (algılanan potansiyel): önsel yaşın beklentisidir; oyuncunun GÖZLENEN CA gelişim hızı yaşıtlarının hızından
       * sapınca önsel kayar. `paGain`: yaşa göre (16'dan başlar) bir önceki sezonda beklenen CA artışı (ortalama, yaşıt düzeyi).
       * `paBands`: yaş kovaları (≤21, 22–24, 25–27, 28+) için [yaş sınırı, kayma, son sezon sapması katsayısı, bir önceki sezon
       * sapması katsayısı, son sezon sapmasının yalnız eksi kısmı için ek katsayı (gelişimi duran genç potansiyelini çabuk yitirir), yaşıtlarına göre yetenek (`paCa`: yaşa göre ortalama CA; (CA − ortalama) / 10, ±3 kırpılır) katsayısı: yaşına göre yüksek yetenekli gencin açığı daha dar];
       * sapmalar ±`paClip` ile kırpılır. Katsayılar kalibrasyon tohumlarında (kal-1..3, ilk dört sezon)
       * en küçük kareler ile bulundu (gizli fark ~ önsel + katsayı × gözlenen sapma); süre payı ve maç puanı eklenince açıklanan
       * değişim ≤ 0,012 arttı ve işaretleri kovalar arasında değişti, bu yüzden alınmadı. Kayıt tek öğedeyse (CA geçmişi yok)
       * yalnız önsel kullanılır; kulübün tanıma düzeyi (0..1) sapma terimini ölçekler (az tanınan oyuncu önsele yakın kalır).
       */
      paGain: [8.5, 8.5, 7.6, 6.5, 5.3, 3.5, 2.3, 1.7, 1, 0.6, 0.3, 0.1, -0.1, -0.3, -0.5, -0.9, -1.2, -1.8, -2.6],
      paBands: [
        [21, 2.29, 0.93, 0.02, 2.35, -1.76],
        [24, 1.35, 0.41, 0.55, 2.59, -0.37],
        [27, 0.15, 2.6, 1.34, -2.45, -0.04],
        [99, 0.43, -0.74, -1.16, -0.4, 0.05],
      ],
      paCa: [70, 73, 79, 83, 90, 94, 96, 96, 96, 99, 99, 100, 100, 99, 102, 100, 102, 102, 101],
      paClip: 8,
      /**
       * Umut vadeden (prospect) kararında belirsizlik payı: algılanan açıktan `paZ × sd` düşülür (güven alt sınırı). `paSd`: yaş kovası
       * (paBands sırası) × CA geçmişi var/yok için algılanan potansiyelin gerçeğe göre hata sapması (kal-1..3, kendi kulübünden bakış);
       * `paSdKnow`: az tanınan oyuncuda sapma bu oranda büyür (1 + paSdKnow × (1 − tanıma)). `paZ` kal tohumlarında ≤ 22 yaş aday oranını
       * gerçek orana (PA − CA ≥ eşik) eşitleyecek biçimde seçildi (kal ve val ≈ 0,89 = gerçek; z = 0'da ≈ 0,97); doğrulama tohumları ayrı.
       * Sonuç: önselin tek başına yeterli olmadığı yaşlarda (≈ 19+) aday olmak için gözlenebilir olumlu işaret (gelişim hızı, yaşıt
       * düzeyine göre yetenek) gerekir; 17–18 yaşta önsel zaten çok yüksektir.
       */
      paSd: [[10.8, 8.2], [4.2, 3.8], [2.4, 3.2], [0.9, 1.8]],
      paZ: 0.65,
      paSdKnow: 0.3,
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
      /**
       * Yaşa göre önerilen sözleşme süresi sınırları: [33+, 30+, diğer] için [en az, en çok]. P1c-3: genç ve olgun oyuncu
       * 2–4 → 3–5 yıl (ortalama 4): sezon sonunda kalan sözleşme ortancası başlangıç dünyasında 2 yıl iken ortalama süre 3
       * olunca 1 yıla iniyordu (gerçekçi değil). Ölçülen etki küçük: değer ortancası 10. sezonda 2,30 → 2,35 M.
       */
      years: [[1, 1], [1, 2], [3, 5]],
      /**
       * V4.1 / P1c-2: YZ kulübünün verdiği sözleşme (alım, yenileme) en geç bu yaşın sezonunda biter (en az bir yıl).
       * P1c-3: 32 → 33; 30+ yaş bantları (`years`) zaten kısa olduğundan sınır yalnız 28-29 yaşta 4-5 yıllık sözleşmeyi
       * 33 yaşında bitecek biçimde keser (31 yaşında alt bant [1, 2] korunur).
       */
      endAge: 33,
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
       * oyuncunun kendi saha özellikleri ortalamasından farkı (özellik puanı, 10..200 ölçeği; mevkinin tipik değerinden sapması standart sapmaya bölünür) × `styleFit` = aday
       * puanına eklenen CA puanı; `styleCap` ile iki yönde sınırlanır. Uygunluk yeteneğin yerini tutmaz: en çok
       * birkaç CA puanlık farkı çevirir.
       */
      styleFit: 3.6,
      styleCap: 10,
      /** Anlayış × mevki grubu ağırlığı (sıra: topa sahip, kontra, baskı, kanat, direkt; grup: kaleci, stoper, bek, orta saha, kanat, forvet). */
      fitGroupW: [
        [0, 0.75, 0.75, 1, 0.75, 0.75],
        [0, 0, 0.5, 1, 1, 1],
        [0, 0, 0.5, 1, 1, 1],
        [0, 0, 0.5, 0, 1, 0],
        [0, 0.5, 0, 0, 0, 1],
      ],
      /**
       * Anlayış × mevki grubu tipik profil (aynı sütun düzeni; birimi özellik puanı): o mevkide alınan oyuncuların profil
       * ortalaması (altı ülkeli dünya, üç ayar tohumu, dört sezon, uygunluk kapalı). Uygunluk profilin bu tipik değerden
       * sapmasını ödüllendirir: kanatlarda kanat profili zaten yüksektir, ham profil tavana yapışıp adayları ayırmıyordu.
       */
      fitBase: [
        [0, -6, -6, 17, 3, 3],
        [0, 0, 12, 1, 12, 6],
        [0, 0, 5, 4, -9, -13],
        [0, 0, 8, 0, 25, 0],
        [0, 24, 0, 0, 0, 11],
      ],
      /** Aynı düzende o mevkideki profilin standart sapması: uygunluk sapmayı bununla böler (`styleFit` = CA puanı / 1 SS). */
      fitSd: [
        [1, 6, 5, 10, 7, 6],
        [1, 1, 8, 10, 9, 9],
        [1, 1, 8, 12, 10, 8],
        [1, 1, 8, 1, 10, 1],
        [1, 12, 1, 1, 1, 11],
      ],
    },
    /**
     * Sağlık kontrolü (bkz. transfer/medical.ts). Sakatlığının bitmesine `failDays` günden çok kalan oyuncu
     * kontrolden kalır (alıcı çekilir); `doubtDays` günden çok kalan ya da sakatlığa yatkın (`proneFrom`+, 1..20) ve
     * `proneAge` yaşını geçmiş oyuncu "şüpheli" çıkar: ikinci muayene `secondOpinionDays` gün sürer, dönemin bitmesine
     * bundan az kaldıysa alıcı riski almaz ve çekilir.
     */
    medical: { failDays: 45, doubtDays: 10, proneFrom: 17, proneAge: 31, secondOpinionDays: 2 },
    /**
     * V4.1 / T2 (D10.2): kullanıcının alımındaki sağlık kontrolü (`transfer/medical.ts medicalReport`). Son
     * `historyDays` gün içinde sakatlıktan dönmüş oyuncu "yakın geçmişte sakatlık" bulgusu verir; sakatlığa yatkınlık
     * (gizli) yalnızca nitel bulgu olarak görünür (`proneFrom` ve üstü; yaş şartı yok). Yeniden yapılandırmada bedelin
     * `restructure` payı (bulgu düzeyine göre [hafif, ciddi, kaldı]) maç sayısı bonusuna taşınır; satıcı kabul sınırına
     * göre karar verir. YZ'ler arası alımda ciddi bulgu `aiConcernFail` olasılıkla anlaşmayı bozar (kendi akışı).
     */
    medicalUser: { historyDays: 180, restructure: [0.1, 0.2, 0.3], aiConcernFail: 0.25 },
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
      /** Serbest yıldız (bu yetenekten ve üstü, kulübü yok): en itibarlı kulüpler izleme şartı olmadan, bir talip fazlasıyla bakar. */
      freeStarCa: 135,
      rivalLook: 3,
      rivalRaise: 0.15,
      /** Rakip çıkması için oyuncunun rakip kadro ortalamasına en çok bu kadar uzak olması gerekir. */
      rivalGap: 4,
    },
    /**
     * V4 fiyat modeli (transfer/pricing.ts): piyasa değeri, satıcının açılış talebi, gizli kabul sınırı ve alıcının
     * ödeme gücü ayrı hesaplanır. Her gerekçe bir kez çarpılır:
     * - Yedeği hazır (seviye 0) satıcının kilit / ilk 11 payının yalnız `readyShare` kadarı kalır; yedeği hazır değilse
     *   kadrodaki yer ve yedek payı (`coverPremium`) çarpılmaz, büyüğü alınır. Son gün ayrı çarpan değildir: yedek
     *   hazırlığının içinde (listedeki seçenek sayılmaz, açıktaysa satış yok).
     * - Ayrılmak isteyen oyuncu ×`wantsAway`; belgelenmiş her gerçek talip +`rivalBid` (en çok `rivalCap` talip);
     *   aynı ligde itibarı [directRep, 1/directRep] aralığındaki alıcı doğrudan rakiptir: ×`directRival`.
     * - Nakit sıkıntısı (kriz, eksi kasa, satış borcu) açılış talebini değil kabul sınırını düşürür (×`cashReserve`),
     *   vadeli paranın değerini kısar (×`cashLater`) ve peşin payı yükseltir (`cashUpfront`).
     * - Gizli kabul sınırı: açılış × (`reserveBase` + `reserveSpread` × u), u teklif başına adlandırılmış akıştan.
     *   `counterFloor` altındaki pakete karşı teklif verilmez. YZ alıcı ilk paketi reddedilirse bir kez `aiRaise` artırır.
     * - Görünen sakatlık: süren sakatlığın kalan günü (`injuryDays` güne kadar doğrusal, en çok `injuryMax` indirim),
     *   son `injuryBack` günde dönmüşse ×(1 − `injuryBackCut`). Gizli sakatlık yatkınlığı okunmaz.
     * - Emsal: tek bedelin oranı `heatClip` aralığına kırpılır; az emsalli mevki grubu (`heatShrink` emsale kadar)
     *   bütün grupların emsal ortalamasına yaklaşır.
     * - Ödeme defteri (`transfers.book`): yalnız bu sezonun, en çok `bookMax` satırı.
     * - Karşı teklif: açılış × (1 + `counterSpread` × u − `counterStep` × tur), açılış talebiyle ve gizli sınırla sınırlı: ilk karşı
     *   teklif talebin en çok `counterStep` kadar altından başlar, hiçbir zaman üstüne çıkmaz.
     */
    pricing: {
      readyShare: 0.5,
      wantsAway: 0.88,
      rivalBid: 0.08,
      rivalCap: 3,
      directRival: 1.15,
      directRep: 0.8,
      cashReserve: 0.9,
      cashLater: 0.7,
      cashUpfront: 0.6,
      reserveBase: 0.9,
      reserveSpread: 0.15,
      counterFloor: 0.55,
      aiRaise: 0.05,
      injuryDays: 120,
      injuryMax: 0.3,
      injuryBack: 60,
      injuryBackCut: 0.05,
      heatClip: [0.7, 1.5],
      heatShrink: 6,
      bookMax: 4000,
      counterSpread: 0.1,
      counterStep: 0.05,
    },
    /**
     * Kiralama kararı (transfer/loanTerms.ts): oyuncunun bir sezonluk kullanım payı (değerin oranı) kadro sırasına göre [ilk 11,
     * 11–19, 20 ve sonrası]; kulüp kendisi göndermek istiyorsa ×`offered`; teklif başına ×(`base` + `spread` × u). İstenen satış bedelinin
     * `optionNear` payına ulaşan opsiyon kullanımın `optionShare` kadarını karşılar (tutarı büyüdükçe artmaz). İlk 11 oyuncusunda
     * kullanımın en az `starterFee` payı bedel olarak ödenir.
     */
    loan: { use: [0.2, 0.1, 0.05], offered: 0.5, base: 0.9, spread: 0.2, optionNear: 0.95, optionShare: 0.1, starterFee: 0.5 },
    /**
     * Kulübüne yeni katılan oyuncu bu kadar gün bonservisle satılmaz: YZ alıcı da kullanıcı da alamaz, kullanıcının oyuncusuna da teklif gelmez
     * (zorunlu satıştaki kulüp dışında). Kiralama bundan etkilenmez.
     */
    settleDays: 120,
    /** YZ alımında her gün masaya gelen en değerli serbest oyuncu sayısı (`ai.ts freeRadar`). */
    freeRadar: 60,
    /**
     * Serbest oyuncunun kulüp beğenmesi (`contract.ts isInterested`): kendi yetenek düzeyinin kulüp itibarı karşılığı eski kulübünün yerine
     * geçer; kulüpsüz geçen her 30 günde beklentisi `fade` kadar iner.
     */
    freeLevel: { fade: 0.15 },
    /** "Satılık değil" denen oyuncuya yalnız değerinin en az bu katını ödemeye razı alıcı gelir (alıcının üst sınırı `aiMaxBase` + `aiMaxSpread`). */
    keepBid: 1.35,
    /**
     * Dönem kapalıyken sözleşmeli oyuncuyla bonservis anlaşması (planlı geçiş: oyuncu sıradaki dönemin ilk günü katılır). TEK anahtar:
     * kullanıcı ile YZ kulüplerini birlikte açar ve kapatır (`pending.ts dealsOpen`).
     */
    closedWindowDeals: true,
    /**
     * YZ kulübünün dönem kapalıyken bir gün böyle bir anlaşma arama olasılığı (dönem açıkken `aiDaily`; ilk sonbaharda ×
     * `firstWinterDeals`). Ölçüm (altı ülke, ikinci sezon): bedelli transfer 495 → 527, 1 Temmuz'da katılan 6 → 29; 0,006'da 584 ve 64.
     */
    closedDaily: 0.003,
    /** YZ kulübünün transfer baktığı bir günde kullanıcının oyuncusuna teklif yapmayı deneme olasılığı (dönem kapalıyken; açıkken de 0,04). */
    closedUserOffer: 0.04,
  },
  /**
   * V4 ücret modeli (transfer/wages.ts, transfer/contractCost.ts, transfer/wageReaction.ts).
   *
   * V3'ün 30 sezonluk altı ülke koşusunda maaş/gelir ikinci on yılda %40'a, üçüncüde %38'e iniyordu. Ayrıştırma
   * (`tests/long/baseline`): gelir 2028'den sonra düz (27–28 Mr), ücret toplamı %20 düşüyor; düşüş en zengin çeyrekte
   * (%49,7 → %37,5) ve İngiltere'de (%47,8 → %35,6), en yoksul çeyrek %47,5 → %57. Aynı dönemde en iyi 100 oyuncunun
   * CA'sı 156 → 151, 30 yaş üstü payı %37,7 → %20,8. Ücret yalnız oyuncunun mutlak düzeyinden (üstel) ve gelirin 0,55
   * üssünden çıktığı için seçkin oyuncu düzeyindeki küçük düşüş zengin kulübün ücret yükünü doğrudan küçültüyor; gelir
   * düzeyi aynı kaldığı hâlde. Havuzlu dünyada seçkin düzey artınca oran %46–50'de kalıyor: neden oyuncu düzeyi.
   * Düzeltme: yeni sözleşme talebi kulübün gelirinden doğan ücret yapısına (kadro sırasına göre pay) kısmen çekilir.
   * Açıklanmış sözleşmelere ve başlangıç ücretlerine dokunulmaz; yalnız yeni imzalanan sözleşmeler etkilenir.
   */
  wage: {
    /**
     * Ücret yapısı: beklenen yıllık gelirin (kıta kupası geliri dahil değil) bu payı kadro sırasına dağıtılır. 0,5 ile
     * başlangıç dünyasında kadroların toplam talebi ortalamada değişmez (tek ülke 0,537 → 0,537, altı ülke 0,525 → 0,533;
     * ölçüm: yeni oyun, her oyuncunun kendi kulübündeki talebi × 52 / beklenen gelir); kadronun ilk beşi 4 CA zayıflayınca
     * talep %5 yerine %3 düşer (bu iki ölçüm `slotWeight` 0,5 iken alındı).
     */
    slotPool: 0.5,
    /** Yapıdaki sıra sayısı ve sıra başına payın azalışı (sıra r: 1 / (1 + decay × r)). */
    slotCount: 25,
    slotDecay: 0.2,
    /**
     * V4.1 / EKONOMI: kadro sırası kesirlidir. Takım arkadaşı oyuncunun önünde, CA farkı −`rankLead` ile
     * 2×`rankBlend`−`rankLead` arasında doğrusal artan bir payla sayılır (önceden: CA'sı bir fazla olan 1, eşit ya da az olan 0);
     * yapıdaki pay komşu sıraların arasında doğrusal ara değerlenir. Tam sayı sıra CA bir arkadaşı geçtiği anda payı
     * 1/(1+0,2×sıra) oranında sıçratıyordu (sıra 0 → 1: %17; eşit CA'lı çok oyunculu kadroda tek CA'da %100'e kadar;
     * CA 121 → 119'da tahmini ücret 59.000 → 42.500). `rankLead` toplam ücret düzeyini korumak için ölçümle seçildi
     * (Altı ülke, 12 lig, tahmini ücret toplamı −%0,6, sözleşme toplamı ±%0,0). `rankBlend` 0 = eski tam sayı sıra.
     * V8 / MAAS8: pencere 8 → 16 (`rankLead` 6 → 12, aynı 0,75 oranı): CA başına en büyük sıçrama kadro yoğunluğundan
     * doğar (kümedeki her arkadaş 1/(2×blend) sıra kaydırır); pencere genişleyince sürekli artış yavaşlar, ücret toplamı aynı
     * kalır (altı ülke: sözleşme −%0,38, tahmin −%1,46; önceki ayar −%0,42 / −%1,22; eski tam sayı sıraya göre).
     */
    rankBlend: 16,
    rankLead: 12,
    /**
     * V8 / MAAS8: oyuncunun milli takım geçmişinden doğan itibarı (değerdeki `intlMax` priminin bu payı kadar) ücret
     * beklentisini artırır (en çok `intlMax` × bu pay = %3). Yalnız herkesin gördüğü milli maç sayısına bağlıdır.
     */
    capsShare: 0.5,
    /**
     * Talebin ücret yapısına çekilme payı (0 = V3 davranışı: yalnız oyuncu düzeyi × ödeme gücü; 1 = talep kadro
     * sırasının ücret yapısındaki payıdır, `slotClamp` ile oyuncu düzeyine bağlı kalır). Ayar tohumu `v4-ayar-1`,
     * 30 sezon, maaş / gelir on yıllara göre: altı ülke 0,5 → %47,2 / 43,8 / 43,5; 0,75 → %47,3 / 45,1 / 44,8;
     * 1 → %47,6 / 45,7 / 46,9 (hedef %45–70). Tek ülke 1 ile %52,3 / 53,7 / 58,3 (0,5 ile %53,8 / 56,5 / 59,9).
     */
    slotWeight: 1,
    /**
     * Çekilme sınırı: talep, oyuncu düzeyinden çıkan tutarın bu aralığında kalır. Beta: üst sınır 1,5 → 1. En zengin kulüplerde
     * yapının üst sıraları (gelirin yarısı × sıra payı) yıldızı kendi düzeyinin 1,3–1,5 katına çekiyordu: tahmini haftalık ücretler
     * 600–920 bin € (gerçek düzeyin 1,5–2 katı). Yapı artık talebi düşürebilir ama oyuncu düzeyinin üstüne çıkaramaz; yıldızı
     * düzeyinin altında kalan kulüpler (ör. Türkiye'nin büyükleri) değişmez.
     */
    slotClamp: [0.75, 1],
    /**
     * Yalnız dünya kurulurken: kadronun ilk `startFloorRanks[0]` sırasındaki oyuncunun (tutarı açıklanmamış) maaşı kendi düzeyinin bu
     * katının altına çekilmez; sınır `startFloorRanks[1]`. sıraya kadar `slotClamp[0]`a iner. Dayanak: tutarı açıklanmış 33 sözleşmede
     * CA 135+ oyuncunun ortancası kendi düzeyinin 1,04 katı, bütününki 0,58 katı: yıldızın kırpılması veriye aykırı, genel zam da.
     */
    startFloor: 0.9,
    startFloorRanks: [3, 11],
    /** Serbest oyuncu: bu kadar gün kulüpsüz kaldıktan sonra her 30 günde talebin düştüğü pay; en çok. */
    freeGraceDays: 45,
    freeMonthly: 0.03,
    freeMax: 0.18,
    /**
     * Soyunma odası: yeni gelenin haftalık ücreti kaptanın (kaptan yoksa en yüksek ücretlinin) `reactRatio` katına
     * ulaşırsa kaptan ve en yüksek ücretli `reactTop` oyuncu tepkiyi tartar. Skor = para önceliği × money + hırs ×
     * ambition − profesyonellik × pro − uyum × harmony − mizaç × temper (+ kaptan payı, + oran fazlası, ± zar).
     * Skor `reactAt[0]`'ı geçerse hafif, `reactAt[1]`'i geçerse sert tepki: moral `reactMorale[i]`.
     */
    reactRatio: 2,
    reactTop: 3,
    reactMoney: 0.5,
    reactAmbition: 0.3,
    reactPro: 0.4,
    reactHarmony: 0.3,
    reactTemper: 0.2,
    reactCaptain: 0.15,
    reactExcess: 0.1,
    reactNoise: 0.25,
    reactAt: [0.15, 0.55],
    reactMorale: [-4, -10],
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
    /**
     * Rakip talip (V4.1, B5.2): kullanıcının sözleşme görüşmesinde masada başka kulübün paketi varsa oyuncunun beklentisi
     * rakip başına bu oranda yükselir (en çok `rivalDemandCap` rakip).
     */
    rivalDemand: 0.06,
    rivalDemandCap: 2,
    /** Vaat edilen rol hak ettiğinden kötüyse / iyiyse beklentinin rol kademesi başına değişimi. */
    roleWorse: 0.08,
    roleBetter: 0.03,
    /** V8 / MAAS8: hak edilen rol, oyuncunun CA'sının ±bu kadar aralığındaki karşılıklarının ortalamasıdır (`fairRole`); 0 = eski basamak. */
    roleSpan: 3,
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
    /** "Genç" rolüyle sözleşme yapılan en büyük yaş ve o rolün ekranda gösterildiği en büyük yaş (sözleşme sürerken büyüyen oyuncu). */
    youthRoleAge: 19,
    youthRoleShown: 23,
  },
  /**
   * V4.1 / EKONOMI-2: küme düşme maddesi (`Contract.relCut`, `transfer/relClause.ts`). Madde imza anında pazarlıkla belirlenir:
   * oyuncu, kulübün düşme riskine göre karşılık (ücret primi) ister ya da sınırı aşan maddeyi reddeder. Kullanıcı ile YZ
   * kulübü için aynı kurallar işler.
   */
  relClause: {
    /** Madde yüzdesi bu adımla ve en çok `max` olur. */
    step: 5,
    max: 40,
    /** Düşme riski: lig içi itibar sırasının (0 en iyi … 1 en kötü) bu değerden sonrası riskli sayılır; 1'de risk 1 olur. */
    riskFrom: 0.4,
    /** Yeni yükselen kulübe ve mali baskıdaki kulübe eklenen risk. */
    promotedRisk: 0.25,
    pressureRisk: 0.2,
    /** Risk 1 olan kulübün sezon sonunda düşme olasılığı (oyuncunun beklenen kaybı). */
    relegateProb: 0.35,
    /** Oyuncunun beklenen kayıp karşılığı çarpanı: para önceliği 1 → ilki, 20 → ikincisi. */
    aversion: [0.8, 1.6],
    /** Oyuncunun kabul edeceği en yüksek madde: taban, kadro rolüne göre düşüş (yıldız, ilk 11, rotasyon, yedek, genç), hırs ve sadakat payı (puan). */
    limitBase: 40,
    limitRole: [25, 15, 5, 0, 0],
    limitAmbition: 8,
    limitLoyalty: 6,
    /** YZ kulübünün madde isteme olasılığı: taban + risk × pay; istediği madde riskle birlikte [en az, en çok] arasında değişir. */
    wantBase: 0.05,
    wantRisk: 0.55,
    wantCut: [10, 30],
  },
  /**
   * V4 / C6: hocanın kulüpten kulübe taşıdığı anlayış, maç içi bekleme ve geri dönüş, rakip hafızası
   * (`career/coachStyle.ts`, `match/reading.ts`). Eğilimler 1..5'tir, 3 nötrdür (eski davranış).
   */
  coachStyle: {
    /** Üretim: hat yüksekliği 1..3 ağırlıkları; eğilimlerin (gençlere güven, rotasyon, değişiklik) normal dağılım sapması. */
    lineWeight: [1, 2, 1],
    traitSd: 1.1,
    /** Kadro seçimi gözlüğü: `youthAge` ve altındaki oyuncunun seçimde sayılan kondisyonu, güven basamağı başına. */
    youthCond: 4,
    youthAge: 21,
    /** Rotasyon: `rotation.tiredAt` altındaki oyuncunun kondisyon eksiği, rotasyon basamağı başına bu katla büyür. */
    rotationRest: 0.5,
    /**
     * Oyuncu değiştirme eğilimi (ne zaman başlanacağını sabır belirler): az değiştiren hocada basamak başına kondisyon
     * eşiğinin düşüşü (puan) ve her hocada yedekten beklenen oranın basamak başına kayması.
     */
    subShift: 3,
    subBench: 0.02,
    /** Hızlı maçta değişiklik payının basamak başına çarpanı (aynı eğilim iki modelde aynı yöne iter). */
    quickSub: 0.08,
    /**
     * Maç içi okuma: bir tepkiden sonra yeni tepki için beklenen süre (sn; sabır basamağına göre). Kanat kapatmanın
     * bedeli öbür kanattadır: beklemeden sonra açık bırakılan kanattan `revertDanger` ya da daha çok giriş gelmiş ve
     * kapatılan kanattan gelenden fazlaysa hamle geri alınır; `judgeAfter` sn içinde olmadıysa hamle kalır.
     */
    settle: [240, 300, 420, 540, 660],
    judgeAfter: 600,
    revertDanger: 3,
    /**
     * Rakip hafızası: hoca başına en çok `memoMax` kayıt; bulgunun etkisi `memoDays` günde sıfıra iner, rakibin hocası
     * değiştiyse `memoCoach` katına düşer; etkili güveni `memoUse` altındaki bulgu kullanılmaz. Kanat bulgusu için bir
     * kanattan en az `memoDanger` giriş ve öbür kanattan `memoMargin` fazlası gerekir; pres bulgusu için rakip yarıda
     * kazanılan top ile kırılan pres farkı en az `memoPress` olmalı.
     */
    memoMax: 24,
    memoDays: 400,
    memoCoach: 0.35,
    memoUse: 40,
    memoDanger: 4,
    memoMargin: 2,
    memoPress: 2,
    /** Saklanan ilk değişiklik dakikası sayısı. */
    subMinsMax: 6,
    /** M1b: rakip başına saklanan maç içi tepki sayısı (`MEMO.answer`). */
    answerMax: 2,
  },
  /**
   * V4.1 / M1: rakip hocanın maç önü diziliş / varyant / plan seçimi (`career/shapeChoice.ts`) ve maç içi tepkileri
   * (`match/reading.ts` `pickReaction`, `judgeMove`; `match/engine.ts` `aiReact`). Eşikler uyum basamağına göre
   * (1..5; uyumlu hoca daha az gözlemle karar verir) ya da risk basamağına göredir.
   */
  coachAi: {
    /**
     * Seçim puanı ilk 11'in mevki uyumu oranı ölçeğindedir (0,01 = ilk 11'in mevki puanında %1). famMain / famAlt:
     * hocanın birinci / ikinci diziliş ailesine (ve ikizlerine) verdiği pay; famOther: başka aileye geçmenin bedeli
     * (uyum basamağı başına `famAdapt` azalır). Hoca yalnızca kendi ailelerinin savunma hattı sayısındaki dizilişlere
     * bakar. style: hocanın anlayışıyla yerleşimin uyumu; opp: rakibin sahada görülen oyununa göre uyum (uyumla
     * çarpılır); edge: güç farkı (kadro gücü oranı − 1) ile hücum / savunma ağırlığı; twin: ikiz dizilişlerin ayrıştığı
     * ölçülen davranışa (C7) göre pay; load: kendi yorgunluğu / Avrupa yükünde hücum hattı başına bedel.
     */
    famMain: 0.03,
    famAlt: 0.018,
    /**
     * M1b: bütün 47 varyant adaydır. Sert eleme: açgözlü ilk 11'de o mevkiye en az `minFam` (1..20) yatkın oyuncu
     * bulunamayan yer `misfit`ten çoksa aday elenir. Hocanın anlayışı ağırlıktır: inandığı ailelere yapısal uzaklık
     * (`dist` ağırlıkları: savunmacı, stoper, ön libero, forvet, hücumcu, merkez ağırlığı, kanat ağırlığı) başına
     * `phil × (6 − uyum) / 5` bedel; ikinci aileye uzaklık `altGap` kadar fazla sayılır. `away`: deplasmanda savunma
     * ağırlığına pay; `mustWin`: kazanmak zorunda olan (rövanşta toplamda geride) hocanın forvet (ve yarısı hücumcu) payı.
     */
    minFam: 10,
    misfit: 1,
    dist: [1, 0.5, 0.5, 1, 0.5, 0.3, 0.3],
    phil: 0.012,
    altGap: 0.5,
    away: 0.01,
    mustWin: 0.008,
    style: 0.006,
    opp: 0.006,
    edge: 0.05,
    twin: 0.006,
    /** M1b: kanatta gerçek kanat oyuncusu (orta, hız, çalım) varsa çizgideki her oyuncuya pay, yoksa dar varyanta. */
    wing: 0.006,
    load: 0.003,
    /**
     * İkinci diziliş (top rakipteyken; şema v22, bkz. career/secondChoice.ts). `adaptFrom`: bu uyumun altındaki hoca hep tek
     * dizilişle oynar; `maxRun`: en çok ortalama ek koşu (dilim); `deeper`: savunma ağırlığında aranan en az artış; `need`: tek dizilişten ayrılmak için gereken puan;
     * `deep`: temkinli ya da zayıf hocanın savunma ağırlığına payı (`edgeUnit` kadar güç farkı bir birim); `run`: koşunun,
     * `misfit`: yeni yerine yatkın olmayan oyuncunun bedeli.
     */
    second: { adaptFrom: 3, maxRun: 0.3, deeper: 1, need: 0.2, deep: 0.5, edgeUnit: 0.12, run: 2, misfit: 0.5 },
    /**
     * Rakibe özel talimat (şema v23, career/setChoice.ts): uyumu en az `adaptFrom` olan hoca, ilk 11'inin ortalamasından `standout`
     * kadar iyi (uyum basamağı başına `perAdapt` daha az aranır) hücumcuya ya da orta sahaya adam verir.
     */
    watch: { adaptFrom: 3, standout: 0.16, perAdapt: 0.02 },
    /**
     * Duran top düzeni (iç ölçek 10..200): `airGap`: en iyi dört kafacının farkı (yalnız uyumu en az `adaptFrom` olan hoca bakar); `near` / `far`: en iyi kafacının çevikliği eksi sıçraması
     * (en az `near` ise ön, en çok `far` ise arka direk; kafacıların çoğunda eksidir); `defGap`: adam takibi ile yer tutma farkı; `shooter`: doğrudan vuran usta; `shyRisk`: az adam yollayan risk iştahı.
     */
    pieces: { adaptFrom: 3, airGap: 12, near: -15, far: -50, defGap: 8, shooter: 130, shyRisk: 1 },
    /** Plan seçimi: plan ayarlarının hocanın o maçtaki ayarlarına uzaklığı (ağırlıklar: zihniyet, tempo, pres, hat, pas, kontra) ve ek paylar. */
    planDist: [0.6, 1, 1, 1, 1, 1.2],
    planSquad: 0.35,
    planOpp: 0.45,
    planMemo: 0.5,
    /**
     * Maç önü analiz (C6.2): rakip son maçından bu yana en çok `restDays` gün dinlendiyse ya da araya Avrupa maçı
     * girdiyse "yorgun" sayılır; hava topu dengesi (ilk 11'lerin en iyi üç hava oyuncusunun ortalaması, 1..20) en az
     * `airMargin` farklıysa plan duran topa / kısa oyuna kayar.
     */
    restDays: 3,
    airMargin: 1.5,
    /**
     * Tepki eşikleri (uyum basamağına göre; `refWindow` saniyelik pencere başına sayım, pencere uzadıkça eşik orantılı
     * büyür: hoca sıklığa bakar). Olağan sıklık (takım başına, 15 dk; 200 YZ maçında ölçüldü): orta koridor girişi × 2 +
     * ceza sahası önü ≈ 6, arkaya koşana ara pası ≈ 1,9, pres altında kayıp ≈ 3,8, kaybedilen ikinci top ≈ 1,3, kanat girişi
     * ≈ 0,8. Eşikler olağanın yaklaşık iki katıdır. minWindow: gözlem penceresinin en kısa süresi (sn).
     */
    minWindow: 480,
    refWindow: 900,
    centreNeed: [14, 13, 12, 11, 10],
    pmShare: 150,
    pmPasses: 22,
    pmNeed: [5, 4, 4, 3, 3],
    behindNeed: [5, 5, 4, 4, 4],
    pressedNeed: [9, 8, 8, 7, 7],
    secondLobs: 4,
    /**
     * M1c: ikinci top tepkisi (merkez, biçim 2) zorlanmış ölçümde hedefini anlamlı değiştirmedi (600 çift: −0,11
     * [−0,30; 0,07]); işe yarıyormuş gibi seçilmesin diye eşik eskisinin (4, 4, 3, 3, 3) yaklaşık 1,7 katı.
     */
    secondNeed: [7, 7, 5, 5, 5],
    /**
     * M3b: sahada görülen beş sinyalin son üçü (bkz. reading.ts `pickReaction`). Eşikler `refWindow` saniyelik pencere başına sayımdır.
     * - `bigXg`: bir şutun "büyük pozisyon" sayılması için beklenen golü (`chanceNeed`: tepki için gereken sayı, uyuma göre).
     * - `crossNeed` / `crossPer`: bir kanattan öbürüne göre fazladan denenen orta sayısı (temkinli hoca kanadı kapatır); gözü kara
     *   hoca için `crossPer` orta bir giriş sayılır.
     * - `edgeNeed` / `edgeNum`: orta bölgede orta koridordaki eylem sayısında rakibin bizden fazlası; orta sahada sayıca geriysek
     *   eşik `edgeNum[0]` ile, değilsek `edgeNum[1]` ile çarpılır.
     * - `pressFailNeed`: presimiz açıkken rakibin presi kırıp çıkma sayısının rakip yarı sahada kazandığımız toptan fazlası.
     */
    bigXg: 0.12,
    chanceNeed: [4, 3, 3, 2, 2],
    crossNeed: [8, 7, 7, 6, 6],
    crossPer: 3,
    edgeNeed: [22, 21, 20, 19, 18],
    edgeNum: [0.7, 1.4],
    pressFailNeed: [8, 7, 7, 6, 6],
    flankMin: 3,
    flankNeed: [4, 3, 3, 3, 2],
    /** Bu risk ve üstündeki hoca tehlike gelen kanadı kapatmaz, o kanada yüklenir (eşik uyuma göre). */
    pinRisk: 5,
    pinNeed: [4, 4, 3, 3, 3],
    /** Skor tepkileri: öndeyken skoru korumaya ve gerideyken çift forvete geçilen dakika (risk basamağına göre). */
    protectFrom: [62, 68, 74, 80, 86],
    /** Çift forvete dönüşte kulübedeki forvet, forvete kayan oyuncunun forvet puanının bu katından iyiyse oyuna girer (M1b). */
    strikerSub: 1.05,
    twoFrom: [80, 74, 68, 63, 58],
    /**
     * Yargı (M1c, bkz. reading.ts `judgeMove`): hedef yönündeki fark örnekleme gürültüsünün `zKeep` katını aşarsa hamle
     * kalır; azalması gereken sayaç `zFail` katı artarsa beklemeden geri alınır. Sonraki pencere öncekiyle eşit (en çok
     * `maxAfter` sn) olunca bakılır; kanıt yetmezse `maxAfter`e kadar uzar, sonra "karar verilemedi". Bedel 10 dakikada
     * `cost` kadar artarsa (ve en az `minN` olay) hamle pahalıdır. İki pencerede toplam `minN` olaydan azı kanıt değildir.
     */
    zKeep: 1,
    zFail: 2,
    maxAfter: 1200,
    cost: 2.5,
    minN: 4,
    /** İkinci top: ilk topu kazanan takım bu kadar eylem içinde topu kaybederse ikinci topu rakip almıştır. */
    secondWindow: 2,
  },
  /**
   * V4 / C8: kulübün kalıcı transfer ve altyapı kimliği (`transfer/identity.ts`). Kimlik sırası
   * [geliştirip satan, yıldız alan, yerli çekirdek, düşük bütçe]. Puan ayarları CA puanı cinsindendir.
   */
  clubIdent: {
    /** Kimlik ağırlıkları, kulübün ligindeki itibar sırasının üst / orta / alt üçte birine göre. */
    weights: [[1, 5, 2, 0], [3, 1, 3, 1], [2, 0, 2, 4]],
    /** Altyapı tesisi en az bu düzeydeyse geliştirip satma ağırlığı ve altyapı güveni artar. */
    youthFacility: 7,
    youthBonus: 2,
    /** Altyapı güveni ~ normal(3 + eğilim, `youthSd`): tesis +1, geliştirip satan +`youthLean`, yıldız alan −`youthLean`. */
    youthLean: 0.6,
    youthSd: 0.9,
    /** Geliştirip satan: 23 yaş altına tahmini potansiyel payı, `developFrom` yaşından sonra yaş başına ceza. */
    developPotential: 0.4,
    developFrom: 25,
    developAge: 1.5,
    /** Yıldız alan: bugünkü yeteneğe ek ağırlık, 28 yaş üstü yaş cezasını azaltan pay (yaş başına). */
    starNow: 0.06,
    starAge: 0.8,
    /**
     * Yerli çekirdek: kendi ülkesinden aday primi. V4.1 / T3: 5 → 12 (dört tür deneyinde yerli payı yerli çekirdekte %24, diğer
     * üç türde %9–13; 5'te %16 / %15'ti ve aralık sıfırı kapsıyordu).
     */
    domestic: 12,
    /** Düşük bütçe: bedelin bütçeye ve maaşın maaş payına yükünün ek ağırlığı. */
    frugalPrice: 14,
    frugalWage: 8,
    /** Küme tehlikesinde (politika "ligde kal") kimliğin etkisi bu kata iner: geçici öncelik kalıcı yaklaşımı bastırır. */
    survive: 0.4,
    /** Altyapı: güven basamağı başına sezon başında A takıma çıkarılan genç sayısı ve seçim gözlüğü kondisyonu. */
    promote: 1,
    youthCond: 3,
    /** Hafif kulüp takviyesi: kulüp düzeyi itibar karşılığını `lightBand` CA aşınca fazlası `lightPull` katıyla geri çekilir. */
    lightBand: 1,
    lightPull: 0.5,
    /** V4.1 / T2: hafif kulübün hedef düzeyi itibar karşılığının bu kadar CA üstündedir (`economy.ts lightAnchor`). T3: 4,5 → 7 (YZ alım seçimi güçlenince dış çekim arttı; 10 denendi: havuzda 9 sezon düzey kayması −0,4 ama `youth/u19.test` "itibar düzeyine yakın" (±8) sınırına dayandı, kabul edilmedi; 7'de s1→s9 kayma −1,1…−1,6 CA kaldı). */
    lightLift: 7,
    /** Lig piyasası olan (yeni) kariyerde aynı hedef: başlangıç kadroları güç–değer kuralıyla (`valuePower.light`) ~2 CA iner. */
    lightLiftMarket: 5,
    /**
     * V4.1 / T1: kimliğin harcama ve satış tarafı (`transfer/economy.ts`). Diziler kimlik sırasıyla [geliştir-sat, yıldız,
     * yerli, düşük bütçe].
     * - `incomeShare`: YZ kulübünün sezonluk bonservis tavanının beklenen gelire oranı (sezon devrinde transfer bütçesi bu
     *   tavana indirilir; tavan bütçeyi hiç yükseltmez).
     * - `netReinvest`: son üç sezonun net satış kazancının (satış − alım) tavana eklenen payı; `netPayback`: net alıcı
     *   kulübün (alım > satış) fazlasının tavandan düşülen payı.
     * - `saleReinvest`: sezon içinde yapılan satışın bütçeye dönen payı (eski sabit 0,7 yerine kimliğe göre; kullanıcı 0,7).
     * - `single`: tek alımın sezon tavanına oranı (bir alım sezonun bütün parasını yiyemez).
     * - `academyShare`: altyapı kulübünün (güven ≥ `academyTrust`) tavan çarpanı; `surviveExtra`: küme tehlikesinde (geçici
     *   öncelik) tek alım sınırına eklenen, beklenen gelire oranla pay (kasanın bütçe dışı kısmıyla sınırlı; bütçe aynı kalır).
     * - `clauseGain`: YZ kulübünün kullanıcının oyuncusunun serbest kalma maddesini ödemesi için oyuncunun kulübün kadro
     *   ortalamasını en az aşması gereken CA puanı (B4.3).
     */
    incomeShare: [0.14, 0.32, 0.2, 0.1],
    netReinvest: [0.6, 0.9, 0.6, 0.4],
    netPayback: [0.5, 0.25, 0.4, 0.6],
    saleReinvest: [0.6, 0.9, 0.7, 0.5],
    saleReinvestUser: 0.7,
    single: [0.6, 0.85, 0.7, 0.6],
    academyTrust: 4,
    academyShare: 0.85,
    surviveExtra: 0.05,
    clauseGain: 3,
    /**
     * Satış tarafı. Geliştir-sat kulübü olgunluk yaşındaki (`peakAge`) değerli oyuncusunu satar: dönem açıkken günlük
     * `peakDaily` olasılıkla, kadrosunun en değerli `peakTop` oyuncusundan birini kendinden itibarlı bir kulübe; satıcının
     * açılış talebinde bu yaşa `peakSell` çarpanı (satmaya istekli) uygulanır. Yıldız kulübü ilk 11'ini `starKeep` çarpanıyla
     * tutar. Altyapı kulübü kendi yetiştirdiği `homegrownAge` yaş altı oyuncusuna `homegrownKeep` çarpanı koyar; kadronun ilk
     * `homegrownRank` oyuncusundaki `academyRefuseAge` yaş altı gencini satmaz (serbest kalma bedeli ödenirse satar).
     * `developYoung`: geliştir-sat kulübünün 22 yaş altı adayda kabul ettiği yetenek eksiği (CA puanı; potansiyele yatırım).
     */
    peakAge: [24, 28],
    peakDaily: 0.04,
    peakTop: 3,
    peakSell: 0.92,
    starKeep: 1.15,
    homegrownAge: 23,
    homegrownKeep: 1.25,
    homegrownRank: 6,
    academyRefuseAge: 21,
    developYoung: 8,
    /**
     * Kimliğin yavaş kayması (sezon devrinde, kulübün kendi akışı `kimlik-kayma`): krizdeki kulüp `driftCrisis`
     * olasılıkla düşük bütçeye; üç sezonda net satışı gelirin `driftSeller` katını aşan düşük bütçe ya da yerli kulübü
     * `driftSell` olasılıkla geliştir-sat'a; üst kademede ilk üçte bitiren, kasası gelirin `driftRich` katını aşan
     * geliştir-sat kulübü `driftStar` olasılıkla yıldız kimliğine; üç sezonda net alımı gelirin `driftBuyer` katını aşan
     * ve baskı altındaki yıldız kulübü `driftCrisis` olasılıkla geliştir-sat'a geçer.
     */
    driftCrisis: 0.3,
    driftSeller: 0.25,
    driftSell: 0.15,
    driftRich: 0.6,
    driftStar: 0.1,
    driftBuyer: 0.6,
    /**
     * Hafif kıta kulübünün dünya dışı (oynanmayan yurt içi ligi) bonservisli alımı, yaz döneminin son günlerinde ve
     * yalnız dünya içinden tamamlayamadığı ihtiyaç için: kadro `lightTarget` oyuncunun altındaysa ya da kadro düzeyi
     * itibar karşılığının `lightBand` CA'dan fazla altındaysa, en çok `lightMax` oyuncu. Bedel oyuncunun değeri ×
     * `lightFee`, kulübün bütçesinden dünya dışına ödenir (para üretilmez, yok olur); maaş kulübün maaş bütçesine sığmalıdır.
     */
    lightTarget: 24,
    lightMax: 3,
    lightFee: 0.7,
    /** V4.1 / T2: düzey açığı `lightBand`'ı aştıkça her `lightStep` CA için bir oyuncu daha (en çok `lightMax`). */
    lightStep: 3,
    /**
     * V4.1 / P1c: kadrosu dolu (`transfer.squadMax`) hafif kulüp de düzey açığı varsa dış takviye alır; yerini, mevki alt
     * sınırının üstündeki, en az `lightSpareAge` yaşında ve gelenden en az `lightRoomGap` CA zayıf en düşük oyuncuyu
     * serbest bırakarak açar (eski kural: dolu kadro hiç almıyordu; kadrolar yazın 29–30'a dolunca ilk 14'ün yaşı
     * sezonlarca yükselip düzey düşüyordu). Bedel, bütçe ve maaş sınırları aynıdır; `lightRoom` kapatılırsa eski kural.
     */
    lightRoom: true,
    lightRoomGap: 3,
    lightSpareAge: 23,
    /** Belgelenmiş talip: oyuncuyu izleyen kulübün bilgisi en az bu düzeydeyse ve değerinin yarısını ödeyebiliyorsa. */
    watchDocumented: 50,
  },
  /**
   * Kadro planı (V4.1 / T2, C8.2; `transfer/squadPlan.ts`). Planın düzeyi kadronun ilk 16 oyuncusunun ortalamasıdır.
   * - `leavingYears`: ilk 11'deki oyuncunun sözleşmesi bu sezon biter ve yaşı `leavingAge` ve üstüyse (ya da başka kulüple
   *   ön anlaşması varsa) "ayrılıyor" sayılır.
   * - `ageingAge` / `ageingGap` / `successorAge`: mevkinin en iyisi bu yaştaysa ve `successorAge` yaşında, ondan en çok
   *   `ageingGap` CA zayıf bir halef yoksa "yaşlanan as" ihtiyacı.
   * - `upgradeGap`: mevkinin en zayıf ilk 11 oyuncusu kadro düzeyinin bu kadar altındaysa kalite ihtiyacı.
   * - `prospectAge` / `prospectUpside`: bu yaş ve altında, kulübün tahmin ettiği potansiyeli bugünkü yeteneğini en az bu
   *   kadar aşan oyuncu "gelecek vaat eden" (fazlalık sayılmaz; süre hedefi ve kiralık ona göre).
   * - `keepAge`: fazlalık sırasında kimliğe göre yaş cezasının başladığı yaş [geliştir-sat, yıldız, yerli, düşük bütçe];
   *   `keepAgeW` yaş başına ceza; `keepWage` haftalık ücretin kadro ortalamasına oranının cezası (düşük bütçede ×2);
   *   `keepUpside` 23 yaş altında tahmini potansiyel farkının payı; `keepFit` oyun uyumunun payı.
   * - `settleDays`: hoca değişince yeni dizilişe uymayan oyuncular bu sürede kademeli fazlalığa döner (ilk gün tasfiye yok).
   * - `continental`: kıta kupasında oynayan kulübün stoper ve merkez orta saha hedefine eklenen derinlik.
   * - `minutes`: süre hedefi (kulübün maçlarına oranla) rol sırasıyla [ilk 11, rotasyon, yedek]; gelecek vaat eden için
   *   altyapıya güvene göre (1..5) `prospectMinutes`.
   * - `renewMonths`: YZ kulübü planda tuttuğu oyuncunun bu sezon biten sözleşmesini bu aylarda (1 = ocak) yeniler;
   *   `renewAge` ilk 11/rotasyon için yaş sınırı; `renewAhead` ilk 11 oyuncusunun sözleşmesi bitişe kaç sezon daha varken yenilenir.
   * - `chanceNone` / `chanceWeakest`: planda ihtiyaç yoksa fırsat alımı yapılmama olasılığı ve fırsat alımının en zayıf
   *   ilk 11 mevkisine yönelme olasılığı (yoksa rastgele mevki).
   */
  squadPlan: {
    leavingAge: 33,
    ageingAge: 31,
    ageingGap: 8,
    successorAge: 27,
    upgradeGap: 6,
    prospectAge: 21,
    prospectUpside: 8,
    keepAge: [26, 30, 29, 29],
    keepAgeW: 2,
    keepWage: 3,
    keepUpside: 0.4,
    keepFit: 0.5,
    settleDays: 150,
    continental: 1,
    minutes: [0.75, 0.4, 0.12],
    prospectMinutes: [0.06, 0.1, 0.15, 0.22, 0.3],
    renewMonths: [1, 5],
    renewAge: 33,
    renewAhead: 1,
    chanceNone: 0.35,
    chanceWeakest: 0.5,
    /** V4.1 / T2: YZ alımında her gün masaya gelen dünyanın en iyi (kulüplü) oyuncu sayısı (`ai.ts starRadar`). */
    radarTop: 150,
  },
  /**
   * YZ kulüplerinin genç oyuncu yönetimi (V4.1 / T2, C8.3; `youth/aiDevelop.ts`). `on` kapatılırsa (yalnız ölçüm için)
   * YZ gençlere odak, mevki eğitimi, süre hedefi, kiralık seçimi ve geri çağırma uygulamaz (eski davranış).
   * - `age`: bireysel odak ve mevki eğitimi verilen en büyük yaş.
   * - `lensK` / `lensCap`: süre hedefinin gerisindeki gence kadro seçiminde verilen kondisyon payı (açık × `lensK`, en çok
   *   `lensCap`); `lensAge` bu yaş ve altı; `lensGames`: kulübün bu kadar maçından önce açık ölçülmez.
   * - `loanRank`: gelecek vaat eden genç kadroda bu sıranın gerisindeyse kiralık düşünülür; `loanLook` bakılan kulüp sayısı;
   *   `loanRep`: kiralık kulübün itibarının kulübe oranı [en az, en çok]; `loanLevel` kiralık kulübün düzeyi ile gencin
   *   yeteneği farkının puan cezası; `loanFit` oyun uyumu payı.
   * - `recallShare`: kiralıktaki genç kiralayan kulübün maçlarının en az `recallGames` tanesi oynandıktan sonra süre
   *   hedefinin bu payına ulaşamıyorsa (kış dönemi) geri çağrılır; ana kulübün o mevkide sağlam oyuncusu dizilişin
   *   istediğinden azsa da geri çağrılır.
   */
  /**
   * Kulübünü aşan oyuncu (V4.1 / T2, `transfer/outgrow.ts`): `maxAge` yaşına kadar, yeteneği kadro düzeyinin (en iyi 16)
   * `gap` üstündeyse ve itibarı `bigRep` katı bir kulüp onu izliyorsa (ya da yaz dönemi açıksa) huzursuzlanır; düzey
   * farkı `gap − settle` altına inince yatışır. Satıcının "tutarım" payı `keepShare` oranına iner. `spread`: YZ alıcı kulübünü
   * aşan oyuncu için tek alım tavanını peşin aşan bedeli taksite yayar, tavan ilk yılın taahhüdüne uygulanır (`ai.ts spreadDeal`).
   */
  outgrow: {
    on: true,
    spread: true,
    gap: 10,
    settle: 4,
    maxAge: 31,
    bigRep: 1.25,
    keepShare: 0.4,
    /**
     * V4.1 / P1c-2: huzursuz yıldızın sözleşmesinin son `leaveYears` yılında satıcının talebi değerin en çok `leaveCap`
     * katı (geliştir-sat kimliğinde 1); 0 kapatır (yalnız ölçüm). Önceden rakip talip ve "tutarım" payı talebi değerin
     * 1,3-1,6 katında tutuyor, küçük kulüpteki yıldız alıcının ödeme sınırına takılıp yıllarca kalıyordu.
     */
    leaveYears: 2,
    leaveCap: 1.1,
  },
  /**
   * YZ sözleşme yenileme kararı (V4.1 / P1c, `transfer/renewal.ts`). `on` kapatılırsa (yalnız ölçüm için) eski kural:
   * kulüp istediği oyuncuyu oyuncuya sormadan yeniler, opsiyonu her zaman kullanır, veteran eski maaşının tabanını taşır.
   * - `vetAge`: bu yaştan itibaren yenilemede eski maaşın tabanı yok (ücret bugünkü düzey ve yaştan); opsiyon ancak
   *   sürdürdüğü ücret yeni ücretin `optionSlack` katını aşmıyorsa kullanılır.
   * - `ambition`: kulübünü aşmış (`outgrow.gap`) oyuncunun "büyük kulübe gitmek ister" sayıldığı en düşük hırs (1..20).
   * - `matchShare`: büyük kulübün ücretinin bu payından azını teklif eden kulüpte huzursuz/hırslı oyuncu kalmaz.
   */
  /**
   * YZ alıcının ödemeye razı olduğu bedel (V4.1 / P1c, `transfer/economy.ts willingToPay`):
   * min(gelir × `hardCap`, max(min(gelir × `shareCap`, değer × `askCap`), değer × (1 + aciliyet payı × sönme))). V4.1 / T3:
   * `hardCap` 0,30 → 0,23, `askCap` (yeni) 1,45, aciliyet payı değer/gelir 0,08 → 0,25 arasında sıfıra söner. Gelirin
   * `shareCap` payına kadar olağan pazarlık (en çok değerin `askCap` katı) bağlanmaz; büyük bedelde alıcı değerin ancak aciliyet payı kadar üstüne çıkar. Aciliyet: mevkide sayıca eksik
   * `shortage` + şampiyonluk ya da kümede kalma hedefi `win` + dönemin son günleri `deadline`. İlk sürümde değer × (1 +
   * 0,4 + aciliyet) gelir payıyla sönüyordu (0,08 → 0,22); düşük gelirli liglerde olağan alımları da kesip bonservisli
   * alımı ~%40 azalttığı için (C8 kimlik testi) bu biçime çevrildi. `on` kapatılırsa (yalnız ölçüm) sınır yok.
   */
  willing: {
    on: true,
    shortage: 0.1,
    win: 0.05,
    deadline: 0.1,
    shareCap: 0.22,
    /** V4.1 / P1c-2: ödeme gücü sınırı — toplam bedel (taksitli de olsa) beklenen gelirin bu payını aşmaz. */
    hardCap: 0.23,
    /**
     * V4.1 / T3: olağan pazarlık bandı değerin en çok bu katıdır (gelir payı bundan büyük olsa da); aciliyet payı oyuncunun
     * değeri gelirin `premiumFrom` payından `premiumTo` payına çıkarken doğrusal olarak sıfıra iner.
     */
    askCap: 1.45,
    premiumFrom: 0.08,
    premiumTo: 0.25,
  },
  renewal: {
    on: true,
    vetAge: 32,
    optionSlack: 1.1,
    ambition: 15,
    matchShare: 0.95,
  },
  youthCare: {
    on: true,
    age: 23,
    lensK: 40,
    lensCap: 12,
    lensAge: 21,
    lensGames: 3,
    /**
     * Kimliğe göre kendi yetiştirdiği genç (C8; altyapıya güven 1..5 sırasıyla): `academyHold` güveni düşük kulübün
     * gencine kadro seçiminde verdiği kondisyon eksisi (hazır oyuncu öne); `academyMinutes` süre hedefinin alt sınırı;
     * `academyPush` açık payının ve üst sınırın çarpanı.
     */
    academyHold: [18, 8, 0, 0, 0],
    academyMinutes: [0, 0, 0.06, 0.2, 0.3],
    academyPush: [1, 1, 1, 2.5, 4],
    /** Ülke kupası maçında kendi yetiştirdiği gence (≤ `lensAge`) kadro seçiminde eklenen kondisyon payı. */
    academyCup: [0, 0, 0, 40, 70],
    loanRank: 14,
    /** Altyapıya güvenen kulübün (kimlik güveni ≥ 4) kiralık eşiğine eklenen sıra. */
    loanRankAcademy: 4,
    /** Kiralık hedef araması: ucuz süzgeçleri geçip ilk 11 / maaş odası için incelenen en çok kulüp sayısı (tarama bütün kulüplerden başlar). */
    loanLook: 30,
    /** Kulüp bir dönem gününde en çok kaç adayı (potansiyel payına göre sıralı) sırayla dener: ilk adayın hedefi yoksa sıradaki denenir. */
    loanTries: 3,
    loanRep: [0.35, 0.95],
    loanLevel: 0.3,
    loanFit: 1,
    recallShare: 0.35,
    recallGames: 6,
  },
  /**
   * Futbolcu karşılaştırması (D11, views/compare.ts). İstatistik güveni: son iki sezonda oynanan maç bu eşiklere
   * ulaşınca orta / yüksek; başka kulübün oyuncusunda gözlem bilgisi de güveni sınırlar (alışkanlık eşiği altında düşük).
   */
  compare: {
    confApps: [10, 25],
  },
  /**
   * İstatistikten özellik büzülmesi (V4.1 V1b, datapack/statMethods.ts). Bir özelliğin istatistikle öncülünden en çok
   * çekilebileceği miktar (iç ölçek; ekranda /10) kanıtla büyür:
   *   sınır = pullMax × min(1, dakika / fullMinutes) × seasonFactor[sezon sayısı] × (1 − noLevelCut × düzeysiz pay)
   *           × (1 − appsCut × dakikası maçtan tahmin edilen pay) × (yalnız maç/gol kanıtıysa countsOnly)
   * Yalnız maç ve gol sayısı taşıyan kayıt (ansiklopedi kariyer tablosu) yalnız bitiricilik hesaplar, yalnız
   * `countsOnlyGroups` mevki gruplarında (kanat, ofansif orta saha, forvet) ve güveni `countsOnlyConfCap` ile sınırlıdır
   * (hiçbir zaman "hesaplandı" etiketi almaz).
   */
  statEvidence: {
    pullMax: 60,
    fullMinutes: 6000,
    seasonFactor: [0, 0.6, 0.85, 1],
    noLevelCut: 0.3,
    appsCut: 0.5,
    countsOnly: 0.4,
    countsOnlyConfCap: 35,
    countsOnlyGroups: [5, 6, 7],
  },
  /**
   * V4.1 (W1) piyasa değeri modeli (`player/value.ts`).
   * - Emsal kapsamı (B4.2): oyuncunun ligindeki mevki grubunun söndürülmüş emsal sayısı `scopeMin`den azsa ülke, o da
   *   azsa dünya çarpanı kullanılır; kullanılan kapsam bir üst kapsama `scopeShrink` emsal ağırlığıyla çekilir.
   * - Sakatlık geçmişi: son `injSeasons` sezonda olağan yükün (sezon başına `injFreeDays` gün ve `injFree` sakatlık)
   *   üstünde kaybedilen her 365 gün için `injDays`, her fazla sakatlık için `injCount` değer kaybı; toplam en çok `injMax`.
   *   Olağan yük düşülmeden (havuz, `v4-ayar-1`, 10 sezon) en değerli 100'ün değer medyanı başlangıca göre %12 düşüyordu
   *   (sakatlık geçmişi kapalıyken +%2): başlangıçta kimsenin geçmişi olmadığından her oynayan oyuncu zamanla kesiliyordu.
   * - Düzey: oynadığı kulübün beklenen geliri `levelRef` iken 1; exp(levelExp × ln(gelir / levelRef)), `levelRange` içinde.
   * - Milli takım: `intlCaps` milli maçta tam, en çok `intlMax` prim.
   * - Değer açıklaması: sezon başı tek kayıt (`player/value.ts markValues`); açıklamada en çok `explainMax` etken,
   *   değerin `explainMin` payından küçük katkılar "diğer"e.
   */
  valueModel: {
    /**
     * Yalnız eski piyasa değeri bilinen oyuncunun başlangıç değeri (`player/value.ts setPastWorth`): eski değerin payı = `share` × e^(−`decay` × yıl)
     * (yıl: değerin tarihinden kariyerin başına). Ölçü: hem eski hem güncel değeri bilinen oyuncularda en az şaşan harman; pay 0,7 yıllık değerde
     * 0,56, 1,2 yıllıkta 0,40, 2 yıllıkta 0,23, 3 yıllıkta 0,13 (güncel değerler kariyer başından ~yarım yıl sonrasındandır).
     */
    past: { share: 0.655, decay: 0.63 },
    scopeMin: 6,
    scopeShrink: 6,
    injSeasons: 3,
    injDays: 0.12,
    injCount: 0.015,
    injFree: 2,
    injFreeDays: 25,
    injMax: 0.15,
    levelRef: 250_000_000,
    levelExp: 0.05,
    levelRange: [0.85, 1.05],
    /**
     * Liglerin piyasa payı (`player/value.ts leagueMarketLn`): aynı yaş, mevki ve güçteki oyuncunun gerçek değerinin formüle ortanca
     * oranı. 4.864 gerçek değerden (24 Aralık 2026) ülke ve kademe başına ölçüldü (dayanıklı uydurma; oyuncuların beşte biri yalnız
     * sınama için ayrıldı) ve 0,05'e yuvarlandı. `light`: ölçümü olmayan hafif ülke. `settle`: transfer olan oyuncunun payının yeni lige
     * yaklaşma hızı (yılda; 0,6 ≈ yılda farkın %45'i). `promise`: algılanan gelişme payının piyasada karşılık bulan bölümü (aynı ölçüm).
     */
    leagueMarket: {
      table: {
        ENG: [1.45, 1.35], ITA: [0.95, 1], FRA: [0.95, 0.85], GER: [0.8, 0.85], ESP: [0.7, 0.9], TUR: [0.7, 0.8],
        POR: [0.5], UKR: [0.4], GRE: [0.4], CYP: [0.4], BUL: [0.4], NED: [0.38], SRB: [0.3], DEN: [0.3], BEL: [0.28], SVK: [0.27],
        AUT: [0.26], CRO: [0.26], CZE: [0.26], NOR: [0.26], ROU: [0.26], SUI: [0.26], ARM: [0.26], LVA: [0.26], FIN: [0.25], BIH: [0.25],
        SCO: [0.24], SWE: [0.24], AZE: [0.24], ISR: [0.24], HUN: [0.24], POL: [0.22], SVN: [0.2],
        // Avrupa dışı ligler: lig değiştiren oyuncuların gerçek değerindeki değişimden (26 Aralık 2026).
        KSA: [0.55], BRA: [0.65], USA: [0.7],
        // Kıta kupalarının havuz ülkeleri (tahmin: benzer düzeydeki ölçülmüş ligler arasından; güçleri bu payla kuruldu).
        UAE: [0.5], QAT: [0.5], IRN: [0.4], UZB: [0.4], ARG: [0.6], URU: [0.45], COL: [0.48], CHI: [0.44], MEX: [0.65], CRC: [0.36],
      },
      light: 0.25,
      settle: 0.6,
      promise: 0.75,
      /** Aynı ölçüm, güçleri düzey adımından (`levelStep`) geçmiş dünyada: ikinci ligler güçlenince payları iner, küçük liglerinki artar. */
      levelled: {
        table: {
          ENG: [1.28, 0.73], ITA: [0.87, 0.43], FRA: [0.75, 0.43], GER: [0.76, 0.45], ESP: [0.62, 0.36], TUR: [0.68, 0.55],
          UKR: [0.78], POR: [0.7], NED: [0.63], AUT: [0.62], BEL: [0.57], GRE: [0.55], NOR: [0.55], CZE: [0.54], DEN: [0.54], SUI: [0.51], SWE: [0.5],
          CYP: [0.48], SRB: [0.47], CRO: [0.46], BUL: [0.44], ROU: [0.43], AZE: [0.42], LVA: [0.41], ISR: [0.4], SCO: [0.4], SVK: [0.39], POL: [0.37],
          ARM: [0.36], BIH: [0.36], HUN: [0.36], SVN: [0.35], FIN: [0.24],
          KSA: [0.55], BRA: [0.65], USA: [0.7],
          UAE: [0.5], QAT: [0.5], IRN: [0.4], UZB: [0.4], ARG: [0.6], URU: [0.45], COL: [0.48], CHI: [0.44], MEX: [0.65], CRC: [0.36],
        },
        light: 0.44,
      },
    },
    /** Oyuncunun kendi piyasa payı (`Player.worth`), gücü kayıt günündekinin bu kadar CA üstüne çıkınca biter (doğrusal azalır). */
    worthFade: 25,
    intlCaps: 30,
    intlMax: 0.06,
    explainMax: 4,
    explainMin: 0.005,
    /**
     * V4.1 / P1c-3: para ölçeği çapası (`player/value.ts caShiftTable`): kulüplü oyuncuların CA dağılımının `anchorKnots`
     * (binde-yüzdelik) düğümleri kariyer başındakinden ne kadar kayarsa, değerlemedeki görünen yetenekten oyuncunun
     * dağılımdaki yerindeki kaymanın `anchorShare` payı düşülür (0 kapatır; yalnız ölçüm). İlk sürüm yalnız en iyi 200
     * oyuncunun ortalamasını herkese uyguluyordu: üst dilim ilk yıllarda +2 CA güçlenince ortanca oyuncunun değeri de
     * düşüyordu (havuzlu dünyada ortanca −%39).
     */
    anchorKnots: [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950, 980, 990, 995, 998],
    anchorShare: 1,
    /**
     * V8 (DEGER8) değer modeli. Her etken TEK yerde etkilidir; ayrıştırma `player/value.ts valueBreakdown`.
     * - `ageCurve`: mevki grubuna (kaleci, stoper, bek, orta saha, kanat, forvet) özel yaş eğrisi: eğri `start` yaşında 1'dir ve
     *   `shape` basamaklarıyla (yıl başına, aralarında doğrusal) düşer; kaleci en geç, kanat en erken düşer. Eğri YALNIZ düşüşü taşır;
     *   gençlik beklentisi (gelişme) bu eğride DEĞİL, algılanan potansiyelde (`promiseAt`) yer alır (yaş iki kez cezalandırılmaz).
     * - `resaleYears`, `resaleShare`: yeniden satış ufku: yaş eğrisinin `resaleYears` yıl sonraki değeri `resaleShare` payıyla
     *   şimdiki değere karışır (alıcı elde tutma süresini de öder). Ayrı bir yaş cezası değil, eğrinin ufuk bileşenidir.
     * - `promiseShift`: grubun gelişme beklentisi bu kadar yıl geç (varsayılan 0: kaleci kayması 1–2 yılda PA bağımsızlık testinin kısmi korelasyonunu 0,0974 → 0,1001–0,1038 yapıyordu; kalecinin geç zirvesi `ageCurve.start`ta) tükenir (`promiseAt(yaş − kayma)`).
     * - `youthFrom`, `youthTo`: gelişme beklentisini ve performansı "potansiyel kanalına" veren gençlik aralığı: ≤ youthFrom tamamı
     *   potansiyel kanalında, ≥ youthTo tamamı doğrudan (form/dakika) kanalında; arası doğrusal. Aynı kanıt iki kanala birden girmez.
     * - `evidence`: gözlenen kanıtın gelişme beklentisini ölçekleyebileceği aralık. `growthWeight`, `growthSigma`: gözlenen CA gelişim
     *   hızının (sezon başı CA kaydından) yaşa göre beklenenden sapmasının payı ve sapma ölçeği (CA puanı).
     * - `confidence`: son `seasons` sezonun süre kaydı: sezon ağırlıkları (en yeni önce; pay ortalaması), her sezonun güvene katkısı `season` (birikir: 1 − Π(1 − q·c)), yalnız maç sayısı bilinen sezonun güven payı
     *   (`apps`), maç başına dakika payı (`appsMins`: oynadığı maçta maçın kaçta kaçını oynadığı), kayıtta paydası olmayan sezonun
     *   oynanabilir maç sayısı (`refGames`). Veri yoksa güven 0'dır ve süre payı kadro ortalamasına (`economy.minutesMid`) çekilir:
     *   eksik veri sıfır dakika SAYILMAZ.
     * - `formRecent*`: son maç puanlarının sezon ortalamasından sapması (yalnız son `formRecentMin`+ maç varsa), ×`formRecentScale`,
     *   en çok ±`formRecentMax`.
     * - `leagueWeight`: performansın (maç puanı) lig düzeyi çarpanına (`levelRange`) göre ağırlığı: en alt düzeyde ilk, en üstte ikinci
     *   değer ("rakip seviyesi"; zayıf ligdeki puan tam sayılmaz). Lig seviyesi CA'ya girmez (CA ortak ölçektir).
     * - `scarcity*`: mevki kıtlığı: grubun nitelikli (CA ≥ dünya ortancası) oyuncu arzının kadro ihtiyacına (`GROUP_TARGET`) oranı,
     *   gruplar arası ağırlıklı ortalamaya göre, üssü `scarcityExp`, sınırı `scarcityRange`. Emsal çarpanı (talep) gerçekleşen
     *   bedellerin tahminden artığıdır; kıtlık tahminin içinde olduğundan artık çarpana kalmaz (çift sayım yok).
     */
    ageCurve: {
      start: [28, 26.5, 26, 26, 25.5, 26],
      // 4.864 gerçek değerden (24 Aralık 2026) uyduruldu: 32 yaşından sonrası piyasada bu kadar hızlı erimiyordu (35 yaşta 1,5, 37'de iki kat
      // düşük kalıyordu). Önceki eğri: [1, 0.92, 0.82, 0.7, 0.57, 0.45, 0.35, 0.27, 0.2, 0.15, 0.11, 0.08, 0.06, 0.045].
      shape: [1, 0.92, 0.84, 0.72, 0.58, 0.47, 0.4, 0.35, 0.29, 0.23, 0.19, 0.17, 0.15, 0.13],
    },
    resaleYears: 2,
    resaleShare: 0.3,
    promiseShift: [0, 0, 0, 0, 0, 0],
    youthFrom: 19,
    youthTo: 24,
    evidence: [0.5, 1.5],
    growthWeight: 0.12,
    growthSigma: 3,
    confidence: { seasons: 3, weights: [0.5, 0.3, 0.2], season: [0.7, 0.5, 0.35], apps: 0.5, appsMins: 0.7, refGames: 36 },
    formRecentScale: 0.006,
    formRecentMax: 0.05,
    formRecentMin: 3,
    leagueWeight: [0.6, 1],
    scarcityExp: 0.15,
    scarcityRange: [0.95, 1.06],
  },
  /**
   * V4.1 (W1) ücret beklentisi (`player/value.ts wageDemand`, `wageRecord`; `transfer/contract.ts wageDemandFor`):
   * - `ageCurve`: [yaş, çarpan] düğümleri arasında doğrusal; uçlarda sabit (V4'teki basamaklar: ≤19 0,6, ≤21 0,8, ≥34 0,75).
   *   33+ düğümleri 0,88 / 0,72 / 0,62 idi; açıklanmış 33+ sözleşmelerin (yalnız 5 tane, ortanca 1,14 kat) yönünde yumuşatıldı: kanıt zayıf.
   * - Geçmiş performans (geçen sezon; sezon içinde güncel sezonla harmanlanmış değil, yalnız biten sezon): ortalama puan
   *   (`trackRecord.perf` × `formWeight`), süre payı (`minutesWeight` × (pay − economy.minutesMid)), hücum oyuncusunda
   *   gol (90 dakikada gol / mevki beklentisi − 1, ±1'le sınırlı × `goalWeight`); toplam `recordRange` içinde.
   * - Sözleşme: kendi kulübüyle yenilerken kalan süre `leverageDays`ten azsa en çok `leverage` kadar pazarlık payı
   *   (bitime yaklaştıkça artar); eski maaşın taban etkisi sözleşme `staleSeasons` sezondan eskiyse tabanın
   *   `staleFloor` katına iner (oyuncunun düzeyi o günden beri düştüyse eski maaş talebi taşımaz).
   */
  wageModel: {
    ageCurve: [[17, 0.55], [19, 0.6], [21, 0.8], [23, 0.95], [24, 1], [31, 1], [33, 0.97], [35, 0.84], [37, 0.7]],
    formWeight: 0.5,
    minutesWeight: 0.25,
    goalWeight: 0.1,
    recordRange: [0.85, 1.2],
    leverage: 0.06,
    leverageDays: 365,
    staleSeasons: 3,
    staleFloor: 0.85,
    /** Başlangıç kadrosunda tek oyuncunun haftalık maaşının beklenen yıllık gelire oranı tavanı (yapının üst sırası × 1,5 ≈ 0,08). */
    startTopShare: 0.08,
    /**
     * Oyun içinde tek oyuncunun haftalık talebinin (maaş + beklenen primler) beklenen yıllık gelire oranı tavanı. Ölçüm
     * (havuz, `v4-ayar-1`, 10 sezon, tavansız): en değerli 100 oyuncunun 10'u kulüp gelirinin %12'sinden fazlasını
     * alıyordu (en çok %31; küçük ligde kalan yıldızlar).
     */
    maxShare: 0.12,
  },
  /**
   * Maç sonu analizi (D11, views/postMatch.ts): değişiklikten önceki ve sonraki pencere (dk), iki pencerede toplam bu
   * kadar olaydan azı ya da kısa penceresi `minWindow` dakikadan kısa olanı "örneklem küçük" sayılır (neden gibi
   * anlatılmaz) ve en çok gösterilen bulgu.
   */
  postMatch: {
    window: 20,
    minEvents: 6,
    minWindow: 10,
    maxFindings: 4,
  },
  /**
   * Rakip analizi (D11, views/rivalAnalysis.ts). window: rakibin bakılan son oynanmış maç sayısı; thin: bundan az maça
   * dayanan bulgu "zayıf" sayılır (arayüz temkinli konuşur); minDev: bulgunun gösterilmesi için lig tipik değerinden en
   * az sapma (%); floorRate / floorShare: sapma hesabında paydanın alt sınırı (maç başına gol ×100, yüzde) — küçük lig
   * değerleri sapmayı şişirmesin; lateFrom: "geç gol" sayılan dakika; topShare: golün tek oyuncuda toplanması için en az
   * pay (%); minGoals: dakikası ve atanı bilinen gole dayanan bulgular (geç gol, tek golcü) için en az gol; maxFindings:
   * en çok bulgu.
   */
  /**
   * İklim (şema v23; `match/weather.ts`): bölgelerin ülke kodları (yazılmayan ülke karasaldır) ve her bölgenin mevsimlere (kış, ilkbahar,
   * yaz, sonbahar) göre yüzde olarak [yağmur, kar, sıcak, rüzgâr]; kalanı açık havadır. Kabaca iklim ortalamalarıdır, ölçüm değildir.
   */
  climate: {
    regions: [
      '',
      'ENG SCO WAL NIR IRL NED BEL FRA LUX DEN ISL FRO',
      'ESP POR ITA GRE ALB CYP MLT ISR AND MAR ALG TUN LBY EGY LIB PLE SYR',
      'TUR',
      'KSA QAT UAE IRQ IRN JOR MTN NIG CHA MLI',
      'BRA COL ECU VEN PER PAN CRC HON NCA CUB DOM HAI JAM TRI MTQ GLP CUW SUR GUF SEN CIV NGA GHA CMR COD CGO GAM GUI GNB ANG GAB BFA CPV BEN TOG ZAM EQG CAF TAN MAD ZIM COM SLE MOZ BAN KEN BDI LBR MWI UGA RWA PHI THA IDN',
      // Güney yarımkürenin ılıman ülkeleri: mevsimleri terstir (aralık–şubat yazdır).
      'ARG URU CHI',
      // Yüksek yayla: kışı kuru, yazı yağışlıdır.
      'MEX',
    ],
    odds: [
      [[20, 22, 0, 8], [26, 2, 0, 8], [20, 0, 18, 4], [28, 2, 0, 8]],
      [[38, 5, 0, 14], [30, 0, 0, 10], [20, 0, 6, 5], [36, 0, 0, 12]],
      [[28, 1, 0, 10], [20, 0, 3, 8], [5, 0, 42, 5], [22, 0, 8, 6]],
      [[28, 10, 0, 8], [24, 1, 2, 8], [6, 0, 42, 5], [20, 1, 8, 6]],
      [[6, 0, 5, 8], [5, 0, 45, 10], [0, 0, 80, 5], [3, 0, 45, 6]],
      [[34, 0, 28, 3], [34, 0, 24, 3], [34, 0, 24, 3], [34, 0, 26, 3]],
      [[24, 0, 26, 6], [26, 0, 6, 6], [28, 0, 0, 8], [26, 0, 4, 8]],
      [[5, 0, 4, 6], [16, 0, 24, 6], [44, 0, 12, 3], [24, 0, 6, 4]],
    ],
  },
  rivalAnalysis: {
    window: 6,
    thin: 3,
    minDev: 20,
    floorRate: 100,
    floorShare: 25,
    lateFrom: 76,
    topShare: 40,
    minGoals: 2,
    maxFindings: 3,
    /** V4.1: sıralamada sapmanın tavanı (%); sıralama puanı = min(sapma, devCap) × kanıt × kullanıcının taktiğine göre önem. */
    devCap: 300,
    /** Takvim yükü: maçtan önceki kaç güne bakılır. */
    loadDays: 14,
  },
  /**
   * Yerel kalibrasyonda gizli potansiyel (PA) kuralı (`datapack/localCalibration.ts calibratePlayer`; kullanıcı kararı 19 Aralık:
   * CA artınca PA otomatik kaymaz; yalnız ≤23 yaşta GÜÇLÜ kanıtla ve sınırlı artar; CA hiçbir zaman PA'yı aşmaz). Yalnız yeni oyun
   * kurulurken, katmanı olan adlı oyuncuya uygulanır; rakip YZ ve değerleme PA'yı bu yoldan da okuyamaz (okuma yok, yalnız yazma).
   *  - `youngMax`: PA artışına ve gelişim alanı korumasına aday en büyük yaş (≥24: PA sabit, CA ≤ PA).
   *  - `roomFromAge` / `room`: yaşa göre BEKLENEN kalan gelişim (PA − CA, ham CA). Kaynak: kalibrasyonsuz sentetik paket dünyasında
   *    (12 bin oyunculu tam dünya) yaş kovası ortalamaları: ≤18: 42, 19–20: 20, 21–23: 11,6, 24–26: 3,6; kovalar yaş yaş açıldı
   *    (16 yaş = 44 … 23 yaş = 8). Kaleci için etkin yaş `develop.keeperAgeShift` kadar küçülür (motorun kendi geç olgunlaşma kuralı).
   *  - `weakRoomShare`: kanıt zayıfken CA'nın PA altında bırakması gereken en az alan = beklenen kalan gelişim × bu pay (binde); alan
   *    zaten bundan küçükse eski CA korunur (alan sıfırlanmış sayılmaz). Sentetik dünyada 21–23 yaşta ortalama alan 11,6 iken pay 0,5 ile
   *    ~6 puan korunur: kalibrasyon yine yükseltir ama genci tavana yapıştırmaz.
   *  - `fullMin`: bir sezonda tam süre sayılan lig dakikası (38 maç × 90 ≈ 3420'nin ~%80'i); `regularMin`: "düzenli süre" sezonu eşiği
   *    (≈ tam sürenin %45'i); `minSeasons`: kanıt için gereken düzenli sezon sayısı (son 2+ sezon); `seasonWeights`: en yeni sezon
   *    önce. Bilinmeyen dakika (−1) ve kaydı olmayan sezon kanıt SAYILMAZ (sıfır dakika da sayılmaz).
   *  - `gainFull`: tam gelişim kanıtı sayılan kalibrasyon CA kazancı (paket tahminine göre). Kaynak: gerçek pilot geri bildirimi (V4): 90
   *    oyuncunun yalnız 17'si yükseldi, ortalama değişim −2,06; yükselme ayrıcalıktır, +8 ve üstü tam kanıttır (sentetik katmanda ~p85).
   *  - `strongMin`: PA artışı için gereken en az kanıt gücü (binde; süre sürekliliği × gelişim kazancı).
   *  - `maxRaise`: bir oyuncuda toplam PA artışı tavanı (ham CA). Artış ≤ kalibre CA + beklenen kalan gelişim × kanıt gücü − eski PA.
   *  - Performans sürekliliği (yalnız katmanın `sure` alanı varsa; reyting binde, 6850 = 6,85): `perfMinMinutes` bir sezonun reytinginin
   *    sayılması için en az dakika (az dakikalı reyting gürültüdür), `perfMinSeasons` süreklilik için gereken sezon sayısı (altında
   *    reyting NÖTR: ceza da bonus da yok). Düzey = sezon ağırlıklı ortalama reytingin `ratingLow`..`ratingHigh` arasındaki yeri; kararlılık =
   *    sezonlar arası en büyük−en küçük fark (`spreadFull` ve altı tam, `spreadZero` ve üstü sıfır). Performans = düzey × kararlılık
   *    (binde). Kanıt çarpanı = 1000 + (performans − `perfNeutral`) × `perfSwing` / 500 (yani ±%20); bilinmeyen reyting performansı
   *    `perfNeutral` sayar (çarpan tam 1000). Eşikler TASARIM VARSAYIMIDIR: gerçek reyting dağılımı (lig, mevki farkı) ölçülmedi.
   */
  /**
   * Güç–değer kuralı (`datapack/localCalibration.ts powerFromValue`; yalnız yeni kariyer, güncel piyasa değeri bilinen oyuncu). `few` / `many`:
   * ölçülmüş özellik sayısı eşikleri (altında "kanıtsız", üstünde "iyi ölçülmüş"). `band`: beklenen değerden bu kata kadar sapma güç hatası
   * sayılmaz (değerin kendi payı taşır); `share`: bandı aşan sapmanın güce giden payı. `maxDrop` / `maxRise`: en büyük iniş / artış (CA),
   * `riseAge`: bundan genç oyuncu yükseltilmez (değeri potansiyelindendir, gücünden değil), `dropAge`: bu yaştan sonra düşük değer güç
   * hatası sayılmaz (kalan kariyeri kısadır; hâlâ iyi oynayan usta oyuncu zayıflatılmaz), `floor`: inişin tabanı. `light`: ligi oynanmayan
   * ülkede beklenen değere giren lig payının üssü (`valueModel.leagueMarket`): küçük ligde değerin düşüklüğünün yalnız bu kadarı ligin
   * piyasasından, kalanı gücün fazla tahmin edilmesinden sayılır (kadro değerine göre bu kulüpler ~15 CA güçlü başlıyordu).
   * `lift`: gücü kendi kaydından gelmeyen (elle yazılmış ya da yalnız kulübünden tahmin edilmiş) oyuncuda artış: değeri gücünün söylediğinin
   * `band` katını aşıyorsa aşan kısmın `share` payı, en çok `maxRise` CA (6 puan); her yaşta. PA yalnız yeni gücün altında kalıyorsa ve yalnız o
   * kadar yükselir (kullanıcı kararı, 24 Aralık 2026).
   * `veteran`: `dropAge` ve üstünde, bu sezon `apps` maça çıktığı bilinmeyen oyuncu ancak değeri beklenenin `band`da birinden azsa iner.
   * `doubt`: ne gerçek değeri ne ölçülmüş özelliği olan TAHMİNÎ oyuncunun beklenen gücü; değeri bilinen benzerlerinin ortancası (yaş grupları: en çok
   * `ages`[0], [1], [2], üstü; önce saha oyuncusu, sonra kaleci). `club` (gücü yalnız kulübünden ve rolünden tahmin edilen): gerçek değer kulübün
   * düzeyine çok az bağlı çıktı, beklenen güç = `club` + `slope` × tahmin (372 oyuncuda ayrılmış yarıda ortalama şaşma 24 → 9,7 CA). `record` (kişisel
   * kayda dayanan tahmin): beklenen güç tahminden bu kadar düşük (563 oyuncu; 21 → 10,4 CA). Aynı güç–değer kuralı bu beklentiyle işler.
   */
  valuePower: {
    lift: { band: 2, share: 0.6, maxRise: 15 },
    veteran: { band: 3, apps: 5 },
    doubt: { ages: [18, 20, 23], slope: 0.3, club: [[37, 36, 44, 57], [39, 45, 44, 55]], record: [[17, 22, 20, 19], [31, 31, 25, 18]] },
    few: 1,
    many: 10,
    band: [1.5, 2, 2.5],
    share: [0.85, 0.6, 0.4],
    maxDrop: 35,
    maxRise: 8,
    riseAge: 21,
    dropAge: 33,
    floor: 55,
    light: 0.3,
  },
  /**
   * Düzey adımı (`player/levelStep.ts`; yalnız güncel kadroyla açılan yeni kariyer). Ölçü: 6.416 oyuncunun bugünkü gücü ile bağımsız bir güç
   * sıralaması (25 Aralık 2026; o sıralamanın hiçbir oyuncu puanı oyunda yoktur, yalnız bu sabitler ondan uyduruldu). Ortalama sapma 2,8 → 1,7
   * puan, dört puandan çok sapan oyuncu %28 → %7. Birim: ekrandaki güç puanı (1 puan = `world.ovrSlope` CA).
   *  - `shift`: ligin bütün oyuncularına (ve potansiyellerine) eklenen pay; üst altı ligde 0, ölçümü olmayan ligde `other`.
   *  - `base` + `league` + `age`[yaş grubu] + `power` × (güç − `pivot`) + (değeri biliniyorsa) `known` + `value`[yaş grubu] × ln(milyon €):
   *    oyuncunun beklenen gücü. Yaş grupları: en çok `ages`[0], [1], … , üstü.
   *  - `max`: beklenen güce doğru en büyük düzeltme. `fade`: bu güçten sonra düzeltme azalır, ikincisinin üstünde yapılmaz (yıldızların gücü
   *    tek tek yazılmıştır). `min`: bundan küçük düzeltme yapılmaz.
   *  - `potential` (`startPotential`): kariyer başındaki potansiyelin sınırları. Ölçü: 1.858 genç oyuncunun yaşı, gerçek değeri ve bağımsız bir
   *    potansiyel sıralaması. En çok `youngMax` yaşındaki oyuncunun olağan potansiyeli = `base` + `age`[yaş − `from`] + `value`·x + `curve`·x² +
   *    `slope`·x·(yaş − `pivot`), x = ln(milyon €, en az `least`). Değeri bilinen genç bunun en çok `below` altında ve `above` üstünde, değeri
   *    bilinmeyen en çok `unknown` üstünde başlar. Daha büyük oyuncunun potansiyeli gücünü en çok `room`[yaş grubu] puan aşar (gruplar: `ages`).
   */
  levelStep: {
    shift: {
      TUR1: 0, ENG1: 0, ESP1: 0, ITA1: 0, GER1: 0, FRA1: 0,
      TUR2: 2, ENG2: 2.6, ESP2: 3.9, ITA2: 3.6, GER2: 2.8, FRA2: 3.6,
      AUTh: -4.3, AZEh: -1.9, BELh: -3.4, CROh: -2.7, CYPh: -0.9, CZEh: -3.9, DENh: -2.4, FINh: -0.1, GREh: -1.9, HUNh: -2.2, NEDh: -2.7,
      NORh: -3.3, POLh: -2.2, PORh: -3, ROUh: -2.3, SCOh: -2.3, SUIh: -3.1, SWEh: -3.1, UKRh: -3.9,
      // Avrupa dışı liglerin güçleri pakete doğrudan bu ölçekte yazılmıştır.
      KSA1: 0, BRA1: 0, USA1: 0, UAEh: 0, QATh: 0, IRNh: 0, UZBh: 0, ARGh: 0, URUh: 0, COLh: 0, CHIh: 0, MEXh: 0, CRCh: 0,
    },
    other: -3.3,
    base: 63.4,
    pivot: 70,
    league: {
      TUR1: 0.1, ENG1: 1.9, ESP1: 2, ITA1: 0.9, GER1: 1.2, FRA1: 1.8,
      TUR2: 0.4, ENG2: 1.8, ESP2: 3, ITA2: 2.5, GER2: 2, FRA2: 2,
      AUTh: -1.7, AZEh: -0.1, BELh: -1, CROh: -0.8, CYPh: 0.1, CZEh: -1.2, DENh: -0.5, FINh: 0.1, GREh: 0.3, HUNh: -0.5, NEDh: -0.1,
      NORh: -1.3, POLh: -0.4, PORh: 0.2, ROUh: -0.9, SCOh: 0.1, SUIh: -1.6, SWEh: -1.5, UKRh: -1.5,
      KSA1: 0.9, BRA1: 0.9, USA1: 0.5, UAEh: 0.9, QATh: 0.9, IRNh: 0.9, UZBh: 0.9, ARGh: 0.9, URUh: 0.9, COLh: 0.9, CHIh: 0.9, MEXh: 0.9, CRCh: 0.9,
    },
    ages: [19, 21, 24, 27, 30, 33],
    age: [0, 0.6, 1.5, 2.2, 2.7, 4.4, 6.4],
    power: 0.46,
    known: 2.7,
    value: [0.64, 1.08, 1.4, 1.58, 1.86, 2.14, 2.1],
    max: 6,
    fade: [76, 82],
    min: 1,
    potential: {
      from: 16,
      youngMax: 23,
      base: 72.21,
      age: [0, 1.1, 1.25, 1.58, 1.09, 0.11, -0.4, -0.96],
      value: 2.36,
      curve: 0.21,
      slope: 0.04,
      pivot: 20,
      least: 0.05,
      below: 2,
      above: 5,
      unknown: 6,
      ages: [25, 27, 29, 31],
      room: [6, 4, 3, 2, 1],
      min: 1,
    },
  },
  calibPotential: {
    youngMax: 23,
    roomFromAge: 16,
    room: [44, 43, 41, 24, 18, 14, 11, 8],
    weakRoomShare: 500,
    fullMin: 2700,
    regularMin: 1200,
    minSeasons: 2,
    seasonWeights: [3, 2, 1],
    gainFull: 8,
    strongMin: 450,
    maxRaise: 12,
    perfMinMinutes: 900,
    perfMinSeasons: 2,
    ratingLow: 6200,
    ratingHigh: 7000,
    spreadFull: 150,
    spreadZero: 700,
    perfNeutral: 500,
    perfSwing: 200,
  },
} as const;
