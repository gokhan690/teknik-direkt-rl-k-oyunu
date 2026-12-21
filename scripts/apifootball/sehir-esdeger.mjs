// V8.2 (O): ŞEHİR EŞDEĞERLİĞİ. Oyun paketindeki kulüp şehirleri Türkçe exonim ("Baf", "Brüksel") ya da il adıdır (Türkiye: "Muğla"); API'nin takım/stadyum kaydındaki şehir ise
// yerel ya da İngilizce yazımdır ("Paphos", "Bodrum", "Brussels", "Saint-Gilles"). Ham yazım benzerliği bu çiftleri "çelişki" gibi gösterirdi; oysa aynı şehir ya da aynı ilin ilçesidir.
// Bu modül SAF'tır (dosya/ağ yok) ve kararı kapalı bir kümeyle verir:
//   'ayni'      — normalize yazım aynı ya da benzerlik ≥ AYNI_ESIGI;
//   'esdeger'   — aynı şehrin başka dildeki adı (exonim tablosu) ya da bir adın diğerini tam sözcük olarak kapsaması ("Heidenheim an der Brenz" ⊃ "Heidenheim");
//   'il-ilce'   — biri il/ana şehir, öteki onun ilçesi/semti/belediyesi (Türkiye il ⊃ ilçe tablosu; yabancı büyük şehir ⊃ semt tablosu);
//   'farkli'    — iki şehir de biliniyor ve yukarıdakilerin hiçbiri değil;
//   'bilinmiyor'— şehirlerden biri boş (karşılaştırılamaz; çelişki SAYILMAZ).
// Şehir benzerliği YALNIZ karar 'farkli' iken çelişki sayılabilir (`sehirCelisiyorMu`). Yanlış eşleşme riski: tablo yalnız coğrafya bilgisidir (kulüp/kişi adı içermez);
// belirsiz (başka ülkede aynı adlı) yer adları `ulke` alanıyla ülkeye bağlıdır ("Forest" yalnız BEL için Brüksel'in semtidir).
// Kaynak: elle derlenmiş coğrafya bilgisi (Türkiye idari bölünmesi; yaygın Türkçe exonimler; Brüksel Başkent Bölgesi belediyeleri). Tablo kod içindedir; eksik yer eklenerek büyür, ASLA gevşetilmez.

import { adTemizle } from './metin.mjs';
import { benzerlik, normalize } from './ortak.mjs';

/** Normalize yazım benzerliği bu değerin üstündeyse (yazım farkı: aksan, tire) iki ad aynı sayılır. */
export const AYNI_ESIGI = 0.85;
/** Şehir benzerliği bunun altındaysa (ve karar 'farkli' ise) çelişkidir (isim-kulup.mjs SEHIR_CELISKI ile aynı değer). */
export const CELISKI_ESIGI = 0.5;

const n = (s) => normalize(s);
const liste = (s) => String(s).split('|').map((x) => n(x)).filter(Boolean);

/** Aynı şehrin yazımları ('|' ile ayrılır; Türkçe exonim, yerel ad, İngilizce ad). `ulke`: belirsiz adlar için oyun ülke kodu. */
const ESDEGER_HAM = [
  { y: 'Baf|Paphos|Pafos|Pafo' },
  { y: 'Beerşeba|Beersheba|Be\'er Sheva|Beer Sheva|Beersheva|Beer-Sheva|Beerseba' },
  { y: 'Erivan|Yerevan|Erevan' },
  { y: 'Sofya|Sofia' },
  { y: 'Brüksel|Brussels|Bruxelles|Brussel|Brussels-Capital' },
  { y: 'Bolzano|Bozen|Bolzano-Bozen|Bolzano Bozen' },
  { y: 'Larnaka|Larnaca|Larnaka|Larnax' },
  { y: 'Lefkoşa|Nicosia|Lefkosia|Lefkosa' },
  { y: 'Hallevik|Hällevik' },
  { y: 'Viyana|Vienna|Wien' },
  { y: 'Prag|Prague|Praha' },
  { y: 'Kopenhag|Copenhagen|København|Kobenhavn' },
  { y: 'Bakü|Baku|Bakı' },
  { y: 'Atina|Athens|Athina|Athinai|Athína' },
  { y: 'Pire|Piraeus|Peiraias|Pireas|Piraeus' },
  { y: 'Selanik|Thessaloniki|Salonica|Thessalonica|Saloniki' },
  { y: 'Kandiye|Heraklion|Iraklion|Irakleio|Heraklio|Candia' },
  { y: 'Budapeşte|Budapest' },
  { y: 'Varşova|Warsaw|Warszawa' },
  { y: 'Lizbon|Lisbon|Lisboa' },
  { y: 'Belgrad|Belgrade|Beograd' },
  { y: 'Bükreş|Bucharest|Bucuresti|București' },
  { y: 'Krayova|Craiova' },
  { y: 'Kiev|Kyiv|Kijev' },
  { y: 'Jitomir|Zhytomyr|Zhitomir|Zytomyr' },
  { y: 'Dunayska Streda|Dunajska Streda|Dunajská Streda' },
  { y: 'Banya Luka|Banja Luka|Banjaluka' },
  { y: 'Hayfa|Haifa' },
  { y: 'Tel Aviv|Tel Aviv-Yafo|Tel Aviv Yafo|Tel Aviv-Jaffa|Jaffa|Yafo' },
  { y: 'Köln|Cologne|Koln' },
  { y: 'München|Munich|Munchen' },
  { y: 'Nürnberg|Nuremberg|Nurnberg' },
  { y: 'Milano|Milan' },
  { y: 'Napoli|Naples' },
  { y: 'Roma|Rome' },
  { y: 'Torino|Turin' },
  { y: 'Firenze|Florence' },
  { y: 'Genova|Genoa' },
  { y: 'Venezia|Venice' },
  { y: 'Padova|Padua' },
  { y: 'Mantova|Mantua' },
  { y: 'Plzen|Pilsen|Plzeň' },
  { y: 'Gent|Ghent|Gand' },
  { y: 'Brugge|Bruges|Brügge' },
  { y: 'Sint-Truiden|Saint-Trond|Sint Truiden' },
  { y: 'Györ|Gyor|Győr' },
  { y: 'Bodo|Bodø' },
  { y: 'Lillestrom|Lillestrøm' },
  { y: 'Malmö|Malmo' },
  { y: 'Zilina|Žilina' },
  { y: 'Poznan|Poznań' },
  { y: 'Bialystok|Białystok' },
  { y: 'Czestochowa|Częstochowa' },
  { y: 'Cluj|Cluj-Napoca|Cluj Napoca|Kolozsvar' },
  { y: 'Palma|Palma de Mallorca' },
  { y: 'San Sebastián|San Sebastian|Donostia|Donostia-San Sebastian' },
  { y: 'Vitoria-Gasteiz|Vitoria|Gasteiz' },
  { y: 'Pamplona|Iruña|Iruna' },
  { y: 'A Coruña|La Coruña|La Coruna|A Coruna' },
  { y: 'Gijón|Gijon|Xixón|Xixon' },
  { y: 'Castellón de la Plana|Castelló de la Plana|Castellon de la Plana|Castellon' },
  { y: 'Bilbao|Bilbo' },
  { y: 'Edinburgh|Edinburg' },
  { y: 'Sinsheim|Zuzenhausen', ulke: 'GER' },
  { y: 'Saint-Étienne|Saint-Etienne|St Etienne|Saint Etienne' },
  { y: 'Kalkuta|Kolkata' },
  { y: 'Moskova|Moscow|Moskva' },
  { y: 'Lviv|Lvov|Lemberg|Lwow' },
  { y: 'Odessa|Odesa' },
  { y: 'Harkov|Kharkiv|Kharkov' },
  { y: 'Dinyeper|Dnipro|Dnepropetrovsk' },
  { y: 'Zürih|Zurich|Zürich' },
  { y: 'Cenevre|Geneva|Genève|Geneve' },
  { y: 'Basel|Basle|Bâle|Bale' },
  { y: 'Prizren|Prizren' },
  { y: 'Üsküp|Skopje|Skopye' },
  { y: 'Tiran|Tirana' },
  { y: 'Saraybosna|Sarajevo' },
  { y: 'Podgorica|Podgoritsa' },
  { y: 'Ljubljana|Lübiyana' },
  { y: 'Nitra|Nitra' },
  { y: 'Tallinn|Talin' },
  { y: 'Riga|Rīga' },
  { y: 'Vilnius|Vilna' },
  { y: 'Helsinki|Helsingfors' },
  { y: 'Göteborg|Gothenburg|Goteborg' },
  { y: 'Kosice|Košice|Kassa' },
  { y: 'Wolverhampton|Wolverhampton' },
  { y: 'Newcastle|Newcastle upon Tyne|Newcastle-upon-Tyne' },
  { y: 'Stoke-on-Trent|Stoke on Trent|Stoke' },
  { y: 'Burnley|Burnley' },
];

/**
 * Ana şehir/il ⊃ ilçe/semt/belediye. `ana`: ana şehir yazımları; `alt`: alt bölgeler. Yön önemsizdir (paket "il", API "ilçe" ya da tersi).
 * `ulke`: tablo yalnız bu oyun ülke kodunda geçerlidir (aynı adlı başka ülke yerleri karışmasın).
 */
const ANA_ALT_HAM = [
  // --- Türkiye: il ⊃ profesyonel kulübü/stadyumu olan ilçeler (paketteki iller + yaygın diğer iller) ---
  { ulke: 'TUR', ana: 'Muğla', alt: 'Bodrum|Fethiye|Marmaris|Milas|Menteşe|Dalaman|Ortaca|Datça|Ula|Yatağan|Köyceğiz|Kavaklıdere' },
  { ulke: 'TUR', ana: 'Balıkesir', alt: 'Bandırma|Edremit|Ayvalık|Gönen|Burhaniye|Altıeylül|Karesi|Susurluk|Erdek|Bigadiç|Havran|Sındırgı|Dursunbey' },
  { ulke: 'TUR', ana: 'İstanbul', alt: 'Beylikdüzü|Başakşehir|Kasımpaşa|Beyoğlu|Eyüpsultan|Eyüp|Fatih|Kadıköy|Beşiktaş|Şişli|Pendik|Ümraniye|Esenler|Bakırköy|Sarıyer|Zeytinburnu|Güngören|Sultangazi|Küçükçekmece|Üsküdar|Maltepe|Kartal|Bayrampaşa|Gaziosmanpaşa|Avcılar|Bağcılar|Esenyurt|Silivri|Tuzla|Sancaktepe|Sultanbeyli|Kağıthane|Ataşehir|Bahçelievler|Büyükçekmece|Çatalca|Arnavutköy|Beykoz|Çekmeköy|Şile|Adalar|Bahçeşehir|Ataköy|Kurtköy|Hadımköy|Çengelköy|Levent|Ortaköy|Taksim' },
  { ulke: 'TUR', ana: 'İzmir', alt: 'Bornova|Karşıyaka|Göztepe|Konak|Bucak|Menemen|Çiğli|Buca|Torbalı|Aliağa|Bergama|Bayraklı|Gaziemir|Karabağlar|Narlıdere|Urla|Çeşme|Tire|Ödemiş|Kemalpaşa|Foça|Dikili|Seferihisar|Güzelbahçe|Balçova|Alsancak' },
  { ulke: 'TUR', ana: 'Ankara', alt: 'Keçiören|Yenimahalle|Çankaya|Etimesgut|Mamak|Sincan|Altındağ|Gölbaşı|Pursaklar|Polatlı|Beypazarı|Kahramankazan|Kızılcahamam|Haymana|Bala|Ulus|Dikmen' },
  { ulke: 'TUR', ana: 'Kocaeli', alt: 'İzmit|Gebze|Darıca|Körfez|Gölcük|Derince|Kartepe|Başiskele|Karamürsel|Çayırova|Dilovası|Kandıra|Izmit' },
  { ulke: 'TUR', ana: 'Antalya', alt: 'Alanya|Manavgat|Kepez|Muratpaşa|Konyaaltı|Serik|Kemer|Kaş|Kumluca|Elmalı|Gazipaşa|Aksu|Döşemealtı|Finike|Demre' },
  { ulke: 'TUR', ana: 'Sakarya', alt: 'Adapazarı|Serdivan|Sapanca|Erenler|Hendek|Arifiye|Akyazı|Karasu|Kocaali|Geyve|Ferizli' },
  { ulke: 'TUR', ana: 'Manisa', alt: 'Akhisar|Turgutlu|Salihli|Alaşehir|Soma|Yunusemre|Şehzadeler|Kula|Demirci|Saruhanlı|Ahmetli|Gördes|Kırkağaç|Sarıgöl' },
  { ulke: 'TUR', ana: 'Aydın', alt: 'Nazilli|Söke|Kuşadası|Didim|Efeler|Çine|Germencik|Sultanhisar|Koçarlı|İncirliova|Karacasu' },
  { ulke: 'TUR', ana: 'Hatay', alt: 'İskenderun|Antakya|Defne|Dörtyol|Kırıkhan|Samandağ|Reyhanlı|Payas|Arsuz|Altınözü|Belen|Erzin' },
  { ulke: 'TUR', ana: 'Bursa', alt: 'İnegöl|Nilüfer|Osmangazi|Yıldırım|Mudanya|Gemlik|Mustafakemalpaşa|Orhangazi|Karacabey|Gürsu|Kestel|Yenişehir|İznik' },
  { ulke: 'TUR', ana: 'Konya', alt: 'Selçuklu|Karatay|Meram|Ereğli|Akşehir|Beyşehir|Çumra|Seydişehir|Ilgın|Cihanbeyli|Kulu' },
  { ulke: 'TUR', ana: 'Kayseri', alt: 'Melikgazi|Talas|Kocasinan|Develi|Yahyalı|İncesu|Bünyan|Tomarza' },
  { ulke: 'TUR', ana: 'Gaziantep', alt: 'Şahinbey|Şehitkamil|Nizip|İslahiye|Oğuzeli|Araban|Karkamış' },
  { ulke: 'TUR', ana: 'Trabzon', alt: 'Akçaabat|Ortahisar|Yomra|Arsin|Vakfıkebir|Sürmene|Araklı|Of|Beşikdüzü|Çarşıbaşı|Maçka' },
  { ulke: 'TUR', ana: 'Samsun', alt: 'Atakum|İlkadım|Canik|Bafra|Çarşamba|Terme|Tekkeköy|Vezirköprü|Havza|Alaçam|19 Mayıs|Ondokuzmayıs' },
  { ulke: 'TUR', ana: 'Çorum', alt: 'Sungurlu|Osmancık|İskilip|Alaca|Mecitözü|Bayat' },
  { ulke: 'TUR', ana: 'Sivas', alt: 'Zara|Şarkışla|Suşehri|Divriği|Gemerek|Yıldızeli|Kangal' },
  { ulke: 'TUR', ana: 'Diyarbakır', alt: 'Bağlar|Kayapınar|Yenişehir|Sur|Bismil|Ergani|Silvan|Çınar|Hazro|Kocaköy' },
  { ulke: 'TUR', ana: 'Van', alt: 'İpekyolu|Tuşba|Edremit|Erciş|Gevaş|Özalp|Muradiye' },
  { ulke: 'TUR', ana: 'Erzurum', alt: 'Yakutiye|Palandöken|Aziziye|Horasan|Aşkale|Pasinler|Tortum' },
  { ulke: 'TUR', ana: 'Rize', alt: 'Ardeşen|Pazar|Çayeli|Fındıklı|Kalkandere|Güneysu|Derepazarı|Hemşin|İkizdere' },
  { ulke: 'TUR', ana: 'Batman', alt: 'Kozluk|Sason|Beşiri|Gercüş|Hasankeyf' },
  { ulke: 'TUR', ana: 'Bolu', alt: 'Gerede|Mudurnu|Göynük|Mengen|Yeniçağa' },
  { ulke: 'TUR', ana: 'Iğdır', alt: 'Tuzluca|Aralık|Karakoyunlu' },
  { ulke: 'TUR', ana: 'Adana', alt: 'Seyhan|Yüreğir|Çukurova|Sarıçam|Ceyhan|Kozan|İmamoğlu|Karaisalı|Yumurtalık|Aladağ|Feke' },
  { ulke: 'TUR', ana: 'Mersin', alt: 'Tarsus|Erdemli|Silifke|Anamur|Mezitli|Yenişehir|Toroslar|Akdeniz|Mut|Gülnar|Bozyazı' },
  { ulke: 'TUR', ana: 'Şanlıurfa', alt: 'Siverek|Viranşehir|Birecik|Suruç|Halfeti|Eyyübiye|Haliliye|Karaköprü|Akçakale|Ceylanpınar' },
  { ulke: 'TUR', ana: 'Denizli', alt: 'Pamukkale|Merkezefendi|Sarayköy|Çivril|Tavas|Honaz|Buldan|Acıpayam|Çal' },
  { ulke: 'TUR', ana: 'Tekirdağ', alt: 'Çorlu|Çerkezköy|Süleymanpaşa|Malkara|Hayrabolu|Şarköy|Ergene|Kapaklı|Muratlı' },
  { ulke: 'TUR', ana: 'Zonguldak', alt: 'Ereğli|Çaycuma|Devrek|Alaplı|Kilimli|Kozlu' },
  { ulke: 'TUR', ana: 'Giresun', alt: 'Bulancak|Espiye|Tirebolu|Görele|Eynesil|Şebinkarahisar|Dereli' },
  { ulke: 'TUR', ana: 'Ordu', alt: 'Ünye|Fatsa|Altınordu|Perşembe|Gölköy|Korgan|Kabataş' },
  { ulke: 'TUR', ana: 'Elazığ', alt: 'Karakoçan|Palu|Sivrice|Maden|Baskil' },
  { ulke: 'TUR', ana: 'Tokat', alt: 'Erbaa|Turhal|Niksar|Zile|Reşadiye|Almus' },
  { ulke: 'TUR', ana: 'Kastamonu', alt: 'Tosya|Taşköprü|İnebolu|Cide|Daday|Araç' },
  { ulke: 'TUR', ana: 'Kırklareli', alt: 'Lüleburgaz|Babaeski|Vize|Pınarhisar|Demirköy' },
  { ulke: 'TUR', ana: 'Afyonkarahisar', alt: 'Sandıklı|Bolvadin|Dinar|Sinanpaşa|Emirdağ|Afyon' },
  { ulke: 'TUR', ana: 'Uşak', alt: 'Banaz|Eşme|Sivaslı|Ulubey' },
  { ulke: 'TUR', ana: 'Düzce', alt: 'Akçakoca|Cumayeri|Gölyaka|Kaynaşlı|Yığılca' },
  { ulke: 'TUR', ana: 'Kütahya', alt: 'Tavşanlı|Simav|Gediz|Emet|Altıntaş' },
  { ulke: 'TUR', ana: 'Malatya', alt: 'Yeşilyurt|Battalgazi|Doğanşehir|Darende|Akçadağ' },
  { ulke: 'TUR', ana: 'Mardin', alt: 'Kızıltepe|Midyat|Nusaybin|Artuklu|Derik|Savur' },
  { ulke: 'TUR', ana: 'Isparta', alt: 'Eğirdir|Yalvaç|Şarkikaraağaç|Gelendost|Keçiborlu' },
  { ulke: 'TUR', ana: 'Çanakkale', alt: 'Biga|Çan|Gelibolu|Ezine|Ayvacık|Lapseki|Bayramiç' },
  { ulke: 'TUR', ana: 'Edirne', alt: 'Keşan|Uzunköprü|Havsa|İpsala|Enez' },
  { ulke: 'TUR', ana: 'Karabük', alt: 'Safranbolu|Eskipazar|Yenice' },
  { ulke: 'TUR', ana: 'Kırıkkale', alt: 'Yahşihan|Delice|Keskin|Bahşılı' },
  { ulke: 'TUR', ana: 'Nevşehir', alt: 'Ürgüp|Avanos|Gülşehir|Kozaklı|Derinkuyu' },
  { ulke: 'TUR', ana: 'Niğde', alt: 'Bor|Ulukışla|Çiftlik|Altunhisar' },
  { ulke: 'TUR', ana: 'Amasya', alt: 'Merzifon|Suluova|Gümüşhacıköy|Taşova' },
  { ulke: 'TUR', ana: 'Osmaniye', alt: 'Kadirli|Düziçi|Bahçe|Toprakkale' },
  { ulke: 'TUR', ana: 'Kahramanmaraş', alt: 'Elbistan|Afşin|Pazarcık|Türkoğlu|Dulkadiroğlu|Onikişubat' },
  { ulke: 'TUR', ana: 'Yalova', alt: 'Çınarcık|Altınova|Armutlu|Çiftlikköy|Termal' },
  { ulke: 'TUR', ana: 'Bilecik', alt: 'Bozüyük|Söğüt|Osmaneli|Pazaryeri' },
  // --- yabancı şehir ⊃ semt/belediye (yalnız tanıdaki eksik kulüplerin ülkeleri ve yakın örnekler; stadyum ya da kulüp adıyla aynı semt adları bilerek YAZILMAZ: depoya gerçek kulüp/stadyum adı girmez) ---
  { ulke: 'ISR', ana: 'Tel Aviv|Tel Aviv-Yafo', alt: 'Bat Yam|Ramat Gan|Holon|Givatayim|Jaffa|Yafo|Petah Tikva|Herzliya|Kiryat Ono' },
  { ulke: 'ISR', ana: 'Beerşeba|Beersheba|Be er Sheva', alt: 'Omer|Lehavim|Tel Sheva' },
  { ulke: 'ISR', ana: 'Hayfa|Haifa', alt: 'Kiryat Haim|Kiryat Ata|Kiryat Bialik|Kiryat Motzkin|Kiryat Yam|Nesher' },
  { ulke: 'CYP', ana: 'Lefkoşa|Nicosia|Lefkosia', alt: 'Strovolos|Engomi|Egkomi|Latsia|Lakatamia|Aglantzia|Aglandjia|Tseri' },
  { ulke: 'CYP', ana: 'Baf|Paphos|Pafos', alt: 'Geroskipou|Yeroskipou|Kato Paphos|Peyia|Polis' },
  { ulke: 'CYP', ana: 'Larnaka|Larnaca', alt: 'Aradippou|Livadia|Dromolaxia|Meneou|Oroklini|Kiti' },
  { ulke: 'CYP', ana: 'Limasol|Limassol', alt: 'Ypsonas|Germasogeia|Mesa Geitonia|Agios Athanasios|Kolossi' },
  { ulke: 'BUL', ana: 'Sofya|Sofia', alt: 'Dragalevtsi|Vitosha|Boyana|Slatina' },
  { ulke: 'ARM', ana: 'Erivan|Yerevan|Erevan', alt: 'Kentron|Ajapnyak|Arabkir|Nor Nork|Malatia-Sebastia|Shengavit|Erebuni' },
  { ulke: 'BEL', ana: 'Brüksel|Brussels|Bruxelles|Brussel', alt: 'Saint-Gilles|Sint-Gillis|St Gilles|Forest|Vorst|Anderlecht|Ixelles|Elsene|Schaerbeek|Schaarbeek|Molenbeek|Molenbeek-Saint-Jean|Uccle|Ukkel|Etterbeek|Jette|Laeken|Laken|Koekelberg|Evere|Woluwe|Auderghem|Oudergem|Watermael-Boitsfort|Saint-Josse|Berchem-Sainte-Agathe' },
  { ulke: 'SWE', ana: 'Sölvesborg|Solvesborg', alt: 'Hällevik|Hallevik|Mörrum|Norje' },
  { ulke: 'ITA', ana: 'Bolzano|Bozen', alt: 'Bolzano-Bozen|Südtirol|Sudtirol|Alto Adige|Merano|Meran' },
  { ulke: 'FIN', ana: 'Helsinki', alt: 'Espoo|Vantaa|Kerava|Töölö|Toolo' },
  { ulke: 'LVA', ana: 'Riga', alt: 'Jūrmala|Jurmala|Imanta|Salaspils' },
  { ulke: 'AZE', ana: 'Bakü|Baku', alt: 'Sumqayit|Sumgait|Qaradağ|Qaradag|Zirə|Zira' },
  { ulke: 'BIH', ana: 'Banya Luka|Banja Luka', alt: 'Gradiška|Gradiska|Laktaši|Laktasi' },
];

const ESDEGER = ESDEGER_HAM.map((g) => ({ ad: new Set(liste(g.y)), ulke: g.ulke ?? null }));
const ANA_ALT = ANA_ALT_HAM.map((g) => ({ ulke: g.ulke ?? null, ana: new Set(liste(g.ana)), alt: new Set(liste(g.alt)) }));

/**
 * V8.3: API şehir alanında HTML varlığı ("Be&apos;er Sheva", "Villeneuve d&apos;Ascq") ya da bozuk kodlama olabilir; karşılaştırmadan önce iki taraf da `adTemizle` ile
 * (varlık çözer, mojibake onarır) temizlenir. Temizlenemezse (metin değil / boş) ham değer kullanılır.
 */
export const sehirTemizle = (s) => (typeof s === 'string' ? (adTemizle(s) ?? s) : s);

/** Bir şehir dizgisini karşılaştırma adaylarına böler: bütün hâli + virgül/eğik çizgi/parantez/" - " ile ayrılmış parçaları (hepsi normalize). */
export function sehirAdaylari(s) {
  const t = String(sehirTemizle(s) ?? '').trim();
  if (t === '') return [];
  const hepsi = new Set();
  const tam = n(t);
  if (tam) hepsi.add(tam);
  for (const parca of t.split(/[,/;()]|\s-\s|\s+–\s+/)) {
    const p = n(parca);
    if (p) hepsi.add(p);
  }
  return [...hepsi];
}

/** a, b'yi tam sözcük dizisi olarak kapsıyor mu (en az 4 harf; "heidenheim an der brenz" ⊃ "heidenheim"). */
function sozcukKapsar(a, b) {
  if (b.length < 4 || a === b) return false;
  return (` ${a} `).includes(` ${b} `);
}

const gruptaMi = (g, ulke, x, y) => (g.ulke === null || ulke === null || g.ulke === ulke) && g.ad.has(x) && g.ad.has(y);
const anaAltMi = (g, ulke, x, y) => (g.ulke === null || ulke === null || g.ulke === ulke) && ((g.ana.has(x) && g.alt.has(y)) || (g.ana.has(y) && g.alt.has(x)));

/**
 * İki şehir adının eşdeğerlik kararı.
 * @param paketSehir oyun paketindeki şehir (Türkçe exonim / il adı olabilir)
 * @param apiSehir   API takım/stadyum kaydındaki şehir (yerel ya da İngilizce)
 * @param ulke       oyun ülke kodu (örn. 'TUR'); belirsiz yer adlarını ülkeyle sınırlar. Verilmezse tablo ülkeye bakmaz.
 * @returns {{ karar: 'ayni'|'esdeger'|'il-ilce'|'farkli'|'bilinmiyor', neden: string, ham: number|null }}
 */
export function sehirKarar(paketSehir, apiSehir, ulke = null) {
  paketSehir = sehirTemizle(paketSehir);
  apiSehir = sehirTemizle(apiSehir);
  const A = sehirAdaylari(paketSehir);
  const B = sehirAdaylari(apiSehir);
  if (A.length === 0 || B.length === 0) return { karar: 'bilinmiyor', neden: 'sehir-verisi-yok', ham: null };
  const ham = Number(Math.max(...A.flatMap((x) => B.map((y) => benzerlik(x, y)))).toFixed(3));
  const tamA = n(paketSehir);
  const tamB = n(apiSehir);
  if (tamA === tamB || ham >= AYNI_ESIGI) return { karar: 'ayni', neden: tamA === tamB ? 'yazim-ayni' : 'yazim-benzer', ham };
  for (const x of A) for (const y of B) {
    if (x === y) return { karar: 'ayni', neden: 'parca-ayni', ham };
    for (const g of ESDEGER) if (gruptaMi(g, ulke, x, y)) return { karar: 'esdeger', neden: 'exonim', ham };
  }
  for (const x of A) for (const y of B) {
    if (sozcukKapsar(x, y) || sozcukKapsar(y, x)) return { karar: 'esdeger', neden: 'sozcuk-kapsama', ham };
  }
  for (const x of A) for (const y of B) {
    for (const g of ANA_ALT) if (anaAltMi(g, ulke, x, y)) return { karar: 'il-ilce', neden: ulke === 'TUR' || g.ulke === 'TUR' ? 'il-ilce' : 'ana-sehir-semt', ham };
  }
  return { karar: 'farkli', neden: 'tabloda-yok', ham };
}

/**
 * Şehir ÇELİŞKİSİ mi: yalnız karar 'farkli' iken ve ham benzerlik `CELISKI_ESIGI` altındaysa. 'ayni' / 'esdeger' / 'il-ilce' / 'bilinmiyor' asla çelişki değildir.
 * @param hamBenzerlik kayıtta saklı (kimlik tablosu `kanit.sehir`) ya da yeniden hesaplanan ham benzerlik; null/undefined ise karar.ham kullanılır.
 */
export function sehirCelisiyorMu(karar, hamBenzerlik = null) {
  if (karar?.karar !== 'farkli') return false;
  const ham = typeof hamBenzerlik === 'number' ? hamBenzerlik : karar.ham;
  return typeof ham === 'number' && ham < CELISKI_ESIGI;
}

/** Tablo büyüklüğü (belge/test): { esdeger: grup sayısı, anaAlt: grup sayısı }. */
export const SEHIR_TABLOSU_BOYUTU = { esdeger: ESDEGER.length, anaAlt: ANA_ALT.length };
