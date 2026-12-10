/**
 * Yerleşik veri paketi. Kulüp ve kadro adları gerçeklerine benzetilmiş (harfleri değiştirilmiş) adlardır;
 * birebir gerçek ad içermez. Şehir ve ülke adları gerçektir.
 * Dosya düz JSON verisidir (editör çıktısıyla aynı biçim); elle düzenlenebilir.
 */

import type { DataPack } from './schema';

export const DEFAULT_PACK: DataPack = {
 "format": "tdpack",
 "version": 1,
 "id": "default",
 "name": "Varsayılan paket",
 "nations": [
  {
   "code": "TUR",
   "name": "Türkiye",
   "firstNames": [
    "Ahmet",
    "Mehmet",
    "Mustafa",
    "Ali",
    "Hüseyin",
    "Hasan",
    "İbrahim",
    "İsmail",
    "Osman",
    "Yusuf",
    "Murat",
    "Ömer",
    "Ramazan",
    "Halil",
    "Süleyman",
    "Abdullah",
    "Mahmut",
    "Recep",
    "Salih",
    "Fatih",
    "Kadir",
    "Emre",
    "Hakan",
    "Adem",
    "Kemal",
    "Yaşar",
    "Bekir",
    "Musa",
    "Metin",
    "Serkan",
    "Orhan",
    "Burak",
    "Gökhan",
    "Uğur",
    "Yunus",
    "Volkan",
    "Onur",
    "Erkan",
    "Erdem",
    "Cem",
    "Can",
    "Kaan",
    "Berk",
    "Deniz",
    "Efe",
    "Arda",
    "Emir",
    "Kerem",
    "Eren",
    "Mert",
    "Ozan",
    "Barış",
    "Tolga",
    "Tuncay",
    "Selim",
    "Serdar",
    "Sinan",
    "Taner",
    "Tarık",
    "Umut",
    "Utku",
    "Yiğit",
    "Zafer",
    "Koray",
    "Levent",
    "Melih",
    "Nihat",
    "Okan",
    "Oğuz",
    "Özgür",
    "Polat",
    "Rıza",
    "Sefa",
    "Sercan",
    "Soner",
    "Şahin",
    "Şükrü",
    "Taylan",
    "Tayfun",
    "Turgut",
    "Ufuk",
    "Vedat",
    "Yasin",
    "Yavuz",
    "Yılmaz",
    "Zeki",
    "Alper",
    "Anıl",
    "Atakan",
    "Batuhan",
    "Berkay",
    "Bora",
    "Buğra",
    "Cihan",
    "Çağrı",
    "Doğan",
    "Doğukan",
    "Emrah",
    "Enes",
    "Engin",
    "Ercan",
    "Erhan",
    "Ersin",
    "Ertuğrul",
    "Ferhat",
    "Furkan",
    "Görkem",
    "Güven",
    "Halit",
    "İlker",
    "İlhan",
    "Kağan",
    "Kutay",
    "Mertcan",
    "Muhammed",
    "Necati",
    "Oktay",
    "Orkun",
    "Sami",
    "Samet",
    "Savaş",
    "Semih",
    "Tunahan",
    "Tuna",
    "Ege",
    "Alp",
    "Aras",
    "Poyraz",
    "Çınar",
    "Rüzgar",
    "Toprak",
    "Atlas",
    "Aziz",
    "Bilal",
    "Celal",
    "Cemal",
    "Coşkun",
    "Davut",
    "Ekrem",
    "Fikret",
    "Galip",
    "Harun",
    "Kazım",
    "Lütfi",
    "Nurettin",
    "Rıfat",
    "Sabri",
    "Şener",
    "Talha",
    "Veli",
    "Yakup",
    "Ziya",
    "Eymen",
    "Miraç",
    "Göktuğ",
    "Berat",
    "Kıvanç",
    "Oğulcan",
    "Sarp",
    "Timur",
    "Tamer",
    "Suat",
    "Reşat",
    "Nedim",
    "Mahir",
    "İzzet",
    "Hilmi",
    "Fuat",
    "Ferit",
    "Erol",
    "Cüneyt",
    "Bülent",
    "Aykut",
    "Aydın",
    "Atilla",
    "Altan",
    "Akın",
    "Adnan"
   ],
   "lastNames": [
    "Yılmaz",
    "Kaya",
    "Demir",
    "Şahin",
    "Çelik",
    "Yıldız",
    "Yıldırım",
    "Öztürk",
    "Aydın",
    "Özdemir",
    "Arslan",
    "Doğan",
    "Kılıç",
    "Aslan",
    "Çetin",
    "Kara",
    "Koç",
    "Kurt",
    "Özkan",
    "Şimşek",
    "Polat",
    "Korkmaz",
    "Özer",
    "Çakır",
    "Erdoğan",
    "Yavuz",
    "Can",
    "Acar",
    "Şen",
    "Aktaş",
    "Güler",
    "Yalçın",
    "Güneş",
    "Bozkurt",
    "Bulut",
    "Keskin",
    "Ünal",
    "Turan",
    "Gül",
    "Özcan",
    "Işık",
    "Kaplan",
    "Avcı",
    "Sarı",
    "Tekin",
    "Taş",
    "Köse",
    "Yüksel",
    "Ateş",
    "Aksoy",
    "Karaca",
    "Çiftçi",
    "Demirci",
    "Uçar",
    "Akın",
    "Bayram",
    "Uysal",
    "Er",
    "Güven",
    "Altun",
    "Karakaya",
    "Türk",
    "Kocabaş",
    "Toprak",
    "Duman",
    "Tuncer",
    "Sönmez",
    "Akgül",
    "Soylu",
    "Başaran",
    "Ekinci",
    "Çoban",
    "Durmaz",
    "Yiğit",
    "Tunç",
    "Akbulut",
    "Bilgin",
    "Coşkun",
    "Eren",
    "Gündüz",
    "Önal",
    "Karataş",
    "Savaş",
    "Zengin",
    "Bayraktar",
    "Erdem",
    "Sezer",
    "Çınar",
    "Ayhan",
    "Uzun",
    "Altın",
    "Kalkan",
    "Bektaş",
    "Dinç",
    "Ergin",
    "Özbek",
    "Tan",
    "Aras",
    "Akar",
    "Güngör",
    "Çağlar",
    "Baysal",
    "Oral",
    "Kılınç",
    "Kandemir",
    "Yaman",
    "Özgür",
    "Aksu",
    "Tezcan",
    "Sevim",
    "Karaaslan",
    "Çevik",
    "Dursun",
    "Ay",
    "Varol",
    "Ergün",
    "Baş",
    "Ocak",
    "Atalay",
    "Demirtaş",
    "Karadağ",
    "Öner",
    "Soysal",
    "Göktaş",
    "Bilgiç",
    "Yurt",
    "Dağ",
    "Alkan",
    "Işıklı",
    "Kahraman",
    "Metin",
    "Okur",
    "Sarıkaya",
    "Akyüz",
    "Erbay",
    "Günay",
    "Elmas",
    "Türkmen",
    "Özel",
    "Karabulut",
    "Durak",
    "Kılıçaslan",
    "Sağlam",
    "Ersoy",
    "Albayrak",
    "Şentürk",
    "Çalışkan",
    "Kaçar",
    "Gökçe",
    "Akdoğan",
    "Yazıcı",
    "Tanrıverdi",
    "Topal",
    "Özkaya",
    "Uslu",
    "Aydemir",
    "Küçük",
    "Büyük",
    "Doğru",
    "Öz",
    "Gök",
    "Ekici",
    "Kol",
    "Balcı",
    "Başer",
    "Bal",
    "Ceylan",
    "Çam",
    "Demirel",
    "Eker",
    "Ertuğ",
    "Fidan",
    "Gencer",
    "Gürbüz",
    "Hancı",
    "İnce",
    "Karahan",
    "Kavak",
    "Kızıl",
    "Koçak",
    "Mutlu",
    "Oğuz",
    "Özalp",
    "Pala",
    "Saygın",
    "Seven",
    "Tok",
    "Tuna",
    "Uğurlu",
    "Vural",
    "Yaşar",
    "Zorlu",
    "Akçay",
    "Bağcı",
    "Cömert",
    "Çakmak",
    "Dalkılıç",
    "Ekşi",
    "Girgin",
    "Hazar",
    "İpek",
    "Kanat",
    "Leblebici",
    "Menekşe",
    "Narin",
    "Orman",
    "Pektaş",
    "Sancak",
    "Tetik",
    "Ulusoy",
    "Yenigün"
   ],
   "blockedNames": [
    "Arda Turan",
    "Hakan Şükür",
    "Burak Yılmaz",
    "Arda Güler",
    "Cenk Tosun",
    "Volkan Demirel",
    "Fatih Terim",
    "Şenol Güneş",
    "Kenan Yıldız",
    "Nihat Kahveci",
    "Selçuk İnan",
    "Mert Günok",
    "Merih Demiral",
    "Ozan Kabak",
    "Cengiz Ünder",
    "Yusuf Yazıcı",
    "Zeki Çelik",
    "Salih Özcan",
    "Enes Ünal",
    "Kaan Ayhan",
    "Yunus Akgün",
    "Okan Buruk",
    "Hasan Şaş",
    "Bülent Korkmaz",
    "Emre Aşık",
    "Tayfun Korkut",
    "Sergen Yalçın",
    "Oğuz Çetin",
    "Rıdvan Dilmen",
    "Tanju Çolak",
    "Metin Oktay",
    "Can Bartu",
    "Semih Şentürk",
    "Gökhan Gönül",
    "Caner Erkin",
    "Olcay Şahan",
    "Mehmet Topal",
    "Nuri Şahin",
    "Emre Can",
    "Ozan Tufan",
    "Volkan Şen",
    "Umut Bulut",
    "Gökhan Töre",
    "Servet Çetin",
    "Emre Belözoğlu",
    "Tuncay Şanlı",
    "Hamit Altıntop",
    "Halil Altıntop",
    "Mesut Özil",
    "İlhan Mansız",
    "Ümit Davala",
    "Ergün Penbe",
    "Tugay Kerimoğlu",
    "Alpay Özalan",
    "Rüştü Reçber",
    "Orkun Kökçü",
    "Ferdi Kadıoğlu",
    "Altay Bayındır",
    "Mert Müldür",
    "Kerem Aktürkoğlu",
    "Uğurcan Çakır",
    "Çağlar Söyüncü",
    "Okay Yokuşlu",
    "Semih Kılıçsoy",
    "İsmail Yüksek",
    "Samet Akaydin",
    "Ali Koç",
    "Aziz Yıldırım",
    "Fikret Orman",
    "Burak Elmas",
    "Hakan Balta",
    "Engin Baytar",
    "Emre Çolak",
    "Mehmet Ekici",
    "Selçuk Şahin",
    "Tolga Zengin",
    "Onur Kıvrak",
    "Serkan Balcı",
    "Mustafa Denizli",
    "Yılmaz Vural",
    "Aykut Kocaman",
    "Ersun Yanal",
    "Hakan Arıkan",
    "Mert Hakan Yandaş",
    "Serdar Aziz",
    "Serdar Dursun",
    "Hasan Ali Kaldırım",
    "Ömer Toprak",
    "Cenk Şahin",
    "Emre Akbaba",
    "Deniz Türüç",
    "Dorukhan Toköz",
    "Efecan Karaca",
    "Berkay Özcan",
    "Taylan Antalyalı",
    "Halil Dervişoğlu",
    "Abdülkadir Ömür",
    "Yusuf Sarı",
    "Oğuzhan Özyakup",
    "Ali Kaya",
    "Kemal Kılıç"
   ],
   "cities": [
    {
     "name": "İstanbul",
     "pop": 15800
    },
    {
     "name": "Ankara",
     "pop": 5700
    },
    {
     "name": "İzmir",
     "pop": 4400
    },
    {
     "name": "Bursa",
     "pop": 3100
    },
    {
     "name": "Antalya",
     "pop": 2600
    },
    {
     "name": "Konya",
     "pop": 2300
    },
    {
     "name": "Adana",
     "pop": 2250
    },
    {
     "name": "Şanlıurfa",
     "pop": 2150
    },
    {
     "name": "Gaziantep",
     "pop": 2130
    },
    {
     "name": "Kocaeli",
     "pop": 2030
    },
    {
     "name": "Mersin",
     "pop": 1900
    },
    {
     "name": "Diyarbakır",
     "pop": 1790
    },
    {
     "name": "Hatay",
     "pop": 1670
    },
    {
     "name": "Manisa",
     "pop": 1460
    },
    {
     "name": "Kayseri",
     "pop": 1430
    },
    {
     "name": "Samsun",
     "pop": 1360
    },
    {
     "name": "Balıkesir",
     "pop": 1250
    },
    {
     "name": "Kahramanmaraş",
     "pop": 1170
    },
    {
     "name": "Van",
     "pop": 1140
    },
    {
     "name": "Aydın",
     "pop": 1130
    },
    {
     "name": "Tekirdağ",
     "pop": 1110
    },
    {
     "name": "Sakarya",
     "pop": 1060
    },
    {
     "name": "Denizli",
     "pop": 1050
    },
    {
     "name": "Muğla",
     "pop": 1030
    },
    {
     "name": "Eskişehir",
     "pop": 900
    },
    {
     "name": "Mardin",
     "pop": 870
    },
    {
     "name": "Trabzon",
     "pop": 810
    },
    {
     "name": "Malatya",
     "pop": 800
    },
    {
     "name": "Ordu",
     "pop": 760
    },
    {
     "name": "Erzurum",
     "pop": 750
    },
    {
     "name": "Afyonkarahisar",
     "pop": 740
    },
    {
     "name": "Sivas",
     "pop": 635
    },
    {
     "name": "Adıyaman",
     "pop": 630
    },
    {
     "name": "Batman",
     "pop": 630
    },
    {
     "name": "Tokat",
     "pop": 600
    },
    {
     "name": "Zonguldak",
     "pop": 590
    },
    {
     "name": "Elazığ",
     "pop": 590
    },
    {
     "name": "Kütahya",
     "pop": 580
    },
    {
     "name": "Çanakkale",
     "pop": 560
    },
    {
     "name": "Osmaniye",
     "pop": 550
    },
    {
     "name": "Çorum",
     "pop": 530
    },
    {
     "name": "Giresun",
     "pop": 450
    },
    {
     "name": "Isparta",
     "pop": 445
    },
    {
     "name": "Aksaray",
     "pop": 430
    },
    {
     "name": "Yozgat",
     "pop": 420
    },
    {
     "name": "Edirne",
     "pop": 415
    },
    {
     "name": "Düzce",
     "pop": 400
    },
    {
     "name": "Kastamonu",
     "pop": 380
    },
    {
     "name": "Uşak",
     "pop": 375
    },
    {
     "name": "Kırklareli",
     "pop": 370
    },
    {
     "name": "Niğde",
     "pop": 365
    },
    {
     "name": "Rize",
     "pop": 345
    },
    {
     "name": "Amasya",
     "pop": 340
    },
    {
     "name": "Bolu",
     "pop": 320
    },
    {
     "name": "Nevşehir",
     "pop": 310
    },
    {
     "name": "Yalova",
     "pop": 300
    },
    {
     "name": "Burdur",
     "pop": 275
    },
    {
     "name": "Karaman",
     "pop": 260
    },
    {
     "name": "Karabük",
     "pop": 250
    },
    {
     "name": "Kırşehir",
     "pop": 245
    },
    {
     "name": "Bilecik",
     "pop": 230
    },
    {
     "name": "Sinop",
     "pop": 220
    },
    {
     "name": "Artvin",
     "pop": 170
    }
   ],
   "clubPatterns": [
    "{city} {word} SK",
    "{city} {word} FK",
    "{city} {word}",
    "{city} {word} SK",
    "{word} {city}"
   ],
   "clubWords": [
    "Yıldırım",
    "Atılgan",
    "Poyraz",
    "Ateş",
    "Şimşek",
    "Kale",
    "Doruk",
    "Meşale",
    "Yelken",
    "Çınar",
    "Ufuk",
    "Kervan",
    "Rüzgâr",
    "Pusula",
    "Zirve",
    "Yiğitler",
    "Sancak",
    "Akın",
    "Bayrak",
    "Dalga",
    "Gözcü",
    "Hisar",
    "Irmak",
    "Köprü",
    "Lodos",
    "Mercan",
    "Nehir",
    "Pınar",
    "Sahil",
    "Tayfun",
    "Vadi",
    "Yakamoz",
    "Barış",
    "Umut",
    "Şahinler",
    "Doğanlar",
    "Kaplan",
    "Yunus",
    "Martı",
    "Turna",
    "Ceylan",
    "Alp",
    "Boran",
    "Tan",
    "Çağlayan",
    "Yaman",
    "Erdem",
    "Öncü",
    "Atak",
    "Hamle",
    "Kıvılcım",
    "Yalçın",
    "Ozan",
    "Çelebi",
    "Seyyah",
    "Körfez",
    "Burç",
    "Sur",
    "Ocak",
    "Harman",
    "Bağ",
    "Bahar",
    "Tuğra",
    "Mızrak",
    "Kalkan",
    "Okçular",
    "Süvari",
    "Denizci",
    "Dağcı",
    "Bozkır",
    "Ova",
    "Yayla",
    "Tepe",
    "Kıyı",
    "Ada",
    "Liman"
   ],
   "blockedClubs": [
    "Galatasaray",
    "Fenerbahçe",
    "Beşiktaş",
    "Trabzonspor",
    "Bursaspor",
    "Konyaspor",
    "Antalyaspor",
    "Kayserispor",
    "Sivasspor",
    "Gaziantep FK",
    "Gaziantepspor",
    "Adana Demirspor",
    "Adanaspor",
    "Eskişehirspor",
    "Göztepe",
    "Altay",
    "Samsunspor",
    "Çaykur Rizespor",
    "Rizespor",
    "Kasımpaşa",
    "İstanbul Başakşehir",
    "Başakşehir",
    "Alanyaspor",
    "Hatayspor",
    "Ankaragücü",
    "Gençlerbirliği",
    "Kocaelispor",
    "Sakaryaspor",
    "Denizlispor",
    "Malatyaspor",
    "Yeni Malatyaspor",
    "Giresunspor",
    "Boluspor",
    "Erzurumspor",
    "Manisaspor",
    "Manisa FK",
    "Mersin İdman Yurdu",
    "Balıkesirspor",
    "Bandırmaspor",
    "Ümraniyespor",
    "Pendikspor",
    "Fatih Karagümrük",
    "İstanbulspor",
    "Tuzlaspor",
    "Altınordu",
    "Menemenspor",
    "Keçiörengücü",
    "Çorum FK",
    "Çorumspor",
    "Şanlıurfaspor",
    "Diyarbakırspor",
    "Amed SK",
    "Elazığspor",
    "Karşıyaka",
    "Bucaspor",
    "Orduspor",
    "Zonguldakspor",
    "Kahramanmaraşspor",
    "Batman Petrolspor",
    "Vanspor",
    "Tokatspor",
    "Isparta 32 Spor",
    "Afyonspor",
    "Uşakspor",
    "Düzcespor",
    "Kastamonuspor",
    "Ankara Demirspor",
    "Kayseri Erciyesspor",
    "Akhisarspor",
    "Akhisar Belediyespor",
    "Eyüpspor",
    "Sarıyer",
    "Bodrumspor",
    "Bodrum FK",
    "Iğdır FK",
    "Esenler Erokspor",
    "Sarıyer SK",
    "Vefa",
    "Beykoz",
    "Zeytinburnuspor",
    "Kartalspor",
    "Karabükspor",
    "Kardemir Karabükspor",
    "Mardinspor",
    "Siirtspor",
    "Aydınspor",
    "Muğlaspor",
    "Edirnespor",
    "Tekirdağspor",
    "Çanakkale Dardanelspor",
    "Dardanelspor",
    "Yalovaspor",
    "Yozgatspor",
    "Niğde Anadolu FK",
    "Nevşehirspor",
    "Kırşehirspor",
    "Aksarayspor",
    "Karaman FK",
    "Sinopspor",
    "Artvin Hopaspor",
    "Bilecikspor",
    "Burdurspor",
    "Amasyaspor",
    "Kırklarelispor",
    "Osmaniyespor",
    "Adıyamanspor",
    "Kütahyaspor",
    "Sivas Belediyespor",
    "Ofspor",
    "Petrol Ofisi",
    "Hacettepe",
    "Ankaraspor",
    "Osmanlıspor",
    "Bugsaşspor",
    "MKE Ankaragücü"
   ],
   "colors": [
    [
     "#c62828",
     "#ffffff"
    ],
    [
     "#1565c0",
     "#ffffff"
    ],
    [
     "#f9a825",
     "#1a237e"
    ],
    [
     "#2e7d32",
     "#ffffff"
    ],
    [
     "#111111",
     "#f5f5f5"
    ],
    [
     "#6a1b9a",
     "#ffffff"
    ],
    [
     "#ef6c00",
     "#111111"
    ],
    [
     "#00838f",
     "#ffffff"
    ],
    [
     "#ad1457",
     "#ffffff"
    ],
    [
     "#283593",
     "#fdd835"
    ],
    [
     "#4e342e",
     "#ffe0b2"
    ],
    [
     "#00695c",
     "#fdd835"
    ],
    [
     "#b71c1c",
     "#111111"
    ],
    [
     "#0d47a1",
     "#e53935"
    ],
    [
     "#1b5e20",
     "#fbc02d"
    ],
    [
     "#37474f",
     "#ffffff"
    ],
    [
     "#d84315",
     "#ffffff"
    ],
    [
     "#4527a0",
     "#ffb300"
    ],
    [
     "#558b2f",
     "#111111"
    ],
    [
     "#0277bd",
     "#ffeb3b"
    ],
    [
     "#880e4f",
     "#90caf9"
    ],
    [
     "#f57f17",
     "#2e7d32"
    ],
    [
     "#263238",
     "#ef5350"
    ],
    [
     "#5d4037",
     "#ffffff"
    ],
    [
     "#1e88e5",
     "#111111"
    ],
    [
     "#e53935",
     "#fdd835"
    ],
    [
     "#00796b",
     "#ffffff"
    ],
    [
     "#7b1fa2",
     "#fdd835"
    ],
    [
     "#3949ab",
     "#ffffff"
    ],
    [
     "#c0ca33",
     "#1b5e20"
    ]
   ],
   "leagues": [
    {
     "name": "Türkiye Birinci Ligi",
     "short": "1. Lig",
     "clubs": 18,
     "promoted": 0,
     "relegated": 3,
     "weekday": 5,
     "repTop": 7600,
     "repBottom": 4700,
     "teams": [
      {
       "name": "Galatasaroy",
       "short": "Galatasaroy",
       "city": "İstanbul",
       "colors": [
        "#a90432",
        "#fdb912"
       ],
       "players": [
        {
         "first": "Viktor",
         "last": "Osimhan",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 1998,
         "ovr": 88,
         "pot": 88
        },
        {
         "first": "Maura",
         "last": "Icardy",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 1993,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Leroi",
         "last": "Sanne",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 1996,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Barış Alper",
         "last": "Yılmez",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 2000,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Lukas",
         "last": "Torreyra",
         "pos": "M",
         "nat": "URU",
         "p": "DM",
         "born": 1996,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "İlkay",
         "last": "Gündoğen",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1990,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Gabriel",
         "last": "Sarra",
         "pos": "M",
         "nat": "BRA",
         "p": "MC",
         "born": 1999,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Uğurcan",
         "last": "Çakar",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Davinson",
         "last": "Sanchas",
         "pos": "D",
         "nat": "COL",
         "p": "DC",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Abdülkerim",
         "last": "Bardakçe",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Mario",
         "last": "Lemino",
         "pos": "M",
         "nat": "GAB",
         "p": "DM",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Wilfried",
         "last": "Singa",
         "pos": "D",
         "nat": "CIV",
         "p": "DC",
         "born": 2000,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Yunus",
         "last": "Akgan",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 2000,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Roland",
         "last": "Sallay",
         "pos": "D",
         "nat": "HUN",
         "p": "DR",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Ismail",
         "last": "Jakops",
         "pos": "D",
         "nat": "SEN",
         "p": "DL",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Eren",
         "last": "Elmalu",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 2000,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Kaan",
         "last": "Ayhen",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Günay",
         "last": "Güvanç",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Batuhan",
         "last": "Şan",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1999,
         "ovr": 64,
         "pot": 66
        },
        {
         "first": "Arda",
         "last": "Ünyey",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2007,
         "ovr": 64,
         "pot": 78
        },
        {
         "first": "Kazımcan",
         "last": "Karatoş",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 2003,
         "ovr": 68,
         "pot": 74
        },
        {
         "first": "Sacha",
         "last": "Boye",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Renato",
         "last": "Nhago",
         "pos": "M",
         "nat": "GNB",
         "p": "MC",
         "born": 2007,
         "ovr": 66,
         "pot": 80
        },
        {
         "first": "Yaser",
         "last": "Asprila",
         "pos": "F",
         "nat": "COL",
         "p": "AMR",
         "born": 2003,
         "ovr": 74,
         "pot": 80
        }
       ]
      },
      {
       "name": "Fenerbahça",
       "short": "Fenerbahça",
       "city": "İstanbul",
       "colors": [
        "#fff200",
        "#00235d"
       ],
       "players": [
        {
         "first": "Edersan",
         "last": "Moraas",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 1993,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Marko",
         "last": "Asensyo",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Milan",
         "last": "Skrinyar",
         "pos": "D",
         "nat": "SVK",
         "p": "DC",
         "born": 1995,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Anderson",
         "last": "Taliska",
         "pos": "F",
         "nat": "BRA",
         "p": "AMC",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Kerem",
         "last": "Akturkoğla",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Mateo",
         "last": "Guenduzi",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1999,
         "ovr": 80,
         "pot": 81
        },
        {
         "first": "Yusef",
         "last": "En-Nasyri",
         "pos": "F",
         "nat": "MAR",
         "p": "ST",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Nelson",
         "last": "Semado",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Edson",
         "last": "Alvaraz",
         "pos": "M",
         "nat": "MEX",
         "p": "DM",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Fredo",
         "last": "Santas",
         "pos": "M",
         "nat": "BRA",
         "p": "MC",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "İsmail",
         "last": "Yüksak",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1999,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Jayden",
         "last": "Osterwalde",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2001,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Dorgeles",
         "last": "Nena",
         "pos": "F",
         "nat": "MLI",
         "p": "AMR",
         "born": 2002,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Archie",
         "last": "Brawn",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Çağlar",
         "last": "Söyünce",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Mert",
         "last": "Müldar",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Oğuz",
         "last": "Aydan",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 2000,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Tarık",
         "last": "Çeten",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Levent",
         "last": "Mercen",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Yiğit Efe",
         "last": "Demer",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2004,
         "ovr": 66,
         "pot": 74
        },
        {
         "first": "N'Golo",
         "last": "Kanto",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1991,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "İrfan Can",
         "last": "Eğribayet",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        }
       ]
      },
      {
       "name": "Trabzanspor",
       "short": "Trabzanspor",
       "city": "Trabzon",
       "colors": [
        "#7b1e3c",
        "#5cb8e6"
       ],
       "players": [
        {
         "first": "Paul",
         "last": "Onuacho",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 1994,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Andre",
         "last": "Onena",
         "pos": "G",
         "nat": "CMR",
         "p": "GK",
         "born": 1996,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Felipe",
         "last": "Augosto",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2004,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Oleksandr",
         "last": "Zubkav",
         "pos": "F",
         "nat": "UKR",
         "p": "AMR",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Ernest",
         "last": "Muça",
         "pos": "F",
         "nat": "ALB",
         "p": "AMC",
         "born": 2001,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Christ",
         "last": "Oulay",
         "pos": "M",
         "nat": "CIV",
         "p": "MC",
         "born": 2006,
         "ovr": 73,
         "pot": 83
        },
        {
         "first": "Stefan",
         "last": "Savik",
         "pos": "D",
         "nat": "MNE",
         "p": "DC",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Tim",
         "last": "Folcarelly",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1999,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Arseniy",
         "last": "Batagav",
         "pos": "D",
         "nat": "UKR",
         "p": "DC",
         "born": 2002,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Vagner",
         "last": "Pinna",
         "pos": "D",
         "nat": "CPV",
         "p": "DR",
         "born": 2002,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Mustafa",
         "last": "Eskihelleç",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Kazim",
         "last": "Olaigba",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 2002,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Benjamin",
         "last": "Buchuari",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 2001,
         "ovr": 71,
         "pot": 75
        },
        {
         "first": "Edin",
         "last": "Visço",
         "pos": "F",
         "nat": "BIH",
         "p": "AMR",
         "born": 1990,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Ozan",
         "last": "Tufen",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Antony",
         "last": "Nwakame",
         "pos": "F",
         "nat": "NGA",
         "p": "AML",
         "born": 1989,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Serdar",
         "last": "Saatçe",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2003,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Onuralp",
         "last": "Çevikken",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2006,
         "ovr": 62,
         "pot": 74
        },
        {
         "first": "Okay",
         "last": "Yokuşla",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Danylo",
         "last": "Sikon",
         "pos": "F",
         "nat": "UKR",
         "p": "ST",
         "born": 2001,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Arif",
         "last": "Boşlak",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Chibuike",
         "last": "Nwaywu",
         "pos": "D",
         "nat": "NGA",
         "p": "DC",
         "born": 2003,
         "ovr": 71,
         "pot": 76
        }
       ]
      },
      {
       "name": "Beşiktaç",
       "short": "Beşiktaç",
       "city": "İstanbul",
       "colors": [
        "#000000",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Orkun",
         "last": "Kökçe",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 2000,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Tammy",
         "last": "Abrahem",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Raffa",
         "last": "Silve",
         "pos": "F",
         "nat": "POR",
         "p": "AMC",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Wilfred",
         "last": "Ndidy",
         "pos": "M",
         "nat": "NGA",
         "p": "DM",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Cengiz",
         "last": "Ündar",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "El Bilal",
         "last": "Tourey",
         "pos": "F",
         "nat": "MLI",
         "p": "ST",
         "born": 2001,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Ersin",
         "last": "Destenoğlu",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2001,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Emirhan",
         "last": "Topçe",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2000,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Vaclav",
         "last": "Cernu",
         "pos": "F",
         "nat": "CZE",
         "p": "AMR",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Gabriel",
         "last": "Paulisto",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1990,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Feliks",
         "last": "Uduokai",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jota",
         "last": "Silvo",
         "pos": "F",
         "nat": "POR",
         "p": "AML",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Milot",
         "last": "Rashika",
         "pos": "F",
         "nat": "KOS",
         "p": "AML",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Rıdvan",
         "last": "Yılmez",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 2001,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Gökhan",
         "last": "Sazdağa",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Salih",
         "last": "Uçen",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Taylan",
         "last": "Bulat",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 2006,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Mert",
         "last": "Günak",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1989,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Tiago",
         "last": "Djalu",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 2000,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Emmanuel",
         "last": "Agbado",
         "pos": "D",
         "nat": "CIV",
         "p": "DC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Kartal Kayra",
         "last": "Yılmaç",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Mustafa",
         "last": "Hekimoğla",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2007,
         "ovr": 62,
         "pot": 76
        },
        {
         "first": "Hyeon-gyu",
         "last": "Ohn",
         "pos": "F",
         "nat": "KOR",
         "p": "ST",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        }
       ]
      },
      {
       "name": "Göztepa",
       "short": "Göztepa",
       "city": "İzmir",
       "colors": [
        "#ffd100",
        "#d2232a"
       ],
       "players": [
        {
         "first": "Mateusz",
         "last": "Liss",
         "pos": "G",
         "nat": "POL",
         "p": "GK",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Juan",
         "last": "Santas",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Jandersan",
         "last": "Souza",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Raldney",
         "last": "Norberta",
         "pos": "M",
         "nat": "BRA",
         "p": "MC",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Antony",
         "last": "Denis",
         "pos": "M",
         "nat": "NGA",
         "p": "DM",
         "born": 2004,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Helitan",
         "last": "Jorge",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Novatus",
         "last": "Miroşi",
         "pos": "M",
         "nat": "TAN",
         "p": "DM",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Malkom",
         "last": "Bokela",
         "pos": "D",
         "nat": "CMR",
         "p": "DC",
         "born": 2000,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Taha",
         "last": "Altıkardaş",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2003,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Arda",
         "last": "Kurtulen",
         "pos": "D",
         "nat": "TUR",
         "p": "WBR",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Amin",
         "last": "Cherny",
         "pos": "D",
         "nat": "TUN",
         "p": "WBL",
         "born": 2001,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Junior",
         "last": "Olaiten",
         "pos": "F",
         "nat": "BEN",
         "p": "AMC",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Efkan",
         "last": "Bekiroğla",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Ahmed",
         "last": "Ildaz",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "İbrahim",
         "last": "Sabro",
         "pos": "F",
         "nat": "JOR",
         "p": "ST",
         "born": 2006,
         "ovr": 64,
         "pot": 76
        },
        {
         "first": "Ogün",
         "last": "Bayrek",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "İsmail",
         "last": "Köybaşu",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1989,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Ekrem",
         "last": "Kılıçarslen",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1997,
         "ovr": 62,
         "pot": 62
        },
        {
         "first": "Furkan",
         "last": "Bayar",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        }
       ]
      },
      {
       "name": "Başakşahir",
       "short": "Başakşahir",
       "city": "İstanbul",
       "colors": [
        "#f26522",
        "#1b2a57"
       ],
       "players": [
        {
         "first": "Eldor",
         "last": "Shomuradov",
         "pos": "F",
         "nat": "UZB",
         "p": "ST",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Abbosbek",
         "last": "Fayzulaev",
         "pos": "F",
         "nat": "UZB",
         "p": "AMC",
         "born": 2003,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Muhammed",
         "last": "Şengezar",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Amin",
         "last": "Haritt",
         "pos": "F",
         "nat": "MAR",
         "p": "AMC",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Davie",
         "last": "Selka",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Nuno",
         "last": "da Kosta",
         "pos": "F",
         "nat": "CPV",
         "p": "ST",
         "born": 1991,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Berat",
         "last": "Özdamir",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Olivier",
         "last": "Kemmen",
         "pos": "M",
         "nat": "CMR",
         "p": "MC",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Leo",
         "last": "Duarta",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jerome",
         "last": "Opoko",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Ömer",
         "last": "Şahinar",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1992,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Yusuf",
         "last": "Saru",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Ivan",
         "last": "Brnik",
         "pos": "F",
         "nat": "CRO",
         "p": "AML",
         "born": 2001,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Miguel",
         "last": "Crespa",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Hamza",
         "last": "Gürelar",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2006,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Onur",
         "last": "Bulot",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Kristofer",
         "last": "Opery",
         "pos": "D",
         "nat": "CIV",
         "p": "DL",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Ousseynu",
         "last": "Baa",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Doğan",
         "last": "Alemdor",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2002,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Volkan",
         "last": "Babacen",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1988,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Festy",
         "last": "Ebosela",
         "pos": "D",
         "nat": "IRL",
         "p": "DR",
         "born": 2002,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Jakub",
         "last": "Kaluzinsky",
         "pos": "M",
         "nat": "POL",
         "p": "MC",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Bertuğ",
         "last": "Yıldıran",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Deniz",
         "last": "Türaç",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Umut",
         "last": "Güneç",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 2000,
         "ovr": 70,
         "pot": 73
        }
       ]
      },
      {
       "name": "Samsonspor",
       "short": "Samsonspor",
       "city": "Samsun",
       "colors": [
        "#d2232a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Marius",
         "last": "Muandilmaji",
         "pos": "F",
         "nat": "CHA",
         "p": "ST",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Karlo",
         "last": "Holsa",
         "pos": "F",
         "nat": "DEN",
         "p": "AMC",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Antony",
         "last": "Musabe",
         "pos": "F",
         "nat": "NED",
         "p": "AMR",
         "born": 2000,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Okan",
         "last": "Koçak",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Olivier",
         "last": "Ntchem",
         "pos": "M",
         "nat": "CMR",
         "p": "MC",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Antoine",
         "last": "Makumbu",
         "pos": "M",
         "nat": "CGO",
         "p": "DM",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Rik",
         "last": "van Drongalen",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Lubomir",
         "last": "Satko",
         "pos": "D",
         "nat": "SVK",
         "p": "DC",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Zeki",
         "last": "Yavra",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1991,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Emre",
         "last": "Kılanç",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Tangy",
         "last": "Kulibaly",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2001,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Logi",
         "last": "Tomassen",
         "pos": "D",
         "nat": "ISL",
         "p": "DL",
         "born": 2000,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Celil",
         "last": "Yüksal",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Şerif",
         "last": "Ndiaya",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jo",
         "last": "Mendas",
         "pos": "D",
         "nat": "SWE",
         "p": "DR",
         "born": 2002,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Afonso",
         "last": "Sosa",
         "pos": "F",
         "nat": "POR",
         "p": "AMC",
         "born": 2000,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Soner",
         "last": "Aydoğda",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1991,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Albert",
         "last": "Posiadalo",
         "pos": "G",
         "nat": "POL",
         "p": "GK",
         "born": 2003,
         "ovr": 64,
         "pot": 72
        },
        {
         "first": "Soner",
         "last": "Gönal",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Toni",
         "last": "Borevkovik",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Yunus Emre",
         "last": "Çifte",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2003,
         "ovr": 66,
         "pot": 72
        }
       ]
      },
      {
       "name": "Gaziantap FK",
       "short": "Gaziantap",
       "city": "Gaziantep",
       "colors": [
        "#d2232a",
        "#000000"
       ],
       "players": [
        {
         "first": "Alexandru",
         "last": "Maksim",
         "pos": "F",
         "nat": "ROU",
         "p": "AMC",
         "born": 1990,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Kacper",
         "last": "Kozlowsky",
         "pos": "M",
         "nat": "POL",
         "p": "MC",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Mohamed",
         "last": "Bayu",
         "pos": "F",
         "nat": "GUI",
         "p": "ST",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Deyan",
         "last": "Soresku",
         "pos": "F",
         "nat": "ROU",
         "p": "AMR",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Kristofer",
         "last": "Lungoy",
         "pos": "F",
         "nat": "SUI",
         "p": "AML",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Zafer",
         "last": "Görgan",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2000,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Kevin",
         "last": "Rodrigez",
         "pos": "D",
         "nat": "POR",
         "p": "DL",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Myenti",
         "last": "Abenna",
         "pos": "D",
         "nat": "SUR",
         "p": "DC",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Badu",
         "last": "Ndiay",
         "pos": "M",
         "nat": "SEN",
         "p": "MC",
         "born": 1990,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Drisa",
         "last": "Kamara",
         "pos": "M",
         "nat": "CIV",
         "p": "MC",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Arda",
         "last": "Kızıldeğ",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Juninyo",
         "last": "Bakuna",
         "pos": "M",
         "nat": "CUW",
         "p": "MC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Ogün",
         "last": "Özçiçak",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Melih",
         "last": "Kabasakel",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Tayyip",
         "last": "Sanuz",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Nazım",
         "last": "Sangara",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Yusuf",
         "last": "Kabadaya",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 2004,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Burak",
         "last": "Bozen",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2000,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Luis",
         "last": "Peres",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        }
       ]
      },
      {
       "name": "Kocaalispor",
       "short": "Kocaalispor",
       "city": "Kocaeli",
       "colors": [
        "#00843d",
        "#000000"
       ],
       "players": [
        {
         "first": "Bruno",
         "last": "Petkovik",
         "pos": "F",
         "nat": "CRO",
         "p": "ST",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Aleksandar",
         "last": "Yovanovic",
         "pos": "G",
         "nat": "SRB",
         "p": "GK",
         "born": 1992,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Karol",
         "last": "Linety",
         "pos": "M",
         "nat": "POL",
         "p": "MC",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Hrvoje",
         "last": "Smolçic",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 2000,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Dan",
         "last": "Agyey",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Mateusz",
         "last": "Vieteska",
         "pos": "D",
         "nat": "POL",
         "p": "DC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Manuel",
         "last": "Shou",
         "pos": "M",
         "nat": "ANG",
         "p": "DM",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Josef",
         "last": "Nongo",
         "pos": "M",
         "nat": "BEL",
         "p": "MC",
         "born": 2005,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Tayfur",
         "last": "Bingal",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Darko",
         "last": "Churlinav",
         "pos": "F",
         "nat": "MKD",
         "p": "AML",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Anferne",
         "last": "Dijkstel",
         "pos": "D",
         "nat": "SUR",
         "p": "DR",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Masadio",
         "last": "Haydara",
         "pos": "D",
         "nat": "MLI",
         "p": "DL",
         "born": 1992,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Ahmet",
         "last": "Oğuş",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Habib",
         "last": "Keyta",
         "pos": "M",
         "nat": "MLI",
         "p": "MC",
         "born": 2002,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Serdar",
         "last": "Dursan",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Can",
         "last": "Kelez",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Botond",
         "last": "Balog",
         "pos": "D",
         "nat": "HUN",
         "p": "DC",
         "born": 2002,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Gökhan",
         "last": "Değirmenca",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1989,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Rigoberto",
         "last": "Rivaz",
         "pos": "F",
         "nat": "HON",
         "p": "AMR",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Samet",
         "last": "Yalçun",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Alanyespor",
       "short": "Alanyespor",
       "city": "Antalya",
       "colors": [
        "#f58220",
        "#00843d"
       ],
       "players": [
        {
         "first": "Yanis",
         "last": "Hagy",
         "pos": "F",
         "nat": "ROU",
         "p": "AMC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Ui-jo",
         "last": "Hwong",
         "pos": "F",
         "nat": "KOR",
         "p": "ST",
         "born": 1992,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Gayus",
         "last": "Makuta",
         "pos": "M",
         "nat": "CGO",
         "p": "MC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Ertuğrul",
         "last": "Taşkıren",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1989,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Fidan",
         "last": "Ality",
         "pos": "D",
         "nat": "KOS",
         "p": "DC",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Nuno",
         "last": "Limo",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 2001,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Ümit",
         "last": "Akdeğ",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2003,
         "ovr": 70,
         "pot": 76
        },
        {
         "first": "Florent",
         "last": "Hadergonaj",
         "pos": "D",
         "nat": "KOS",
         "p": "DR",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Nikolas",
         "last": "Janvie",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Efecan",
         "last": "Karace",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1989,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Steve",
         "last": "Munie",
         "pos": "F",
         "nat": "BEN",
         "p": "ST",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Mario",
         "last": "Maestra",
         "pos": "M",
         "nat": "ANG",
         "p": "DM",
         "born": 2003,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "İbrahim",
         "last": "Kayo",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 2001,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Güven",
         "last": "Yalçen",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Yusuf",
         "last": "Özdemer",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 2001,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Elia",
         "last": "Meşak",
         "pos": "F",
         "nat": "COD",
         "p": "AML",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "İzzet",
         "last": "Çelek",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 2004,
         "ovr": 66,
         "pot": 74
        },
        {
         "first": "Paulo",
         "last": "Victar",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 1987,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Bruno",
         "last": "Vianna",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Uchenna",
         "last": "Ogunda",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 2006,
         "ovr": 66,
         "pot": 77
        }
       ]
      },
      {
       "name": "Gençlerbirliğe",
       "short": "G.Birliğe",
       "city": "Ankara",
       "colors": [
        "#d2232a",
        "#000000"
       ],
       "players": [
        {
         "first": "Sekou",
         "last": "Koyta",
         "pos": "F",
         "nat": "MLI",
         "p": "ST",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "M'Baye",
         "last": "Niange",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Henry",
         "last": "Onyekuro",
         "pos": "F",
         "nat": "NGA",
         "p": "AML",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Ricardo",
         "last": "Velyo",
         "pos": "G",
         "nat": "POR",
         "p": "GK",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Franco",
         "last": "Tongia",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Tom",
         "last": "Dele-Bashiro",
         "pos": "M",
         "nat": "NGA",
         "p": "MC",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Oğulcan",
         "last": "Ülgan",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Dimitris",
         "last": "Gutas",
         "pos": "D",
         "nat": "GRE",
         "p": "DC",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Talisson",
         "last": "Kelvan",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Jan",
         "last": "Zuzak",
         "pos": "D",
         "nat": "SVN",
         "p": "DC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Pedro",
         "last": "Pereyra",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Göktan",
         "last": "Gürpaz",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 2003,
         "ovr": 68,
         "pot": 74
        },
        {
         "first": "Metehan",
         "last": "Mimaroğla",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Dal",
         "last": "Varesanovik",
         "pos": "M",
         "nat": "BIH",
         "p": "MC",
         "born": 2001,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Kevin",
         "last": "Csobot",
         "pos": "F",
         "nat": "HUN",
         "p": "AMR",
         "born": 2000,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Samed",
         "last": "Onar",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 2002,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Abdurrahim",
         "last": "Dursen",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Gökhan",
         "last": "Akken",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Matej",
         "last": "Hanusek",
         "pos": "D",
         "nat": "CZE",
         "p": "DL",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Erhan",
         "last": "Erentörk",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1995,
         "ovr": 63,
         "pot": 63
        },
        {
         "first": "Moussa",
         "last": "Kyabu",
         "pos": "M",
         "nat": "MLI",
         "p": "DM",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "Konyespor",
       "short": "Konyespor",
       "city": "Konya",
       "colors": [
        "#00843d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Enis",
         "last": "Bardhy",
         "pos": "F",
         "nat": "MKD",
         "p": "AMC",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Umut",
         "last": "Nayar",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jakson",
         "last": "Muleke",
         "pos": "F",
         "nat": "COD",
         "p": "ST",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Deniz",
         "last": "Ertaz",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2005,
         "ovr": 68,
         "pot": 77
        },
        {
         "first": "Richedly",
         "last": "Bazuer",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Pedro",
         "last": "Pedrinyo",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 1992,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Marko",
         "last": "Yevtovic",
         "pos": "M",
         "nat": "SRB",
         "p": "DM",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Guilherme",
         "last": "Sitiya",
         "pos": "D",
         "nat": "BRA",
         "p": "DL",
         "born": 1991,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Adil",
         "last": "Demirbeğ",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Josip",
         "last": "Kalusic",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Yoan",
         "last": "Andzuana",
         "pos": "D",
         "nat": "CGO",
         "p": "DR",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Uğurcan",
         "last": "Yazgıla",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Morten",
         "last": "Byorlo",
         "pos": "M",
         "nat": "NOR",
         "p": "MC",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Melih",
         "last": "İbrahimoğlı",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Tunahan",
         "last": "Taşçu",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 2002,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Blaz",
         "last": "Kramar",
         "pos": "F",
         "nat": "SVN",
         "p": "ST",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Berkan",
         "last": "Kutla",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Bahadır",
         "last": "Güngörde",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Jin-ho",
         "last": "Jou",
         "pos": "M",
         "nat": "KOR",
         "p": "MC",
         "born": 2003,
         "ovr": 68,
         "pot": 74
        },
        {
         "first": "Marius",
         "last": "Stefanesku",
         "pos": "F",
         "nat": "ROU",
         "p": "AMR",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        }
       ]
      },
      {
       "name": "Çaykur Rizaspor",
       "short": "Rizaspor",
       "city": "Rize",
       "colors": [
        "#00843d",
        "#1e4fa3"
       ],
       "players": [
        {
         "first": "Ali",
         "last": "Sowa",
         "pos": "F",
         "nat": "GAM",
         "p": "ST",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Yahia",
         "last": "Fofano",
         "pos": "G",
         "nat": "CIV",
         "p": "GK",
         "born": 1999,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Qazim",
         "last": "Lacci",
         "pos": "M",
         "nat": "ALB",
         "p": "MC",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "İbrahim",
         "last": "Olawoyen",
         "pos": "F",
         "nat": "NGA",
         "p": "AMC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Vaclav",
         "last": "Yurecka",
         "pos": "F",
         "nat": "CZE",
         "p": "ST",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Samet",
         "last": "Akaydan",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Attila",
         "last": "Mocsy",
         "pos": "D",
         "nat": "HUN",
         "p": "DC",
         "born": 2000,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Casper",
         "last": "Hoyer",
         "pos": "D",
         "nat": "DEN",
         "p": "DL",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Altin",
         "last": "Zekiri",
         "pos": "F",
         "nat": "KOS",
         "p": "AML",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Yanis",
         "last": "Papanikolau",
         "pos": "M",
         "nat": "GRE",
         "p": "DM",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Taha",
         "last": "Şahen",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 2000,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Halil",
         "last": "Dervişoğla",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Loide",
         "last": "Augusta",
         "pos": "F",
         "nat": "ANG",
         "p": "AMR",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Muhamed",
         "last": "Bulyubasic",
         "pos": "M",
         "nat": "BIH",
         "p": "MC",
         "born": 2004,
         "ovr": 67,
         "pot": 74
        },
        {
         "first": "Taylan",
         "last": "Antalyalu",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Mithat",
         "last": "Palo",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 2000,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Emrecan",
         "last": "Bulud",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 2002,
         "ovr": 65,
         "pot": 70
        },
        {
         "first": "Erdem",
         "last": "Canpolad",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2001,
         "ovr": 64,
         "pot": 69
        },
        {
         "first": "Modibo",
         "last": "Sagnen",
         "pos": "D",
         "nat": "MLI",
         "p": "DC",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Valentin",
         "last": "Mihayla",
         "pos": "F",
         "nat": "ROU",
         "p": "AML",
         "born": 2000,
         "ovr": 71,
         "pot": 73
        }
       ]
      },
      {
       "name": "Kasımpaşe",
       "short": "Kasımpaşe",
       "city": "İstanbul",
       "colors": [
        "#1e3a8a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Haris",
         "last": "Hajradinovik",
         "pos": "F",
         "nat": "BIH",
         "p": "AMC",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Andreas",
         "last": "Janniotis",
         "pos": "G",
         "nat": "GRE",
         "p": "GK",
         "born": 1992,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "İrfan Can",
         "last": "Kahvecu",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Mortada",
         "last": "Ben Uanes",
         "pos": "D",
         "nat": "TUN",
         "p": "DL",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Nikolas",
         "last": "Opoka",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Klaudio",
         "last": "Wink",
         "pos": "D",
         "nat": "BRA",
         "p": "DR",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Karlos",
         "last": "Kafú",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Fuseni",
         "last": "Diabata",
         "pos": "F",
         "nat": "MLI",
         "p": "AMR",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Pape Habib",
         "last": "Gueya",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Adrian",
         "last": "Benediçak",
         "pos": "F",
         "nat": "POL",
         "p": "ST",
         "born": 2000,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Rodrigo",
         "last": "Bekao",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jon",
         "last": "Espinosa",
         "pos": "D",
         "nat": "ECU",
         "p": "DR",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Ali Yavuz",
         "last": "Kal",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 2001,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Atakan",
         "last": "Müjda",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1999,
         "ovr": 65,
         "pot": 67
        },
        {
         "first": "Cem",
         "last": "Üstündeğ",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 2001,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Kubilay",
         "last": "Kanatsızkuz",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1997,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Yusuf",
         "last": "Barasu",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2003,
         "ovr": 64,
         "pot": 70
        },
        {
         "first": "Ali Emre",
         "last": "Yanor",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1998,
         "ovr": 63,
         "pot": 63
        },
        {
         "first": "Attila",
         "last": "Szalay",
         "pos": "D",
         "nat": "HUN",
         "p": "DC",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Andri",
         "last": "Baldurssen",
         "pos": "M",
         "nat": "ISL",
         "p": "DM",
         "born": 2002,
         "ovr": 69,
         "pot": 73
        }
       ]
      },
      {
       "name": "Antalyespor",
       "short": "Antalyespor",
       "city": "Antalya",
       "colors": [
        "#d2232a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Nikola",
         "last": "Storn",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Sander",
         "last": "van de Strek",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Tomas",
         "last": "Cvancaro",
         "pos": "F",
         "nat": "CZE",
         "p": "ST",
         "born": 2000,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Julian",
         "last": "Kuesta",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1991,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Jesper",
         "last": "Ceesey",
         "pos": "M",
         "nat": "GAM",
         "p": "DM",
         "born": 2001,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Soner",
         "last": "Dikman",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Veysel",
         "last": "Saru",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1988,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Lautaro",
         "last": "Gianeti",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Georgi",
         "last": "Dzhikya",
         "pos": "D",
         "nat": "RUS",
         "p": "DC",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Bünyamin",
         "last": "Balca",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Kenet",
         "last": "Pal",
         "pos": "D",
         "nat": "SUR",
         "p": "DL",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Samuel",
         "last": "Balet",
         "pos": "F",
         "nat": "SUI",
         "p": "AMR",
         "born": 2001,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Abdülkadir",
         "last": "Ömer",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Ramzi",
         "last": "Safury",
         "pos": "M",
         "nat": "ISR",
         "p": "MC",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Hüseyin",
         "last": "Türkman",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Erdoğan",
         "last": "Yeşilyurd",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1993,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Doğukan",
         "last": "Sinek",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Abdullah",
         "last": "Yiğitar",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2000,
         "ovr": 65,
         "pot": 69
        },
        {
         "first": "Bahadır",
         "last": "Öztörk",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Dario",
         "last": "Sarik",
         "pos": "M",
         "nat": "BIH",
         "p": "MC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Yohan",
         "last": "Bolli",
         "pos": "F",
         "nat": "CIV",
         "p": "ST",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "Eyipspor",
       "short": "Eyipspor",
       "city": "İstanbul",
       "colors": [
        "#6d2c91",
        "#ffd100"
       ],
       "players": [
        {
         "first": "Mame",
         "last": "Thiem",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Kerem",
         "last": "Demirbey",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Markos",
         "last": "Felipa",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Umut",
         "last": "Bozak",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Emre",
         "last": "Akbabe",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 1992,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Denis",
         "last": "Dragos",
         "pos": "F",
         "nat": "ROU",
         "p": "AML",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Lukas",
         "last": "Klaro",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Robin",
         "last": "Yalçan",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Nihad",
         "last": "Mujakik",
         "pos": "D",
         "nat": "BIH",
         "p": "DC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Umut",
         "last": "Meraz",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Halil",
         "last": "Akbuner",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Taşkın",
         "last": "İltar",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Yalçın",
         "last": "Kayen",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Serdar",
         "last": "Gürlar",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1991,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Leny",
         "last": "Pintar",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Jankat",
         "last": "Yılmaç",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2004,
         "ovr": 64,
         "pot": 72
        },
        {
         "first": "Luiz",
         "last": "Calegary",
         "pos": "D",
         "nat": "BRA",
         "p": "DR",
         "born": 2002,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Mateusz",
         "last": "Legowsky",
         "pos": "M",
         "nat": "POL",
         "p": "MC",
         "born": 2003,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Prince",
         "last": "Ampam",
         "pos": "F",
         "nat": "GHA",
         "p": "AML",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        }
       ]
      },
      {
       "name": "Kayserispar",
       "short": "Kayserispar",
       "city": "Kayseri",
       "colors": [
        "#ffd100",
        "#d2232a"
       ],
       "players": [
        {
         "first": "Miguel",
         "last": "Kardoso",
         "pos": "F",
         "nat": "POR",
         "p": "AML",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Laszlo",
         "last": "Benesh",
         "pos": "M",
         "nat": "SVK",
         "p": "MC",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Bilal",
         "last": "Bayazıd",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1999,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Karlos",
         "last": "Manne",
         "pos": "F",
         "nat": "GNB",
         "p": "AMR",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Macid",
         "last": "Hoseini",
         "pos": "D",
         "nat": "IRN",
         "p": "DC",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "German",
         "last": "Onugha",
         "pos": "F",
         "nat": "RUS",
         "p": "ST",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Indrit",
         "last": "Tucci",
         "pos": "F",
         "nat": "ALB",
         "p": "ST",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Stefano",
         "last": "Densvil",
         "pos": "D",
         "nat": "SUR",
         "p": "DC",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Lionel",
         "last": "Karol",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Aron",
         "last": "Opuku",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Dorukhan",
         "last": "Tokaz",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Yaw",
         "last": "Akah",
         "pos": "M",
         "nat": "GHA",
         "p": "DM",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Joshua",
         "last": "Brenett",
         "pos": "D",
         "nat": "CUW",
         "p": "DR",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Furkan",
         "last": "Soyalb",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Ramazan",
         "last": "Civelak",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Nurettin",
         "last": "Korkmez",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 2002,
         "ovr": 64,
         "pot": 68
        },
        {
         "first": "Burak",
         "last": "Kapaçak",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Onurcan",
         "last": "Pire",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1994,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "Fatih Karagümrik",
       "short": "Karagümrik",
       "city": "İstanbul",
       "colors": [
        "#d2232a",
        "#000000"
       ],
       "players": [
        {
         "first": "Ivo",
         "last": "Grbik",
         "pos": "G",
         "nat": "CRO",
         "p": "GK",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "David Datro",
         "last": "Fofanna",
         "pos": "F",
         "nat": "CIV",
         "p": "ST",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Matias",
         "last": "Kranevitar",
         "pos": "M",
         "nat": "ARG",
         "p": "DM",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Sergio",
         "last": "Serginyo",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Daniel",
         "last": "Jonson",
         "pos": "M",
         "nat": "JAM",
         "p": "MC",
         "born": 1992,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Sam",
         "last": "Larsen",
         "pos": "F",
         "nat": "SWE",
         "p": "AML",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Berkay",
         "last": "Özcen",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Tiago",
         "last": "Çukar",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2002,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Marius",
         "last": "Dho",
         "pos": "M",
         "nat": "CIV",
         "p": "MC",
         "born": 2003,
         "ovr": 66,
         "pot": 71
        },
        {
         "first": "Rikardo",
         "last": "Esgayo",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Enzo",
         "last": "Rocco",
         "pos": "D",
         "nat": "CHI",
         "p": "DC",
         "born": 1992,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Jure",
         "last": "Balkovek",
         "pos": "D",
         "nat": "SVN",
         "p": "DL",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Atakan",
         "last": "Çankayo",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Anıl Yiğit",
         "last": "Çıner",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Joao",
         "last": "Kamacho",
         "pos": "F",
         "nat": "POR",
         "p": "AMR",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Barış",
         "last": "Kalayca",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 2005,
         "ovr": 64,
         "pot": 73
        },
        {
         "first": "Çağtay",
         "last": "Kurukalıb",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 2002,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Furkan",
         "last": "Bekleviz",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1998,
         "ovr": 63,
         "pot": 63
        },
        {
         "first": "Igor",
         "last": "Lichnovski",
         "pos": "D",
         "nat": "CHI",
         "p": "DC",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        }
       ]
      }
     ]
    },
    {
     "name": "Türkiye İkinci Ligi",
     "short": "2. Lig",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 4600,
     "repBottom": 3000,
     "teams": [
      {
       "name": "Erzurumspar FK",
       "short": "Erzurumspar",
       "city": "Erzurum",
       "colors": [
        "#1e4fa3",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Eren",
         "last": "Tozla",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1990,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Mustafa",
         "last": "Yumla",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1987,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Giovanni",
         "last": "Krociata",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Benhur",
         "last": "Kesar",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1997,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Guram",
         "last": "Giorbelidza",
         "pos": "D",
         "nat": "GEO",
         "p": "DL",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Matija",
         "last": "Orbanik",
         "pos": "G",
         "nat": "CRO",
         "p": "GK",
         "born": 2000,
         "ovr": 65,
         "pot": 68
        }
       ]
      },
      {
       "name": "Ammedspor",
       "short": "Ammedspor",
       "city": "Diyarbakır",
       "colors": [
        "#00843d",
        "#d2232a"
       ],
       "players": [
        {
         "first": "Mbaye",
         "last": "Diagna",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1991,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Erce",
         "last": "Kardeşlar",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Çekdar",
         "last": "Orhen",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Dia",
         "last": "Sabba",
         "pos": "F",
         "nat": "ISR",
         "p": "AMC",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Florent",
         "last": "Hasany",
         "pos": "F",
         "nat": "KOS",
         "p": "AMR",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Daniel",
         "last": "Morano",
         "pos": "F",
         "nat": "COL",
         "p": "ST",
         "born": 1995,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Esenler Erakspor",
       "short": "Erakspor",
       "city": "İstanbul",
       "colors": [
        "#ffd100",
        "#00843d"
       ],
       "players": [
        {
         "first": "Olanrewaju",
         "last": "Kayoda",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Gelor",
         "last": "Kango",
         "pos": "F",
         "nat": "GAB",
         "p": "AMC",
         "born": 1990,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Hamza",
         "last": "Catakovik",
         "pos": "F",
         "nat": "BIH",
         "p": "ST",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Recep",
         "last": "Niyas",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Ryan",
         "last": "Jakk",
         "pos": "M",
         "nat": "SCO",
         "p": "DM",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Mikail",
         "last": "Okyer",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1999,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "Çorom FK",
       "short": "Çorom",
       "city": "Çorum",
       "colors": [
        "#d2232a",
        "#000000"
       ],
       "players": [
        {
         "first": "İbrahim",
         "last": "Sehik",
         "pos": "G",
         "nat": "BIH",
         "p": "GK",
         "born": 1988,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Yusuf",
         "last": "Erdoğen",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Brayan",
         "last": "Samudyo",
         "pos": "F",
         "nat": "PAR",
         "p": "ST",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Josef",
         "last": "Attama",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Ferhat",
         "last": "Yazgen",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1992,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "Bodrom FK",
       "short": "Bodrom",
       "city": "Muğla",
       "colors": [
        "#00843d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Diogo",
         "last": "Souso",
         "pos": "G",
         "nat": "POR",
         "p": "GK",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Taulant",
         "last": "Sefery",
         "pos": "F",
         "nat": "ALB",
         "p": "AML",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Ali",
         "last": "Habeşoğla",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2002,
         "ovr": 63,
         "pot": 68
        },
        {
         "first": "Cenk",
         "last": "Şan",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 2000,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Ahmet",
         "last": "Aslen",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1994,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Pedro",
         "last": "Brazau",
         "pos": "F",
         "nat": "POR",
         "p": "AMR",
         "born": 2002,
         "ovr": 66,
         "pot": 71
        }
       ]
      },
      {
       "name": "Pandikspor",
       "short": "Pandikspor",
       "city": "İstanbul",
       "colors": [
        "#d2232a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Mesut",
         "last": "Özdamir",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 1998,
         "ovr": 62,
         "pot": 62
        },
        {
         "first": "Hakan",
         "last": "Yeşel",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 2002,
         "ovr": 62,
         "pot": 68
        }
       ]
      },
      {
       "name": "Sivaspar",
       "short": "Sivaspar",
       "city": "Sivas",
       "colors": [
        "#d2232a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Ali Şaşal",
         "last": "Vurel",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1990,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Uğur",
         "last": "Çiftça",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Murat",
         "last": "Paluly",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Keçiörengüce",
       "short": "Keçiörengüce",
       "city": "Ankara",
       "colors": [
        "#6d2c91",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Ali",
         "last": "Dera",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1992,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Emre",
         "last": "Satılmaş",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1996,
         "ovr": 62,
         "pot": 62
        }
       ]
      },
      {
       "name": "Bandırmespor",
       "short": "Bandırmespor",
       "city": "Balıkesir",
       "colors": [
        "#7b1e3c",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Duglas",
         "last": "Tanke",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 1993,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Mücahit",
         "last": "Albayrek",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1991,
         "ovr": 63,
         "pot": 63
        },
        {
         "first": "Rahmetullah",
         "last": "Berişbak",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 1999,
         "ovr": 64,
         "pot": 65
        }
       ]
      },
      {
       "name": "Iğdar FK",
       "short": "Iğdar",
       "city": "Iğdır",
       "colors": [
        "#00843d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Güray",
         "last": "Vurol",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1988,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Gianni",
         "last": "Bruna",
         "pos": "F",
         "nat": "BEL",
         "p": "ST",
         "born": 1991,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Ali Kaan",
         "last": "Günaren",
         "pos": "M",
         "nat": "TUR",
         "p": "MC",
         "born": 2000,
         "ovr": 63,
         "pot": 66
        },
        {
         "first": "Alim",
         "last": "Öztörk",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 1992,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Ahmet",
         "last": "Engan",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Manissa FK",
       "short": "Manissa",
       "city": "Manisa",
       "colors": [
        "#000000",
        "#ffffff"
       ],
       "players": []
      },
      {
       "name": "İstanbolspor",
       "short": "İstanbolspor",
       "city": "İstanbul",
       "colors": [
        "#ffd100",
        "#000000"
       ],
       "players": [
        {
         "first": "Florian",
         "last": "Loshay",
         "pos": "M",
         "nat": "KOS",
         "p": "MC",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Emir Kaan",
         "last": "Gültekan",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2000,
         "ovr": 64,
         "pot": 67
        },
        {
         "first": "Fatih",
         "last": "Tultek",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2001,
         "ovr": 63,
         "pot": 67
        },
        {
         "first": "Alp",
         "last": "Ardo",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1995,
         "ovr": 63,
         "pot": 63
        }
       ]
      },
      {
       "name": "Bolospor",
       "short": "Bolospor",
       "city": "Bolu",
       "colors": [
        "#d2232a",
        "#ffffff"
       ],
       "players": []
      },
      {
       "name": "Sakaryespor",
       "short": "Sakaryespor",
       "city": "Sakarya",
       "colors": [
        "#00843d",
        "#000000"
       ],
       "players": [
        {
         "first": "Caner",
         "last": "Erken",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1988,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Josip",
         "last": "Vukovik",
         "pos": "M",
         "nat": "CRO",
         "p": "DM",
         "born": 1992,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Serkan",
         "last": "Yavus",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1996,
         "ovr": 63,
         "pot": 63
        }
       ]
      },
      {
       "name": "Ümraniyaspor",
       "short": "Ümraniyaspor",
       "city": "İstanbul",
       "colors": [
        "#d2232a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Tomislav",
         "last": "Glumak",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1991,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Batuhan",
         "last": "Çelak",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2005,
         "ovr": 60,
         "pot": 70
        }
       ]
      },
      {
       "name": "Sarıyar",
       "short": "Sarıyar",
       "city": "İstanbul",
       "colors": [
        "#1e3a8a",
        "#ffffff"
       ],
       "players": []
      },
      {
       "name": "Hatayspar",
       "short": "Hatayspar",
       "city": "Hatay",
       "colors": [
        "#7b1e3c",
        "#ffffff"
       ],
       "players": []
      },
      {
       "name": "Adana Demirspar",
       "short": "A. Demirspar",
       "city": "Adana",
       "colors": [
        "#1e4fa3",
        "#5cb8e6"
       ],
       "players": []
      }
     ]
    }
   ],
   "wealth": 1,
   "foreignLimit": 14
  },
  {
   "code": "ENG",
   "name": "İngiltere",
   "firstNames": [
    "James",
    "John",
    "Robert",
    "Michael",
    "William",
    "David",
    "Richard",
    "Joseph",
    "Thomas",
    "Charles",
    "Daniel",
    "Matthew",
    "Anthony",
    "Mark",
    "Steven",
    "Andrew",
    "Paul",
    "Joshua",
    "Kenneth",
    "Kevin",
    "Brian",
    "George",
    "Edward",
    "Ronald",
    "Timothy",
    "Jason",
    "Jeffrey",
    "Ryan",
    "Jacob",
    "Gary",
    "Nicholas",
    "Eric",
    "Jonathan",
    "Stephen",
    "Larry",
    "Justin",
    "Scott",
    "Brandon",
    "Benjamin",
    "Samuel",
    "Gregory",
    "Alexander",
    "Patrick",
    "Jack",
    "Dennis",
    "Tyler",
    "Aaron",
    "Adam",
    "Henry",
    "Nathan",
    "Peter",
    "Zachary",
    "Kyle",
    "Oliver",
    "Harry",
    "Callum",
    "Liam",
    "Connor",
    "Lewis",
    "Luke",
    "Jamie",
    "Reece",
    "Declan",
    "Ellis",
    "Marcus",
    "Dominic",
    "Curtis",
    "Jordan",
    "Ashley",
    "Craig",
    "Darren",
    "Stuart",
    "Neil",
    "Simon",
    "Ian",
    "Graham",
    "Trevor",
    "Colin",
    "Martin",
    "Alan",
    "Leon",
    "Kieran",
    "Toby",
    "Max",
    "Archie",
    "Alfie",
    "Freddie",
    "Oscar",
    "Theo",
    "Finley"
   ],
   "lastNames": [
    "Smith",
    "Jones",
    "Taylor",
    "Brown",
    "Williams",
    "Wilson",
    "Johnson",
    "Davies",
    "Robinson",
    "Wright",
    "Thompson",
    "Evans",
    "Walker",
    "White",
    "Roberts",
    "Green",
    "Hall",
    "Wood",
    "Jackson",
    "Clarke",
    "Harris",
    "Clark",
    "Lewis",
    "Turner",
    "Hill",
    "Cooper",
    "Ward",
    "Morris",
    "Moore",
    "King",
    "Watson",
    "Baker",
    "Harrison",
    "Morgan",
    "Patel",
    "Young",
    "Allen",
    "Mitchell",
    "James",
    "Anderson",
    "Phillips",
    "Lee",
    "Bell",
    "Parker",
    "Davis",
    "Bennett",
    "Miller",
    "Cook",
    "Shaw",
    "Richardson",
    "Carter",
    "Collins",
    "Marshall",
    "Bailey",
    "Gray",
    "Cox",
    "Adams",
    "Wilkinson",
    "Foster",
    "Chapman",
    "Mason",
    "Russell",
    "Webb",
    "Rogers",
    "Gibson",
    "Mills",
    "Hunt",
    "Holmes",
    "Palmer",
    "Matthews",
    "Fisher",
    "Barnes",
    "Knight",
    "Lloyd",
    "Butler",
    "Barker",
    "Stevens",
    "Jenkins",
    "Dixon",
    "Fletcher",
    "Pearson",
    "Howard",
    "Hawkins",
    "Lawrence",
    "Burton",
    "Nicholls",
    "Ellis",
    "Harvey",
    "Hudson",
    "Reynolds",
    "Whitfield",
    "Ashworth",
    "Holloway",
    "Thornton",
    "Radcliffe",
    "Pemberton",
    "Hargreaves",
    "Atherton",
    "Bickerstaff",
    "Oakley"
   ],
   "blockedNames": [
    "Harry Kane",
    "David Beckham",
    "Steven Gerrard",
    "Paul Scholes",
    "Gary Lineker",
    "Alan Shearer",
    "Michael Owen",
    "Jordan Henderson",
    "Kyle Walker",
    "Jack Wilshere",
    "Luke Shaw",
    "Mason Mount",
    "Declan Rice",
    "Marcus Rashford",
    "Harry Maguire",
    "Michael Carrick",
    "Ashley Cole",
    "Gary Neville",
    "Bobby Moore",
    "George Best",
    "Ian Wright",
    "Paul Gascoigne",
    "Ashley Young",
    "Adam Johnson",
    "Scott Parker",
    "Aaron Lennon",
    "Lewis Cook",
    "Reece James",
    "Callum Wilson",
    "Lewis Dunk",
    "Jack Grealish",
    "Kieran Trippier",
    "Jamie Carragher",
    "Jordan Pickford",
    "Peter Crouch",
    "Joe Cole",
    "James Milner",
    "Phil Foden",
    "Ryan Mason",
    "Jamie Vardy"
   ],
   "cities": [
    {
     "name": "London",
     "pop": 8900
    },
    {
     "name": "Birmingham",
     "pop": 1150
    },
    {
     "name": "Manchester",
     "pop": 560
    },
    {
     "name": "Liverpool",
     "pop": 500
    },
    {
     "name": "Leeds",
     "pop": 800
    },
    {
     "name": "Sheffield",
     "pop": 580
    },
    {
     "name": "Bristol",
     "pop": 470
    },
    {
     "name": "Newcastle",
     "pop": 300
    },
    {
     "name": "Nottingham",
     "pop": 330
    },
    {
     "name": "Leicester",
     "pop": 370
    },
    {
     "name": "Coventry",
     "pop": 350
    },
    {
     "name": "Bradford",
     "pop": 540
    },
    {
     "name": "Stoke",
     "pop": 260
    },
    {
     "name": "Wolverhampton",
     "pop": 260
    },
    {
     "name": "Plymouth",
     "pop": 260
    },
    {
     "name": "Southampton",
     "pop": 250
    },
    {
     "name": "Reading",
     "pop": 230
    },
    {
     "name": "Derby",
     "pop": 260
    },
    {
     "name": "Portsmouth",
     "pop": 210
    },
    {
     "name": "Brighton",
     "pop": 280
    },
    {
     "name": "Hull",
     "pop": 260
    },
    {
     "name": "Preston",
     "pop": 150
    },
    {
     "name": "Sunderland",
     "pop": 280
    },
    {
     "name": "Norwich",
     "pop": 200
    },
    {
     "name": "Luton",
     "pop": 220
    },
    {
     "name": "Swindon",
     "pop": 230
    },
    {
     "name": "Oxford",
     "pop": 160
    },
    {
     "name": "Cambridge",
     "pop": 150
    },
    {
     "name": "Ipswich",
     "pop": 140
    },
    {
     "name": "York",
     "pop": 200
    },
    {
     "name": "Blackpool",
     "pop": 140
    },
    {
     "name": "Middlesbrough",
     "pop": 150
    },
    {
     "name": "Bolton",
     "pop": 200
    },
    {
     "name": "Exeter",
     "pop": 130
    },
    {
     "name": "Carlisle",
     "pop": 110
    },
    {
     "name": "Lincoln",
     "pop": 100
    },
    {
     "name": "Gloucester",
     "pop": 130
    },
    {
     "name": "Peterborough",
     "pop": 215
    },
    {
     "name": "Northampton",
     "pop": 230
    },
    {
     "name": "Milton Keynes",
     "pop": 260
    }
   ],
   "clubPatterns": [
    "{city} {word}",
    "{city} {word} FC",
    "{city} {word}",
    "{city} {word} AFC"
   ],
   "clubWords": [
    "Falcons",
    "Foresters",
    "Lanterns",
    "Ironsides",
    "Beacons",
    "Kestrels",
    "Anchors",
    "Pioneers",
    "Sentinels",
    "Wardens",
    "Griffins",
    "Stags",
    "Harbour",
    "Meadow",
    "Castle",
    "Abbey",
    "Phoenix",
    "Comets",
    "Arrows",
    "Lancers",
    "Monarchs",
    "Ravens",
    "Otters",
    "Herons",
    "Weavers",
    "Cutlers",
    "Coopers",
    "Tanners",
    "Chandlers",
    "Mariners",
    "Larks",
    "Badgers",
    "Hawthorn",
    "Oakfield",
    "Riverside",
    "Northgate",
    "Southbank",
    "Eastmoor",
    "Westfield",
    "Highfield",
    "Kingsway",
    "Queensbridge",
    "Millbrook",
    "Stonebridge",
    "Redhill",
    "Greenvale",
    "Whitecliff",
    "Blackmoor"
   ],
   "blockedClubs": [
    "Arsenal",
    "Chelsea",
    "Liverpool",
    "Everton",
    "Manchester United",
    "Manchester City",
    "Tottenham Hotspur",
    "Newcastle United",
    "Aston Villa",
    "West Ham United",
    "Leeds United",
    "Leicester City",
    "Nottingham Forest",
    "Sheffield United",
    "Sheffield Wednesday",
    "Wolverhampton Wanderers",
    "Southampton",
    "Brighton & Hove Albion",
    "Norwich City",
    "Derby County",
    "Stoke City",
    "Hull City",
    "Coventry City",
    "Bristol City",
    "Bristol Rovers",
    "Birmingham City",
    "Sunderland",
    "Middlesbrough",
    "Portsmouth",
    "Reading",
    "Luton Town",
    "Ipswich Town",
    "Preston North End",
    "Blackpool",
    "Bolton Wanderers",
    "Plymouth Argyle",
    "Oxford United",
    "Cambridge United",
    "Swindon Town",
    "Peterborough United",
    "Northampton Town",
    "Lincoln City",
    "Carlisle United",
    "Exeter City",
    "Bradford City",
    "York City",
    "Milton Keynes Dons"
   ],
   "colors": [
    [
     "#c62828",
     "#ffffff"
    ],
    [
     "#1565c0",
     "#ffffff"
    ],
    [
     "#f9a825",
     "#1a237e"
    ],
    [
     "#2e7d32",
     "#ffffff"
    ],
    [
     "#111111",
     "#f5f5f5"
    ],
    [
     "#6a1b9a",
     "#ffffff"
    ],
    [
     "#ef6c00",
     "#111111"
    ],
    [
     "#00838f",
     "#ffffff"
    ],
    [
     "#ad1457",
     "#ffffff"
    ],
    [
     "#283593",
     "#fdd835"
    ],
    [
     "#4e342e",
     "#ffe0b2"
    ],
    [
     "#00695c",
     "#fdd835"
    ],
    [
     "#b71c1c",
     "#111111"
    ],
    [
     "#0d47a1",
     "#e53935"
    ],
    [
     "#1b5e20",
     "#fbc02d"
    ],
    [
     "#37474f",
     "#ffffff"
    ],
    [
     "#d84315",
     "#ffffff"
    ],
    [
     "#4527a0",
     "#ffb300"
    ],
    [
     "#558b2f",
     "#111111"
    ],
    [
     "#0277bd",
     "#ffeb3b"
    ],
    [
     "#880e4f",
     "#90caf9"
    ],
    [
     "#f57f17",
     "#2e7d32"
    ],
    [
     "#263238",
     "#ef5350"
    ],
    [
     "#5d4037",
     "#ffffff"
    ],
    [
     "#1e88e5",
     "#111111"
    ],
    [
     "#e53935",
     "#fdd835"
    ],
    [
     "#00796b",
     "#ffffff"
    ],
    [
     "#7b1fa2",
     "#fdd835"
    ],
    [
     "#3949ab",
     "#ffffff"
    ],
    [
     "#c0ca33",
     "#1b5e20"
    ]
   ],
   "leagues": [
    {
     "name": "İngiltere Birinci Ligi",
     "short": "ENG 1",
     "clubs": 18,
     "promoted": 0,
     "relegated": 3,
     "weekday": 5,
     "repTop": 9300,
     "repBottom": 6500,
     "teams": [
      {
       "name": "Arsenel",
       "short": "Arsenel",
       "city": "London",
       "colors": [
        "#ef0107",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Bukayo",
         "last": "Sako",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2001,
         "ovr": 89,
         "pot": 91
        },
        {
         "first": "Declan",
         "last": "Ryce",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1999,
         "ovr": 89,
         "pot": 90
        },
        {
         "first": "William",
         "last": "Salibo",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2001,
         "ovr": 88,
         "pot": 90
        },
        {
         "first": "Gabriel",
         "last": "Magalhaus",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1997,
         "ovr": 87,
         "pot": 87
        },
        {
         "first": "Martin",
         "last": "Odegard",
         "pos": "F",
         "nat": "NOR",
         "p": "AMC",
         "born": 1998,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "David",
         "last": "Rayo",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1995,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Viktor",
         "last": "Gyokeras",
         "pos": "F",
         "nat": "SWE",
         "p": "ST",
         "born": 1998,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Martin",
         "last": "Zubimendy",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1999,
         "ovr": 85,
         "pot": 86
        },
        {
         "first": "Jurrien",
         "last": "Timbar",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 2001,
         "ovr": 84,
         "pot": 86
        },
        {
         "first": "Eberechi",
         "last": "Ezi",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 1998,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Kai",
         "last": "Havurtz",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1999,
         "ovr": 83,
         "pot": 84
        },
        {
         "first": "Riccardo",
         "last": "Calafiore",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2002,
         "ovr": 82,
         "pot": 85
        },
        {
         "first": "Gabriel",
         "last": "Martinelly",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 2001,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "Leandro",
         "last": "Trosard",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 1994,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Noni",
         "last": "Maduake",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2002,
         "ovr": 80,
         "pot": 83
        },
        {
         "first": "Mikel",
         "last": "Merina",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Myles",
         "last": "Lewis-Skelley",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2006,
         "ovr": 78,
         "pot": 87
        },
        {
         "first": "Kepa",
         "last": "Arizabalaka",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1994,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Ben",
         "last": "Whyte",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Cristhian",
         "last": "Mosquero",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2004,
         "ovr": 78,
         "pot": 84
        },
        {
         "first": "Piero",
         "last": "Hincapia",
         "pos": "D",
         "nat": "ECU",
         "p": "DC",
         "born": 2002,
         "ovr": 82,
         "pot": 85
        },
        {
         "first": "Christian",
         "last": "Norgard",
         "pos": "M",
         "nat": "DEN",
         "p": "DM",
         "born": 1994,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Gabriel",
         "last": "Jezus",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Max",
         "last": "Dowmen",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2009,
         "ovr": 68,
         "pot": 90
        },
        {
         "first": "Ethan",
         "last": "Nwanery",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2007,
         "ovr": 75,
         "pot": 88
        }
       ]
      },
      {
       "name": "Manchaster City",
       "short": "Man Citty",
       "city": "Manchester",
       "colors": [
        "#6cabdd",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Erling",
         "last": "Haalend",
         "pos": "F",
         "nat": "NOR",
         "p": "ST",
         "born": 2000,
         "ovr": 92,
         "pot": 94
        },
        {
         "first": "Rodry",
         "last": "Hernandes",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1996,
         "ovr": 90,
         "pot": 90
        },
        {
         "first": "Gianluigi",
         "last": "Donaruma",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1999,
         "ovr": 89,
         "pot": 90
        },
        {
         "first": "Phil",
         "last": "Fodan",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2000,
         "ovr": 86,
         "pot": 88
        },
        {
         "first": "Ruben",
         "last": "Dyas",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 1997,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Rayan",
         "last": "Cherky",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 2003,
         "ovr": 84,
         "pot": 89
        },
        {
         "first": "Tijani",
         "last": "Reynders",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 1998,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Josko",
         "last": "Gvardiel",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 2002,
         "ovr": 85,
         "pot": 88
        },
        {
         "first": "Antoine",
         "last": "Semenya",
         "pos": "F",
         "nat": "GHA",
         "p": "AMR",
         "born": 2000,
         "ovr": 83,
         "pot": 84
        },
        {
         "first": "Jeremy",
         "last": "Doko",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 2002,
         "ovr": 83,
         "pot": 86
        },
        {
         "first": "Bernardo",
         "last": "Sylva",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 1994,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Mark",
         "last": "Guehy",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2000,
         "ovr": 84,
         "pot": 86
        },
        {
         "first": "Omar",
         "last": "Marmush",
         "pos": "F",
         "nat": "EGY",
         "p": "ST",
         "born": 1999,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Nico",
         "last": "O'Rielly",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2005,
         "ovr": 80,
         "pot": 87
        },
        {
         "first": "Niko",
         "last": "Gonzales",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2002,
         "ovr": 80,
         "pot": 84
        },
        {
         "first": "Abdukodir",
         "last": "Husanov",
         "pos": "D",
         "nat": "UZB",
         "p": "DC",
         "born": 2004,
         "ovr": 78,
         "pot": 86
        },
        {
         "first": "Mateus",
         "last": "Nunez",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "James",
         "last": "Traford",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2002,
         "ovr": 78,
         "pot": 84
        },
        {
         "first": "John",
         "last": "Stonas",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1994,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Nathan",
         "last": "Akke",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1995,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Rayan",
         "last": "Ait-Nury",
         "pos": "D",
         "nat": "ALG",
         "p": "DL",
         "born": 2001,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Rico",
         "last": "Lewes",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2004,
         "ovr": 77,
         "pot": 83
        },
        {
         "first": "Mateo",
         "last": "Kovacik",
         "pos": "M",
         "nat": "CRO",
         "p": "MC",
         "born": 1994,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Savio",
         "last": "Savinyo",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 2004,
         "ovr": 80,
         "pot": 86
        }
       ]
      },
      {
       "name": "Liverpoul",
       "short": "Liverpoul",
       "city": "Liverpool",
       "colors": [
        "#c8102e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Mohamed",
         "last": "Sallah",
         "pos": "F",
         "nat": "EGY",
         "p": "AMR",
         "born": 1992,
         "ovr": 88,
         "pot": 88
        },
        {
         "first": "Virgil",
         "last": "van Dyk",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1991,
         "ovr": 88,
         "pot": 88
        },
        {
         "first": "Florian",
         "last": "Wirts",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2003,
         "ovr": 87,
         "pot": 92
        },
        {
         "first": "Alexander",
         "last": "Isac",
         "pos": "F",
         "nat": "SWE",
         "p": "ST",
         "born": 1999,
         "ovr": 87,
         "pot": 88
        },
        {
         "first": "Alison",
         "last": "Bekker",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 1992,
         "ovr": 88,
         "pot": 88
        },
        {
         "first": "Alexis",
         "last": "Mac Alister",
         "pos": "M",
         "nat": "ARG",
         "p": "MC",
         "born": 1998,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Dominik",
         "last": "Soboszlai",
         "pos": "M",
         "nat": "HUN",
         "p": "MC",
         "born": 2000,
         "ovr": 86,
         "pot": 87
        },
        {
         "first": "Hugo",
         "last": "Ekitiky",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2002,
         "ovr": 84,
         "pot": 88
        },
        {
         "first": "Ryan",
         "last": "Gravenbirch",
         "pos": "M",
         "nat": "NED",
         "p": "DM",
         "born": 2002,
         "ovr": 85,
         "pot": 88
        },
        {
         "first": "Ibrahima",
         "last": "Konata",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 84,
         "pot": 85
        },
        {
         "first": "Cody",
         "last": "Gakpa",
         "pos": "F",
         "nat": "NED",
         "p": "AML",
         "born": 1999,
         "ovr": 83,
         "pot": 84
        },
        {
         "first": "Jeremie",
         "last": "Frimpang",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 2000,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "Milos",
         "last": "Kerkes",
         "pos": "D",
         "nat": "HUN",
         "p": "DL",
         "born": 2003,
         "ovr": 80,
         "pot": 85
        },
        {
         "first": "Andrew",
         "last": "Robertsen",
         "pos": "D",
         "nat": "SCO",
         "p": "DL",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Curtis",
         "last": "Jonas",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Conor",
         "last": "Bradly",
         "pos": "D",
         "nat": "NIR",
         "p": "DR",
         "born": 2003,
         "ovr": 78,
         "pot": 83
        },
        {
         "first": "Joe",
         "last": "Gomes",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Giorgi",
         "last": "Mamardashvily",
         "pos": "G",
         "nat": "GEO",
         "p": "GK",
         "born": 2000,
         "ovr": 82,
         "pot": 86
        },
        {
         "first": "Freddie",
         "last": "Woodmen",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Giovanni",
         "last": "Leony",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2006,
         "ovr": 72,
         "pot": 86
        },
        {
         "first": "Wataru",
         "last": "Endu",
         "pos": "M",
         "nat": "JPN",
         "p": "DM",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Trey",
         "last": "Nyony",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2007,
         "ovr": 66,
         "pot": 82
        },
        {
         "first": "Federico",
         "last": "Chiesso",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Rio",
         "last": "Ngumoa",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2008,
         "ovr": 68,
         "pot": 88
        }
       ]
      },
      {
       "name": "Chelsee",
       "short": "Chelsee",
       "city": "London",
       "colors": [
        "#034694",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Cole",
         "last": "Palmar",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2002,
         "ovr": 87,
         "pot": 90
        },
        {
         "first": "Moises",
         "last": "Caiceda",
         "pos": "M",
         "nat": "ECU",
         "p": "DM",
         "born": 2001,
         "ovr": 87,
         "pot": 89
        },
        {
         "first": "Enzo",
         "last": "Fernandes",
         "pos": "M",
         "nat": "ARG",
         "p": "MC",
         "born": 2001,
         "ovr": 85,
         "pot": 87
        },
        {
         "first": "Joao",
         "last": "Pedra",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2001,
         "ovr": 82,
         "pot": 85
        },
        {
         "first": "Reece",
         "last": "Jaymes",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1999,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Marc",
         "last": "Cucurela",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1998,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Estevao",
         "last": "Wilian",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 2007,
         "ovr": 80,
         "pot": 92
        },
        {
         "first": "Robert",
         "last": "Sanches",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Pedro",
         "last": "Netto",
         "pos": "F",
         "nat": "POR",
         "p": "AMR",
         "born": 2000,
         "ovr": 81,
         "pot": 83
        },
        {
         "first": "Levi",
         "last": "Colwil",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2003,
         "ovr": 81,
         "pot": 86
        },
        {
         "first": "Alejandro",
         "last": "Garnacha",
         "pos": "F",
         "nat": "ARG",
         "p": "AML",
         "born": 2004,
         "ovr": 78,
         "pot": 84
        },
        {
         "first": "Liam",
         "last": "Delapp",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2003,
         "ovr": 77,
         "pot": 83
        },
        {
         "first": "Malo",
         "last": "Gusta",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2003,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Trevoh",
         "last": "Chaloba",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1999,
         "ovr": 80,
         "pot": 81
        },
        {
         "first": "Wesley",
         "last": "Fofanah",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2000,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Romeo",
         "last": "Lavya",
         "pos": "M",
         "nat": "BEL",
         "p": "DM",
         "born": 2004,
         "ovr": 78,
         "pot": 84
        },
        {
         "first": "Jamie",
         "last": "Gitens",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2004,
         "ovr": 76,
         "pot": 83
        },
        {
         "first": "Filip",
         "last": "Jorgensan",
         "pos": "G",
         "nat": "DEN",
         "p": "GK",
         "born": 2002,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Tosin",
         "last": "Adarabioyu",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Benoit",
         "last": "Badiashila",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2001,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Jorrel",
         "last": "Hatto",
         "pos": "D",
         "nat": "NED",
         "p": "DL",
         "born": 2006,
         "ovr": 76,
         "pot": 86
        },
        {
         "first": "Josh",
         "last": "Acheampang",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2006,
         "ovr": 73,
         "pot": 84
        },
        {
         "first": "Andrey",
         "last": "Santoz",
         "pos": "M",
         "nat": "BRA",
         "p": "MC",
         "born": 2004,
         "ovr": 78,
         "pot": 85
        },
        {
         "first": "Marc",
         "last": "Guyu",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2006,
         "ovr": 70,
         "pot": 82
        }
       ]
      },
      {
       "name": "Manchaster Unitad",
       "short": "Man Unitad",
       "city": "Manchester",
       "colors": [
        "#da291c",
        "#000000"
       ],
       "players": [
        {
         "first": "Bruno",
         "last": "Fernandas",
         "pos": "F",
         "nat": "POR",
         "p": "AMC",
         "born": 1994,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Bryan",
         "last": "Mbeuma",
         "pos": "F",
         "nat": "CMR",
         "p": "AMR",
         "born": 1999,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Matheus",
         "last": "Kunha",
         "pos": "F",
         "nat": "BRA",
         "p": "AMC",
         "born": 1999,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Benjamin",
         "last": "Seska",
         "pos": "F",
         "nat": "SVN",
         "p": "ST",
         "born": 2003,
         "ovr": 80,
         "pot": 87
        },
        {
         "first": "Amad",
         "last": "Dialo",
         "pos": "F",
         "nat": "CIV",
         "p": "AMR",
         "born": 2002,
         "ovr": 81,
         "pot": 85
        },
        {
         "first": "Carlos",
         "last": "Casemiru",
         "pos": "M",
         "nat": "BRA",
         "p": "DM",
         "born": 1992,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Kobbie",
         "last": "Maino",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2005,
         "ovr": 79,
         "pot": 87
        },
        {
         "first": "Matthijs",
         "last": "de Likt",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1999,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Lisandro",
         "last": "Martines",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1998,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Senne",
         "last": "Lamens",
         "pos": "G",
         "nat": "BEL",
         "p": "GK",
         "born": 2002,
         "ovr": 79,
         "pot": 85
        },
        {
         "first": "Harry",
         "last": "Maguyre",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Leny",
         "last": "Yoru",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 78,
         "pot": 87
        },
        {
         "first": "Diogo",
         "last": "Dalott",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Luke",
         "last": "Shawe",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Patrick",
         "last": "Dorgo",
         "pos": "D",
         "nat": "DEN",
         "p": "WBL",
         "born": 2004,
         "ovr": 76,
         "pot": 83
        },
        {
         "first": "Mason",
         "last": "Mounte",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Manuel",
         "last": "Ugarta",
         "pos": "M",
         "nat": "URU",
         "p": "DM",
         "born": 2001,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Altay",
         "last": "Bayındar",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Tom",
         "last": "Heatan",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1986,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Noussair",
         "last": "Mazrauy",
         "pos": "D",
         "nat": "MAR",
         "p": "DR",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Ayden",
         "last": "Heavan",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2006,
         "ovr": 72,
         "pot": 84
        },
        {
         "first": "Joshua",
         "last": "Zirkzy",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 2001,
         "ovr": 77,
         "pot": 81
        }
       ]
      },
      {
       "name": "Astan Vila",
       "short": "Astan Vila",
       "city": "Birmingham",
       "colors": [
        "#670e36",
        "#95bfe5"
       ],
       "players": [
        {
         "first": "Ollie",
         "last": "Watkens",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1995,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Emiliano",
         "last": "Martinaz",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1992,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Morgan",
         "last": "Rogars",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2002,
         "ovr": 83,
         "pot": 87
        },
        {
         "first": "Youri",
         "last": "Tielemens",
         "pos": "M",
         "nat": "BEL",
         "p": "MC",
         "born": 1997,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "John",
         "last": "McGin",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 1994,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Ezri",
         "last": "Konza",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Boubacar",
         "last": "Kamarra",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1999,
         "ovr": 81,
         "pot": 82
        },
        {
         "first": "Pau",
         "last": "Torras",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Amadou",
         "last": "Onanna",
         "pos": "M",
         "nat": "BEL",
         "p": "DM",
         "born": 2001,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Matty",
         "last": "Cashe",
         "pos": "D",
         "nat": "POL",
         "p": "DR",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Lucas",
         "last": "Dinge",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Emi",
         "last": "Buendya",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Donyell",
         "last": "Mallen",
         "pos": "F",
         "nat": "NED",
         "p": "AMR",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Tyrone",
         "last": "Minges",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Ian",
         "last": "Matsen",
         "pos": "D",
         "nat": "NED",
         "p": "DL",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Evan",
         "last": "Guesand",
         "pos": "F",
         "nat": "CIV",
         "p": "AMR",
         "born": 2001,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Ross",
         "last": "Barkly",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Marco",
         "last": "Bizott",
         "pos": "G",
         "nat": "NED",
         "p": "GK",
         "born": 1991,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Victor",
         "last": "Lindelov",
         "pos": "D",
         "nat": "SWE",
         "p": "DC",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Andres",
         "last": "Garsia",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2003,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Lamare",
         "last": "Bogarda",
         "pos": "M",
         "nat": "NED",
         "p": "DM",
         "born": 2004,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Jadon",
         "last": "Sancha",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2000,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Harvey",
         "last": "Eliott",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2003,
         "ovr": 77,
         "pot": 83
        }
       ]
      },
      {
       "name": "Newcastel United",
       "short": "Newcastel",
       "city": "Newcastle",
       "colors": [
        "#241f20",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Bruno",
         "last": "Guimaraas",
         "pos": "M",
         "nat": "BRA",
         "p": "MC",
         "born": 1997,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Sandro",
         "last": "Tonaly",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 2000,
         "ovr": 85,
         "pot": 87
        },
        {
         "first": "Anthony",
         "last": "Gordan",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2001,
         "ovr": 82,
         "pot": 85
        },
        {
         "first": "Nick",
         "last": "Voltemade",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2002,
         "ovr": 81,
         "pot": 86
        },
        {
         "first": "Nick",
         "last": "Poppe",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1992,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Joelintan",
         "last": "Cassio",
         "pos": "M",
         "nat": "BRA",
         "p": "MC",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Sven",
         "last": "Botmann",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2000,
         "ovr": 81,
         "pot": 83
        },
        {
         "first": "Yoane",
         "last": "Wisa",
         "pos": "F",
         "nat": "COD",
         "p": "ST",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Anthony",
         "last": "Elango",
         "pos": "F",
         "nat": "SWE",
         "p": "AMR",
         "born": 2002,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Tino",
         "last": "Livramenta",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2002,
         "ovr": 81,
         "pot": 85
        },
        {
         "first": "Malick",
         "last": "Tiaw",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2001,
         "ovr": 81,
         "pot": 84
        },
        {
         "first": "Lewis",
         "last": "Halle",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2004,
         "ovr": 79,
         "pot": 85
        },
        {
         "first": "Harvey",
         "last": "Barns",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Jacob",
         "last": "Murfy",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 1995,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Fabian",
         "last": "Scher",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 1991,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Dan",
         "last": "Burne",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1992,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Kieran",
         "last": "Tripier",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1990,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Aaron",
         "last": "Ramsdal",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Emil",
         "last": "Krafft",
         "pos": "D",
         "nat": "SWE",
         "p": "DR",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jacob",
         "last": "Ramsay",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Lewis",
         "last": "Mily",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2006,
         "ovr": 76,
         "pot": 85
        },
        {
         "first": "Joe",
         "last": "Willok",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "William",
         "last": "Osulo",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2003,
         "ovr": 73,
         "pot": 80
        }
       ]
      },
      {
       "name": "Totenham Hotspar",
       "short": "Totenham",
       "city": "London",
       "colors": [
        "#132257",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Micky",
         "last": "van de Venn",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2001,
         "ovr": 84,
         "pot": 87
        },
        {
         "first": "Cristian",
         "last": "Romera",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1998,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Guglielmo",
         "last": "Vicaria",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1996,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Mohammed",
         "last": "Kudos",
         "pos": "F",
         "nat": "GHA",
         "p": "AMR",
         "born": 2000,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "Xavi",
         "last": "Simmons",
         "pos": "F",
         "nat": "NED",
         "p": "AMC",
         "born": 2003,
         "ovr": 81,
         "pot": 86
        },
        {
         "first": "Pedro",
         "last": "Porra",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1999,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Dominic",
         "last": "Solanka",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Dejan",
         "last": "Kulusevsky",
         "pos": "F",
         "nat": "SWE",
         "p": "AMR",
         "born": 2000,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "James",
         "last": "Madison",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Richarlisen",
         "last": "Andrade",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Rodrigo",
         "last": "Bentancor",
         "pos": "M",
         "nat": "URU",
         "p": "MC",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Joao",
         "last": "Palhinya",
         "pos": "M",
         "nat": "POR",
         "p": "DM",
         "born": 1995,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Destiny",
         "last": "Udogi",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2002,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Lucas",
         "last": "Bergval",
         "pos": "M",
         "nat": "SWE",
         "p": "MC",
         "born": 2006,
         "ovr": 77,
         "pot": 87
        },
        {
         "first": "Pape Matar",
         "last": "Sarre",
         "pos": "M",
         "nat": "SEN",
         "p": "MC",
         "born": 2002,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Randal",
         "last": "Kolo Muany",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Djed",
         "last": "Spense",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2000,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Kevin",
         "last": "Dansa",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Antonin",
         "last": "Kinski",
         "pos": "G",
         "nat": "CZE",
         "p": "GK",
         "born": 2003,
         "ovr": 73,
         "pot": 81
        },
        {
         "first": "Radu",
         "last": "Dragusen",
         "pos": "D",
         "nat": "ROU",
         "p": "DC",
         "born": 2002,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Ben",
         "last": "Davias",
         "pos": "D",
         "nat": "WAL",
         "p": "DC",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Archie",
         "last": "Graye",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2006,
         "ovr": 75,
         "pot": 86
        },
        {
         "first": "Mathys",
         "last": "Tell",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Wilson",
         "last": "Odoberd",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2004,
         "ovr": 75,
         "pot": 82
        },
        {
         "first": "Conor",
         "last": "Galagher",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2000,
         "ovr": 80,
         "pot": 81
        }
       ]
      },
      {
       "name": "Brigton & Hove Albion",
       "short": "Brigton",
       "city": "Brighton",
       "colors": [
        "#0057b8",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Kaoru",
         "last": "Mitomo",
         "pos": "F",
         "nat": "JPN",
         "p": "AML",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Carlos",
         "last": "Balebo",
         "pos": "M",
         "nat": "CMR",
         "p": "DM",
         "born": 2004,
         "ovr": 81,
         "pot": 88
        },
        {
         "first": "Bart",
         "last": "Verbrugen",
         "pos": "G",
         "nat": "NED",
         "p": "GK",
         "born": 2002,
         "ovr": 80,
         "pot": 85
        },
        {
         "first": "Jan Paul",
         "last": "van Heck",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2000,
         "ovr": 80,
         "pot": 83
        },
        {
         "first": "Yankuba",
         "last": "Minte",
         "pos": "F",
         "nat": "GAM",
         "p": "AMR",
         "born": 2004,
         "ovr": 78,
         "pot": 85
        },
        {
         "first": "Danny",
         "last": "Welbek",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1990,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Lewis",
         "last": "Dunke",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1991,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Georginio",
         "last": "Ruter",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 2002,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Diego",
         "last": "Gomaz",
         "pos": "M",
         "nat": "PAR",
         "p": "MC",
         "born": 2003,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Yasin",
         "last": "Ayary",
         "pos": "M",
         "nat": "SWE",
         "p": "MC",
         "born": 2003,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Ferdi",
         "last": "Kadıoğla",
         "pos": "D",
         "nat": "TUR",
         "p": "DL",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Jack",
         "last": "Hinshelwod",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Maxim",
         "last": "De Kuyper",
         "pos": "D",
         "nat": "BEL",
         "p": "DL",
         "born": 2000,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Mats",
         "last": "Wiefer",
         "pos": "M",
         "nat": "NED",
         "p": "DM",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Brajan",
         "last": "Grudo",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2004,
         "ovr": 75,
         "pot": 83
        },
        {
         "first": "Babis",
         "last": "Kostulas",
         "pos": "F",
         "nat": "GRE",
         "p": "ST",
         "born": 2007,
         "ovr": 70,
         "pot": 85
        },
        {
         "first": "James",
         "last": "Milnar",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1986,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Jason",
         "last": "Steel",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1990,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Joel",
         "last": "Veltmann",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 1992,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Olivier",
         "last": "Boscagly",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Diego",
         "last": "Copola",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Stefanos",
         "last": "Tzimaz",
         "pos": "F",
         "nat": "GRE",
         "p": "ST",
         "born": 2006,
         "ovr": 72,
         "pot": 83
        },
        {
         "first": "Tom",
         "last": "Watsen",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2005,
         "ovr": 70,
         "pot": 81
        },
        {
         "first": "Solly",
         "last": "Marsh",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        }
       ]
      },
      {
       "name": "Bournemoth",
       "short": "Bournemoth",
       "city": "Bournemouth",
       "colors": [
        "#da291c",
        "#000000"
       ],
       "players": [
        {
         "first": "Francisco",
         "last": "Evanilsen",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Justin",
         "last": "Kluivart",
         "pos": "F",
         "nat": "NED",
         "p": "AMC",
         "born": 1999,
         "ovr": 80,
         "pot": 81
        },
        {
         "first": "Djordje",
         "last": "Petrovik",
         "pos": "G",
         "nat": "SRB",
         "p": "GK",
         "born": 1999,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Eli",
         "last": "Kroupy",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2006,
         "ovr": 75,
         "pot": 86
        },
        {
         "first": "Alex",
         "last": "Scot",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2003,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Tyler",
         "last": "Addams",
         "pos": "M",
         "nat": "USA",
         "p": "DM",
         "born": 1999,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Marcus",
         "last": "Tavernir",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1999,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Marcos",
         "last": "Senesy",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Adrien",
         "last": "Trufert",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2001,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Bafode",
         "last": "Diakita",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2001,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Alex",
         "last": "Jimenes",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Ryan",
         "last": "Christy",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "David",
         "last": "Brookes",
         "pos": "F",
         "nat": "WAL",
         "p": "AMR",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Amine",
         "last": "Adly",
         "pos": "F",
         "nat": "MAR",
         "p": "AML",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Lewis",
         "last": "Cooke",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Adam",
         "last": "Smyth",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Ben",
         "last": "Gannon-Doke",
         "pos": "F",
         "nat": "SCO",
         "p": "AMR",
         "born": 2005,
         "ovr": 73,
         "pot": 82
        },
        {
         "first": "Enes",
         "last": "Ünel",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Will",
         "last": "Denis",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2000,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "James",
         "last": "Hille",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Veljko",
         "last": "Milosavlevic",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 2007,
         "ovr": 72,
         "pot": 84
        },
        {
         "first": "Julio",
         "last": "Solar",
         "pos": "D",
         "nat": "ARG",
         "p": "DL",
         "born": 2005,
         "ovr": 70,
         "pot": 80
        },
        {
         "first": "Rayan",
         "last": "Vitar",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 2006,
         "ovr": 75,
         "pot": 85
        },
        {
         "first": "Alex",
         "last": "Tot",
         "pos": "M",
         "nat": "HUN",
         "p": "MC",
         "born": 2005,
         "ovr": 72,
         "pot": 82
        }
       ]
      },
      {
       "name": "Brentfort",
       "short": "Brentfort",
       "city": "London",
       "colors": [
        "#e30613",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Igor",
         "last": "Tiago",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2001,
         "ovr": 80,
         "pot": 83
        },
        {
         "first": "Kevin",
         "last": "Shade",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 2001,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Caoimhin",
         "last": "Keleher",
         "pos": "G",
         "nat": "IRL",
         "p": "GK",
         "born": 1998,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Mikkel",
         "last": "Damsgard",
         "pos": "F",
         "nat": "DEN",
         "p": "AMC",
         "born": 2000,
         "ovr": 80,
         "pot": 81
        },
        {
         "first": "Dango",
         "last": "Uattara",
         "pos": "F",
         "nat": "BFA",
         "p": "AMR",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Nathan",
         "last": "Colins",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 2001,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Sepp",
         "last": "van den Burg",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2001,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Michael",
         "last": "Kayodi",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2004,
         "ovr": 77,
         "pot": 83
        },
        {
         "first": "Yehor",
         "last": "Yarmolyak",
         "pos": "M",
         "nat": "UKR",
         "p": "MC",
         "born": 2004,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Jordan",
         "last": "Hendersen",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1990,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Mathias",
         "last": "Jenson",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Keane",
         "last": "Lewis-Poter",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Vitaly",
         "last": "Yanelt",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Rico",
         "last": "Henri",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Kristoffer",
         "last": "Ayer",
         "pos": "D",
         "nat": "NOR",
         "p": "DC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Ethan",
         "last": "Pinnok",
         "pos": "D",
         "nat": "JAM",
         "p": "DC",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Fabio",
         "last": "Carvalyo",
         "pos": "F",
         "nat": "POR",
         "p": "AMC",
         "born": 2002,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Hakon",
         "last": "Valdimarsen",
         "pos": "G",
         "nat": "ISL",
         "p": "GK",
         "born": 2001,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Aaron",
         "last": "Hicky",
         "pos": "D",
         "nat": "SCO",
         "p": "DR",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Frank",
         "last": "Onyeko",
         "pos": "M",
         "nat": "NGA",
         "p": "MC",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Antoni",
         "last": "Milamba",
         "pos": "F",
         "nat": "NED",
         "p": "AMC",
         "born": 2005,
         "ovr": 73,
         "pot": 83
        },
        {
         "first": "Reiss",
         "last": "Nelsen",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        }
       ]
      },
      {
       "name": "Cristal Palece",
       "short": "Cristal Pal.",
       "city": "London",
       "colors": [
        "#1b458f",
        "#c4122e"
       ],
       "players": [
        {
         "first": "Jean-Philippe",
         "last": "Matetta",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Adam",
         "last": "Warton",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2004,
         "ovr": 81,
         "pot": 88
        },
        {
         "first": "Ismaila",
         "last": "Saar",
         "pos": "F",
         "nat": "SEN",
         "p": "AMR",
         "born": 1998,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Dean",
         "last": "Hendersan",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Daniel",
         "last": "Munyoz",
         "pos": "D",
         "nat": "COL",
         "p": "WBR",
         "born": 1996,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Maxence",
         "last": "Lacrois",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2000,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Daichi",
         "last": "Kamado",
         "pos": "M",
         "nat": "JPN",
         "p": "MC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Tyrick",
         "last": "Mitchel",
         "pos": "D",
         "nat": "ENG",
         "p": "WBL",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Chris",
         "last": "Richarts",
         "pos": "D",
         "nat": "USA",
         "p": "DC",
         "born": 2000,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Yeremy",
         "last": "Pinno",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2002,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Brennan",
         "last": "Jonson",
         "pos": "F",
         "nat": "WAL",
         "p": "AMR",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Jorgen",
         "last": "Strand Larsan",
         "pos": "F",
         "nat": "NOR",
         "p": "ST",
         "born": 2000,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Jefferson",
         "last": "Lermo",
         "pos": "M",
         "nat": "COL",
         "p": "DM",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Will",
         "last": "Hughs",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Eddie",
         "last": "Nketia",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Jaydee",
         "last": "Canvo",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2006,
         "ovr": 72,
         "pot": 84
        },
        {
         "first": "Borna",
         "last": "Soso",
         "pos": "D",
         "nat": "CRO",
         "p": "DL",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Walter",
         "last": "Benitas",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Nathaniel",
         "last": "Clyn",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1991,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Chadi",
         "last": "Riyad",
         "pos": "D",
         "nat": "MAR",
         "p": "DC",
         "born": 2003,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Justin",
         "last": "Deveny",
         "pos": "M",
         "nat": "NIR",
         "p": "MC",
         "born": 2003,
         "ovr": 71,
         "pot": 76
        },
        {
         "first": "Remi",
         "last": "Mathews",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1994,
         "ovr": 62,
         "pot": 62
        }
       ]
      },
      {
       "name": "Evertan",
       "short": "Evertan",
       "city": "Liverpool",
       "colors": [
        "#003399",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Jordan",
         "last": "Pikford",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1994,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Iliman",
         "last": "Ndiaya",
         "pos": "F",
         "nat": "SEN",
         "p": "AML",
         "born": 2000,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Jarrad",
         "last": "Branthwait",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2002,
         "ovr": 81,
         "pot": 86
        },
        {
         "first": "Jack",
         "last": "Grealesh",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1995,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Kiernan",
         "last": "Dewsbury-Hull",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "James",
         "last": "Tarkovski",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1992,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "James",
         "last": "Garnar",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Idrissa",
         "last": "Guey",
         "pos": "M",
         "nat": "SEN",
         "p": "DM",
         "born": 1989,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Thierno",
         "last": "Bary",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2002,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Norberto",
         "last": "Betto",
         "pos": "F",
         "nat": "GNB",
         "p": "ST",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Vitalii",
         "last": "Mikolenko",
         "pos": "D",
         "nat": "UKR",
         "p": "DL",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Jake",
         "last": "O'Brian",
         "pos": "D",
         "nat": "IRL",
         "p": "DR",
         "born": 2001,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Dwight",
         "last": "McNeal",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Tyler",
         "last": "Dibbling",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2006,
         "ovr": 73,
         "pot": 84
        },
        {
         "first": "Charly",
         "last": "Alkaraz",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 2002,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Michael",
         "last": "Kean",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Tim",
         "last": "Iroegbunem",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2003,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Seamus",
         "last": "Colman",
         "pos": "D",
         "nat": "IRL",
         "p": "DR",
         "born": 1988,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Mark",
         "last": "Traverz",
         "pos": "G",
         "nat": "IRL",
         "p": "GK",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Tom",
         "last": "Kinge",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1995,
         "ovr": 60,
         "pot": 60
        },
        {
         "first": "Nathan",
         "last": "Pattersen",
         "pos": "D",
         "nat": "SCO",
         "p": "DR",
         "born": 2001,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Adam",
         "last": "Aznu",
         "pos": "D",
         "nat": "MAR",
         "p": "DL",
         "born": 2006,
         "ovr": 68,
         "pot": 81
        },
        {
         "first": "Merlin",
         "last": "Rohle",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2002,
         "ovr": 73,
         "pot": 78
        }
       ]
      },
      {
       "name": "Fullham",
       "short": "Fullham",
       "city": "London",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Bernd",
         "last": "Lenno",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1992,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Raul",
         "last": "Jimenas",
         "pos": "F",
         "nat": "MEX",
         "p": "ST",
         "born": 1991,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Alex",
         "last": "Iwoby",
         "pos": "F",
         "nat": "NGA",
         "p": "AMR",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Antonee",
         "last": "Robinsen",
         "pos": "D",
         "nat": "USA",
         "p": "DL",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Joachim",
         "last": "Andersan",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Calvin",
         "last": "Bassy",
         "pos": "D",
         "nat": "NGA",
         "p": "DC",
         "born": 1999,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Harry",
         "last": "Willson",
         "pos": "F",
         "nat": "WAL",
         "p": "AMR",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Emile",
         "last": "Smith Row",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2000,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Sander",
         "last": "Berga",
         "pos": "M",
         "nat": "NOR",
         "p": "DM",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Sasa",
         "last": "Lukik",
         "pos": "M",
         "nat": "SRB",
         "p": "MC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Rodrigo",
         "last": "Munis",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2001,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Samuel",
         "last": "Chukwuze",
         "pos": "F",
         "nat": "NGA",
         "p": "AMR",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Kevin",
         "last": "Masedo",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 2003,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Josh",
         "last": "Kinge",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2007,
         "ovr": 73,
         "pot": 84
        },
        {
         "first": "Kenny",
         "last": "Tetey",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Adama",
         "last": "Traory",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Timothy",
         "last": "Castane",
         "pos": "D",
         "nat": "BEL",
         "p": "DR",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Tom",
         "last": "Cairny",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 1991,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Benjamin",
         "last": "Lecomt",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jorge",
         "last": "Cuenka",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Issa",
         "last": "Dioppe",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Ryan",
         "last": "Sessegnan",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Harrison",
         "last": "Reede",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Oscar",
         "last": "Bobe",
         "pos": "F",
         "nat": "NOR",
         "p": "AMR",
         "born": 2003,
         "ovr": 76,
         "pot": 82
        }
       ]
      },
      {
       "name": "Notingham Forrest",
       "short": "Not. Forrest",
       "city": "Nottingham",
       "colors": [
        "#dd0000",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Morgan",
         "last": "Gibbs-Whyte",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2000,
         "ovr": 83,
         "pot": 84
        },
        {
         "first": "Elliot",
         "last": "Andersen",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2002,
         "ovr": 82,
         "pot": 86
        },
        {
         "first": "Murilo",
         "last": "Santyago",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2002,
         "ovr": 81,
         "pot": 86
        },
        {
         "first": "Chris",
         "last": "Woode",
         "pos": "F",
         "nat": "NZL",
         "p": "ST",
         "born": 1991,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Matz",
         "last": "Selz",
         "pos": "G",
         "nat": "BEL",
         "p": "GK",
         "born": 1992,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Nikola",
         "last": "Milenkovik",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Callum",
         "last": "Hudson-Odoy",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Igor",
         "last": "Jezus",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2001,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Dan",
         "last": "Ndoya",
         "pos": "F",
         "nat": "SUI",
         "p": "AMR",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Neco",
         "last": "Wiliams",
         "pos": "D",
         "nat": "WAL",
         "p": "DL",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Ola",
         "last": "Ayna",
         "pos": "D",
         "nat": "NGA",
         "p": "DR",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Omari",
         "last": "Hutchinsen",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2003,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Arnaud",
         "last": "Kalimuenda",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Ibrahim",
         "last": "Sangary",
         "pos": "M",
         "nat": "CIV",
         "p": "DM",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Nicolas",
         "last": "Domingues",
         "pos": "M",
         "nat": "ARG",
         "p": "MC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Nicolo",
         "last": "Savonna",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2003,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "James",
         "last": "McAtie",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2002,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Ryan",
         "last": "Yeates",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "John",
         "last": "Viktor",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Felipe",
         "last": "Moratto",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2001,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Jair",
         "last": "Kunya",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2005,
         "ovr": 72,
         "pot": 82
        },
        {
         "first": "Dilane",
         "last": "Bakwo",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2002,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Taiwo",
         "last": "Awoniyy",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        }
       ]
      },
      {
       "name": "Sunderlend",
       "short": "Sunderlend",
       "city": "Sunderland",
       "colors": [
        "#eb172b",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Granit",
         "last": "Xhakka",
         "pos": "M",
         "nat": "SUI",
         "p": "DM",
         "born": 1992,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Robin",
         "last": "Roeffs",
         "pos": "G",
         "nat": "NED",
         "p": "GK",
         "born": 2000,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Noah",
         "last": "Sadiky",
         "pos": "M",
         "nat": "COD",
         "p": "MC",
         "born": 2004,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Habib",
         "last": "Diara",
         "pos": "M",
         "nat": "SEN",
         "p": "MC",
         "born": 2004,
         "ovr": 76,
         "pot": 83
        },
        {
         "first": "Enzo",
         "last": "Le Fey",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Nordi",
         "last": "Mukiel",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Omar",
         "last": "Aldereta",
         "pos": "D",
         "nat": "PAR",
         "p": "DC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Brian",
         "last": "Brobey",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 2002,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Wilson",
         "last": "Izidor",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2000,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Chemsdine",
         "last": "Talby",
         "pos": "F",
         "nat": "MAR",
         "p": "AMR",
         "born": 2005,
         "ovr": 74,
         "pot": 83
        },
        {
         "first": "Simon",
         "last": "Adingro",
         "pos": "F",
         "nat": "CIV",
         "p": "AML",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Dan",
         "last": "Balard",
         "pos": "D",
         "nat": "NIR",
         "p": "DC",
         "born": 1999,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Eliezer",
         "last": "Mayendo",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2005,
         "ovr": 73,
         "pot": 82
        },
        {
         "first": "Reinildo",
         "last": "Mandavo",
         "pos": "D",
         "nat": "MOZ",
         "p": "DL",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Trai",
         "last": "Humm",
         "pos": "D",
         "nat": "NIR",
         "p": "DR",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Lutsharel",
         "last": "Gertruida",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Chris",
         "last": "Rigge",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2007,
         "ovr": 72,
         "pot": 85
        },
        {
         "first": "Luke",
         "last": "O'Nian",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Anthony",
         "last": "Pattersan",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2000,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Dennis",
         "last": "Cirkyn",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Arthur",
         "last": "Masuako",
         "pos": "D",
         "nat": "COD",
         "p": "DL",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Dan",
         "last": "Neal",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Bertrand",
         "last": "Traora",
         "pos": "F",
         "nat": "BFA",
         "p": "AMR",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Romaine",
         "last": "Mundel",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        }
       ]
      },
      {
       "name": "Leads United",
       "short": "Leads",
       "city": "Leeds",
       "colors": [
        "#ffffff",
        "#1d428a"
       ],
       "players": [
        {
         "first": "Dominic",
         "last": "Calvert-Lewen",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Lucas",
         "last": "Pery",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Anton",
         "last": "Stak",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Ethan",
         "last": "Ampado",
         "pos": "M",
         "nat": "WAL",
         "p": "DM",
         "born": 2000,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Ao",
         "last": "Tanako",
         "pos": "M",
         "nat": "JPN",
         "p": "MC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Lukas",
         "last": "Nmeka",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Noah",
         "last": "Okafar",
         "pos": "F",
         "nat": "SUI",
         "p": "AML",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Joe",
         "last": "Roddon",
         "pos": "D",
         "nat": "WAL",
         "p": "DC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pascal",
         "last": "Struik",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Jaka",
         "last": "Biyol",
         "pos": "D",
         "nat": "SVN",
         "p": "DC",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Gabriel",
         "last": "Gudmundsen",
         "pos": "D",
         "nat": "SWE",
         "p": "DL",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Sean",
         "last": "Longstaf",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Brenden",
         "last": "Aronson",
         "pos": "F",
         "nat": "USA",
         "p": "AMC",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Wilfried",
         "last": "Gnonta",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 2003,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Daniel",
         "last": "Jamez",
         "pos": "F",
         "nat": "WAL",
         "p": "AMR",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jayden",
         "last": "Bogel",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Joel",
         "last": "Piroo",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Illan",
         "last": "Meslie",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2000,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Karl",
         "last": "Darlo",
         "pos": "G",
         "nat": "WAL",
         "p": "GK",
         "born": 1990,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "James",
         "last": "Justen",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Sebastiaan",
         "last": "Bornaw",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Ilia",
         "last": "Gruyev",
         "pos": "M",
         "nat": "BUL",
         "p": "DM",
         "born": 2000,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Jack",
         "last": "Harrisen",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        }
       ]
      },
      {
       "name": "West Hem United",
       "short": "West Hem",
       "city": "London",
       "colors": [
        "#7a263a",
        "#1bb1e7"
       ],
       "players": [
        {
         "first": "Jarrod",
         "last": "Bowan",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 1996,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Lucas",
         "last": "Paqueto",
         "pos": "F",
         "nat": "BRA",
         "p": "AMC",
         "born": 1997,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Mateus",
         "last": "Fernandis",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 2004,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Crysencio",
         "last": "Sumerville",
         "pos": "F",
         "nat": "NED",
         "p": "AML",
         "born": 2001,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Mads",
         "last": "Hermansan",
         "pos": "G",
         "nat": "DEN",
         "p": "GK",
         "born": 2000,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Malick",
         "last": "Diuf",
         "pos": "D",
         "nat": "SEN",
         "p": "DL",
         "born": 2004,
         "ovr": 77,
         "pot": 83
        },
        {
         "first": "Aaron",
         "last": "Wan-Bisaka",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Tomas",
         "last": "Souchek",
         "pos": "M",
         "nat": "CZE",
         "p": "MC",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Valentin",
         "last": "Castelanos",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Jean-Clair",
         "last": "Todiba",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Max",
         "last": "Killman",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Callum",
         "last": "Wilsen",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Sungutu",
         "last": "Magasa",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2003,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Dinos",
         "last": "Mavropanis",
         "pos": "D",
         "nat": "GRE",
         "p": "DC",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Kyle",
         "last": "Walker-Peeters",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Freddie",
         "last": "Pots",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Ollie",
         "last": "Scarls",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2005,
         "ovr": 71,
         "pot": 80
        },
        {
         "first": "Alphonse",
         "last": "Areolo",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1993,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Axel",
         "last": "Disazi",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pablo",
         "last": "Felippe",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Niclas",
         "last": "Fulkrug",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        }
       ]
      }
     ]
    },
    {
     "name": "İngiltere İkinci Ligi",
     "short": "ENG 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 6400,
     "repBottom": 4500,
     "teams": [
      {
       "name": "Coventri City",
       "short": "Coventri",
       "city": "Coventry",
       "colors": [
        "#59cbe8",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Haji",
         "last": "Wrighte",
         "pos": "F",
         "nat": "USA",
         "p": "ST",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jack",
         "last": "Rudony",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Carl",
         "last": "Rushwerth",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2001,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Tatsuhiro",
         "last": "Sakamota",
         "pos": "F",
         "nat": "JPN",
         "p": "AMR",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Brandon",
         "last": "Thomas-Asanti",
         "pos": "F",
         "nat": "GHA",
         "p": "ST",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Viktor",
         "last": "Torpe",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Matt",
         "last": "Grymes",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Milan",
         "last": "van Ewik",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 2000,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Ephron",
         "last": "Mason-Clarke",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Bobby",
         "last": "Tomas",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2001,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Liam",
         "last": "Kitchin",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Jay",
         "last": "Dasilvo",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Josh",
         "last": "Eccless",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Ellis",
         "last": "Simmes",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2001,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Joel",
         "last": "Latibodiere",
         "pos": "D",
         "nat": "JAM",
         "p": "DC",
         "born": 2000,
         "ovr": 67,
         "pot": 68
        }
       ]
      },
      {
       "name": "Ipswitch Town",
       "short": "Ipswitch",
       "city": "Ipswich",
       "colors": [
        "#0044a9",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Jaden",
         "last": "Philogen",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2002,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Jack",
         "last": "Clarck",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2000,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "George",
         "last": "Hirste",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Marcelino",
         "last": "Nunyez",
         "pos": "M",
         "nat": "CHI",
         "p": "MC",
         "born": 2000,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Sammie",
         "last": "Smodics",
         "pos": "F",
         "nat": "IRL",
         "p": "AMC",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Christian",
         "last": "Waltan",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Dara",
         "last": "O'Shay",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Jacob",
         "last": "Greeves",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2000,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Leif",
         "last": "Davies",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Azor",
         "last": "Matusiva",
         "pos": "M",
         "nat": "NED",
         "p": "DM",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Cedric",
         "last": "Kipra",
         "pos": "D",
         "nat": "CIV",
         "p": "DC",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Jens",
         "last": "Cajusta",
         "pos": "M",
         "nat": "SWE",
         "p": "MC",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Chuba",
         "last": "Akpon",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Darnell",
         "last": "Furlonge",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        }
       ]
      },
      {
       "name": "Midlesbrough",
       "short": "Midlesbro",
       "city": "Middlesbrough",
       "colors": [
        "#e11b22",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Hayden",
         "last": "Hackny",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2002,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Morgan",
         "last": "Whitaker",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2001,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Tommy",
         "last": "Conwey",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "David",
         "last": "Strelek",
         "pos": "F",
         "nat": "SVK",
         "p": "ST",
         "born": 2001,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Aidan",
         "last": "Moris",
         "pos": "M",
         "nat": "USA",
         "p": "DM",
         "born": 2001,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Sol",
         "last": "Brinn",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2000,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Dael",
         "last": "Frye",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Luke",
         "last": "Ayleng",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Matt",
         "last": "Target",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Delano",
         "last": "Burgsorg",
         "pos": "F",
         "nat": "NED",
         "p": "AML",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Riley",
         "last": "McGre",
         "pos": "F",
         "nat": "AUS",
         "p": "AMC",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Alfie",
         "last": "Jonez",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Callum",
         "last": "Britain",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Kaly",
         "last": "Senne",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        }
       ]
      },
      {
       "name": "Southamton",
       "short": "Southamton",
       "city": "Southampton",
       "colors": [
        "#d71920",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Adam",
         "last": "Armstrang",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Taylor",
         "last": "Harwood-Belis",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Finn",
         "last": "Azzaz",
         "pos": "F",
         "nat": "IRL",
         "p": "AMC",
         "born": 2000,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Gavin",
         "last": "Bazuno",
         "pos": "G",
         "nat": "IRL",
         "p": "GK",
         "born": 2002,
         "ovr": 71,
         "pot": 76
        },
        {
         "first": "Tom",
         "last": "Felows",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2003,
         "ovr": 70,
         "pot": 76
        },
        {
         "first": "Leo",
         "last": "Sienza",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Flynn",
         "last": "Downs",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Shea",
         "last": "Charls",
         "pos": "M",
         "nat": "NIR",
         "p": "DM",
         "born": 2003,
         "ovr": 70,
         "pot": 76
        },
        {
         "first": "Ryan",
         "last": "Maning",
         "pos": "D",
         "nat": "IRL",
         "p": "DL",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Ross",
         "last": "Stuart",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Jack",
         "last": "Stephans",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Cameron",
         "last": "Archar",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2001,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Caspar",
         "last": "Jandar",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2003,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Welington",
         "last": "Damasceno",
         "pos": "D",
         "nat": "BRA",
         "p": "DL",
         "born": 2001,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Mads",
         "last": "Roerslef",
         "pos": "D",
         "nat": "DEN",
         "p": "DR",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        }
       ]
      },
      {
       "name": "Milwall",
       "short": "Milwall",
       "city": "London",
       "colors": [
        "#001d5e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Mihailo",
         "last": "Ivanovik",
         "pos": "F",
         "nat": "SRB",
         "p": "ST",
         "born": 2004,
         "ovr": 70,
         "pot": 77
        },
        {
         "first": "Jake",
         "last": "Coopar",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Femi",
         "last": "Azeaz",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2001,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Tristan",
         "last": "Cramma",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2001,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Lukas",
         "last": "Jensan",
         "pos": "G",
         "nat": "DEN",
         "p": "GK",
         "born": 1999,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Casper",
         "last": "De Nore",
         "pos": "M",
         "nat": "BEL",
         "p": "MC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Billy",
         "last": "Mitchall",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Japhet",
         "last": "Tangango",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Josh",
         "last": "Cobern",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Joe",
         "last": "Bryen",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Ryan",
         "last": "Lenard",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Macaulay",
         "last": "Langstaf",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Camiel",
         "last": "Neghly",
         "pos": "F",
         "nat": "NED",
         "p": "AML",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Luke",
         "last": "Cundel",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2002,
         "ovr": 68,
         "pot": 71
        }
       ]
      },
      {
       "name": "Hulle City",
       "short": "Hulle",
       "city": "Hull",
       "colors": [
        "#f5a12d",
        "#000000"
       ],
       "players": [
        {
         "first": "Oli",
         "last": "McBurny",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Joe",
         "last": "Gelhart",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2002,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Ivor",
         "last": "Pandor",
         "pos": "G",
         "nat": "CRO",
         "p": "GK",
         "born": 2000,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Matt",
         "last": "Crookes",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Regan",
         "last": "Slatter",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Charlie",
         "last": "Hughs",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2003,
         "ovr": 69,
         "pot": 75
        },
        {
         "first": "John",
         "last": "Eagan",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 1992,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Lewie",
         "last": "Coyl",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Kyle",
         "last": "Josef",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Ryan",
         "last": "Gyles",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Semi",
         "last": "Ajay",
         "pos": "D",
         "nat": "NGA",
         "p": "DC",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "John",
         "last": "Lundstrum",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Mohamed",
         "last": "Belumi",
         "pos": "F",
         "nat": "ALG",
         "p": "AMR",
         "born": 2002,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Liam",
         "last": "Milar",
         "pos": "F",
         "nat": "CAN",
         "p": "AML",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        }
       ]
      },
      {
       "name": "Wrexam",
       "short": "Wrexam",
       "city": "Wrexham",
       "colors": [
        "#d71920",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Kieffer",
         "last": "Moor",
         "pos": "F",
         "nat": "WAL",
         "p": "ST",
         "born": 1992,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Josh",
         "last": "Windas",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Nathan",
         "last": "Broadhed",
         "pos": "F",
         "nat": "WAL",
         "p": "AML",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Lewis",
         "last": "O'Bryen",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Ben",
         "last": "Sheef",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Arthur",
         "last": "Okonkwa",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2001,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Callum",
         "last": "Doyl",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2003,
         "ovr": 69,
         "pot": 75
        },
        {
         "first": "Max",
         "last": "Clewerth",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2002,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Sam",
         "last": "Smithe",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Liberato",
         "last": "Cacache",
         "pos": "D",
         "nat": "NZL",
         "p": "DL",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Danny",
         "last": "Warde",
         "pos": "G",
         "nat": "WAL",
         "p": "GK",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Ryan",
         "last": "Longmen",
         "pos": "D",
         "nat": "ENG",
         "p": "WBR",
         "born": 2000,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "George",
         "last": "Dobsen",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Dominic",
         "last": "Hyem",
         "pos": "D",
         "nat": "SCO",
         "p": "DC",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Issa",
         "last": "Kabora",
         "pos": "D",
         "nat": "BFA",
         "p": "DR",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        }
       ]
      },
      {
       "name": "Birmingam City",
       "short": "Birmingam",
       "city": "Birmingham",
       "colors": [
        "#0000ff",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Jay",
         "last": "Stansfeld",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2002,
         "ovr": 71,
         "pot": 76
        },
        {
         "first": "Demarai",
         "last": "Grey",
         "pos": "F",
         "nat": "JAM",
         "p": "AMR",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Kyogo",
         "last": "Furuhasi",
         "pos": "F",
         "nat": "JPN",
         "p": "ST",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Seung-ho",
         "last": "Paek",
         "pos": "M",
         "nat": "KOR",
         "p": "MC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Tomoki",
         "last": "Iwato",
         "pos": "M",
         "nat": "JPN",
         "p": "DM",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Christoph",
         "last": "Klarrer",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Marvin",
         "last": "Duksch",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Bright",
         "last": "Osayi-Samuell",
         "pos": "D",
         "nat": "NGA",
         "p": "DR",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Alex",
         "last": "Cochran",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Ryan",
         "last": "Alsop",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "James",
         "last": "Beadel",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2004,
         "ovr": 68,
         "pot": 77
        },
        {
         "first": "Ethan",
         "last": "Lairde",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2001,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Phil",
         "last": "Neuman",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Tommy",
         "last": "Doyel",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Willum",
         "last": "Willumsen",
         "pos": "F",
         "nat": "ISL",
         "p": "AMC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        }
       ]
      },
      {
       "name": "Shefield United",
       "short": "Shefield Utd",
       "city": "Sheffield",
       "colors": [
        "#ee2737",
        "#000000"
       ],
       "players": [
        {
         "first": "Gustavo",
         "last": "Hammer",
         "pos": "F",
         "nat": "NED",
         "p": "AMC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Callum",
         "last": "O'Hair",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Tyrese",
         "last": "Campbel",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Michael",
         "last": "Coopper",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 1999,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Patrick",
         "last": "Bamferd",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1993,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Tom",
         "last": "Canon",
         "pos": "F",
         "nat": "IRL",
         "p": "ST",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Sydie",
         "last": "Pek",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 2004,
         "ovr": 69,
         "pot": 76
        },
        {
         "first": "Harrison",
         "last": "Burows",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2002,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Femi",
         "last": "Seriky",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Tom",
         "last": "Davyes",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Andre",
         "last": "Brokes",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Mark",
         "last": "McGuiness",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Tyler",
         "last": "Bindan",
         "pos": "D",
         "nat": "NZL",
         "p": "DC",
         "born": 2005,
         "ovr": 67,
         "pot": 75
        },
        {
         "first": "Danny",
         "last": "Ingz",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Leicestar City",
       "short": "Leicestar",
       "city": "Leicester",
       "colors": [
        "#003090",
        "#fdbe11"
       ],
       "players": [
        {
         "first": "Abdul",
         "last": "Fatawo",
         "pos": "F",
         "nat": "GHA",
         "p": "AMR",
         "born": 2004,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Jordan",
         "last": "Ayeu",
         "pos": "F",
         "nat": "GHA",
         "p": "ST",
         "born": 1991,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Harry",
         "last": "Wincks",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Ricardo",
         "last": "Pereyra",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jakub",
         "last": "Stolarczik",
         "pos": "G",
         "nat": "POL",
         "p": "GK",
         "born": 2000,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Patson",
         "last": "Dakka",
         "pos": "F",
         "nat": "ZAM",
         "p": "ST",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Oliver",
         "last": "Skip",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Wout",
         "last": "Faas",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jannik",
         "last": "Vestergard",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Stephy",
         "last": "Mavidydi",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Bobby",
         "last": "De Cordova-Reed",
         "pos": "F",
         "nat": "JAM",
         "p": "AMC",
         "born": 1993,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Luke",
         "last": "Thomass",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2001,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Caleb",
         "last": "Okoly",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2001,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Jordan",
         "last": "Jeymes",
         "pos": "M",
         "nat": "WAL",
         "p": "MC",
         "born": 2004,
         "ovr": 70,
         "pot": 76
        },
        {
         "first": "Asmir",
         "last": "Begovik",
         "pos": "G",
         "nat": "BIH",
         "p": "GK",
         "born": 1987,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "West Bromwick Albion",
       "short": "West Bromm",
       "city": "West Bromwich",
       "colors": [
        "#122f67",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Alex",
         "last": "Mowat",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jayson",
         "last": "Molumbey",
         "pos": "M",
         "nat": "IRL",
         "p": "MC",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Mikey",
         "last": "Jonston",
         "pos": "F",
         "nat": "IRL",
         "p": "AML",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Isaac",
         "last": "Pryce",
         "pos": "F",
         "nat": "NIR",
         "p": "AMC",
         "born": 2003,
         "ovr": 70,
         "pot": 76
        },
        {
         "first": "Josh",
         "last": "Griffits",
         "pos": "G",
         "nat": "ENG",
         "p": "GK",
         "born": 2001,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Aune",
         "last": "Hegebo",
         "pos": "F",
         "nat": "NOR",
         "p": "ST",
         "born": 2001,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Karlan",
         "last": "Grante",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Josh",
         "last": "Majah",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Callum",
         "last": "Stiles",
         "pos": "D",
         "nat": "HUN",
         "p": "DL",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Nat",
         "last": "Philips",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "George",
         "last": "Cambell",
         "pos": "D",
         "nat": "USA",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Jed",
         "last": "Wallas",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Chris",
         "last": "Mepam",
         "pos": "D",
         "nat": "WAL",
         "p": "DC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Alfie",
         "last": "Gilchrest",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        }
       ]
      },
      {
       "name": "Norwitch City",
       "short": "Norwitch",
       "city": "Norwich",
       "colors": [
        "#fff200",
        "#00a650"
       ],
       "players": [
        {
         "first": "Josh",
         "last": "Sargant",
         "pos": "F",
         "nat": "USA",
         "p": "ST",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Kenny",
         "last": "McLeen",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Vladan",
         "last": "Kovacevik",
         "pos": "G",
         "nat": "BIH",
         "p": "GK",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Jovon",
         "last": "Makamma",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2004,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Mathias",
         "last": "Kvistgarden",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2002,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Jack",
         "last": "Stacy",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Harry",
         "last": "Darlinge",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1999,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Ante",
         "last": "Crnak",
         "pos": "F",
         "nat": "CRO",
         "p": "ST",
         "born": 2003,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Jakov",
         "last": "Medik",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Kellen",
         "last": "Fischer",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2004,
         "ovr": 68,
         "pot": 74
        },
        {
         "first": "Emiliano",
         "last": "Marcondez",
         "pos": "F",
         "nat": "DEN",
         "p": "AMC",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Jacob",
         "last": "Wrigt",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2005,
         "ovr": 66,
         "pot": 74
        },
        {
         "first": "Oscar",
         "last": "Schwartow",
         "pos": "F",
         "nat": "DEN",
         "p": "AMR",
         "born": 2006,
         "ovr": 66,
         "pot": 76
        },
        {
         "first": "Ben",
         "last": "Chrisen",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 2004,
         "ovr": 66,
         "pot": 72
        },
        {
         "first": "Pelle",
         "last": "Matsson",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        }
       ]
      },
      {
       "name": "Bristal City",
       "short": "Bristal",
       "city": "Bristol",
       "colors": [
        "#e21a23",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Scott",
         "last": "Twyne",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Jason",
         "last": "Knighte",
         "pos": "M",
         "nat": "IRL",
         "p": "MC",
         "born": 2001,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Anis",
         "last": "Mehmety",
         "pos": "F",
         "nat": "ALB",
         "p": "AML",
         "born": 2001,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Radek",
         "last": "Vitec",
         "pos": "G",
         "nat": "CZE",
         "p": "GK",
         "born": 2003,
         "ovr": 70,
         "pot": 77
        },
        {
         "first": "Rob",
         "last": "Dicky",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Zak",
         "last": "Viner",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Max",
         "last": "Byrd",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Emil",
         "last": "Rijs",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Sinclair",
         "last": "Armstrang",
         "pos": "F",
         "nat": "IRL",
         "p": "ST",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Ross",
         "last": "McCrory",
         "pos": "D",
         "nat": "SCO",
         "p": "DR",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Mark",
         "last": "Sykis",
         "pos": "F",
         "nat": "IRL",
         "p": "AMR",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Cameron",
         "last": "Pringe",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "George",
         "last": "Taner",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Yu",
         "last": "Hirakawo",
         "pos": "F",
         "nat": "JPN",
         "p": "AML",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Rob",
         "last": "Atkinsen",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "Stoak City",
       "short": "Stoak",
       "city": "Stoke-on-Trent",
       "colors": [
        "#e03a3e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Viktor",
         "last": "Johansen",
         "pos": "G",
         "nat": "SWE",
         "p": "GK",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Million",
         "last": "Manhuf",
         "pos": "F",
         "nat": "NED",
         "p": "AMR",
         "born": 2002,
         "ovr": 71,
         "pot": 75
        },
        {
         "first": "Jun-ho",
         "last": "Bay",
         "pos": "F",
         "nat": "KOR",
         "p": "AMC",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Lewis",
         "last": "Bakar",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Sorba",
         "last": "Tomas",
         "pos": "F",
         "nat": "WAL",
         "p": "AMR",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Ben",
         "last": "Wilmott",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1999,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Tatsuki",
         "last": "Seku",
         "pos": "M",
         "nat": "JPN",
         "p": "DM",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Ben",
         "last": "Pearsen",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Divin",
         "last": "Mubamma",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2004,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Aaron",
         "last": "Creswell",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1989,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Bosun",
         "last": "Lawel",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 2003,
         "ovr": 68,
         "pot": 74
        },
        {
         "first": "Junior",
         "last": "Tchamadeo",
         "pos": "D",
         "nat": "CMR",
         "p": "DR",
         "born": 2003,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Ashley",
         "last": "Phillipps",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2005,
         "ovr": 67,
         "pot": 77
        },
        {
         "first": "Eric",
         "last": "Bocatt",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Robert",
         "last": "Bozenyk",
         "pos": "F",
         "nat": "SVK",
         "p": "ST",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        }
       ]
      },
      {
       "name": "Darby County",
       "short": "Darby",
       "city": "Derby",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Carlton",
         "last": "Moriss",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Ben",
         "last": "Brereton Dias",
         "pos": "F",
         "nat": "CHI",
         "p": "ST",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Jacob",
         "last": "Zeterstrom",
         "pos": "G",
         "nat": "SWE",
         "p": "GK",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Patrick",
         "last": "Agyeman",
         "pos": "F",
         "nat": "USA",
         "p": "ST",
         "born": 2000,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Ebou",
         "last": "Adamms",
         "pos": "M",
         "nat": "GAM",
         "p": "DM",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Matt",
         "last": "Clarcke",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Craig",
         "last": "Forsythe",
         "pos": "D",
         "nat": "SCO",
         "p": "DL",
         "born": 1989,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Lewis",
         "last": "Travies",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Callum",
         "last": "Eldar",
         "pos": "D",
         "nat": "AUS",
         "p": "DL",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Rhian",
         "last": "Brewstar",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2000,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Bobby",
         "last": "Clarc",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2005,
         "ovr": 68,
         "pot": 77
        },
        {
         "first": "Sondre",
         "last": "Langaz",
         "pos": "D",
         "nat": "NOR",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Dion",
         "last": "Sandersen",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "David",
         "last": "Ozo",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 2005,
         "ovr": 67,
         "pot": 76
        }
       ]
      },
      {
       "name": "Watfort",
       "short": "Watfort",
       "city": "Watford",
       "colors": [
        "#fbee23",
        "#ed2127"
       ],
       "players": [
        {
         "first": "Imran",
         "last": "Luza",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Edo",
         "last": "Kayemba",
         "pos": "M",
         "nat": "COD",
         "p": "MC",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Kwadwo",
         "last": "Bah",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 2003,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Egil",
         "last": "Selvick",
         "pos": "G",
         "nat": "NOR",
         "p": "GK",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Nestory",
         "last": "Irankundo",
         "pos": "F",
         "nat": "AUS",
         "p": "AMR",
         "born": 2006,
         "ovr": 69,
         "pot": 80
        },
        {
         "first": "Mamadou",
         "last": "Dumbia",
         "pos": "F",
         "nat": "MLI",
         "p": "ST",
         "born": 2006,
         "ovr": 67,
         "pot": 78
        },
        {
         "first": "Rocco",
         "last": "Vatta",
         "pos": "F",
         "nat": "IRL",
         "p": "AMC",
         "born": 2005,
         "ovr": 68,
         "pot": 77
        },
        {
         "first": "Luca",
         "last": "Kjerumgard",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2003,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Mattie",
         "last": "Polock",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Jeremy",
         "last": "Ngakya",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Giorgi",
         "last": "Chakvetadza",
         "pos": "F",
         "nat": "GEO",
         "p": "AMC",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Moussa",
         "last": "Sisoko",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1989,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "James",
         "last": "Abankwa",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 2004,
         "ovr": 67,
         "pot": 73
        },
        {
         "first": "Marc",
         "last": "Bolla",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Hector",
         "last": "Kyprianu",
         "pos": "M",
         "nat": "CYP",
         "p": "MC",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        }
       ]
      },
      {
       "name": "Swansee City",
       "short": "Swansee",
       "city": "Swansea",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Zan",
         "last": "Vipotnic",
         "pos": "F",
         "nat": "SVN",
         "p": "ST",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Liam",
         "last": "Culen",
         "pos": "F",
         "nat": "WAL",
         "p": "ST",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Goncalo",
         "last": "Franko",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Lawrence",
         "last": "Vigoroux",
         "pos": "G",
         "nat": "CHI",
         "p": "GK",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Ronald",
         "last": "Pereyra",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 2001,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Ben",
         "last": "Cabanga",
         "pos": "D",
         "nat": "WAL",
         "p": "DC",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Ethan",
         "last": "Galbreith",
         "pos": "M",
         "nat": "NIR",
         "p": "MC",
         "born": 2001,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Josh",
         "last": "Tymen",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Josh",
         "last": "Keye",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Ji-sung",
         "last": "Eum",
         "pos": "F",
         "nat": "KOR",
         "p": "AML",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Jay",
         "last": "Fultan",
         "pos": "M",
         "nat": "SCO",
         "p": "DM",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Zeidane",
         "last": "Inusa",
         "pos": "F",
         "nat": "SWE",
         "p": "AML",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Cameron",
         "last": "Burges",
         "pos": "D",
         "nat": "AUS",
         "p": "DC",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Marko",
         "last": "Stamenik",
         "pos": "M",
         "nat": "NZL",
         "p": "DM",
         "born": 2002,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Adam",
         "last": "Ida",
         "pos": "F",
         "nat": "IRL",
         "p": "ST",
         "born": 2001,
         "ovr": 70,
         "pot": 72
        }
       ]
      },
      {
       "name": "Queens Park Rengers",
       "short": "QP Rengers",
       "city": "London",
       "colors": [
        "#1d5ba4",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Ilias",
         "last": "Chaire",
         "pos": "F",
         "nat": "MAR",
         "p": "AMC",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Karamoko",
         "last": "Dembela",
         "pos": "F",
         "nat": "SCO",
         "p": "AMR",
         "born": 2003,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Nicolas",
         "last": "Madsan",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2000,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Jimmy",
         "last": "Dunn",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Koki",
         "last": "Saitu",
         "pos": "F",
         "nat": "JPN",
         "p": "AML",
         "born": 2001,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Richard",
         "last": "Konne",
         "pos": "F",
         "nat": "CIV",
         "p": "ST",
         "born": 2003,
         "ovr": 69,
         "pot": 75
        },
        {
         "first": "Paul",
         "last": "Nardy",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Sam",
         "last": "Feild",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Jonathan",
         "last": "Varan",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Rumarn",
         "last": "Burell",
         "pos": "F",
         "nat": "JAM",
         "p": "ST",
         "born": 2000,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Steve",
         "last": "Cooke",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1991,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Liam",
         "last": "Morrisen",
         "pos": "D",
         "nat": "SCO",
         "p": "DC",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Kwame",
         "last": "Poko",
         "pos": "F",
         "nat": "GHA",
         "p": "AMR",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Amadou",
         "last": "Mbenge",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2002,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Rhys",
         "last": "Norrington-Davis",
         "pos": "D",
         "nat": "WAL",
         "p": "DL",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        }
       ]
      }
     ]
    }
   ],
   "wealth": 1.5,
   "foreignLimit": 0
  },
  {
   "code": "GER",
   "name": "Almanya",
   "firstNames": [
    "Lukas",
    "Leon",
    "Finn",
    "Jonas",
    "Paul",
    "Elias",
    "Felix",
    "Noah",
    "Maximilian",
    "Ben",
    "Tim",
    "Jan",
    "Niklas",
    "Moritz",
    "Julian",
    "Philipp",
    "Tobias",
    "Florian",
    "Sebastian",
    "Daniel",
    "Alexander",
    "Christian",
    "Michael",
    "Stefan",
    "Thomas",
    "Andreas",
    "Markus",
    "Matthias",
    "Martin",
    "Patrick",
    "Dennis",
    "Marcel",
    "Kevin",
    "Dominik",
    "Fabian",
    "Simon",
    "David",
    "Johannes",
    "Benjamin",
    "Nico",
    "Marco",
    "Sven",
    "Lars",
    "Jens",
    "Uwe",
    "Klaus",
    "Dirk",
    "Holger",
    "Rainer",
    "Bernd",
    "Frank",
    "Oliver",
    "Kai",
    "Timo",
    "Robin",
    "Marvin",
    "Erik",
    "Henrik",
    "Malte",
    "Ole",
    "Hannes",
    "Jakob",
    "Anton",
    "Emil",
    "Oskar",
    "Karl",
    "Friedrich",
    "Konstantin",
    "Vincent",
    "Leonard",
    "Mats",
    "Till",
    "Lennart",
    "Jannik",
    "Nils",
    "Torben",
    "Bastian",
    "Christoph",
    "Georg",
    "Volker"
   ],
   "lastNames": [
    "Müller",
    "Schmidt",
    "Schneider",
    "Fischer",
    "Weber",
    "Meyer",
    "Wagner",
    "Becker",
    "Schulz",
    "Hoffmann",
    "Schäfer",
    "Koch",
    "Bauer",
    "Richter",
    "Klein",
    "Wolf",
    "Schröder",
    "Neumann",
    "Schwarz",
    "Zimmermann",
    "Braun",
    "Krüger",
    "Hofmann",
    "Hartmann",
    "Lange",
    "Schmitt",
    "Werner",
    "Schmitz",
    "Krause",
    "Meier",
    "Lehmann",
    "Schmid",
    "Schulze",
    "Maier",
    "Köhler",
    "Herrmann",
    "König",
    "Walter",
    "Mayer",
    "Huber",
    "Kaiser",
    "Fuchs",
    "Peters",
    "Lang",
    "Scholz",
    "Möller",
    "Weiß",
    "Jung",
    "Hahn",
    "Schubert",
    "Vogel",
    "Friedrich",
    "Keller",
    "Günther",
    "Frank",
    "Berger",
    "Winkler",
    "Roth",
    "Beck",
    "Lorenz",
    "Baumann",
    "Franke",
    "Albrecht",
    "Schuster",
    "Simon",
    "Ludwig",
    "Böhm",
    "Winter",
    "Kraus",
    "Martin",
    "Schumacher",
    "Krämer",
    "Vogt",
    "Stein",
    "Jäger",
    "Otto",
    "Sommer",
    "Groß",
    "Seidel",
    "Heinrich",
    "Brandt",
    "Haas",
    "Schreiber",
    "Graf",
    "Dietrich",
    "Ziegler",
    "Kuhn",
    "Kühn",
    "Pohl",
    "Engel",
    "Horn",
    "Busch",
    "Bergmann",
    "Voigt",
    "Sauer",
    "Arnold",
    "Wolff",
    "Pfeiffer",
    "Lindner",
    "Hagedorn"
   ],
   "blockedNames": [
    "Thomas Müller",
    "Philipp Lahm",
    "Bastian Schweinsteiger",
    "Manuel Neuer",
    "Marco Reus",
    "Timo Werner",
    "Kai Havertz",
    "Leon Goretzka",
    "Julian Brandt",
    "Julian Draxler",
    "Niklas Süle",
    "Jonas Hofmann",
    "Florian Wirtz",
    "Lukas Podolski",
    "Michael Ballack",
    "Oliver Kahn",
    "Jens Lehmann",
    "Lothar Matthäus",
    "Andreas Brehme",
    "Stefan Effenberg",
    "Christoph Kramer",
    "Sebastian Kehl",
    "Kevin Volland",
    "Kevin Trapp",
    "Robin Koch",
    "Lars Bender",
    "Sven Bender",
    "Marcel Schmelzer",
    "Patrick Herrmann",
    "Dennis Schröder",
    "Oliver Baumann",
    "Fabian Klos",
    "Christian Günter",
    "Nico Schulz",
    "Tim Kleindienst",
    "Marvin Ducksch",
    "Felix Kroos",
    "Andreas Möller",
    "Thomas Hitzlsperger",
    "Simon Rolfes"
   ],
   "cities": [
    {
     "name": "Berlin",
     "pop": 3700
    },
    {
     "name": "Hamburg",
     "pop": 1900
    },
    {
     "name": "München",
     "pop": 1500
    },
    {
     "name": "Köln",
     "pop": 1080
    },
    {
     "name": "Frankfurt",
     "pop": 770
    },
    {
     "name": "Stuttgart",
     "pop": 630
    },
    {
     "name": "Düsseldorf",
     "pop": 620
    },
    {
     "name": "Leipzig",
     "pop": 600
    },
    {
     "name": "Dortmund",
     "pop": 590
    },
    {
     "name": "Essen",
     "pop": 580
    },
    {
     "name": "Bremen",
     "pop": 570
    },
    {
     "name": "Dresden",
     "pop": 560
    },
    {
     "name": "Hannover",
     "pop": 540
    },
    {
     "name": "Nürnberg",
     "pop": 520
    },
    {
     "name": "Duisburg",
     "pop": 500
    },
    {
     "name": "Bochum",
     "pop": 365
    },
    {
     "name": "Wuppertal",
     "pop": 355
    },
    {
     "name": "Bielefeld",
     "pop": 335
    },
    {
     "name": "Bonn",
     "pop": 330
    },
    {
     "name": "Münster",
     "pop": 315
    },
    {
     "name": "Mannheim",
     "pop": 310
    },
    {
     "name": "Karlsruhe",
     "pop": 308
    },
    {
     "name": "Augsburg",
     "pop": 296
    },
    {
     "name": "Wiesbaden",
     "pop": 278
    },
    {
     "name": "Mönchengladbach",
     "pop": 261
    },
    {
     "name": "Gelsenkirchen",
     "pop": 260
    },
    {
     "name": "Aachen",
     "pop": 249
    },
    {
     "name": "Braunschweig",
     "pop": 249
    },
    {
     "name": "Kiel",
     "pop": 247
    },
    {
     "name": "Chemnitz",
     "pop": 245
    },
    {
     "name": "Magdeburg",
     "pop": 237
    },
    {
     "name": "Freiburg",
     "pop": 231
    },
    {
     "name": "Krefeld",
     "pop": 227
    },
    {
     "name": "Mainz",
     "pop": 218
    },
    {
     "name": "Lübeck",
     "pop": 217
    },
    {
     "name": "Erfurt",
     "pop": 214
    },
    {
     "name": "Rostock",
     "pop": 209
    },
    {
     "name": "Kassel",
     "pop": 201
    },
    {
     "name": "Saarbrücken",
     "pop": 180
    },
    {
     "name": "Regensburg",
     "pop": 153
    }
   ],
   "clubPatterns": [
    "{word} {city}",
    "SV {word} {city}",
    "FC {word} {city}",
    "{word} {city}",
    "TSV {word} {city}"
   ],
   "clubWords": [
    "Adler",
    "Falken",
    "Greif",
    "Nordstern",
    "Kometen",
    "Eiche",
    "Rheingold",
    "Sturmvogel",
    "Hanseaten",
    "Morgenrot",
    "Eisenhammer",
    "Silberpfeil",
    "Windrose",
    "Leuchtturm",
    "Habicht",
    "Kranich",
    "Steinbock",
    "Luchs",
    "Bussard",
    "Merkur",
    "Orion",
    "Pegasus",
    "Meteor",
    "Blitz",
    "Donner",
    "Granit",
    "Basalt",
    "Sturmflut",
    "Bergfalke",
    "Seeadler",
    "Wildgans",
    "Rotfuchs",
    "Schwarzwald",
    "Nordlicht",
    "Abendstern",
    "Feuervogel",
    "Eisvogel",
    "Sperber",
    "Rotmilan",
    "Wanderfalke",
    "Hirsch",
    "Keiler",
    "Wisent",
    "Marder",
    "Dachs",
    "Biber",
    "Otter",
    "Reiher"
   ],
   "blockedClubs": [
    "FC Bayern München",
    "Borussia Dortmund",
    "RB Leipzig",
    "Bayer Leverkusen",
    "Eintracht Frankfurt",
    "VfB Stuttgart",
    "Hamburger SV",
    "Werder Bremen",
    "FC Schalke 04",
    "Borussia Mönchengladbach",
    "1. FC Köln",
    "Hertha BSC",
    "Union Berlin",
    "VfL Wolfsburg",
    "SC Freiburg",
    "FC Augsburg",
    "Mainz 05",
    "Hannover 96",
    "1. FC Nürnberg",
    "Fortuna Düsseldorf",
    "VfL Bochum",
    "Arminia Bielefeld",
    "Dynamo Dresden",
    "Hansa Rostock",
    "Karlsruher SC",
    "Eintracht Braunschweig",
    "Holstein Kiel",
    "MSV Duisburg",
    "Rot-Weiss Essen",
    "Alemannia Aachen",
    "1. FC Magdeburg",
    "Chemnitzer FC",
    "Waldhof Mannheim",
    "Preußen Münster",
    "Jahn Regensburg",
    "1. FC Saarbrücken",
    "Wuppertaler SV",
    "Rot-Weiß Erfurt",
    "VfB Lübeck",
    "Hessen Kassel"
   ],
   "colors": [
    [
     "#c62828",
     "#ffffff"
    ],
    [
     "#1565c0",
     "#ffffff"
    ],
    [
     "#f9a825",
     "#1a237e"
    ],
    [
     "#2e7d32",
     "#ffffff"
    ],
    [
     "#111111",
     "#f5f5f5"
    ],
    [
     "#6a1b9a",
     "#ffffff"
    ],
    [
     "#ef6c00",
     "#111111"
    ],
    [
     "#00838f",
     "#ffffff"
    ],
    [
     "#ad1457",
     "#ffffff"
    ],
    [
     "#283593",
     "#fdd835"
    ],
    [
     "#4e342e",
     "#ffe0b2"
    ],
    [
     "#00695c",
     "#fdd835"
    ],
    [
     "#b71c1c",
     "#111111"
    ],
    [
     "#0d47a1",
     "#e53935"
    ],
    [
     "#1b5e20",
     "#fbc02d"
    ],
    [
     "#37474f",
     "#ffffff"
    ],
    [
     "#d84315",
     "#ffffff"
    ],
    [
     "#4527a0",
     "#ffb300"
    ],
    [
     "#558b2f",
     "#111111"
    ],
    [
     "#0277bd",
     "#ffeb3b"
    ],
    [
     "#880e4f",
     "#90caf9"
    ],
    [
     "#f57f17",
     "#2e7d32"
    ],
    [
     "#263238",
     "#ef5350"
    ],
    [
     "#5d4037",
     "#ffffff"
    ],
    [
     "#1e88e5",
     "#111111"
    ],
    [
     "#e53935",
     "#fdd835"
    ],
    [
     "#00796b",
     "#ffffff"
    ],
    [
     "#7b1fa2",
     "#fdd835"
    ],
    [
     "#3949ab",
     "#ffffff"
    ],
    [
     "#c0ca33",
     "#1b5e20"
    ]
   ],
   "leagues": [
    {
     "name": "Almanya Birinci Ligi",
     "short": "GER 1",
     "clubs": 18,
     "promoted": 0,
     "relegated": 3,
     "weekday": 5,
     "repTop": 9000,
     "repBottom": 6000,
     "teams": [
      {
       "name": "FC Bayren Münchem",
       "short": "Bayren M.",
       "city": "München",
       "colors": [
        "#dc052d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Hary",
         "last": "Kaine",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1993,
         "ovr": 90,
         "pot": 90
        },
        {
         "first": "Jamal",
         "last": "Musialla",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2003,
         "ovr": 88,
         "pot": 92
        },
        {
         "first": "Michael",
         "last": "Olisse",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2001,
         "ovr": 88,
         "pot": 91
        },
        {
         "first": "Joshua",
         "last": "Kimich",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1995,
         "ovr": 87,
         "pot": 87
        },
        {
         "first": "Luiz",
         "last": "Dias",
         "pos": "F",
         "nat": "COL",
         "p": "AML",
         "born": 1997,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Manuel",
         "last": "Neuar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1986,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Dayot",
         "last": "Upamekano",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1998,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Jonatan",
         "last": "Tha",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1996,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Alphonso",
         "last": "Daviss",
         "pos": "D",
         "nat": "CAN",
         "p": "DL",
         "born": 2000,
         "ovr": 83,
         "pot": 84
        },
        {
         "first": "Aleksandar",
         "last": "Pavlovich",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2004,
         "ovr": 82,
         "pot": 87
        },
        {
         "first": "Leon",
         "last": "Goretzke",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1995,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Serge",
         "last": "Gnabri",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 1995,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Konrad",
         "last": "Leimer",
         "pos": "D",
         "nat": "AUT",
         "p": "DR",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Min-jae",
         "last": "Kimm",
         "pos": "D",
         "nat": "KOR",
         "p": "DC",
         "born": 1996,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Josip",
         "last": "Stanisich",
         "pos": "D",
         "nat": "CRO",
         "p": "DR",
         "born": 2000,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Nicolas",
         "last": "Jakson",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2001,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Lennart",
         "last": "Karle",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2008,
         "ovr": 76,
         "pot": 90
        },
        {
         "first": "Jonas",
         "last": "Urbik",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2003,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Raphael",
         "last": "Guereiro",
         "pos": "D",
         "nat": "POR",
         "p": "DL",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Tom",
         "last": "Bischoff",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Hiroki",
         "last": "Itto",
         "pos": "D",
         "nat": "JPN",
         "p": "DC",
         "born": 1999,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Sven",
         "last": "Ulraich",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1988,
         "ovr": 70,
         "pot": 70
        }
       ]
      },
      {
       "name": "Borusia Dortmond",
       "short": "Dortmond",
       "city": "Dortmund",
       "colors": [
        "#fde100",
        "#000000"
       ],
       "players": [
        {
         "first": "Gregor",
         "last": "Kobell",
         "pos": "G",
         "nat": "SUI",
         "p": "GK",
         "born": 1997,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Nico",
         "last": "Schloterbeck",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1999,
         "ovr": 85,
         "pot": 86
        },
        {
         "first": "Serhou",
         "last": "Guirasy",
         "pos": "F",
         "nat": "GUI",
         "p": "ST",
         "born": 1996,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Karim",
         "last": "Adeyemy",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2002,
         "ovr": 81,
         "pot": 84
        },
        {
         "first": "Julian",
         "last": "Brant",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1996,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Felix",
         "last": "Nmeca",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1999,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Waldemar",
         "last": "Antun",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Marcel",
         "last": "Sabitzar",
         "pos": "M",
         "nat": "AUT",
         "p": "MC",
         "born": 1994,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Julian",
         "last": "Ryersen",
         "pos": "D",
         "nat": "NOR",
         "p": "DR",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Daniel",
         "last": "Svenson",
         "pos": "D",
         "nat": "SWE",
         "p": "DL",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Emre",
         "last": "Chan",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1994,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Jobe",
         "last": "Belingam",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2005,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Maximilian",
         "last": "Bayer",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2002,
         "ovr": 80,
         "pot": 83
        },
        {
         "first": "Ramy",
         "last": "Bensebainy",
         "pos": "D",
         "nat": "ALG",
         "p": "DL",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Pascal",
         "last": "Gros",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1991,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Niklas",
         "last": "Süele",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Carney",
         "last": "Chukwuemeca",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2003,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Fabio",
         "last": "Sylva",
         "pos": "F",
         "nat": "POR",
         "p": "ST",
         "born": 2002,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Yan",
         "last": "Coutto",
         "pos": "D",
         "nat": "BRA",
         "p": "DR",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Alexander",
         "last": "Mayar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Salih",
         "last": "Özcann",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Julien",
         "last": "Duranvile",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 2006,
         "ovr": 72,
         "pot": 82
        },
        {
         "first": "Patrick",
         "last": "Drewez",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "Bayer Leverkusan",
       "short": "Leverkusan",
       "city": "Leverkusen",
       "colors": [
        "#e32221",
        "#000000"
       ],
       "players": [
        {
         "first": "Alejandro",
         "last": "Grimalda",
         "pos": "D",
         "nat": "ESP",
         "p": "WBL",
         "born": 1995,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Patrik",
         "last": "Schik",
         "pos": "F",
         "nat": "CZE",
         "p": "ST",
         "born": 1996,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Edmond",
         "last": "Tapsobe",
         "pos": "D",
         "nat": "BFA",
         "p": "DC",
         "born": 1999,
         "ovr": 81,
         "pot": 82
        },
        {
         "first": "Mark",
         "last": "Fleken",
         "pos": "G",
         "nat": "NED",
         "p": "GK",
         "born": 1993,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Jarell",
         "last": "Quansa",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2003,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Exequiel",
         "last": "Palasios",
         "pos": "M",
         "nat": "ARG",
         "p": "MC",
         "born": 1998,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Robert",
         "last": "Andrisch",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1994,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Aleix",
         "last": "Garsia",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Malik",
         "last": "Tilman",
         "pos": "F",
         "nat": "USA",
         "p": "AMC",
         "born": 2002,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Ibrahim",
         "last": "Mazza",
         "pos": "F",
         "nat": "ALG",
         "p": "AMC",
         "born": 2005,
         "ovr": 77,
         "pot": 85
        },
        {
         "first": "Christian",
         "last": "Kofan",
         "pos": "F",
         "nat": "CMR",
         "p": "ST",
         "born": 2006,
         "ovr": 75,
         "pot": 86
        },
        {
         "first": "Eliesse",
         "last": "Ben Segir",
         "pos": "F",
         "nat": "MAR",
         "p": "AMC",
         "born": 2005,
         "ovr": 76,
         "pot": 83
        },
        {
         "first": "Loic",
         "last": "Baddé",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2000,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Ernest",
         "last": "Pokku",
         "pos": "F",
         "nat": "NED",
         "p": "AML",
         "born": 2004,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Nathan",
         "last": "Tela",
         "pos": "F",
         "nat": "NGA",
         "p": "AMR",
         "born": 1999,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Jonas",
         "last": "Hofman",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1992,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Lucas",
         "last": "Vaskez",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1991,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Janis",
         "last": "Blaswik",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Equi",
         "last": "Fernandes",
         "pos": "M",
         "nat": "ARG",
         "p": "DM",
         "born": 2002,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Jeanuel",
         "last": "Belosian",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 74,
         "pot": 82
        },
        {
         "first": "Axel",
         "last": "Tappe",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2007,
         "ovr": 68,
         "pot": 80
        },
        {
         "first": "Martin",
         "last": "Terier",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Niklas",
         "last": "Lombb",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1993,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "RB Leibzig",
       "short": "Leibzig",
       "city": "Leipzig",
       "colors": [
        "#ffffff",
        "#dd0741"
       ],
       "players": [
        {
         "first": "Yan",
         "last": "Diomanda",
         "pos": "F",
         "nat": "CIV",
         "p": "AMR",
         "born": 2006,
         "ovr": 80,
         "pot": 90
        },
        {
         "first": "David",
         "last": "Raumm",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1998,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Willi",
         "last": "Orbann",
         "pos": "D",
         "nat": "HUN",
         "p": "DC",
         "born": 1992,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Castello",
         "last": "Lukebba",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2002,
         "ovr": 80,
         "pot": 84
        },
        {
         "first": "Peter",
         "last": "Gulaczi",
         "pos": "G",
         "nat": "HUN",
         "p": "GK",
         "born": 1990,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Christoph",
         "last": "Baumgartnar",
         "pos": "F",
         "nat": "AUT",
         "p": "AMC",
         "born": 1999,
         "ovr": 80,
         "pot": 81
        },
        {
         "first": "Xaver",
         "last": "Schlagar",
         "pos": "M",
         "nat": "AUT",
         "p": "DM",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Nicolas",
         "last": "Seiwalt",
         "pos": "M",
         "nat": "AUT",
         "p": "DM",
         "born": 2001,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Antonio",
         "last": "Nussa",
         "pos": "F",
         "nat": "NOR",
         "p": "AML",
         "born": 2005,
         "ovr": 79,
         "pot": 86
        },
        {
         "first": "Romulo",
         "last": "Cardozo",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2002,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Assan",
         "last": "Ouedraogu",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2006,
         "ovr": 76,
         "pot": 86
        },
        {
         "first": "Johan",
         "last": "Bakayoco",
         "pos": "F",
         "nat": "BEL",
         "p": "AMR",
         "born": 2003,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Ridle",
         "last": "Bakku",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Conrad",
         "last": "Hardar",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2005,
         "ovr": 75,
         "pot": 83
        },
        {
         "first": "El",
         "last": "Chadaille Bitshiabo",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Ezechiel",
         "last": "Banzuzzi",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 2005,
         "ovr": 74,
         "pot": 81
        },
        {
         "first": "Lukas",
         "last": "Klostermen",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Maarten",
         "last": "Vandevordt",
         "pos": "G",
         "nat": "BEL",
         "p": "GK",
         "born": 2002,
         "ovr": 77,
         "pot": 83
        },
        {
         "first": "Benjamin",
         "last": "Henriks",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Tidiam",
         "last": "Gomiz",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2006,
         "ovr": 68,
         "pot": 80
        },
        {
         "first": "Max",
         "last": "Finkgräffe",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2004,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Kosta",
         "last": "Nedeljkovich",
         "pos": "D",
         "nat": "SRB",
         "p": "DR",
         "born": 2005,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Andrija",
         "last": "Maksimovich",
         "pos": "F",
         "nat": "SRB",
         "p": "AMC",
         "born": 2007,
         "ovr": 70,
         "pot": 83
        },
        {
         "first": "Leopold",
         "last": "Zingerla",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "VfB Stutgart",
       "short": "Stutgart",
       "city": "Stuttgart",
       "colors": [
        "#ffffff",
        "#e32219"
       ],
       "players": [
        {
         "first": "Deniz",
         "last": "Undaf",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Angelo",
         "last": "Stiler",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2001,
         "ovr": 83,
         "pot": 85
        },
        {
         "first": "Alexander",
         "last": "Nübbel",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Maximilian",
         "last": "Mittelstedt",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Ermedin",
         "last": "Demirovich",
         "pos": "F",
         "nat": "BIH",
         "p": "ST",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Jamie",
         "last": "Lewelling",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2001,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Chris",
         "last": "Fürich",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Jeff",
         "last": "Chabbot",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Atakan",
         "last": "Karazorr",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Bilal",
         "last": "El Khanous",
         "pos": "F",
         "nat": "MAR",
         "p": "AMC",
         "born": 2004,
         "ovr": 78,
         "pot": 83
        },
        {
         "first": "Luca",
         "last": "Jakez",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 2003,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Ramon",
         "last": "Hendrix",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Josha",
         "last": "Vagnomann",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Tiago",
         "last": "Tomaz",
         "pos": "F",
         "nat": "POR",
         "p": "AMR",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Badredine",
         "last": "Bouanany",
         "pos": "F",
         "nat": "ALG",
         "p": "AMR",
         "born": 2004,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Finn",
         "last": "Jeltch",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2006,
         "ovr": 75,
         "pot": 84
        },
        {
         "first": "Lorenz",
         "last": "Asignon",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Fabian",
         "last": "Bredlov",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Nikolas",
         "last": "Nartei",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Chema",
         "last": "Andrez",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2005,
         "ovr": 75,
         "pot": 83
        },
        {
         "first": "Dan-Axel",
         "last": "Zagadu",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Ameen",
         "last": "Al-Dakil",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Pascal",
         "last": "Stenzell",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Stefan",
         "last": "Drljacca",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1999,
         "ovr": 66,
         "pot": 68
        }
       ]
      },
      {
       "name": "Eintraht Frankfurd",
       "short": "E. Frankfurd",
       "city": "Frankfurt",
       "colors": [
        "#000000",
        "#e1000f"
       ],
       "players": [
        {
         "first": "Jonathan",
         "last": "Burkart",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Can",
         "last": "Uzunn",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 2005,
         "ovr": 78,
         "pot": 86
        },
        {
         "first": "Ritsu",
         "last": "Doann",
         "pos": "F",
         "nat": "JPN",
         "p": "AMR",
         "born": 1998,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Arthur",
         "last": "Theatte",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 2000,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Robin",
         "last": "Kock",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Nathaniel",
         "last": "Braun",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1999,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Rasmus",
         "last": "Kristenssen",
         "pos": "D",
         "nat": "DEN",
         "p": "DR",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Hugo",
         "last": "Larson",
         "pos": "M",
         "nat": "SWE",
         "p": "MC",
         "born": 2004,
         "ovr": 79,
         "pot": 85
        },
        {
         "first": "Mario",
         "last": "Götse",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1992,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Ellyes",
         "last": "Skiri",
         "pos": "M",
         "nat": "TUN",
         "p": "DM",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Ansgar",
         "last": "Knauf",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2002,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Jean-Matteo",
         "last": "Bahoia",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2005,
         "ovr": 76,
         "pot": 83
        },
        {
         "first": "Fares",
         "last": "Chaibbi",
         "pos": "M",
         "nat": "ALG",
         "p": "MC",
         "born": 2002,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Michael",
         "last": "Zeterer",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Kaua",
         "last": "Santoz",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 2003,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Nnamdi",
         "last": "Colins",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2004,
         "ovr": 74,
         "pot": 81
        },
        {
         "first": "Michy",
         "last": "Batshuay",
         "pos": "F",
         "nat": "BEL",
         "p": "ST",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Oscar",
         "last": "Höjlunt",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2005,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Mahmoud",
         "last": "Dahout",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Aurele",
         "last": "Amendda",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Timothy",
         "last": "Chandlar",
         "pos": "D",
         "nat": "USA",
         "p": "DR",
         "born": 1990,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Jens",
         "last": "Grall",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1988,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Aurelio",
         "last": "Butta",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        }
       ]
      },
      {
       "name": "TSG Hofenheim",
       "short": "Hofenheim",
       "city": "Sinsheim",
       "colors": [
        "#1961b5",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Andrej",
         "last": "Kramarich",
         "pos": "F",
         "nat": "CRO",
         "p": "ST",
         "born": 1991,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Oliver",
         "last": "Bauman",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1990,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Fisnik",
         "last": "Aslani",
         "pos": "F",
         "nat": "KOS",
         "p": "ST",
         "born": 2002,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Tim",
         "last": "Lemperli",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Bazoumana",
         "last": "Tourre",
         "pos": "F",
         "nat": "CIV",
         "p": "AMR",
         "born": 2006,
         "ovr": 75,
         "pot": 84
        },
        {
         "first": "Leon",
         "last": "Avdulahu",
         "pos": "M",
         "nat": "KOS",
         "p": "DM",
         "born": 2004,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Wouter",
         "last": "Burgar",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Ozan",
         "last": "Kabbak",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Albian",
         "last": "Hajdary",
         "pos": "D",
         "nat": "KOS",
         "p": "DC",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Robin",
         "last": "Hranach",
         "pos": "D",
         "nat": "CZE",
         "p": "DC",
         "born": 2000,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Vladimir",
         "last": "Coufall",
         "pos": "D",
         "nat": "CZE",
         "p": "DR",
         "born": 1992,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Bernardo",
         "last": "Fernandez",
         "pos": "D",
         "nat": "BRA",
         "p": "DL",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Alexander",
         "last": "Pras",
         "pos": "M",
         "nat": "AUT",
         "p": "ML",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Muhammed",
         "last": "Dammar",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2004,
         "ovr": 74,
         "pot": 81
        },
        {
         "first": "Grischa",
         "last": "Prömmel",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Valentin",
         "last": "Gendray",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Kevin",
         "last": "Akpogumma",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Luca",
         "last": "Philip",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2000,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Adam",
         "last": "Hlozzek",
         "pos": "F",
         "nat": "CZE",
         "p": "ST",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Max",
         "last": "Moersted",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2006,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Umut",
         "last": "Tohumju",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2004,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Ihlas",
         "last": "Bebu",
         "pos": "F",
         "nat": "TOG",
         "p": "ST",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Koki",
         "last": "Machidda",
         "pos": "D",
         "nat": "JPN",
         "p": "DC",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Lukas",
         "last": "Peterssen",
         "pos": "G",
         "nat": "ISL",
         "p": "GK",
         "born": 2004,
         "ovr": 65,
         "pot": 74
        }
       ]
      },
      {
       "name": "SC Freiborg",
       "short": "Freiborg",
       "city": "Freiburg",
       "colors": [
        "#e2001a",
        "#000000"
       ],
       "players": [
        {
         "first": "Vincenzo",
         "last": "Griffo",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Noah",
         "last": "Atubollu",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2002,
         "ovr": 80,
         "pot": 84
        },
        {
         "first": "Matthias",
         "last": "Gintar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1994,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Philipp",
         "last": "Lienhard",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Johan",
         "last": "Manzamby",
         "pos": "M",
         "nat": "SUI",
         "p": "DM",
         "born": 2005,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Maximilian",
         "last": "Eggestain",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Christian",
         "last": "Güntar",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Lukas",
         "last": "Küblar",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Jan-Niklas",
         "last": "Besta",
         "pos": "M",
         "nat": "GER",
         "p": "ML",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Junior",
         "last": "Adamo",
         "pos": "F",
         "nat": "AUT",
         "p": "ST",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Igor",
         "last": "Matanovich",
         "pos": "F",
         "nat": "CRO",
         "p": "ST",
         "born": 2003,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Lucas",
         "last": "Höller",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Yuito",
         "last": "Suzuky",
         "pos": "F",
         "nat": "JPN",
         "p": "AMC",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Derry",
         "last": "Scherhand",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Patrick",
         "last": "Osterhagen",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Philipp",
         "last": "Treuh",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Cyriaque",
         "last": "Irio",
         "pos": "F",
         "nat": "BFA",
         "p": "AMR",
         "born": 2005,
         "ovr": 75,
         "pot": 82
        },
        {
         "first": "Florian",
         "last": "Müler",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Max",
         "last": "Rosenfeldar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2003,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Jordy",
         "last": "Makemgo",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2001,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Nicolas",
         "last": "Höflar",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1990,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Bruno",
         "last": "Ogbuss",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 2005,
         "ovr": 70,
         "pot": 79
        },
        {
         "first": "Anthony",
         "last": "Jungg",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1991,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jannik",
         "last": "Hutt",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1994,
         "ovr": 62,
         "pot": 62
        }
       ]
      },
      {
       "name": "FSV Meinz 05",
       "short": "Meinz",
       "city": "Mainz",
       "colors": [
        "#c3141e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Nadiem",
         "last": "Amiry",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Robin",
         "last": "Zentnar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1994,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Kaishu",
         "last": "Sanno",
         "pos": "M",
         "nat": "JPN",
         "p": "DM",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Paul",
         "last": "Nebbel",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2002,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Jae-sung",
         "last": "Li",
         "pos": "F",
         "nat": "KOR",
         "p": "AMC",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Dominik",
         "last": "Kohrr",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Stefan",
         "last": "Bel",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Danny",
         "last": "da Kosta",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Andreas",
         "last": "Hanche-Olssen",
         "pos": "D",
         "nat": "NOR",
         "p": "DC",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Philipp",
         "last": "Mwenne",
         "pos": "D",
         "nat": "AUT",
         "p": "DL",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Anthony",
         "last": "Cacci",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Silvan",
         "last": "Widmar",
         "pos": "D",
         "nat": "SUI",
         "p": "DR",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Benedict",
         "last": "Holerbach",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Nelson",
         "last": "Weipar",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2005,
         "ovr": 73,
         "pot": 81
        },
        {
         "first": "Armindo",
         "last": "Sib",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2003,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Nikolas",
         "last": "Veratschnik",
         "pos": "M",
         "nat": "AUT",
         "p": "MR",
         "born": 2003,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Sota",
         "last": "Kawasaky",
         "pos": "M",
         "nat": "JPN",
         "p": "MC",
         "born": 2001,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Lasse",
         "last": "Riss",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2001,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Daniel",
         "last": "Batts",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Lennard",
         "last": "Malonei",
         "pos": "M",
         "nat": "USA",
         "p": "DM",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Maxim",
         "last": "Leitch",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "William",
         "last": "Böwing",
         "pos": "F",
         "nat": "DEN",
         "p": "AML",
         "born": 2003,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Kacper",
         "last": "Potulsky",
         "pos": "D",
         "nat": "POL",
         "p": "DC",
         "born": 2007,
         "ovr": 68,
         "pot": 80
        },
        {
         "first": "Arnaud",
         "last": "Nordinn",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        }
       ]
      },
      {
       "name": "Borusia Mönchengladbah",
       "short": "M'gladbah",
       "city": "Mönchengladbach",
       "colors": [
        "#ffffff",
        "#1a9f3d"
       ],
       "players": [
        {
         "first": "Rocco",
         "last": "Reiz",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2002,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Moritz",
         "last": "Nikolas",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Nico",
         "last": "Elveddi",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Haris",
         "last": "Tabakovich",
         "pos": "F",
         "nat": "BIH",
         "p": "ST",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Franck",
         "last": "Honoratt",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Robin",
         "last": "Hak",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Kevin",
         "last": "Stögar",
         "pos": "F",
         "nat": "AUT",
         "p": "AMC",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Joe",
         "last": "Scaly",
         "pos": "D",
         "nat": "USA",
         "p": "DR",
         "born": 2002,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Kevin",
         "last": "Dicks",
         "pos": "D",
         "nat": "IDN",
         "p": "DC",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Philipp",
         "last": "Sandar",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Yannik",
         "last": "Engelhart",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2004,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Florian",
         "last": "Neuhauss",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Shuto",
         "last": "Machinno",
         "pos": "F",
         "nat": "JPN",
         "p": "ST",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Tim",
         "last": "Kleindinst",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1995,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Luca",
         "last": "Netts",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2003,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Giovanni",
         "last": "Reina",
         "pos": "F",
         "nat": "USA",
         "p": "AMC",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Jens",
         "last": "Kastrop",
         "pos": "M",
         "nat": "KOR",
         "p": "MC",
         "born": 2003,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Fabio",
         "last": "Chiarodea",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2005,
         "ovr": 72,
         "pot": 80
        },
        {
         "first": "Lukas",
         "last": "Ullrick",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2004,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Marvin",
         "last": "Fridrich",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Nathan",
         "last": "Ngumou",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Jonas",
         "last": "Omlinn",
         "pos": "G",
         "nat": "SUI",
         "p": "GK",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Tobias",
         "last": "Sipel",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1988,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Grant-Leon",
         "last": "Ranoz",
         "pos": "F",
         "nat": "ARM",
         "p": "ST",
         "born": 2003,
         "ovr": 68,
         "pot": 73
        }
       ]
      },
      {
       "name": "VfL Wolfsburk",
       "short": "Wolfsburk",
       "city": "Wolfsburg",
       "colors": [
        "#65b32e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Mohamed",
         "last": "Amura",
         "pos": "F",
         "nat": "ALG",
         "p": "ST",
         "born": 2000,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Kamil",
         "last": "Grabarra",
         "pos": "G",
         "nat": "POL",
         "p": "GK",
         "born": 1999,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Maximilian",
         "last": "Arnolt",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1994,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Christian",
         "last": "Erikssen",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Konstantinos",
         "last": "Koulierakiss",
         "pos": "D",
         "nat": "GRE",
         "p": "DC",
         "born": 2003,
         "ovr": 78,
         "pot": 83
        },
        {
         "first": "Patrick",
         "last": "Wimer",
         "pos": "F",
         "nat": "AUT",
         "p": "AMR",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Joakim",
         "last": "Maele",
         "pos": "D",
         "nat": "DEN",
         "p": "DL",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Mattias",
         "last": "Svanberk",
         "pos": "M",
         "nat": "SWE",
         "p": "MC",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Lovro",
         "last": "Mayer",
         "pos": "F",
         "nat": "CRO",
         "p": "AMC",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Vinicius",
         "last": "Sousa",
         "pos": "M",
         "nat": "BRA",
         "p": "DM",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Denis",
         "last": "Vavrro",
         "pos": "D",
         "nat": "SVK",
         "p": "DC",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Kilian",
         "last": "Fischar",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2000,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Jonas",
         "last": "Vind",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Dzenan",
         "last": "Pejcinovich",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2005,
         "ovr": 74,
         "pot": 81
        },
        {
         "first": "Adam",
         "last": "Dagim",
         "pos": "F",
         "nat": "DEN",
         "p": "AML",
         "born": 2005,
         "ovr": 74,
         "pot": 81
        },
        {
         "first": "Andreas",
         "last": "Skov Olssen",
         "pos": "F",
         "nat": "DEN",
         "p": "AMR",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Yannick",
         "last": "Gerhart",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Marius",
         "last": "Müllar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Sael",
         "last": "Kumbeddi",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2005,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Moritz",
         "last": "Jents",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Jenson",
         "last": "Selt",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2003,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Aaron",
         "last": "Zehntar",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2004,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Bence",
         "last": "Darday",
         "pos": "M",
         "nat": "HUN",
         "p": "MC",
         "born": 2006,
         "ovr": 72,
         "pot": 81
        },
        {
         "first": "Pavao",
         "last": "Pervann",
         "pos": "G",
         "nat": "AUT",
         "p": "GK",
         "born": 1987,
         "ovr": 63,
         "pot": 63
        }
       ]
      },
      {
       "name": "Verder Bremen",
       "short": "Verder",
       "city": "Bremen",
       "colors": [
        "#1d9053",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Romano",
         "last": "Schmit",
         "pos": "F",
         "nat": "AUT",
         "p": "AMC",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Jens",
         "last": "Stagge",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Marco",
         "last": "Fridl",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Mio",
         "last": "Backhauss",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2004,
         "ovr": 75,
         "pot": 82
        },
        {
         "first": "Niklas",
         "last": "Starck",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Senne",
         "last": "Lynnen",
         "pos": "M",
         "nat": "BEL",
         "p": "DM",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Justin",
         "last": "Njinma",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Marco",
         "last": "Gröll",
         "pos": "F",
         "nat": "AUT",
         "p": "AML",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Samuel",
         "last": "Mbangulla",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 2004,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Yukinari",
         "last": "Sugawarra",
         "pos": "D",
         "nat": "JPN",
         "p": "DR",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Karim",
         "last": "Coulibali",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2007,
         "ovr": 74,
         "pot": 85
        },
        {
         "first": "Felix",
         "last": "Aggu",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Victor",
         "last": "Bonifase",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Amos",
         "last": "Piepar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Cameron",
         "last": "Puertaz",
         "pos": "M",
         "nat": "SUI",
         "p": "MC",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Leonardo",
         "last": "Bittencurt",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Keke",
         "last": "Top",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2004,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Karl",
         "last": "Hain",
         "pos": "G",
         "nat": "EST",
         "p": "GK",
         "born": 2002,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Olivier",
         "last": "Demann",
         "pos": "D",
         "nat": "BEL",
         "p": "DL",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Julian",
         "last": "Malatiny",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 2001,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Isaac",
         "last": "Shmidt",
         "pos": "D",
         "nat": "SUI",
         "p": "DR",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Mitchell",
         "last": "Weisar",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1994,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Maximilian",
         "last": "Wöbar",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Patrice",
         "last": "Covich",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2007,
         "ovr": 68,
         "pot": 80
        }
       ]
      },
      {
       "name": "Unyon Berlin",
       "short": "Unyon B.",
       "city": "Berlin",
       "colors": [
        "#eb1923",
        "#ffd700"
       ],
       "players": [
        {
         "first": "Frederik",
         "last": "Rönow",
         "pos": "G",
         "nat": "DEN",
         "p": "GK",
         "born": 1992,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Danilho",
         "last": "Doeki",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Diogo",
         "last": "Leyte",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Leopold",
         "last": "Querfelt",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 2003,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Rani",
         "last": "Kedira",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1994,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Andras",
         "last": "Schäffer",
         "pos": "M",
         "nat": "HUN",
         "p": "MC",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Aljoscha",
         "last": "Kemlain",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2004,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Oliver",
         "last": "Burk",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Andrej",
         "last": "Ilich",
         "pos": "F",
         "nat": "SRB",
         "p": "ST",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Ilyas",
         "last": "Ansa",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2004,
         "ovr": 76,
         "pot": 81
        },
        {
         "first": "Christopher",
         "last": "Trimel",
         "pos": "D",
         "nat": "AUT",
         "p": "DR",
         "born": 1987,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Derrick",
         "last": "Könn",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Tom",
         "last": "Rotha",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2004,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Janik",
         "last": "Haberar",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Woo-yeong",
         "last": "Jeon",
         "pos": "F",
         "nat": "KOR",
         "p": "AMR",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Tim",
         "last": "Skarka",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Livan",
         "last": "Burcou",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 2004,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Josip",
         "last": "Juranovich",
         "pos": "D",
         "nat": "CRO",
         "p": "DR",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Matheo",
         "last": "Rabb",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Carl",
         "last": "Klauss",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1994,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Alex",
         "last": "Krall",
         "pos": "M",
         "nat": "CZE",
         "p": "DM",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Stanley",
         "last": "Nsocki",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Marin",
         "last": "Ljubicich",
         "pos": "F",
         "nat": "CRO",
         "p": "ST",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        }
       ]
      },
      {
       "name": "1. FC Kölm",
       "short": "Kölm",
       "city": "Köln",
       "colors": [
        "#ffffff",
        "#ed1c24"
       ],
       "players": [
        {
         "first": "Said",
         "last": "El Malla",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 2006,
         "ovr": 77,
         "pot": 87
        },
        {
         "first": "Marius",
         "last": "Bültar",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Marvin",
         "last": "Schwäbbe",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Eric",
         "last": "Martell",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Jakub",
         "last": "Kaminsky",
         "pos": "F",
         "nat": "POL",
         "p": "AML",
         "born": 2002,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Ragnar",
         "last": "Acke",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jan",
         "last": "Thielman",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Luca",
         "last": "Waldschmit",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Timo",
         "last": "Hübbers",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Dominique",
         "last": "Heints",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Denis",
         "last": "Huseinbasich",
         "pos": "M",
         "nat": "BIH",
         "p": "MC",
         "born": 2001,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Isak",
         "last": "Johanneson",
         "pos": "M",
         "nat": "ISL",
         "p": "MC",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Tom",
         "last": "Kraus",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Kristoffer",
         "last": "Lunt",
         "pos": "D",
         "nat": "USA",
         "p": "DL",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Sebastian",
         "last": "Sebulonssen",
         "pos": "D",
         "nat": "NOR",
         "p": "DR",
         "born": 2000,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Linton",
         "last": "Mainna",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Rav",
         "last": "van den Berk",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2004,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Ron-Robert",
         "last": "Ziler",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1989,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Cenk",
         "last": "Özkajar",
         "pos": "D",
         "nat": "TUR",
         "p": "DC",
         "born": 2000,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Joel",
         "last": "Schmiet",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jahmai",
         "last": "Simpson-Pusei",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2005,
         "ovr": 72,
         "pot": 80
        },
        {
         "first": "Florian",
         "last": "Kaints",
         "pos": "F",
         "nat": "AUT",
         "p": "AML",
         "born": 1992,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Alessio",
         "last": "Castro-Montez",
         "pos": "D",
         "nat": "BEL",
         "p": "DR",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jusuf",
         "last": "Gazibegovich",
         "pos": "D",
         "nat": "BIH",
         "p": "DR",
         "born": 2000,
         "ovr": 72,
         "pot": 73
        }
       ]
      },
      {
       "name": "FC Augsburk",
       "short": "Augsburk",
       "city": "Augsburg",
       "colors": [
        "#ffffff",
        "#ba3733"
       ],
       "players": [
        {
         "first": "Finn",
         "last": "Dahmenn",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Jeffrey",
         "last": "Gouweleuw",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Keven",
         "last": "Schloterbek",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Chrislain",
         "last": "Matsimma",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Alexis",
         "last": "Claude-Morice",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Elvis",
         "last": "Rexbecaj",
         "pos": "M",
         "nat": "KOS",
         "p": "MC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Kristijan",
         "last": "Jakich",
         "pos": "M",
         "nat": "CRO",
         "p": "DM",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Fabian",
         "last": "Riedar",
         "pos": "M",
         "nat": "SUI",
         "p": "MC",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Phillip",
         "last": "Titz",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Samuel",
         "last": "Esende",
         "pos": "F",
         "nat": "COD",
         "p": "ST",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Mert",
         "last": "Kömürr",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2005,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Dimitris",
         "last": "Gianoulis",
         "pos": "D",
         "nat": "GRE",
         "p": "DL",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Marius",
         "last": "Wolff",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Han-Noah",
         "last": "Masengo",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Cedric",
         "last": "Zesigar",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Noahkai",
         "last": "Bancks",
         "pos": "D",
         "nat": "USA",
         "p": "DC",
         "born": 2006,
         "ovr": 72,
         "pot": 82
        },
        {
         "first": "Elias",
         "last": "Saat",
         "pos": "F",
         "nat": "TUN",
         "p": "AMR",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Anton",
         "last": "Kadde",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 2004,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Robin",
         "last": "Felhauer",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Nediljko",
         "last": "Labrovich",
         "pos": "G",
         "nat": "CRO",
         "p": "GK",
         "born": 1999,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Ismael",
         "last": "Gharby",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2004,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Arne",
         "last": "Maiar",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Mads",
         "last": "Pedersan",
         "pos": "D",
         "nat": "DEN",
         "p": "DL",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        }
       ]
      },
      {
       "name": "Hamburgar SV",
       "short": "Hamburgar",
       "city": "Hamburg",
       "colors": [
        "#ffffff",
        "#0a3f86"
       ],
       "players": [
        {
         "first": "Daniel",
         "last": "Heuer Fernandez",
         "pos": "G",
         "nat": "POR",
         "p": "GK",
         "born": 1992,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Luka",
         "last": "Vuskovich",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 2007,
         "ovr": 78,
         "pot": 89
        },
        {
         "first": "Fabio",
         "last": "Vieyra",
         "pos": "F",
         "nat": "POR",
         "p": "AMC",
         "born": 2000,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Albert",
         "last": "Sambi Lokongo",
         "pos": "M",
         "nat": "BEL",
         "p": "DM",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Jean-Luc",
         "last": "Dompo",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Rayan",
         "last": "Philipe",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2000,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Ransford",
         "last": "Königsdörfer",
         "pos": "F",
         "nat": "GHA",
         "p": "ST",
         "born": 2001,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Yussuf",
         "last": "Poulson",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Nicolai",
         "last": "Rembergg",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Daniel",
         "last": "Elfadly",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Miro",
         "last": "Muhaim",
         "pos": "D",
         "nat": "SUI",
         "p": "DL",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Jordan",
         "last": "Torunariga",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Nicolas",
         "last": "Capaldi",
         "pos": "M",
         "nat": "ARG",
         "p": "DM",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Giorgi",
         "last": "Gocholeishvilli",
         "pos": "D",
         "nat": "GEO",
         "p": "DR",
         "born": 2001,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Robert",
         "last": "Glatzell",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "William",
         "last": "Mikelbrensis",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2004,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Warmed",
         "last": "Omary",
         "pos": "D",
         "nat": "COM",
         "p": "DC",
         "born": 2000,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Daniel",
         "last": "Perets",
         "pos": "G",
         "nat": "ISR",
         "p": "GK",
         "born": 2000,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Jonas",
         "last": "Mefert",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Immanuel",
         "last": "Pheray",
         "pos": "F",
         "nat": "SUR",
         "p": "AMC",
         "born": 2001,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Alexander",
         "last": "Rössing-Lelesit",
         "pos": "F",
         "nat": "NOR",
         "p": "AML",
         "born": 2007,
         "ovr": 68,
         "pot": 80
        },
        {
         "first": "Bakery",
         "last": "Jata",
         "pos": "F",
         "nat": "GAM",
         "p": "AMR",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Aboubaka",
         "last": "Soumahorro",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 68,
         "pot": 77
        },
        {
         "first": "Guilherme",
         "last": "Ramoz",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        }
       ]
      },
      {
       "name": "FC St. Paoli",
       "short": "St. Paoli",
       "city": "Hamburg",
       "colors": [
        "#6a4029",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Nikola",
         "last": "Vasily",
         "pos": "G",
         "nat": "BIH",
         "p": "GK",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Jackson",
         "last": "Irvin",
         "pos": "M",
         "nat": "AUS",
         "p": "MC",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Eric",
         "last": "Smiht",
         "pos": "D",
         "nat": "SWE",
         "p": "DC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Hauke",
         "last": "Wahll",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Karol",
         "last": "Metz",
         "pos": "D",
         "nat": "EST",
         "p": "DC",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Danel",
         "last": "Sinnani",
         "pos": "F",
         "nat": "LUX",
         "p": "AMC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Joel",
         "last": "Chima Fujitta",
         "pos": "M",
         "nat": "JPN",
         "p": "DM",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "James",
         "last": "Sandz",
         "pos": "M",
         "nat": "USA",
         "p": "DM",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Connor",
         "last": "Metcalf",
         "pos": "M",
         "nat": "AUS",
         "p": "MC",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Manolis",
         "last": "Saliakkas",
         "pos": "D",
         "nat": "GRE",
         "p": "DR",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Andreas",
         "last": "Hountonji",
         "pos": "F",
         "nat": "BEN",
         "p": "ST",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Martijn",
         "last": "Kars",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Mathias",
         "last": "Pereira Lagge",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Oladapo",
         "last": "Afolayann",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Arkadiusz",
         "last": "Pirka",
         "pos": "D",
         "nat": "POL",
         "p": "DR",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Louis",
         "last": "Opie",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Lars",
         "last": "Ritska",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Adam",
         "last": "Dzwigalla",
         "pos": "D",
         "nat": "POL",
         "p": "DC",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Ben",
         "last": "Vohl",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2000,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Ricky-Jade",
         "last": "Jonnes",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2002,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Abdoulie",
         "last": "Cesay",
         "pos": "F",
         "nat": "GAM",
         "p": "ST",
         "born": 2004,
         "ovr": 69,
         "pot": 76
        },
        {
         "first": "David",
         "last": "Nemet",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 2001,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Tomoya",
         "last": "Anddo",
         "pos": "D",
         "nat": "JPN",
         "p": "DC",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Carlo",
         "last": "Boukalfa",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        }
       ]
      },
      {
       "name": "1. FC Heidenhaim",
       "short": "Heidenhaim",
       "city": "Heidenheim",
       "colors": [
        "#e2001a",
        "#003d7c"
       ],
       "players": [
        {
         "first": "Patrick",
         "last": "Mainca",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Diant",
         "last": "Ramay",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2001,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Marvin",
         "last": "Pieringar",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1999,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Budu",
         "last": "Zivzivadse",
         "pos": "F",
         "nat": "GEO",
         "p": "ST",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Niklas",
         "last": "Dorsh",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jan",
         "last": "Schöpner",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1999,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Adrian",
         "last": "Bek",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Eren",
         "last": "Dinkchi",
         "pos": "F",
         "nat": "TUR",
         "p": "AMR",
         "born": 2001,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Mathias",
         "last": "Honsack",
         "pos": "F",
         "nat": "AUT",
         "p": "AML",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Benedikt",
         "last": "Gimbar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Omar",
         "last": "Traorre",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jonas",
         "last": "Föhrenbak",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Marnon",
         "last": "Bush",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Luca",
         "last": "Kerbar",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2002,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Stefan",
         "last": "Schimer",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Arijon",
         "last": "Ibrahimovich",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2005,
         "ovr": 72,
         "pot": 80
        },
        {
         "first": "Tim",
         "last": "Sierslebenn",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2000,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Julian",
         "last": "Niehuez",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2001,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Frank",
         "last": "Fellar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2004,
         "ovr": 66,
         "pot": 74
        },
        {
         "first": "Kevin",
         "last": "Müllar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1991,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Sirlord",
         "last": "Contteh",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Mikkel",
         "last": "Kaufman",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2001,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Thomas",
         "last": "Kellar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1999,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Hennes",
         "last": "Berens",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2005,
         "ovr": 68,
         "pot": 76
        }
       ]
      }
     ]
    },
    {
     "name": "Almanya İkinci Ligi",
     "short": "GER 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5900,
     "repBottom": 4000,
     "teams": [
      {
       "name": "FC Schalka 04",
       "short": "Schalka",
       "city": "Gelsenkirchen",
       "colors": [
        "#004d9d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Kenan",
         "last": "Karamann",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Loris",
         "last": "Karyus",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Moussa",
         "last": "Syla",
         "pos": "F",
         "nat": "MLI",
         "p": "ST",
         "born": 1999,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Edin",
         "last": "Dzekko",
         "pos": "F",
         "nat": "BIH",
         "p": "ST",
         "born": 1986,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Nikola",
         "last": "Katich",
         "pos": "D",
         "nat": "BIH",
         "p": "DC",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Soufiane",
         "last": "El-Fauzi",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Ron",
         "last": "Schalenberg",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Timo",
         "last": "Beckar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Christopher",
         "last": "Antwi-Adjey",
         "pos": "F",
         "nat": "GHA",
         "p": "AML",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Hasan",
         "last": "Kurujay",
         "pos": "D",
         "nat": "NOR",
         "p": "DC",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Vitalie",
         "last": "Bekker",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2005,
         "ovr": 65,
         "pot": 73
        },
        {
         "first": "Adrian",
         "last": "Gantenbain",
         "pos": "D",
         "nat": "SUI",
         "p": "DR",
         "born": 2001,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Janik",
         "last": "Bachman",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Bryan",
         "last": "Lasmme",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Herta BSC",
       "short": "Herta",
       "city": "Berlin",
       "colors": [
        "#005ca9",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Fabian",
         "last": "Reesse",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Tjark",
         "last": "Ernstt",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2003,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Michael",
         "last": "Cuisanse",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1999,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Toni",
         "last": "Leistnar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1990,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Marton",
         "last": "Darday",
         "pos": "D",
         "nat": "HUN",
         "p": "DC",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Paul",
         "last": "Segin",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Diego",
         "last": "Deme",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Kennet",
         "last": "Eichorn",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2009,
         "ovr": 68,
         "pot": 88
        },
        {
         "first": "Dawid",
         "last": "Kownaki",
         "pos": "F",
         "nat": "POL",
         "p": "ST",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Deyovaisio",
         "last": "Zefuik",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Michal",
         "last": "Karbownick",
         "pos": "D",
         "nat": "POL",
         "p": "DL",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Linus",
         "last": "Gechtar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2004,
         "ovr": 67,
         "pot": 74
        },
        {
         "first": "Sebastian",
         "last": "Gröning",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Marten",
         "last": "Winklar",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2002,
         "ovr": 67,
         "pot": 71
        }
       ]
      },
      {
       "name": "Hanover 96",
       "short": "Hanover",
       "city": "Hannover",
       "colors": [
        "#1e9a3a",
        "#000000"
       ],
       "players": [
        {
         "first": "Enzo",
         "last": "Leopolt",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Nahuel",
         "last": "Nol",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2003,
         "ovr": 67,
         "pot": 74
        },
        {
         "first": "Marcel",
         "last": "Halstenberk",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Boris",
         "last": "Tomiack",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Benjamin",
         "last": "Kalman",
         "pos": "F",
         "nat": "FIN",
         "p": "ST",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Virgil",
         "last": "Gitta",
         "pos": "D",
         "nat": "ROU",
         "p": "DC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Waniss",
         "last": "Taiby",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2002,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Maik",
         "last": "Nawrotski",
         "pos": "D",
         "nat": "POL",
         "p": "DC",
         "born": 2001,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Hayate",
         "last": "Matsudda",
         "pos": "D",
         "nat": "JPN",
         "p": "DR",
         "born": 2003,
         "ovr": 66,
         "pot": 71
        },
        {
         "first": "Mustapha",
         "last": "Bundo",
         "pos": "F",
         "nat": "SLE",
         "p": "AMR",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Daisuke",
         "last": "Yokotta",
         "pos": "F",
         "nat": "JPN",
         "p": "AMR",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        }
       ]
      },
      {
       "name": "VfL Bochom",
       "short": "Bochom",
       "city": "Bochum",
       "colors": [
        "#005ca9",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Timo",
         "last": "Hornn",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Philipp",
         "last": "Hofmman",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Maximilian",
         "last": "Witek",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Matus",
         "last": "Berro",
         "pos": "M",
         "nat": "SVK",
         "p": "DM",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Gerrit",
         "last": "Holtman",
         "pos": "F",
         "nat": "PHI",
         "p": "AML",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Felix",
         "last": "Paslack",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Erhan",
         "last": "Masovich",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Ibrahima",
         "last": "Sisoko",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Philipp",
         "last": "Strompff",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Koji",
         "last": "Miyoshy",
         "pos": "F",
         "nat": "JPN",
         "p": "AMR",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Cajetan",
         "last": "Lents",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2006,
         "ovr": 64,
         "pot": 76
        },
        {
         "first": "Francis",
         "last": "Onyekka",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2007,
         "ovr": 66,
         "pot": 78
        },
        {
         "first": "Leandro",
         "last": "Morgala",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2004,
         "ovr": 66,
         "pot": 73
        }
       ]
      },
      {
       "name": "SC Padderborn 07",
       "short": "Padderborn",
       "city": "Paderborn",
       "colors": [
        "#005ca9",
        "#000000"
       ],
       "players": [
        {
         "first": "Filip",
         "last": "Bilbiya",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Raphael",
         "last": "Obermayr",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Dennis",
         "last": "Seiman",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2005,
         "ovr": 66,
         "pot": 76
        },
        {
         "first": "Calvin",
         "last": "Brackelman",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Tjark",
         "last": "Schelller",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2002,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Laurin",
         "last": "Kurda",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Santiago",
         "last": "Castanieda",
         "pos": "M",
         "nat": "USA",
         "p": "DM",
         "born": 2004,
         "ovr": 66,
         "pot": 73
        },
        {
         "first": "Sven",
         "last": "Michell",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1990,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Mika",
         "last": "Baurr",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2004,
         "ovr": 66,
         "pot": 73
        },
        {
         "first": "Felix",
         "last": "Götse",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Sebastian",
         "last": "Klass",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "SV Elverzberg",
       "short": "Elverzberg",
       "city": "Spiesen-Elversberg",
       "colors": [
        "#000000",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Nicolas",
         "last": "Kristoff",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1999,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Lukas",
         "last": "Petkow",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Maximilian",
         "last": "Ror",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Lukas",
         "last": "Pinkert",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2000,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Tom",
         "last": "Zimmerschid",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Younes",
         "last": "Ebnutalib",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2003,
         "ovr": 67,
         "pot": 73
        },
        {
         "first": "Bambase",
         "last": "Conta",
         "pos": "M",
         "nat": "GUI",
         "p": "MC",
         "born": 2003,
         "ovr": 66,
         "pot": 72
        },
        {
         "first": "Carlo",
         "last": "Sickingar",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Florian",
         "last": "Le Joncur",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1995,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Elias",
         "last": "Baumm",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2005,
         "ovr": 65,
         "pot": 74
        }
       ]
      },
      {
       "name": "SV Darmstat 98",
       "short": "Darmstat",
       "city": "Darmstadt",
       "colors": [
        "#004e9e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Isac",
         "last": "Lidberk",
         "pos": "F",
         "nat": "SWE",
         "p": "ST",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Marcel",
         "last": "Schuhenn",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Fraser",
         "last": "Hornbi",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Luca",
         "last": "Marseilar",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Killian",
         "last": "Coredor",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Kai",
         "last": "Klefish",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Aleksandar",
         "last": "Vukotich",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Matej",
         "last": "Maglika",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Fabian",
         "last": "Nürnbergar",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Fabian",
         "last": "Holand",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1990,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Merveille",
         "last": "Papella",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2001,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Patric",
         "last": "Pfeifer",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Hiroki",
         "last": "Akiyamma",
         "pos": "M",
         "nat": "JPN",
         "p": "DM",
         "born": 2000,
         "ovr": 66,
         "pot": 68
        }
       ]
      },
      {
       "name": "1. FC Kaizerslautern",
       "short": "K'lauten",
       "city": "Kaiserslautern",
       "colors": [
        "#e2001a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Marlon",
         "last": "Riter",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Julian",
         "last": "Kral",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Daniel",
         "last": "Hanslick",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Ivan",
         "last": "Prtayin",
         "pos": "F",
         "nat": "CRO",
         "p": "ST",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Luca",
         "last": "Sirsch",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Naatan",
         "last": "Skitta",
         "pos": "F",
         "nat": "FIN",
         "p": "AMC",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Ji-soo",
         "last": "Kimm",
         "pos": "D",
         "nat": "KOR",
         "p": "DC",
         "born": 2004,
         "ovr": 67,
         "pot": 74
        },
        {
         "first": "Jan",
         "last": "Elvedy",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Semih",
         "last": "Shahin",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Fabian",
         "last": "Kunse",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Paul",
         "last": "Jolly",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2000,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Mahir",
         "last": "Emrelli",
         "pos": "F",
         "nat": "AZE",
         "p": "ST",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Mika",
         "last": "Haaz",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2005,
         "ovr": 64,
         "pot": 72
        },
        {
         "first": "Kenny Prince",
         "last": "Redonddo",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Holstain Kiel",
       "short": "Holstain",
       "city": "Kiel",
       "colors": [
        "#0057a3",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Timon",
         "last": "Weinar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1999,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Steven",
         "last": "Skrzybsky",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Phil",
         "last": "Hares",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2002,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Alexander",
         "last": "Bernhardson",
         "pos": "F",
         "nat": "SWE",
         "p": "AMR",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "David",
         "last": "Zetz",
         "pos": "D",
         "nat": "SVN",
         "p": "DC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Lasse",
         "last": "Rosenbom",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2002,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Magnus",
         "last": "Knudssen",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2001,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Jonas",
         "last": "Krumrei",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2003,
         "ovr": 66,
         "pot": 72
        },
        {
         "first": "Marko",
         "last": "Ivezich",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 2001,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "John",
         "last": "Tolkinn",
         "pos": "D",
         "nat": "USA",
         "p": "DL",
         "born": 2002,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Carl",
         "last": "Johansen",
         "pos": "D",
         "nat": "SWE",
         "p": "DC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Stefan",
         "last": "Schwabb",
         "pos": "M",
         "nat": "AUT",
         "p": "MC",
         "born": 1990,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Fortuna Düseldorf",
       "short": "Düseldorf",
       "city": "Düsseldorf",
       "colors": [
        "#e2001a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Florian",
         "last": "Kastenmeyer",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Cedric",
         "last": "Iten",
         "pos": "F",
         "nat": "SUI",
         "p": "ST",
         "born": 1999,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Tim",
         "last": "Oberdorff",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Shinta",
         "last": "Apelkamp",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Matthias",
         "last": "Zimerman",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Emmanuel",
         "last": "Iyoa",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Anouar",
         "last": "El Azouzi",
         "pos": "M",
         "nat": "MAR",
         "p": "DM",
         "born": 2001,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Florent",
         "last": "Musliya",
         "pos": "F",
         "nat": "KOS",
         "p": "AMC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Tim",
         "last": "Rosmann",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2003,
         "ovr": 65,
         "pot": 70
        },
        {
         "first": "Valgeir",
         "last": "Lundall",
         "pos": "D",
         "nat": "ISL",
         "p": "DR",
         "born": 2001,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Marcel",
         "last": "Sobotkka",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Karlsruer SC",
       "short": "Karlsrue",
       "city": "Karlsruhe",
       "colors": [
        "#0052a0",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Marvin",
         "last": "Wanitzeck",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Fabian",
         "last": "Schleusenar",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Marcel",
         "last": "Francke",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1993,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Dzenis",
         "last": "Burnich",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Lilian",
         "last": "Eglof",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2002,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Hans",
         "last": "Christian Bernatt",
         "pos": "G",
         "nat": "DEN",
         "p": "GK",
         "born": 2000,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "David",
         "last": "Herolt",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Sebastian",
         "last": "Yung",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1990,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Marcel",
         "last": "Beifuss",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2002,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Christoph",
         "last": "Kobalt",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Louey",
         "last": "Ben Farhatt",
         "pos": "F",
         "nat": "TUN",
         "p": "ST",
         "born": 2006,
         "ovr": 66,
         "pot": 76
        },
        {
         "first": "Nicolai",
         "last": "Rap",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "1. FC Nürnberk",
       "short": "Nürnberk",
       "city": "Nürnberg",
       "colors": [
        "#aa1124",
        "#000000"
       ],
       "players": [
        {
         "first": "Jan",
         "last": "Reichart",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Julian",
         "last": "Justvann",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Robin",
         "last": "Knoch",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Mohamed",
         "last": "Ali Zomma",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2004,
         "ovr": 66,
         "pot": 73
        },
        {
         "first": "Rafael",
         "last": "Lubak",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2004,
         "ovr": 66,
         "pot": 73
        },
        {
         "first": "Tim",
         "last": "Yanisch",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2001,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Luka",
         "last": "Lochoshvilli",
         "pos": "D",
         "nat": "GEO",
         "p": "DC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Berkay",
         "last": "Yilmas",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2005,
         "ovr": 66,
         "pot": 73
        },
        {
         "first": "Adriano",
         "last": "Grimaldy",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1991,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Henri",
         "last": "Koudosou",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Fabio",
         "last": "Grubar",
         "pos": "D",
         "nat": "PER",
         "p": "DC",
         "born": 2002,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Adam",
         "last": "Markhiyev",
         "pos": "M",
         "nat": "RUS",
         "p": "DM",
         "born": 2002,
         "ovr": 66,
         "pot": 70
        }
       ]
      },
      {
       "name": "1. FC Magdeburk",
       "short": "Magdeburk",
       "city": "Magdeburg",
       "colors": [
        "#0064b4",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Baris",
         "last": "Attik",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Dominik",
         "last": "Reiman",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Philipp",
         "last": "Herchar",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Marcus",
         "last": "Mathissen",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Silas",
         "last": "Gnakka",
         "pos": "M",
         "nat": "CIV",
         "p": "MC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Laurin",
         "last": "Ulrick",
         "pos": "F",
         "nat": "GER",
         "p": "AMC",
         "born": 2005,
         "ovr": 65,
         "pot": 73
        },
        {
         "first": "Alexander",
         "last": "Nolenberger",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Jean",
         "last": "Hugonnet",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Falko",
         "last": "Michell",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2001,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Maximilian",
         "last": "Breunik",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2000,
         "ovr": 65,
         "pot": 67
        },
        {
         "first": "Tobias",
         "last": "Mülar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Arminia Bilefeld",
       "short": "Bilefeld",
       "city": "Bielefeld",
       "colors": [
        "#004e95",
        "#000000"
       ],
       "players": [
        {
         "first": "Jonas",
         "last": "Kerskenn",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Mael",
         "last": "Corbos",
         "pos": "M",
         "nat": "USA",
         "p": "MC",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Maximilian",
         "last": "Groser",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Stefano",
         "last": "Ruso",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2000,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Christopher",
         "last": "Lanert",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Noah",
         "last": "Sarenren Baze",
         "pos": "F",
         "nat": "NGA",
         "p": "AMR",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Sam",
         "last": "Schrek",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Joel",
         "last": "Grodowsky",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Marius",
         "last": "Wörll",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 2004,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Tim",
         "last": "Handwerkar",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Monju",
         "last": "Momulu",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2002,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Leon",
         "last": "Schneidar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2000,
         "ovr": 65,
         "pot": 67
        }
       ]
      },
      {
       "name": "Greuter Fürth",
       "short": "Gr. Fürt",
       "city": "Fürth",
       "colors": [
        "#009932",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Branimir",
         "last": "Hrgotta",
         "pos": "F",
         "nat": "SWE",
         "p": "ST",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Noel",
         "last": "Futkeo",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 2002,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Julian",
         "last": "Grean",
         "pos": "F",
         "nat": "USA",
         "p": "AMC",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Felix",
         "last": "Klauss",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Jannik",
         "last": "Dem",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 1993,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Felix",
         "last": "Higgl",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Dinamo Dresden",
       "short": "Dinamo Dr.",
       "city": "Dresden",
       "colors": [
        "#ffdd00",
        "#000000"
       ],
       "players": [
        {
         "first": "Niklas",
         "last": "Hauptman",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Stefan",
         "last": "Kutschka",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1993,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Christoph",
         "last": "Dafernar",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Jakob",
         "last": "Lemer",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2000,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Lars",
         "last": "Büning",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Tim",
         "last": "Schreibar",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2002,
         "ovr": 65,
         "pot": 70
        },
        {
         "first": "Aljaz",
         "last": "Casarr",
         "pos": "M",
         "nat": "SVN",
         "p": "DM",
         "born": 2000,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Vinko",
         "last": "Sapinna",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Kofi",
         "last": "Amoakko",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2005,
         "ovr": 66,
         "pot": 74
        },
        {
         "first": "Julian",
         "last": "Paulli",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2005,
         "ovr": 65,
         "pot": 74
        },
        {
         "first": "Alexander",
         "last": "Rosipal",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Vincent",
         "last": "Vermeiy",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Eintraht Braunschweik",
       "short": "Braunschweik",
       "city": "Braunschweig",
       "colors": [
        "#fdd000",
        "#00519e"
       ],
       "players": [
        {
         "first": "Ron-Thorben",
         "last": "Hofman",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Kevin",
         "last": "Ellers",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2001,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Lino",
         "last": "Tempelman",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1999,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Sven",
         "last": "Köhlar",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 2000,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Johan",
         "last": "Gomes",
         "pos": "F",
         "nat": "USA",
         "p": "AMC",
         "born": 2001,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Robin",
         "last": "Heussar",
         "pos": "M",
         "nat": "GER",
         "p": "MC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Fabio",
         "last": "Di Michele Sanches",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2003,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Erencan",
         "last": "Yardimji",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2002,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Sanoussy",
         "last": "Baa",
         "pos": "D",
         "nat": "GER",
         "p": "DL",
         "born": 2004,
         "ovr": 65,
         "pot": 71
        }
       ]
      },
      {
       "name": "Preusen Münstar",
       "short": "Pr. Münstar",
       "city": "Münster",
       "colors": [
        "#00843d",
        "#000000"
       ],
       "players": [
        {
         "first": "Johannes",
         "last": "Shenk",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2003,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Jorrit",
         "last": "Hendricks",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Torge",
         "last": "Paetov",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1995,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Mikkel",
         "last": "Kirkeskow",
         "pos": "D",
         "nat": "DEN",
         "p": "DL",
         "born": 1991,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Charalambos",
         "last": "Makridiz",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Jano",
         "last": "ter Horts",
         "pos": "D",
         "nat": "GER",
         "p": "DR",
         "born": 2002,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Joshua",
         "last": "Meez",
         "pos": "F",
         "nat": "GER",
         "p": "ST",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Oliver",
         "last": "Batista Mayer",
         "pos": "F",
         "nat": "GER",
         "p": "AML",
         "born": 2001,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Etienne",
         "last": "Amenido",
         "pos": "F",
         "nat": "TOG",
         "p": "ST",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Rico",
         "last": "Preisingar",
         "pos": "M",
         "nat": "GER",
         "p": "DM",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        }
       ]
      }
     ]
    }
   ],
   "wealth": 1.25,
   "foreignLimit": 0
  },
  {
   "code": "ESP",
   "name": "İspanya",
   "firstNames": [
    "Antonio",
    "Manuel",
    "José",
    "Francisco",
    "David",
    "Juan",
    "Javier",
    "Daniel",
    "Carlos",
    "Jesús",
    "Alejandro",
    "Miguel",
    "Rafael",
    "Pedro",
    "Pablo",
    "Ángel",
    "Sergio",
    "Fernando",
    "Jorge",
    "Luis",
    "Alberto",
    "Álvaro",
    "Adrián",
    "Diego",
    "Raúl",
    "Iván",
    "Rubén",
    "Enrique",
    "Óscar",
    "Ramón",
    "Vicente",
    "Andrés",
    "Joaquín",
    "Santiago",
    "Eduardo",
    "Víctor",
    "Mario",
    "Roberto",
    "Jaime",
    "Ignacio",
    "Marcos",
    "Hugo",
    "Jordi",
    "Marc",
    "Gonzalo",
    "Emilio",
    "Julián",
    "Tomás",
    "Agustín",
    "Nicolás",
    "Samuel",
    "Ismael",
    "Cristian",
    "Mateo",
    "Martín",
    "Lucas",
    "Iker",
    "Unai",
    "Aitor",
    "Mikel",
    "Asier",
    "Gorka",
    "Xavi",
    "Oriol",
    "Pol",
    "Ferran",
    "Arnau",
    "Borja",
    "Nacho",
    "Guillermo",
    "Rodrigo",
    "Bruno",
    "Izan",
    "Aarón",
    "Saúl",
    "Isaac",
    "Joel",
    "Erik",
    "Dani",
    "César"
   ],
   "lastNames": [
    "García",
    "Rodríguez",
    "González",
    "Fernández",
    "López",
    "Martínez",
    "Sánchez",
    "Pérez",
    "Gómez",
    "Martín",
    "Jiménez",
    "Ruiz",
    "Hernández",
    "Díaz",
    "Moreno",
    "Muñoz",
    "Álvarez",
    "Romero",
    "Alonso",
    "Gutiérrez",
    "Navarro",
    "Torres",
    "Domínguez",
    "Vázquez",
    "Ramos",
    "Gil",
    "Ramírez",
    "Serrano",
    "Blanco",
    "Molina",
    "Morales",
    "Suárez",
    "Ortega",
    "Delgado",
    "Castro",
    "Ortiz",
    "Rubio",
    "Marín",
    "Sanz",
    "Núñez",
    "Iglesias",
    "Medina",
    "Garrido",
    "Cortés",
    "Castillo",
    "Santos",
    "Lozano",
    "Guerrero",
    "Cano",
    "Prieto",
    "Méndez",
    "Cruz",
    "Calvo",
    "Gallego",
    "Vidal",
    "León",
    "Márquez",
    "Herrera",
    "Peña",
    "Flores",
    "Cabrera",
    "Campos",
    "Vega",
    "Fuentes",
    "Carrasco",
    "Diez",
    "Caballero",
    "Reyes",
    "Nieto",
    "Aguilar",
    "Pascual",
    "Santana",
    "Herrero",
    "Lorenzo",
    "Montero",
    "Hidalgo",
    "Giménez",
    "Ibáñez",
    "Ferrer",
    "Durán",
    "Santiago",
    "Benítez",
    "Mora",
    "Vicente",
    "Vargas",
    "Arias",
    "Carmona",
    "Crespo",
    "Román",
    "Pastor",
    "Soto",
    "Sáez",
    "Velasco",
    "Moya",
    "Soler",
    "Parra",
    "Esteban",
    "Bravo",
    "Gallardo",
    "Rojas"
   ],
   "blockedNames": [
    "Sergio Ramos",
    "Andrés Iniesta",
    "Xavi Hernández",
    "David Villa",
    "Fernando Torres",
    "Iker Casillas",
    "Sergio Busquets",
    "Jordi Alba",
    "Álvaro Morata",
    "Dani Carvajal",
    "Raúl González",
    "Fernando Hierro",
    "Carles Puyol",
    "David Silva",
    "Juan Mata",
    "Pedro Rodríguez",
    "Diego Costa",
    "Marcos Alonso",
    "Pablo Sarabia",
    "Ferran Torres",
    "Mikel Oyarzabal",
    "Mikel Merino",
    "Unai Simón",
    "Rodrigo Hernández",
    "Marc Bartra",
    "Iván Helguera",
    "Rubén Castro",
    "Roberto Soldado",
    "Borja Iglesias",
    "Sergio Canales",
    "Luis Enrique",
    "Luis Suárez",
    "Javier Martínez",
    "Jesús Navas",
    "Santi Cazorla",
    "César Azpilicueta",
    "Nacho Fernández",
    "Pablo Hernández",
    "Gerard Moreno",
    "Aitor Ruibal"
   ],
   "cities": [
    {
     "name": "Madrid",
     "pop": 3300
    },
    {
     "name": "Barcelona",
     "pop": 1630
    },
    {
     "name": "Valencia",
     "pop": 800
    },
    {
     "name": "Sevilla",
     "pop": 690
    },
    {
     "name": "Zaragoza",
     "pop": 675
    },
    {
     "name": "Málaga",
     "pop": 578
    },
    {
     "name": "Murcia",
     "pop": 460
    },
    {
     "name": "Palma",
     "pop": 416
    },
    {
     "name": "Bilbao",
     "pop": 346
    },
    {
     "name": "Alicante",
     "pop": 337
    },
    {
     "name": "Córdoba",
     "pop": 326
    },
    {
     "name": "Valladolid",
     "pop": 298
    },
    {
     "name": "Vigo",
     "pop": 296
    },
    {
     "name": "Gijón",
     "pop": 271
    },
    {
     "name": "Granada",
     "pop": 232
    },
    {
     "name": "A Coruña",
     "pop": 246
    },
    {
     "name": "Vitoria",
     "pop": 253
    },
    {
     "name": "Elche",
     "pop": 234
    },
    {
     "name": "Oviedo",
     "pop": 220
    },
    {
     "name": "Pamplona",
     "pop": 203
    },
    {
     "name": "Santander",
     "pop": 172
    },
    {
     "name": "Almería",
     "pop": 200
    },
    {
     "name": "San Sebastián",
     "pop": 188
    },
    {
     "name": "Burgos",
     "pop": 175
    },
    {
     "name": "Albacete",
     "pop": 173
    },
    {
     "name": "Castellón",
     "pop": 174
    },
    {
     "name": "Logroño",
     "pop": 151
    },
    {
     "name": "Badajoz",
     "pop": 150
    },
    {
     "name": "Salamanca",
     "pop": 144
    },
    {
     "name": "Huelva",
     "pop": 143
    },
    {
     "name": "Cádiz",
     "pop": 115
    },
    {
     "name": "León",
     "pop": 124
    },
    {
     "name": "Tarragona",
     "pop": 135
    },
    {
     "name": "Lleida",
     "pop": 140
    },
    {
     "name": "Jaén",
     "pop": 112
    },
    {
     "name": "Cartagena",
     "pop": 216
    },
    {
     "name": "Marbella",
     "pop": 147
    },
    {
     "name": "Toledo",
     "pop": 85
    },
    {
     "name": "Girona",
     "pop": 103
    },
    {
     "name": "Cáceres",
     "pop": 96
    }
   ],
   "clubPatterns": [
    "{word} {city}",
    "CD {word} {city}",
    "{city} {word} CF",
    "{word} {city}",
    "UD {word} {city}"
   ],
   "clubWords": [
    "Halcones",
    "Estrella",
    "Cometa",
    "Águilas",
    "Tritones",
    "Volcán",
    "Marea",
    "Faro",
    "Trueno",
    "Centella",
    "Lince",
    "Toros",
    "Galeones",
    "Navegantes",
    "Cumbre",
    "Ribera",
    "Vendaval",
    "Aurora",
    "Bahía",
    "Molinos",
    "Olivos",
    "Leones",
    "Dragones",
    "Cóndor",
    "Tormenta",
    "Relámpago",
    "Lucero",
    "Titanes",
    "Corsarios",
    "Gavilanes",
    "Jabalíes",
    "Lobos",
    "Zorros",
    "Ciervos",
    "Cigüeñas",
    "Golondrinas",
    "Naranjos",
    "Almendros",
    "Peñón",
    "Alcázar",
    "Murallas",
    "Atalaya",
    "Brisa",
    "Poniente",
    "Levantina",
    "Solera",
    "Azahar",
    "Tramontana"
   ],
   "blockedClubs": [
    "Real Madrid",
    "FC Barcelona",
    "Atlético Madrid",
    "Sevilla FC",
    "Valencia CF",
    "Real Betis",
    "Athletic Club",
    "Real Sociedad",
    "Villarreal CF",
    "Celta de Vigo",
    "RCD Espanyol",
    "Getafe CF",
    "Rayo Vallecano",
    "CA Osasuna",
    "RCD Mallorca",
    "Deportivo La Coruña",
    "Real Zaragoza",
    "Málaga CF",
    "Real Valladolid",
    "Sporting Gijón",
    "Real Oviedo",
    "Granada CF",
    "Elche CF",
    "Levante UD",
    "UD Almería",
    "Cádiz CF",
    "Racing Santander",
    "Deportivo Alavés",
    "UD Las Palmas",
    "CD Tenerife",
    "Albacete Balompié",
    "Burgos CF",
    "Córdoba CF",
    "Recreativo Huelva",
    "Hércules CF",
    "Real Murcia",
    "FC Cartagena",
    "Girona FC",
    "CD Castellón",
    "Cultural Leonesa"
   ],
   "colors": [
    [
     "#c62828",
     "#ffffff"
    ],
    [
     "#1565c0",
     "#ffffff"
    ],
    [
     "#f9a825",
     "#1a237e"
    ],
    [
     "#2e7d32",
     "#ffffff"
    ],
    [
     "#111111",
     "#f5f5f5"
    ],
    [
     "#6a1b9a",
     "#ffffff"
    ],
    [
     "#ef6c00",
     "#111111"
    ],
    [
     "#00838f",
     "#ffffff"
    ],
    [
     "#ad1457",
     "#ffffff"
    ],
    [
     "#283593",
     "#fdd835"
    ],
    [
     "#4e342e",
     "#ffe0b2"
    ],
    [
     "#00695c",
     "#fdd835"
    ],
    [
     "#b71c1c",
     "#111111"
    ],
    [
     "#0d47a1",
     "#e53935"
    ],
    [
     "#1b5e20",
     "#fbc02d"
    ],
    [
     "#37474f",
     "#ffffff"
    ],
    [
     "#d84315",
     "#ffffff"
    ],
    [
     "#4527a0",
     "#ffb300"
    ],
    [
     "#558b2f",
     "#111111"
    ],
    [
     "#0277bd",
     "#ffeb3b"
    ],
    [
     "#880e4f",
     "#90caf9"
    ],
    [
     "#f57f17",
     "#2e7d32"
    ],
    [
     "#263238",
     "#ef5350"
    ],
    [
     "#5d4037",
     "#ffffff"
    ],
    [
     "#1e88e5",
     "#111111"
    ],
    [
     "#e53935",
     "#fdd835"
    ],
    [
     "#00796b",
     "#ffffff"
    ],
    [
     "#7b1fa2",
     "#fdd835"
    ],
    [
     "#3949ab",
     "#ffffff"
    ],
    [
     "#c0ca33",
     "#1b5e20"
    ]
   ],
   "leagues": [
    {
     "name": "İspanya Birinci Ligi",
     "short": "ESP 1",
     "clubs": 18,
     "promoted": 0,
     "relegated": 3,
     "weekday": 5,
     "repTop": 9200,
     "repBottom": 6000,
     "teams": [
      {
       "name": "FC Barcelone",
       "short": "Barcelone",
       "city": "Barcelona",
       "colors": [
        "#a50044",
        "#004d98"
       ],
       "players": [
        {
         "first": "Lamine",
         "last": "Yamall",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2007,
         "ovr": 91,
         "pot": 96
        },
        {
         "first": "Pedro",
         "last": "Pedry",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 90,
         "pot": 93
        },
        {
         "first": "Rafael",
         "last": "Raphinia",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 1996,
         "ovr": 89,
         "pot": 89
        },
        {
         "first": "Robert",
         "last": "Lewandovski",
         "pos": "F",
         "nat": "POL",
         "p": "ST",
         "born": 1988,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Frenkie",
         "last": "de Yong",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 1997,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Pau",
         "last": "Cubarsy",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2007,
         "ovr": 84,
         "pot": 92
        },
        {
         "first": "Jules",
         "last": "Kounda",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1998,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Joan",
         "last": "Garsia",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2001,
         "ovr": 84,
         "pot": 88
        },
        {
         "first": "Dani",
         "last": "Olmmo",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1998,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Fermin",
         "last": "Lopes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2003,
         "ovr": 83,
         "pot": 87
        },
        {
         "first": "Alejandro",
         "last": "Baldo",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2003,
         "ovr": 82,
         "pot": 86
        },
        {
         "first": "Ronald",
         "last": "Arauho",
         "pos": "D",
         "nat": "URU",
         "p": "DC",
         "born": 1999,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Marcus",
         "last": "Rashfort",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 1997,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Ferran",
         "last": "Tores",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2000,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Pablo",
         "last": "Gavy",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2004,
         "ovr": 81,
         "pot": 86
        },
        {
         "first": "Eric",
         "last": "Garcya",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 81,
         "pot": 83
        },
        {
         "first": "Marc",
         "last": "Casaddo",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2003,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Wojciech",
         "last": "Szczesni",
         "pos": "G",
         "nat": "POL",
         "p": "GK",
         "born": 1990,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Marc-Andre",
         "last": "ter Stegan",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1992,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Andreas",
         "last": "Christensan",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Gerard",
         "last": "Martinn",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Marc",
         "last": "Bernall",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2007,
         "ovr": 76,
         "pot": 88
        },
        {
         "first": "Roony",
         "last": "Bardgji",
         "pos": "F",
         "nat": "SWE",
         "p": "AMR",
         "born": 2005,
         "ovr": 75,
         "pot": 84
        },
        {
         "first": "Joao",
         "last": "Canselo",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1994,
         "ovr": 81,
         "pot": 81
        }
       ]
      },
      {
       "name": "Real Madrit",
       "short": "R. Madrit",
       "city": "Madrid",
       "colors": [
        "#ffffff",
        "#00529f"
       ],
       "players": [
        {
         "first": "Kylien",
         "last": "Mbappa",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1998,
         "ovr": 93,
         "pot": 93
        },
        {
         "first": "Vinicio",
         "last": "Junyor",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 2000,
         "ovr": 90,
         "pot": 91
        },
        {
         "first": "Jude",
         "last": "Bellingam",
         "pos": "F",
         "nat": "ENG",
         "p": "AMC",
         "born": 2003,
         "ovr": 89,
         "pot": 92
        },
        {
         "first": "Thibaut",
         "last": "Curtois",
         "pos": "G",
         "nat": "BEL",
         "p": "GK",
         "born": 1992,
         "ovr": 90,
         "pot": 90
        },
        {
         "first": "Federico",
         "last": "Valverdi",
         "pos": "M",
         "nat": "URU",
         "p": "MC",
         "born": 1998,
         "ovr": 88,
         "pot": 88
        },
        {
         "first": "Aurelien",
         "last": "Tchuameni",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2000,
         "ovr": 86,
         "pot": 87
        },
        {
         "first": "Eder",
         "last": "Militau",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1998,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Dean",
         "last": "Huisen",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2005,
         "ovr": 83,
         "pot": 90
        },
        {
         "first": "Trent",
         "last": "Alexander-Arnolt",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1998,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Arda",
         "last": "Gülar",
         "pos": "F",
         "nat": "TUR",
         "p": "AMC",
         "born": 2005,
         "ovr": 83,
         "pot": 90
        },
        {
         "first": "Rodrygo",
         "last": "Goez",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 2001,
         "ovr": 84,
         "pot": 86
        },
        {
         "first": "Eduardo",
         "last": "Camavinge",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2002,
         "ovr": 83,
         "pot": 86
        },
        {
         "first": "Antonio",
         "last": "Rüdigar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1993,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Alvaro",
         "last": "Carrerras",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2003,
         "ovr": 82,
         "pot": 85
        },
        {
         "first": "Dani",
         "last": "Carvahal",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1992,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Franco",
         "last": "Mastantuomo",
         "pos": "F",
         "nat": "ARG",
         "p": "AMR",
         "born": 2007,
         "ovr": 78,
         "pot": 90
        },
        {
         "first": "Brahim",
         "last": "Dias",
         "pos": "F",
         "nat": "MAR",
         "p": "AMR",
         "born": 1999,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Andriy",
         "last": "Lunnin",
         "pos": "G",
         "nat": "UKR",
         "p": "GK",
         "born": 1999,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Dani",
         "last": "Ceballoz",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Ferland",
         "last": "Mendi",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Fran",
         "last": "Garcya",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1999,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Raul",
         "last": "Asensio",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2003,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Gonzalo",
         "last": "Garsia",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2004,
         "ovr": 76,
         "pot": 83
        },
        {
         "first": "David",
         "last": "Alabba",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 1992,
         "ovr": 76,
         "pot": 76
        }
       ]
      },
      {
       "name": "Atletiko Madrid",
       "short": "Atletiko",
       "city": "Madrid",
       "colors": [
        "#cb3524",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Julian",
         "last": "Alvares",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 2000,
         "ovr": 88,
         "pot": 90
        },
        {
         "first": "Jan",
         "last": "Oblack",
         "pos": "G",
         "nat": "SVN",
         "p": "GK",
         "born": 1993,
         "ovr": 87,
         "pot": 87
        },
        {
         "first": "Antoine",
         "last": "Griezman",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1991,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Pablo",
         "last": "Barrioz",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 82,
         "pot": 87
        },
        {
         "first": "Marcos",
         "last": "Lorente",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1995,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Alex",
         "last": "Baenna",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2001,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "Koke",
         "last": "Resurrecion",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1992,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Robin",
         "last": "Le Normant",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1996,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "David",
         "last": "Hancka",
         "pos": "D",
         "nat": "SVK",
         "p": "DC",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Giuliano",
         "last": "Simeoni",
         "pos": "F",
         "nat": "ARG",
         "p": "AMR",
         "born": 2002,
         "ovr": 81,
         "pot": 83
        },
        {
         "first": "Alexander",
         "last": "Sörlot",
         "pos": "F",
         "nat": "NOR",
         "p": "ST",
         "born": 1995,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Jose",
         "last": "Maria Jimenez",
         "pos": "D",
         "nat": "URU",
         "p": "DC",
         "born": 1995,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Thiago",
         "last": "Almadda",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 2001,
         "ovr": 80,
         "pot": 83
        },
        {
         "first": "Nahuel",
         "last": "Molinna",
         "pos": "D",
         "nat": "ARG",
         "p": "DR",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Johnny",
         "last": "Cardozo",
         "pos": "M",
         "nat": "USA",
         "p": "DM",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Nicolas",
         "last": "Gonzales",
         "pos": "F",
         "nat": "ARG",
         "p": "AML",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Matteo",
         "last": "Rugeri",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Juan",
         "last": "Muso",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Clement",
         "last": "Lenglett",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Marc",
         "last": "Pubil",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2003,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Obed",
         "last": "Vargaz",
         "pos": "M",
         "nat": "MEX",
         "p": "MC",
         "born": 2005,
         "ovr": 73,
         "pot": 82
        }
       ]
      },
      {
       "name": "Vilarreal CF",
       "short": "Vilarreal",
       "city": "Villarreal",
       "colors": [
        "#ffe667",
        "#005187"
       ],
       "players": [
        {
         "first": "Gerard",
         "last": "Morreno",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1992,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Alberto",
         "last": "Moleyro",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2003,
         "ovr": 80,
         "pot": 85
        },
        {
         "first": "Nicolas",
         "last": "Peppe",
         "pos": "F",
         "nat": "CIV",
         "p": "AMR",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Georges",
         "last": "Mikautadse",
         "pos": "F",
         "nat": "GEO",
         "p": "ST",
         "born": 2000,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Luiz",
         "last": "Junyor",
         "pos": "G",
         "nat": "BRA",
         "p": "GK",
         "born": 2001,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Dani",
         "last": "Parejjo",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1989,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Pape",
         "last": "Gueyye",
         "pos": "M",
         "nat": "SEN",
         "p": "DM",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Santi",
         "last": "Comesanya",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Juan",
         "last": "Foit",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Renato",
         "last": "Veyga",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 2003,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Santiago",
         "last": "Mourinho",
         "pos": "D",
         "nat": "URU",
         "p": "DR",
         "born": 2002,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Sergi",
         "last": "Cardonna",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Alfonso",
         "last": "Pedrasa",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Tajon",
         "last": "Buchanon",
         "pos": "F",
         "nat": "CAN",
         "p": "AMR",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Ayoze",
         "last": "Peres",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Thomas",
         "last": "Partei",
         "pos": "M",
         "nat": "GHA",
         "p": "DM",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Tani",
         "last": "Oluwasey",
         "pos": "F",
         "nat": "CAN",
         "p": "ST",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Arnau",
         "last": "Tennas",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2001,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Rafa",
         "last": "Marinn",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2002,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Logan",
         "last": "Kosta",
         "pos": "D",
         "nat": "CPV",
         "p": "DC",
         "born": 2001,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Willy",
         "last": "Kambwalla",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2004,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Ilias",
         "last": "Akhomash",
         "pos": "F",
         "nat": "MAR",
         "p": "AMR",
         "born": 2004,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Pau",
         "last": "Navaro",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2005,
         "ovr": 73,
         "pot": 80
        }
       ]
      },
      {
       "name": "Athletik Bilbao",
       "short": "Athletik",
       "city": "Bilbao",
       "colors": [
        "#ee2523",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Nico",
         "last": "Wiliams",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2002,
         "ovr": 86,
         "pot": 88
        },
        {
         "first": "Unai",
         "last": "Simonn",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1997,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Oihan",
         "last": "Sanset",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2000,
         "ovr": 83,
         "pot": 84
        },
        {
         "first": "Inaki",
         "last": "Wiliams",
         "pos": "F",
         "nat": "GHA",
         "p": "AMR",
         "born": 1994,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Dani",
         "last": "Vivien",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1999,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Aymeric",
         "last": "Laport",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1994,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Mikel",
         "last": "Jauregisar",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Aitor",
         "last": "Paredez",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Inigo",
         "last": "Ruiz de Galareta",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Alex",
         "last": "Berenger",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Gorka",
         "last": "Guruzetta",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Yuri",
         "last": "Berchice",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1990,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Andoni",
         "last": "Gorosabell",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jesus",
         "last": "Aresso",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Robert",
         "last": "Navaro",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2002,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Mikel",
         "last": "Vezga",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Maroan",
         "last": "Sanadi",
         "pos": "F",
         "nat": "MAR",
         "p": "ST",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Alex",
         "last": "Padila",
         "pos": "G",
         "nat": "MEX",
         "p": "GK",
         "born": 2003,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Yeray",
         "last": "Alvares",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1995,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Unai",
         "last": "Gomes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2003,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Benat",
         "last": "Pradoz",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2001,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Adama",
         "last": "Boyro",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Inigo",
         "last": "Lekeu",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Alejandro",
         "last": "Reggo",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 73,
         "pot": 77
        }
       ]
      },
      {
       "name": "Real Bettis",
       "short": "Bettis",
       "city": "Sevilla",
       "colors": [
        "#00954c",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Francisco",
         "last": "Iscco",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1992,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Antony",
         "last": "Santoz",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 2000,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Giovani",
         "last": "Lo Selso",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 1996,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Pablo",
         "last": "Fornalz",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Cucho",
         "last": "Hernandes",
         "pos": "F",
         "nat": "COL",
         "p": "ST",
         "born": 1999,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Abde",
         "last": "Ezalzuli",
         "pos": "F",
         "nat": "MAR",
         "p": "AML",
         "born": 2001,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Sofyan",
         "last": "Amrabbat",
         "pos": "M",
         "nat": "MAR",
         "p": "DM",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Natann",
         "last": "Sousa",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Marc",
         "last": "Bartrra",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1991,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Hector",
         "last": "Bellerinn",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pau",
         "last": "Lopes",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Alvaro",
         "last": "Valés",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Rodrigo",
         "last": "Rikelme",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Junior",
         "last": "Firpu",
         "pos": "D",
         "nat": "DOM",
         "p": "DL",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Diego",
         "last": "Lorente",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Sergi",
         "last": "Altimirra",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2001,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Valentin",
         "last": "Gomes",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Cedric",
         "last": "Bakambo",
         "pos": "F",
         "nat": "COD",
         "p": "ST",
         "born": 1991,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Marc",
         "last": "Rocca",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Aitor",
         "last": "Ruiball",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Ricardo",
         "last": "Rodrigues",
         "pos": "D",
         "nat": "SUI",
         "p": "DL",
         "born": 1992,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Nelson",
         "last": "Deosa",
         "pos": "M",
         "nat": "COL",
         "p": "MC",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Chimy",
         "last": "Avilla",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Adrian",
         "last": "San Migel",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1987,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "Real Sosiedad",
       "short": "R. Sosiedad",
       "city": "San Sebastián",
       "colors": [
        "#0067b1",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Mikel",
         "last": "Oyarsabal",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1997,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Takefusa",
         "last": "Kubbo",
         "pos": "F",
         "nat": "JPN",
         "p": "AMR",
         "born": 2001,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "Alex",
         "last": "Remirro",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1995,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Brais",
         "last": "Mendes",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Igor",
         "last": "Zubeldya",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Ander",
         "last": "Barrenechea",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Jon",
         "last": "Gorrochategi",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Carlos",
         "last": "Soller",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Luka",
         "last": "Sucich",
         "pos": "M",
         "nat": "CRO",
         "p": "MC",
         "born": 2002,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Jon",
         "last": "Aramburru",
         "pos": "D",
         "nat": "VEN",
         "p": "DR",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Sergio",
         "last": "Gomes",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Duje",
         "last": "Caleta-Kar",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Goncalo",
         "last": "Guedez",
         "pos": "F",
         "nat": "POR",
         "p": "AMR",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Jon",
         "last": "Martinn",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2006,
         "ovr": 76,
         "pot": 85
        },
        {
         "first": "Benat",
         "last": "Turientes",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Orri",
         "last": "Oskarson",
         "pos": "F",
         "nat": "ISL",
         "p": "ST",
         "born": 2004,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Yangel",
         "last": "Herera",
         "pos": "M",
         "nat": "VEN",
         "p": "MC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Aihen",
         "last": "Munioz",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Unai",
         "last": "Marrerro",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2001,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Aritz",
         "last": "Elustonddo",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Pablo",
         "last": "Marinn",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Mikel",
         "last": "Gotti",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Alvaro",
         "last": "Odriosola",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jon",
         "last": "Karrikaburo",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2002,
         "ovr": 72,
         "pot": 75
        }
       ]
      },
      {
       "name": "Selta Vigo",
       "short": "Selta",
       "city": "Vigo",
       "colors": [
        "#8ac3ee",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Iago",
         "last": "Aspaz",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1987,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Borja",
         "last": "Iglezias",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Ionut",
         "last": "Raddu",
         "pos": "G",
         "nat": "ROU",
         "p": "GK",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Oscar",
         "last": "Mingesa",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Ilaix",
         "last": "Moribba",
         "pos": "M",
         "nat": "GUI",
         "p": "MC",
         "born": 2003,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Fran",
         "last": "Beltrann",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Bryan",
         "last": "Saragoza",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Carl",
         "last": "Starfeld",
         "pos": "D",
         "nat": "SWE",
         "p": "DC",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Marcos",
         "last": "Alonzo",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1990,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Williot",
         "last": "Swedberk",
         "pos": "F",
         "nat": "SWE",
         "p": "AML",
         "born": 2004,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Ferran",
         "last": "Jutgle",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Pablo",
         "last": "Durann",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Hugo",
         "last": "Alvares",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2003,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Javi",
         "last": "Rodrigues",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2003,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Sergio",
         "last": "Carreyra",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Hugo",
         "last": "Sotello",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Javi",
         "last": "Ruedda",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Ivan",
         "last": "Vilar",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Carlos",
         "last": "Domingues",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Mihailo",
         "last": "Ristich",
         "pos": "D",
         "nat": "SRB",
         "p": "DL",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Damian",
         "last": "Rodriges",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Miguel",
         "last": "Romann",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Manu",
         "last": "Fernandes",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Jones",
         "last": "El-Abdelaoui",
         "pos": "F",
         "nat": "MAR",
         "p": "AMR",
         "born": 2006,
         "ovr": 72,
         "pot": 81
        }
       ]
      },
      {
       "name": "Sevila FC",
       "short": "Sevila",
       "city": "Sevilla",
       "colors": [
        "#ffffff",
        "#d4021d"
       ],
       "players": [
        {
         "first": "Isaac",
         "last": "Romerro",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Ruben",
         "last": "Vargaz",
         "pos": "F",
         "nat": "SUI",
         "p": "AML",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Odysseas",
         "last": "Vlachodimoz",
         "pos": "G",
         "nat": "GRE",
         "p": "GK",
         "born": 1994,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Djibril",
         "last": "Sou",
         "pos": "M",
         "nat": "SUI",
         "p": "MC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Lucien",
         "last": "Agoumi",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2002,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Jose",
         "last": "Angel Carmonna",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2002,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Akor",
         "last": "Adamz",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Alexis",
         "last": "Sanches",
         "pos": "F",
         "nat": "CHI",
         "p": "ST",
         "born": 1988,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Kike",
         "last": "Sallas",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Cesar",
         "last": "Aspilicueta",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1989,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Gabriel",
         "last": "Suaso",
         "pos": "D",
         "nat": "CHI",
         "p": "DL",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Juanlu",
         "last": "Sanches",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2003,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Nemanja",
         "last": "Gudel",
         "pos": "M",
         "nat": "SRB",
         "p": "DM",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Chidera",
         "last": "Ejuki",
         "pos": "F",
         "nat": "NGA",
         "p": "AML",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Batista",
         "last": "Mendi",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Marcao",
         "last": "Teixera",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Peque",
         "last": "Fernandes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2002,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Orjan",
         "last": "Nylan",
         "pos": "G",
         "nat": "NOR",
         "p": "GK",
         "born": 1990,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Tanguy",
         "last": "Nianzu",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Fabio",
         "last": "Cardozo",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Alfon",
         "last": "Gonzales",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Adnan",
         "last": "Januzay",
         "pos": "F",
         "nat": "BEL",
         "p": "AMR",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Joan",
         "last": "Jordann",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        }
       ]
      },
      {
       "name": "Valensia CF",
       "short": "Valensia",
       "city": "Valencia",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Javi",
         "last": "Gerra",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 80,
         "pot": 84
        },
        {
         "first": "Jose",
         "last": "Luis Gaia",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1995,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Julen",
         "last": "Agirezabala",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2000,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Hugo",
         "last": "Durro",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1999,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Diego",
         "last": "Lopes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Arnaut",
         "last": "Danjumma",
         "pos": "F",
         "nat": "NED",
         "p": "AML",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Luis",
         "last": "Riojja",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1993,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Pepelu",
         "last": "Garsia",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Cesar",
         "last": "Tarega",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Mouctar",
         "last": "Diakabi",
         "pos": "D",
         "nat": "GUI",
         "p": "DC",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jose",
         "last": "Copette",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Baptiste",
         "last": "Santamarya",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Filip",
         "last": "Ugrinich",
         "pos": "M",
         "nat": "SUI",
         "p": "MC",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Andre",
         "last": "Almeyda",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Lucas",
         "last": "Beltrand",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Dimitri",
         "last": "Foulkier",
         "pos": "D",
         "nat": "GLP",
         "p": "DR",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Thierry",
         "last": "Coreia",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Largie",
         "last": "Ramazany",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Stole",
         "last": "Dimitrievsky",
         "pos": "G",
         "nat": "MKD",
         "p": "GK",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Jesus",
         "last": "Vaskez",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2003,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Eray",
         "last": "Cömertt",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Dani",
         "last": "Rabba",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Cristian",
         "last": "Riverro",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Rayo Valecano",
       "short": "Valecano",
       "city": "Madrid",
       "colors": [
        "#ffffff",
        "#e53027"
       ],
       "players": [
        {
         "first": "Isi",
         "last": "Palason",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Augusto",
         "last": "Batala",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Jorge",
         "last": "de Frutoz",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Alvaro",
         "last": "Garsia",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Florian",
         "last": "Lejeun",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1991,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Andrei",
         "last": "Ratju",
         "pos": "D",
         "nat": "ROU",
         "p": "DR",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Pathe",
         "last": "Cis",
         "pos": "M",
         "nat": "SEN",
         "p": "DM",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pep",
         "last": "Chavaria",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Unai",
         "last": "Lopes",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Oscar",
         "last": "Valentinn",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pedro",
         "last": "Dias",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Sergio",
         "last": "Camelo",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Alexandre",
         "last": "Alemau",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Fran",
         "last": "Peres",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2002,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Ivan",
         "last": "Baliu",
         "pos": "D",
         "nat": "ALB",
         "p": "DR",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Alfonso",
         "last": "Espinno",
         "pos": "D",
         "nat": "URU",
         "p": "DL",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Luiz",
         "last": "Felippe",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Dani",
         "last": "Cardenaz",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Nobel",
         "last": "Mendi",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2004,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Gerard",
         "last": "Gumbao",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Oscar",
         "last": "Trejjo",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 1988,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Randy",
         "last": "Ntekka",
         "pos": "F",
         "nat": "ANG",
         "p": "ST",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jozhua",
         "last": "Vertrowd",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2004,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Abdul",
         "last": "Muminn",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        }
       ]
      },
      {
       "name": "RCD Espaniol",
       "short": "Espaniol",
       "city": "Barcelona",
       "colors": [
        "#007fc8",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Javi",
         "last": "Puaddo",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Marko",
         "last": "Dmitrovich",
         "pos": "G",
         "nat": "SRB",
         "p": "GK",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Leandro",
         "last": "Cabrerra",
         "pos": "D",
         "nat": "URU",
         "p": "DC",
         "born": 1991,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Omar",
         "last": "El Hilaly",
         "pos": "D",
         "nat": "MAR",
         "p": "DR",
         "born": 2003,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Carlos",
         "last": "Romerro",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2001,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Edu",
         "last": "Expozito",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pol",
         "last": "Losano",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1999,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Urko",
         "last": "Gonzales",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Tyrhys",
         "last": "Dolann",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Roberto",
         "last": "Fernandes",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Kike",
         "last": "Garsia",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1989,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Pere",
         "last": "Mila",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1992,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Fernando",
         "last": "Calerro",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Clemens",
         "last": "Ridel",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2003,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Charles",
         "last": "Pikel",
         "pos": "M",
         "nat": "COD",
         "p": "DM",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Ramon",
         "last": "Terats",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Jofre",
         "last": "Carrerras",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Ruben",
         "last": "Sanches",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Miguel",
         "last": "Rubbio",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jose",
         "last": "Salinaz",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2000,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Angel",
         "last": "Fortunio",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2001,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Antoniu",
         "last": "Roka",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        }
       ]
      },
      {
       "name": "CA Ossasuna",
       "short": "Ossasuna",
       "city": "Pamplona",
       "colors": [
        "#d91a21",
        "#0a346f"
       ],
       "players": [
        {
         "first": "Ante",
         "last": "Budimirr",
         "pos": "F",
         "nat": "CRO",
         "p": "ST",
         "born": 1991,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Aimar",
         "last": "Oros",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2001,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Sergio",
         "last": "Herera",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1993,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Victor",
         "last": "Munioz",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2003,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Alejandro",
         "last": "Catenna",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1994,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Enzo",
         "last": "Boyommo",
         "pos": "D",
         "nat": "CMR",
         "p": "DC",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Lucas",
         "last": "Toro",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Jon",
         "last": "Moncayolla",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Ruben",
         "last": "Garsya",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Juan",
         "last": "Crus",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Valentin",
         "last": "Rosié",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Abel",
         "last": "Bretonez",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Moi",
         "last": "Gomes",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Raul",
         "last": "Garcia de Harro",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2000,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Jorge",
         "last": "Herrandi",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Iker",
         "last": "Munioz",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Sheraldo",
         "last": "Beker",
         "pos": "F",
         "nat": "SUR",
         "p": "AML",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Aitor",
         "last": "Fernandes",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Kike",
         "last": "Barha",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Asier",
         "last": "Osambella",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2004,
         "ovr": 70,
         "pot": 76
        },
        {
         "first": "Iker",
         "last": "Benitto",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2002,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Javi",
         "last": "Galann",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        }
       ]
      },
      {
       "name": "Jirona FC",
       "short": "Jirona",
       "city": "Girona",
       "colors": [
        "#cd2534",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Viktor",
         "last": "Tsygankow",
         "pos": "F",
         "nat": "UKR",
         "p": "AMR",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Paulo",
         "last": "Gazzanigga",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Azzedine",
         "last": "Ounahy",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Vladyslav",
         "last": "Vanatt",
         "pos": "F",
         "nat": "UKR",
         "p": "ST",
         "born": 2002,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Cristhian",
         "last": "Stuanni",
         "pos": "F",
         "nat": "URU",
         "p": "ST",
         "born": 1986,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Arnau",
         "last": "Martines",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2003,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Daley",
         "last": "Blint",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1990,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Vitor",
         "last": "Reiz",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2006,
         "ovr": 77,
         "pot": 86
        },
        {
         "first": "Ivan",
         "last": "Martinn",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Bryan",
         "last": "Jil",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2001,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Alex",
         "last": "Morenno",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Axel",
         "last": "Witsell",
         "pos": "M",
         "nat": "BEL",
         "p": "DM",
         "born": 1989,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Alejandro",
         "last": "Franses",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "David",
         "last": "Lopes",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1989,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Cristian",
         "last": "Portuguez",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Thomas",
         "last": "Lemarr",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Joel",
         "last": "Rocca",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2005,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Dominik",
         "last": "Livakovich",
         "pos": "G",
         "nat": "CRO",
         "p": "GK",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Hugo",
         "last": "Rinconn",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2003,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Jhon",
         "last": "Soliz",
         "pos": "M",
         "nat": "COL",
         "p": "DM",
         "born": 2004,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Abel",
         "last": "Ruis",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Vladyslav",
         "last": "Krapivtsov",
         "pos": "G",
         "nat": "UKR",
         "p": "GK",
         "born": 2005,
         "ovr": 66,
         "pot": 76
        },
        {
         "first": "Donny",
         "last": "van de Bek",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        }
       ]
      },
      {
       "name": "RCD Malorca",
       "short": "Malorca",
       "city": "Palma",
       "colors": [
        "#e20613",
        "#000000"
       ],
       "players": [
        {
         "first": "Vedat",
         "last": "Muriki",
         "pos": "F",
         "nat": "KOS",
         "p": "ST",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Leo",
         "last": "Romann",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2000,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Samu",
         "last": "Kosta",
         "pos": "M",
         "nat": "POR",
         "p": "DM",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Sergi",
         "last": "Dardder",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1993,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Antonio",
         "last": "Railo",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1991,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Martin",
         "last": "Valyent",
         "pos": "D",
         "nat": "SVK",
         "p": "DC",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Pablo",
         "last": "Maffeu",
         "pos": "D",
         "nat": "ARG",
         "p": "DR",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Johan",
         "last": "Mojika",
         "pos": "D",
         "nat": "COL",
         "p": "DL",
         "born": 1992,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Pablo",
         "last": "Tore",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2003,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Omar",
         "last": "Mascarel",
         "pos": "M",
         "nat": "EQG",
         "p": "DM",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Manu",
         "last": "Morlanez",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1999,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Mateo",
         "last": "Josef",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2003,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Takuma",
         "last": "Asanno",
         "pos": "F",
         "nat": "JPN",
         "p": "AMR",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jan",
         "last": "Virgily",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2006,
         "ovr": 75,
         "pot": 84
        },
        {
         "first": "Marash",
         "last": "Kumbula",
         "pos": "D",
         "nat": "ALB",
         "p": "DC",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Antonio",
         "last": "Sanches",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Mateu",
         "last": "Morei",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Lucas",
         "last": "Bergstram",
         "pos": "G",
         "nat": "FIN",
         "p": "GK",
         "born": 2002,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Abdon",
         "last": "Pratz",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1992,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Javi",
         "last": "Labres",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2002,
         "ovr": 71,
         "pot": 74
        },
        {
         "first": "Toni",
         "last": "Latto",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        }
       ]
      },
      {
       "name": "Getafa CF",
       "short": "Getafa",
       "city": "Getafe",
       "colors": [
        "#005999",
        "#ffffff"
       ],
       "players": [
        {
         "first": "David",
         "last": "Sorria",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1993,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Luis",
         "last": "Mila",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1994,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Mauro",
         "last": "Arambari",
         "pos": "M",
         "nat": "URU",
         "p": "MC",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Borja",
         "last": "Mayorall",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Djene",
         "last": "Dakonan",
         "pos": "D",
         "nat": "TOG",
         "p": "DC",
         "born": 1991,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Domingos",
         "last": "Duartte",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Diego",
         "last": "Rikko",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Juan",
         "last": "Iglesiaz",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Kiko",
         "last": "Femenya",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Abdel",
         "last": "Abkar",
         "pos": "D",
         "nat": "MAR",
         "p": "DC",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Mario",
         "last": "Martinn",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2004,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Javi",
         "last": "Munioz",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Adrian",
         "last": "Lisso",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2005,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Alex",
         "last": "Sancriz",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Juanmi",
         "last": "Jimenes",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Allan",
         "last": "Nyomm",
         "pos": "D",
         "nat": "CMR",
         "p": "DR",
         "born": 1988,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Yvan",
         "last": "Neyu",
         "pos": "M",
         "nat": "CMR",
         "p": "DM",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jiri",
         "last": "Letachek",
         "pos": "G",
         "nat": "CZE",
         "p": "GK",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Coba",
         "last": "da Kosta",
         "pos": "F",
         "nat": "GNB",
         "p": "AML",
         "born": 2002,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Abu",
         "last": "Kamarra",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2003,
         "ovr": 71,
         "pot": 76
        }
       ]
      },
      {
       "name": "Deportivo Alavez",
       "short": "Alavez",
       "city": "Vitoria-Gasteiz",
       "colors": [
        "#0761af",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Antonio",
         "last": "Siverra",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Carlos",
         "last": "Visente",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Antonio",
         "last": "Blancco",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Toni",
         "last": "Martines",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Lucas",
         "last": "Boyo",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Jon",
         "last": "Guridy",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Carles",
         "last": "Alenya",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Nahuel",
         "last": "Tenaglya",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jonny",
         "last": "Oto",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Facundo",
         "last": "Garses",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1999,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Jon",
         "last": "Pachecco",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Ander",
         "last": "Gevara",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Pablo",
         "last": "Ibanes",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Denis",
         "last": "Suares",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Victor",
         "last": "Paradda",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Abde",
         "last": "Rebbak",
         "pos": "F",
         "nat": "ALG",
         "p": "AML",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Mariano",
         "last": "Dias",
         "pos": "F",
         "nat": "DOM",
         "p": "ST",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Raul",
         "last": "Fernandes",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1988,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Youssef",
         "last": "Enrikez",
         "pos": "D",
         "nat": "MAR",
         "p": "DL",
         "born": 2005,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Moussa",
         "last": "Diara",
         "pos": "D",
         "nat": "MLI",
         "p": "DC",
         "born": 2000,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Nikola",
         "last": "Marash",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Carlos",
         "last": "Protessoni",
         "pos": "M",
         "nat": "URU",
         "p": "DM",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        }
       ]
      },
      {
       "name": "Elce CF",
       "short": "Elce",
       "city": "Elche",
       "colors": [
        "#ffffff",
        "#05642c"
       ],
       "players": [
        {
         "first": "Rafa",
         "last": "Mirr",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Aleix",
         "last": "Febbas",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Matias",
         "last": "Diturro",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Inaki",
         "last": "Penya",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1999,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "David",
         "last": "Affengrubar",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 2001,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Marc",
         "last": "Aguaddo",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Andre",
         "last": "Sylva",
         "pos": "F",
         "nat": "POR",
         "p": "ST",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Alvaro",
         "last": "Rodrigez",
         "pos": "F",
         "nat": "URU",
         "p": "ST",
         "born": 2004,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "German",
         "last": "Valerra",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2002,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Pedro",
         "last": "Bigaz",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1990,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Victor",
         "last": "Chusst",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Leo",
         "last": "Petrott",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Alvaro",
         "last": "Nunies",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Hector",
         "last": "Forth",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2006,
         "ovr": 74,
         "pot": 83
        },
        {
         "first": "Martim",
         "last": "Netto",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 2003,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Rodrigo",
         "last": "Mendosa",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Josan",
         "last": "Ferrandes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1989,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Grady",
         "last": "Diangane",
         "pos": "F",
         "nat": "COD",
         "p": "AML",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Federico",
         "last": "Redonddo",
         "pos": "M",
         "nat": "ARG",
         "p": "DM",
         "born": 2003,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Adria",
         "last": "Pedroza",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Yago",
         "last": "de Santiaggo",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2003,
         "ovr": 71,
         "pot": 75
        },
        {
         "first": "Bambo",
         "last": "Diabi",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        }
       ]
      }
     ]
    },
    {
     "name": "İspanya İkinci Ligi",
     "short": "ESP 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5900,
     "repBottom": 4000,
     "teams": [
      {
       "name": "UD Almeira",
       "short": "Almeira",
       "city": "Almería",
       "colors": [
        "#ee1119",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Sergio",
         "last": "Aribas",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2001,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "Adrian",
         "last": "Embarbba",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1992,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Andres",
         "last": "Fernandes",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1986,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Leo",
         "last": "Baptistau",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Nico",
         "last": "Melamet",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2001,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Dion",
         "last": "Loppy",
         "pos": "M",
         "nat": "SEN",
         "p": "DM",
         "born": 1992,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Alex",
         "last": "Centeles",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1999,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Chumi",
         "last": "Brandaris",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1999,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Arnau",
         "last": "Puigmall",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2001,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Federico",
         "last": "Boniny",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Nelson",
         "last": "Montte",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Marcos",
         "last": "Lunna",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2003,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Patrick",
         "last": "Sokko",
         "pos": "F",
         "nat": "CMR",
         "p": "ST",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "Rasing Santander",
       "short": "Rasing",
       "city": "Santander",
       "colors": [
        "#00843d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Andres",
         "last": "Martinn",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1999,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Inigo",
         "last": "Visente",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jokin",
         "last": "Eskieta",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Asier",
         "last": "Villalibbre",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Aritz",
         "last": "Aldasorro",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1999,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Javi",
         "last": "Kastro",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Alvaro",
         "last": "Mantila",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Gustavo",
         "last": "Puertta",
         "pos": "M",
         "nat": "COL",
         "p": "MC",
         "born": 2003,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Peio",
         "last": "Canalez",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2005,
         "ovr": 69,
         "pot": 77
        },
        {
         "first": "Mario",
         "last": "Garsya",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Marco",
         "last": "Sangali",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Maguette",
         "last": "Gueyye",
         "pos": "M",
         "nat": "SEN",
         "p": "MC",
         "born": 2002,
         "ovr": 67,
         "pot": 71
        }
       ]
      },
      {
       "name": "Deportibo La Coruna",
       "short": "Deportibo",
       "city": "A Coruña",
       "colors": [
        "#1e4ea1",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Yeremay",
         "last": "Hernandes",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2002,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "David",
         "last": "Melya",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2005,
         "ovr": 71,
         "pot": 79
        },
        {
         "first": "Diego",
         "last": "Vilares",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Mario",
         "last": "Sorianno",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2002,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Samuele",
         "last": "Mulatieri",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Zakaria",
         "last": "Eddachouri",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Ximo",
         "last": "Navaro",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1990,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Luismi",
         "last": "Crus",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2001,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "German",
         "last": "Parrenio",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Miguel",
         "last": "Loureyro",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Dani",
         "last": "Barsia",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2003,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Jose Angel",
         "last": "Juraddo",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Giacomo",
         "last": "Quaglata",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Arnau",
         "last": "Comaz",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        }
       ]
      },
      {
       "name": "UD Las Parmas",
       "short": "Las Parmas",
       "city": "Las Palmas",
       "colors": [
        "#ffe400",
        "#0053a0"
       ],
       "players": [
        {
         "first": "Jonathan",
         "last": "Vierra",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1989,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Kirian",
         "last": "Rodrigues",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Dinko",
         "last": "Horkaz",
         "pos": "G",
         "nat": "CRO",
         "p": "GK",
         "born": 1999,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Manu",
         "last": "Fustter",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jese",
         "last": "Rodrigues",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1993,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Enzo",
         "last": "Loiodise",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Alex",
         "last": "Suares",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Marvin",
         "last": "Parck",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2000,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Sergio",
         "last": "Barsia",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Mika",
         "last": "Marmoll",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Ale",
         "last": "Garcya",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2003,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Viti",
         "last": "Rozadda",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Marc",
         "last": "Cardonna",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        }
       ]
      },
      {
       "name": "CD Leganez",
       "short": "Leganez",
       "city": "Leganés",
       "colors": [
        "#0c1f6e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Juan",
         "last": "Sorianno",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Jorge",
         "last": "Saens",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Seydouba",
         "last": "Sisse",
         "pos": "M",
         "nat": "GUI",
         "p": "MC",
         "born": 2001,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Diego",
         "last": "Garsia",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Enric",
         "last": "Frankesa",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Ruben",
         "last": "Penya",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Oscar",
         "last": "Planno",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Roberto",
         "last": "Lopes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2000,
         "ovr": 69,
         "pot": 71
        }
       ]
      },
      {
       "name": "Real Valladolit",
       "short": "Valladolit",
       "city": "Valladolid",
       "colors": [
        "#5a2d82",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Juanmi",
         "last": "Latassa",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2001,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Amath",
         "last": "Ndiay",
         "pos": "F",
         "nat": "SEN",
         "p": "AMR",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Stanko",
         "last": "Jurich",
         "pos": "M",
         "nat": "CRO",
         "p": "DM",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Ivan",
         "last": "Chuky",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2004,
         "ovr": 69,
         "pot": 76
        },
        {
         "first": "Guilherme",
         "last": "Fernandez",
         "pos": "G",
         "nat": "POR",
         "p": "GK",
         "born": 2001,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Ivan",
         "last": "Alejjo",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "David",
         "last": "Tores",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2003,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Marcos",
         "last": "Andrey",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Pablo",
         "last": "Tomeu",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Victor",
         "last": "Mesegeur",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        }
       ]
      },
      {
       "name": "Malagga CF",
       "short": "Malagga",
       "city": "Málaga",
       "colors": [
        "#6cace4",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Alfonso",
         "last": "Herrerro",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "David",
         "last": "Larubia",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2002,
         "ovr": 69,
         "pot": 72
        },
        {
         "first": "Dani",
         "last": "Lorenso",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2003,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Izan",
         "last": "Merinno",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 2006,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Diego",
         "last": "Murilo",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Einar",
         "last": "Galilleo",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2002,
         "ovr": 68,
         "pot": 71
        },
        {
         "first": "Carlos",
         "last": "Pugga",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Adrian",
         "last": "Ninio",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2004,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Julen",
         "last": "Lobette",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Manu",
         "last": "Molinna",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Dani",
         "last": "Sanches",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        }
       ]
      },
      {
       "name": "CD Casteljon",
       "short": "Casteljon",
       "city": "Castellón de la Plana",
       "colors": [
        "#000000",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Gonzalo",
         "last": "Cretaz",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 2000,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Alex",
         "last": "Calatrabba",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Israel",
         "last": "Suerro",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Alberto",
         "last": "Jimenes",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Awer",
         "last": "Mabill",
         "pos": "F",
         "nat": "AUS",
         "p": "AMR",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Brian",
         "last": "Cipengo",
         "pos": "F",
         "nat": "COD",
         "p": "AML",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Salva",
         "last": "Ruis",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Diego",
         "last": "Bari",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        }
       ]
      },
      {
       "name": "Sportin Gijon",
       "short": "Sportin",
       "city": "Gijón",
       "colors": [
        "#d7141a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Juan",
         "last": "Oterro",
         "pos": "F",
         "nat": "COL",
         "p": "AMR",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Cesar",
         "last": "Gelaberd",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Jonathan",
         "last": "Dubazin",
         "pos": "F",
         "nat": "BLR",
         "p": "AML",
         "born": 2000,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Ruben",
         "last": "Yanes",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Guille",
         "last": "Rozas",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Nacho",
         "last": "Mendes",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Alex",
         "last": "Coredera",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Diego",
         "last": "Sanches",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2003,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Pablo",
         "last": "Vaskes",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Gaspar",
         "last": "Campoz",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        }
       ]
      },
      {
       "name": "Granadda CF",
       "short": "Granadda",
       "city": "Granada",
       "colors": [
        "#c8102e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Luca",
         "last": "Zidan",
         "pos": "G",
         "nat": "ALG",
         "p": "GK",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Manu",
         "last": "Lamma",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Loic",
         "last": "Wiliams",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Sergio",
         "last": "Ruis",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Manu",
         "last": "Trigeros",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Jorge",
         "last": "Pascuall",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2003,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Martin",
         "last": "Honglo",
         "pos": "M",
         "nat": "CMR",
         "p": "DM",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Ruben",
         "last": "Alcaras",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Pedro",
         "last": "Alemani",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Alex",
         "last": "Solla",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Pablo",
         "last": "Saens",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 2001,
         "ovr": 68,
         "pot": 70
        }
       ]
      },
      {
       "name": "Cadis CF",
       "short": "Cadis",
       "city": "Cádiz",
       "colors": [
        "#ffe500",
        "#0045a6"
       ],
       "players": [
        {
         "first": "Javier",
         "last": "Ontiverros",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Alex",
         "last": "Fernandes",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1992,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Iza",
         "last": "Carselen",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Suso",
         "last": "Fernandes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Roger",
         "last": "Marty",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Brian",
         "last": "Okampo",
         "pos": "F",
         "nat": "URU",
         "p": "AMR",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Victor",
         "last": "Asnar",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2002,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Mario",
         "last": "Climment",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2002,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Bojan",
         "last": "Kovacevich",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 2004,
         "ovr": 67,
         "pot": 73
        },
        {
         "first": "Moussa",
         "last": "Diakitte",
         "pos": "M",
         "nat": "MLI",
         "p": "DM",
         "born": 2003,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "David",
         "last": "Jil",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Cordova CF",
       "short": "Cordova",
       "city": "Córdoba",
       "colors": [
        "#ffffff",
        "#007a33"
       ],
       "players": [
        {
         "first": "Carlos",
         "last": "Marinn",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Cristian",
         "last": "Carasedo",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Isma",
         "last": "Ruis",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2001,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Jacobo",
         "last": "Gonzales",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Carlos",
         "last": "Albaran",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Ruben",
         "last": "Alvez",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Adrian",
         "last": "Fuentez",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Sergi",
         "last": "Guardiolla",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Theo",
         "last": "Zidan",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2002,
         "ovr": 68,
         "pot": 72
        },
        {
         "first": "Alex",
         "last": "Salla",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2001,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Xavi",
         "last": "Sintez",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 67,
         "pot": 69
        }
       ]
      },
      {
       "name": "Burgoz CF",
       "short": "Burgoz",
       "city": "Burgos",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Ander",
         "last": "Canterro",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Aitor",
         "last": "Cordobba",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Miguel",
         "last": "Atiensa",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Curro",
         "last": "Sanches",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Fer",
         "last": "Ninio",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Grego",
         "last": "Siera",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "David",
         "last": "Gonzales",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Inigo",
         "last": "Cordobba",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Florian",
         "last": "Migel",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        }
       ]
      },
      {
       "name": "SD Eybar",
       "short": "Eybar",
       "city": "Eibar",
       "colors": [
        "#a6192e",
        "#0039a6"
       ],
       "players": [
        {
         "first": "Jonmi",
         "last": "Magunagoitya",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Anaitz",
         "last": "Arbila",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1987,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Jose",
         "last": "Corpaz",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Jon",
         "last": "Bautizta",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Sergio",
         "last": "Alvares",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1992,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Peru",
         "last": "Nolaskoein",
         "pos": "M",
         "nat": "ESP",
         "p": "DM",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Xeber",
         "last": "Alkayn",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Javi",
         "last": "Martines",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1999,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Marco",
         "last": "Morenno",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2001,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Sergio",
         "last": "Cuberro",
         "pos": "D",
         "nat": "ESP",
         "p": "DR",
         "born": 1999,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Jon",
         "last": "Guruzetta",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2000,
         "ovr": 68,
         "pot": 70
        }
       ]
      },
      {
       "name": "Albasete BP",
       "short": "Albasete",
       "city": "Albacete",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Agus",
         "last": "Medinna",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Riki",
         "last": "Rodrigues",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Raul",
         "last": "Lizoein",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Jon",
         "last": "Morsillo",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Jesus",
         "last": "Valejo",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Antonio",
         "last": "Pachecco",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2001,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Jose",
         "last": "Carlos Lazzo",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Higinio",
         "last": "Marinn",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Carlos",
         "last": "Nevva",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        }
       ]
      },
      {
       "name": "SD Hueska",
       "short": "Hueska",
       "city": "Huesca",
       "colors": [
        "#12284c",
        "#a6192e"
       ],
       "players": [
        {
         "first": "Dani",
         "last": "Jimenes",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1990,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Jorge",
         "last": "Puliddo",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Oscar",
         "last": "Sielba",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Sergi",
         "last": "Enrick",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1990,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Iker",
         "last": "Kortaharena",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        }
       ]
      },
      {
       "name": "Real Saragoza",
       "short": "Saragoza",
       "city": "Zaragoza",
       "colors": [
        "#ffffff",
        "#00478f"
       ],
       "players": [
        {
         "first": "Francho",
         "last": "Serranno",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2001,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Keidi",
         "last": "Barre",
         "pos": "M",
         "nat": "ALB",
         "p": "DM",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Mario",
         "last": "Soberonn",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Dani",
         "last": "Gomes",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Dani",
         "last": "Tasendi",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2000,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Pablo",
         "last": "Insoa",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Aleksandar",
         "last": "Radovanovich",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Raul",
         "last": "Gutti",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Kenan",
         "last": "Kodrro",
         "pos": "F",
         "nat": "BIH",
         "p": "ST",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Esteban",
         "last": "Andradda",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Sebas",
         "last": "Moyanno",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Paulino",
         "last": "de la Fuentte",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "CD Mirandez",
       "short": "Mirandez",
       "city": "Miranda de Ebro",
       "colors": [
        "#e30613",
        "#000000"
       ],
       "players": []
      }
     ]
    }
   ],
   "wealth": 1.2,
   "foreignLimit": 10
  },
  {
   "code": "ITA",
   "name": "İtalya",
   "firstNames": [
    "Marco",
    "Alessandro",
    "Giuseppe",
    "Flavio",
    "Luca",
    "Giovanni",
    "Roberto",
    "Andrea",
    "Stefano",
    "Angelo",
    "Francesco",
    "Mario",
    "Luigi",
    "Antonio",
    "Matteo",
    "Lorenzo",
    "Davide",
    "Simone",
    "Federico",
    "Riccardo",
    "Gabriele",
    "Daniele",
    "Nicola",
    "Paolo",
    "Giorgio",
    "Fabio",
    "Massimo",
    "Claudio",
    "Enrico",
    "Pietro",
    "Salvatore",
    "Vincenzo",
    "Domenico",
    "Raffaele",
    "Michele",
    "Emanuele",
    "Tommaso",
    "Leonardo",
    "Edoardo",
    "Filippo",
    "Giacomo",
    "Alberto",
    "Cristian",
    "Mattia",
    "Samuele",
    "Jacopo",
    "Niccolò",
    "Elia",
    "Diego",
    "Manuel",
    "Gianluca",
    "Gianmarco",
    "Pierluigi",
    "Carlo",
    "Franco",
    "Sergio",
    "Bruno",
    "Dario",
    "Ivan",
    "Mirko",
    "Valerio",
    "Alessio",
    "Giulio",
    "Ettore",
    "Cesare",
    "Renato",
    "Maurizio",
    "Umberto",
    "Vittorio",
    "Guido",
    "Aldo",
    "Sandro",
    "Tiziano",
    "Rocco",
    "Nino",
    "Ciro",
    "Gennaro",
    "Pasquale",
    "Emilio",
    "Ruggero"
   ],
   "lastNames": [
    "Rossi",
    "Russo",
    "Ferrari",
    "Esposito",
    "Bianchi",
    "Romano",
    "Colombo",
    "Ricci",
    "Marino",
    "Greco",
    "Bruno",
    "Gallo",
    "Conti",
    "De Luca",
    "Mancini",
    "Costa",
    "Giordano",
    "Rizzo",
    "Lombardi",
    "Moretti",
    "Barbieri",
    "Fontana",
    "Santoro",
    "Mariani",
    "Rinaldi",
    "Caruso",
    "Ferrara",
    "Galli",
    "Martini",
    "Leone",
    "Longo",
    "Gentile",
    "Martinelli",
    "Vitale",
    "Lombardo",
    "Serra",
    "Coppola",
    "De Santis",
    "D'Angelo",
    "Marchetti",
    "Parisi",
    "Villa",
    "Conte",
    "Ferraro",
    "Ferri",
    "Fabbri",
    "Bianco",
    "Marini",
    "Grasso",
    "Valentini",
    "Messina",
    "Sala",
    "De Angelis",
    "Gatti",
    "Pellegrini",
    "Palumbo",
    "Sanna",
    "Farina",
    "Rizzi",
    "Monti",
    "Cattaneo",
    "Morelli",
    "Amato",
    "Silvestri",
    "Mazza",
    "Testa",
    "Grassi",
    "Pellegrino",
    "Carbone",
    "Giuliani",
    "Benedetti",
    "Barone",
    "Rossetti",
    "Caputo",
    "Montanari",
    "Guerra",
    "Palmieri",
    "Bernardi",
    "Martino",
    "Fiore",
    "De Rosa",
    "Ferretti",
    "Bellini",
    "Basile",
    "Riva",
    "Donati",
    "Piras",
    "Vitali",
    "Battaglia",
    "Sartori",
    "Neri",
    "Costantini",
    "Milani",
    "Pagano",
    "Ruggiero",
    "Sorrentino",
    "D'Amico",
    "Orlando",
    "Damico",
    "Negri"
   ],
   "blockedNames": [
    "Francesco Totti",
    "Alessandro Del Piero",
    "Andrea Pirlo",
    "Paolo Maldini",
    "Roberto Baggio",
    "Gianluigi Buffon",
    "Fabio Cannavaro",
    "Alessandro Nesta",
    "Daniele De Rossi",
    "Giorgio Chiellini",
    "Leonardo Bonucci",
    "Marco Verratti",
    "Federico Chiesa",
    "Lorenzo Insigne",
    "Ciro Immobile",
    "Nicolò Barella",
    "Gianluca Vialli",
    "Roberto Mancini",
    "Antonio Conte",
    "Franco Baresi",
    "Dino Zoff",
    "Paolo Rossi",
    "Bruno Conti",
    "Marco Materazzi",
    "Luca Toni",
    "Filippo Inzaghi",
    "Simone Inzaghi",
    "Christian Vieri",
    "Antonio Cassano",
    "Mario Balotelli",
    "Stefano Sensi",
    "Matteo Politano",
    "Lorenzo Pellegrini",
    "Andrea Belotti",
    "Domenico Berardi",
    "Manuel Locatelli",
    "Davide Frattesi",
    "Giacomo Raspadori",
    "Alessandro Bastoni",
    "Federico Dimarco",
    "Gianluca Mancini",
    "Matteo Darmian",
    "Davide Calabria",
    "Alessio Romagnoli",
    "Riccardo Orsolini",
    "Salvatore Sirigu",
    "Emanuele Giaccherini"
   ],
   "cities": [
    {
     "name": "Roma",
     "pop": 2800
    },
    {
     "name": "Milano",
     "pop": 1370
    },
    {
     "name": "Napoli",
     "pop": 920
    },
    {
     "name": "Torino",
     "pop": 850
    },
    {
     "name": "Palermo",
     "pop": 630
    },
    {
     "name": "Genova",
     "pop": 560
    },
    {
     "name": "Bologna",
     "pop": 390
    },
    {
     "name": "Firenze",
     "pop": 365
    },
    {
     "name": "Bari",
     "pop": 316
    },
    {
     "name": "Catania",
     "pop": 300
    },
    {
     "name": "Venezia",
     "pop": 255
    },
    {
     "name": "Verona",
     "pop": 257
    },
    {
     "name": "Messina",
     "pop": 220
    },
    {
     "name": "Padova",
     "pop": 207
    },
    {
     "name": "Trieste",
     "pop": 200
    },
    {
     "name": "Brescia",
     "pop": 197
    },
    {
     "name": "Parma",
     "pop": 196
    },
    {
     "name": "Taranto",
     "pop": 190
    },
    {
     "name": "Prato",
     "pop": 195
    },
    {
     "name": "Modena",
     "pop": 185
    },
    {
     "name": "Reggio Calabria",
     "pop": 172
    },
    {
     "name": "Reggio Emilia",
     "pop": 170
    },
    {
     "name": "Perugia",
     "pop": 162
    },
    {
     "name": "Livorno",
     "pop": 153
    },
    {
     "name": "Ravenna",
     "pop": 156
    },
    {
     "name": "Cagliari",
     "pop": 149
    },
    {
     "name": "Foggia",
     "pop": 147
    },
    {
     "name": "Rimini",
     "pop": 150
    },
    {
     "name": "Salerno",
     "pop": 127
    },
    {
     "name": "Ferrara",
     "pop": 130
    },
    {
     "name": "Sassari",
     "pop": 121
    },
    {
     "name": "Bergamo",
     "pop": 120
    },
    {
     "name": "Pescara",
     "pop": 119
    },
    {
     "name": "Vicenza",
     "pop": 110
    },
    {
     "name": "Udine",
     "pop": 98
    },
    {
     "name": "Ancona",
     "pop": 99
    },
    {
     "name": "Lecce",
     "pop": 94
    },
    {
     "name": "Bolzano",
     "pop": 107
    },
    {
     "name": "Novara",
     "pop": 102
    },
    {
     "name": "Piacenza",
     "pop": 103
    }
   ],
   "clubPatterns": [
    "{word} {city}",
    "AC {word} {city}",
    "{city} {word} Calcio",
    "{word} {city}",
    "US {word} {city}"
   ],
   "clubWords": [
    "Falchi",
    "Stella",
    "Cometa",
    "Aquile",
    "Tritone",
    "Vulcano",
    "Marea",
    "Faro",
    "Tuono",
    "Lampo",
    "Lince",
    "Leoni",
    "Galeoni",
    "Navigatori",
    "Vetta",
    "Riviera",
    "Maestrale",
    "Golfo",
    "Torri",
    "Mulini",
    "Ulivi",
    "Draghi",
    "Tempesta",
    "Saetta",
    "Titani",
    "Corsari",
    "Gladiatori",
    "Centauri",
    "Sparvieri",
    "Cinghiali",
    "Lupi",
    "Volpi",
    "Cervi",
    "Cicogne",
    "Rondini",
    "Aranci",
    "Mandorli",
    "Rocca",
    "Bastione",
    "Scirocco",
    "Tramontana",
    "Libeccio",
    "Ponente",
    "Grecale",
    "Solare",
    "Zagara",
    "Laguna",
    "Vesperi"
   ],
   "blockedClubs": [
    "Juventus",
    "AC Milan",
    "Inter",
    "AS Roma",
    "SS Lazio",
    "SSC Napoli",
    "ACF Fiorentina",
    "Atalanta",
    "Torino FC",
    "Bologna FC",
    "Genoa CFC",
    "UC Sampdoria",
    "Hellas Verona",
    "Udinese Calcio",
    "Cagliari Calcio",
    "US Lecce",
    "Parma Calcio",
    "Venezia FC",
    "Empoli FC",
    "US Sassuolo",
    "AC Monza",
    "Palermo FC",
    "SSC Bari",
    "Brescia Calcio",
    "Modena FC",
    "AC Perugia Calcio",
    "Pescara Calcio",
    "US Salernitana",
    "Catania FC",
    "ACR Messina",
    "Calcio Padova",
    "US Triestina",
    "Reggina",
    "AC Reggiana",
    "AS Livorno",
    "Ravenna FC",
    "Calcio Foggia",
    "Rimini FC",
    "SPAL",
    "LR Vicenza",
    "US Ancona",
    "Novara FC",
    "Piacenza Calcio",
    "Taranto FC",
    "AC Prato"
   ],
   "colors": [
    [
     "#c62828",
     "#ffffff"
    ],
    [
     "#1565c0",
     "#ffffff"
    ],
    [
     "#f9a825",
     "#1a237e"
    ],
    [
     "#2e7d32",
     "#ffffff"
    ],
    [
     "#111111",
     "#f5f5f5"
    ],
    [
     "#6a1b9a",
     "#ffffff"
    ],
    [
     "#ef6c00",
     "#111111"
    ],
    [
     "#00838f",
     "#ffffff"
    ],
    [
     "#ad1457",
     "#ffffff"
    ],
    [
     "#283593",
     "#fdd835"
    ],
    [
     "#4e342e",
     "#ffe0b2"
    ],
    [
     "#00695c",
     "#fdd835"
    ],
    [
     "#b71c1c",
     "#111111"
    ],
    [
     "#0d47a1",
     "#e53935"
    ],
    [
     "#1b5e20",
     "#fbc02d"
    ],
    [
     "#37474f",
     "#ffffff"
    ],
    [
     "#d84315",
     "#ffffff"
    ],
    [
     "#4527a0",
     "#ffb300"
    ],
    [
     "#558b2f",
     "#111111"
    ],
    [
     "#0277bd",
     "#ffeb3b"
    ],
    [
     "#880e4f",
     "#90caf9"
    ],
    [
     "#f57f17",
     "#2e7d32"
    ],
    [
     "#263238",
     "#ef5350"
    ],
    [
     "#5d4037",
     "#ffffff"
    ],
    [
     "#1e88e5",
     "#111111"
    ],
    [
     "#e53935",
     "#fdd835"
    ],
    [
     "#00796b",
     "#ffffff"
    ],
    [
     "#7b1fa2",
     "#fdd835"
    ],
    [
     "#3949ab",
     "#ffffff"
    ],
    [
     "#c0ca33",
     "#1b5e20"
    ]
   ],
   "leagues": [
    {
     "name": "İtalya Birinci Ligi",
     "short": "ITA 1",
     "clubs": 18,
     "promoted": 0,
     "relegated": 3,
     "weekday": 5,
     "repTop": 8900,
     "repBottom": 6000,
     "teams": [
      {
       "name": "Intar Milano",
       "short": "Intar",
       "city": "Milano",
       "colors": [
        "#0a3ca0",
        "#000000"
       ],
       "players": [
        {
         "first": "Lautero",
         "last": "Martinaz",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 1997,
         "ovr": 88,
         "pot": 88
        },
        {
         "first": "Marcas",
         "last": "Thuran",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1997,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Nicolo",
         "last": "Barelle",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Hakan",
         "last": "Calhanoglo",
         "pos": "M",
         "nat": "TUR",
         "p": "DM",
         "born": 1994,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Alessandro",
         "last": "Bastone",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1999,
         "ovr": 87,
         "pot": 88
        },
        {
         "first": "Yan",
         "last": "Sommar",
         "pos": "G",
         "nat": "SUI",
         "p": "GK",
         "born": 1988,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Federico",
         "last": "Dimarko",
         "pos": "D",
         "nat": "ITA",
         "p": "WBL",
         "born": 1997,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Denzel",
         "last": "Dumfrias",
         "pos": "D",
         "nat": "NED",
         "p": "WBR",
         "born": 1996,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Henrik",
         "last": "Mkhitarian",
         "pos": "M",
         "nat": "ARM",
         "p": "MC",
         "born": 1989,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Manuel",
         "last": "Akanjo",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 1995,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Francesco",
         "last": "Acerbo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1988,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Piotr",
         "last": "Zielinsky",
         "pos": "M",
         "nat": "POL",
         "p": "MC",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Petar",
         "last": "Sucich",
         "pos": "M",
         "nat": "CRO",
         "p": "MC",
         "born": 2003,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Ange",
         "last": "Bonni",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2003,
         "ovr": 77,
         "pot": 83
        },
        {
         "first": "Pio",
         "last": "Esposita",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2005,
         "ovr": 76,
         "pot": 86
        },
        {
         "first": "Yann",
         "last": "Bissek",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2000,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Davide",
         "last": "Fratteso",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1999,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Josep",
         "last": "Martinex",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Stefan",
         "last": "de Vrei",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1992,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Carlos",
         "last": "Augusta",
         "pos": "D",
         "nat": "BRA",
         "p": "WBL",
         "born": 1999,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Matteo",
         "last": "Darmien",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1989,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Luis",
         "last": "Henrike",
         "pos": "D",
         "nat": "BRA",
         "p": "WBR",
         "born": 2001,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Andy",
         "last": "Diuf",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2003,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Raffaele",
         "last": "Di Gennara",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1993,
         "ovr": 62,
         "pot": 62
        }
       ]
      },
      {
       "name": "SSC Napolli",
       "short": "Napolli",
       "city": "Napoli",
       "colors": [
        "#12a0d7",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Scot",
         "last": "McTominey",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 1996,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Kevin",
         "last": "De Bruyna",
         "pos": "F",
         "nat": "BEL",
         "p": "AMC",
         "born": 1991,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Romelo",
         "last": "Lukako",
         "pos": "F",
         "nat": "BEL",
         "p": "ST",
         "born": 1993,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Rasmos",
         "last": "Hojlend",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2003,
         "ovr": 80,
         "pot": 85
        },
        {
         "first": "Alex",
         "last": "Merat",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Amir",
         "last": "Rrahmeni",
         "pos": "D",
         "nat": "KOS",
         "p": "DC",
         "born": 1994,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Alessandro",
         "last": "Buongiorna",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1999,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "Giovanni",
         "last": "Di Lorenzi",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1993,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Stanislav",
         "last": "Lobotke",
         "pos": "M",
         "nat": "SVK",
         "p": "DM",
         "born": 1994,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Frank",
         "last": "Anguisse",
         "pos": "M",
         "nat": "CMR",
         "p": "MC",
         "born": 1995,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Matteo",
         "last": "Politeno",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1993,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "David",
         "last": "Nerez",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Leonardo",
         "last": "Spinazzole",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1993,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Mathias",
         "last": "Olivero",
         "pos": "D",
         "nat": "URU",
         "p": "DL",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Sam",
         "last": "Beukeme",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Noa",
         "last": "Leng",
         "pos": "F",
         "nat": "NED",
         "p": "AML",
         "born": 1999,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Billy",
         "last": "Gilmoor",
         "pos": "M",
         "nat": "SCO",
         "p": "DM",
         "born": 2001,
         "ovr": 78,
         "pot": 81
        },
        {
         "first": "Vanja",
         "last": "Milinkovic-Sevic",
         "pos": "G",
         "nat": "SRB",
         "p": "GK",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Juan",
         "last": "Jezus",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Miguel",
         "last": "Gutierres",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2001,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Eljif",
         "last": "Elmaz",
         "pos": "M",
         "nat": "MKD",
         "p": "MC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pasquale",
         "last": "Mazzocco",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Antonio",
         "last": "Vergaro",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Nikita",
         "last": "Contino",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Juventos",
       "short": "Juventos",
       "city": "Torino",
       "colors": [
        "#000000",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Kenan",
         "last": "Yildaz",
         "pos": "F",
         "nat": "TUR",
         "p": "AML",
         "born": 2005,
         "ovr": 84,
         "pot": 91
        },
        {
         "first": "Dusen",
         "last": "Vlahovich",
         "pos": "F",
         "nat": "SRB",
         "p": "ST",
         "born": 2000,
         "ovr": 82,
         "pot": 83
        },
        {
         "first": "Gleison",
         "last": "Bremar",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1997,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Khephren",
         "last": "Thuren",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 81,
         "pot": 84
        },
        {
         "first": "Manuel",
         "last": "Locatello",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1998,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Michele",
         "last": "Di Gregoria",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Andrea",
         "last": "Cambiasa",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2000,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Pierre",
         "last": "Kalulo",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2000,
         "ovr": 81,
         "pot": 82
        },
        {
         "first": "Francisco",
         "last": "Conceicau",
         "pos": "F",
         "nat": "POR",
         "p": "AMR",
         "born": 2002,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Jonatan",
         "last": "Davyd",
         "pos": "F",
         "nat": "CAN",
         "p": "ST",
         "born": 2000,
         "ovr": 81,
         "pot": 82
        },
        {
         "first": "Federico",
         "last": "Gatto",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Lois",
         "last": "Opende",
         "pos": "F",
         "nat": "BEL",
         "p": "ST",
         "born": 2000,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Teun",
         "last": "Koopmeinars",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 1998,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Weston",
         "last": "McKennee",
         "pos": "M",
         "nat": "USA",
         "p": "MC",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Lloyd",
         "last": "Kelley",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Edon",
         "last": "Zhegrove",
         "pos": "F",
         "nat": "KOS",
         "p": "AMR",
         "born": 1999,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Fabio",
         "last": "Miretto",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2003,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Mattia",
         "last": "Perino",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1992,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Juan",
         "last": "Cabel",
         "pos": "D",
         "nat": "COL",
         "p": "DL",
         "born": 2001,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Daniele",
         "last": "Rugano",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Filip",
         "last": "Kostich",
         "pos": "M",
         "nat": "SRB",
         "p": "ML",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Vasilije",
         "last": "Adzich",
         "pos": "F",
         "nat": "MNE",
         "p": "AMC",
         "born": 2006,
         "ovr": 70,
         "pot": 82
        },
        {
         "first": "Carlo",
         "last": "Pinsoglia",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1990,
         "ovr": 60,
         "pot": 60
        }
       ]
      },
      {
       "name": "AC Milen",
       "short": "Milen",
       "city": "Milano",
       "colors": [
        "#e3001b",
        "#000000"
       ],
       "players": [
        {
         "first": "Mike",
         "last": "Maignen",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1995,
         "ovr": 86,
         "pot": 86
        },
        {
         "first": "Rafael",
         "last": "Leau",
         "pos": "F",
         "nat": "POR",
         "p": "AML",
         "born": 1999,
         "ovr": 85,
         "pot": 86
        },
        {
         "first": "Christian",
         "last": "Pulisec",
         "pos": "F",
         "nat": "USA",
         "p": "AMR",
         "born": 1998,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Luka",
         "last": "Modrich",
         "pos": "M",
         "nat": "CRO",
         "p": "MC",
         "born": 1985,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Adrien",
         "last": "Rabiat",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1995,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Fikayo",
         "last": "Tomore",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Strahinja",
         "last": "Pavlovich",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 2001,
         "ovr": 80,
         "pot": 83
        },
        {
         "first": "Matteo",
         "last": "Gabbio",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1999,
         "ovr": 80,
         "pot": 81
        },
        {
         "first": "Youssouf",
         "last": "Fofane",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1999,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Alexis",
         "last": "Saelemakers",
         "pos": "M",
         "nat": "BEL",
         "p": "MR",
         "born": 1999,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Christopher",
         "last": "Nkunko",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1997,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Santiago",
         "last": "Gimenaz",
         "pos": "F",
         "nat": "MEX",
         "p": "ST",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Ruben",
         "last": "Loftus-Cheak",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Davide",
         "last": "Bartesaghe",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2005,
         "ovr": 75,
         "pot": 83
        },
        {
         "first": "Pervis",
         "last": "Estupinen",
         "pos": "D",
         "nat": "ECU",
         "p": "DL",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Samuele",
         "last": "Riccio",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 2001,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Koni",
         "last": "De Wintar",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 2002,
         "ovr": 76,
         "pot": 81
        },
        {
         "first": "Pietro",
         "last": "Terraccianu",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1990,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Ardon",
         "last": "Jasharo",
         "pos": "M",
         "nat": "SUI",
         "p": "DM",
         "born": 2002,
         "ovr": 77,
         "pot": 83
        },
        {
         "first": "Zachary",
         "last": "Athekama",
         "pos": "D",
         "nat": "SUI",
         "p": "DR",
         "born": 2004,
         "ovr": 71,
         "pot": 78
        },
        {
         "first": "David",
         "last": "Odoga",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2006,
         "ovr": 64,
         "pot": 78
        },
        {
         "first": "Lorenzo",
         "last": "Torriano",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2005,
         "ovr": 62,
         "pot": 76
        }
       ]
      },
      {
       "name": "AS Rona",
       "short": "Rona",
       "city": "Roma",
       "colors": [
        "#8e1f2f",
        "#f0bc42"
       ],
       "players": [
        {
         "first": "Paulo",
         "last": "Dybale",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 1993,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Mile",
         "last": "Svilor",
         "pos": "G",
         "nat": "SRB",
         "p": "GK",
         "born": 1999,
         "ovr": 85,
         "pot": 86
        },
        {
         "first": "Manu",
         "last": "Konne",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 82,
         "pot": 85
        },
        {
         "first": "Gianluca",
         "last": "Mancino",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Evan",
         "last": "Ndicke",
         "pos": "D",
         "nat": "CIV",
         "p": "DC",
         "born": 1999,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Matias",
         "last": "Soulet",
         "pos": "F",
         "nat": "ARG",
         "p": "AMR",
         "born": 2003,
         "ovr": 80,
         "pot": 85
        },
        {
         "first": "Lorenzo",
         "last": "Pellegrani",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Bryan",
         "last": "Cristanti",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Wesley",
         "last": "Franka",
         "pos": "D",
         "nat": "BRA",
         "p": "DR",
         "born": 2003,
         "ovr": 78,
         "pot": 83
        },
        {
         "first": "Artem",
         "last": "Dovbik",
         "pos": "F",
         "nat": "UKR",
         "p": "ST",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Evan",
         "last": "Fergusen",
         "pos": "F",
         "nat": "IRL",
         "p": "ST",
         "born": 2004,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Jose",
         "last": "Angelinho",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Zeki",
         "last": "Chelik",
         "pos": "D",
         "nat": "TUR",
         "p": "DR",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Mario",
         "last": "Hermoza",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1995,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Neil",
         "last": "El Aynaui",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Stephan",
         "last": "El Shaaravy",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Niccolo",
         "last": "Pisillo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2004,
         "ovr": 75,
         "pot": 82
        },
        {
         "first": "Leon",
         "last": "Baily",
         "pos": "F",
         "nat": "JAM",
         "p": "AMR",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Devyne",
         "last": "Rensh",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 2003,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Kostas",
         "last": "Tsimikes",
         "pos": "D",
         "nat": "GRE",
         "p": "DL",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jan",
         "last": "Ziolkovski",
         "pos": "D",
         "nat": "POL",
         "p": "DC",
         "born": 2005,
         "ovr": 70,
         "pot": 79
        },
        {
         "first": "Daniele",
         "last": "Ghilardo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Pierluigi",
         "last": "Gollino",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        }
       ]
      },
      {
       "name": "Atalenta",
       "short": "Atalenta",
       "city": "Bergamo",
       "colors": [
        "#1e71b8",
        "#000000"
       ],
       "players": [
        {
         "first": "Ademola",
         "last": "Lookmen",
         "pos": "F",
         "nat": "NGA",
         "p": "AML",
         "born": 1997,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Charles",
         "last": "De Ketelare",
         "pos": "F",
         "nat": "BEL",
         "p": "AMC",
         "born": 2001,
         "ovr": 82,
         "pot": 84
        },
        {
         "first": "Ederson",
         "last": "Silve",
         "pos": "M",
         "nat": "BRA",
         "p": "MC",
         "born": 1999,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Marco",
         "last": "Carnesecci",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2000,
         "ovr": 83,
         "pot": 85
        },
        {
         "first": "Marten",
         "last": "de Ruun",
         "pos": "M",
         "nat": "NED",
         "p": "DM",
         "born": 1991,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Gianluca",
         "last": "Scamacco",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1999,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Nikola",
         "last": "Krstovich",
         "pos": "F",
         "nat": "MNE",
         "p": "ST",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Isak",
         "last": "Hein",
         "pos": "D",
         "nat": "SWE",
         "p": "DC",
         "born": 1999,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Berat",
         "last": "Djimsito",
         "pos": "D",
         "nat": "ALB",
         "p": "DC",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Sead",
         "last": "Kolasinec",
         "pos": "D",
         "nat": "BIH",
         "p": "DC",
         "born": 1993,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Giorgio",
         "last": "Scalvino",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2003,
         "ovr": 78,
         "pot": 84
        },
        {
         "first": "Raoul",
         "last": "Bellanove",
         "pos": "D",
         "nat": "ITA",
         "p": "WBR",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Davide",
         "last": "Zappacoste",
         "pos": "D",
         "nat": "ITA",
         "p": "WBR",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Mario",
         "last": "Pasalich",
         "pos": "M",
         "nat": "CRO",
         "p": "MC",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Lazar",
         "last": "Samardzich",
         "pos": "F",
         "nat": "SRB",
         "p": "AMC",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Kamaldeen",
         "last": "Sulemane",
         "pos": "F",
         "nat": "GHA",
         "p": "AML",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Odilon",
         "last": "Kossouno",
         "pos": "D",
         "nat": "CIV",
         "p": "DC",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Marco",
         "last": "Sportiella",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1992,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Lorenzo",
         "last": "Bernascono",
         "pos": "D",
         "nat": "ITA",
         "p": "WBL",
         "born": 2003,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Honest",
         "last": "Ahanur",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2008,
         "ovr": 70,
         "pot": 84
        },
        {
         "first": "Yunus",
         "last": "Musach",
         "pos": "M",
         "nat": "USA",
         "p": "MC",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Nicola",
         "last": "Zalevski",
         "pos": "D",
         "nat": "POL",
         "p": "WBL",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Giacomo",
         "last": "Raspadoro",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Francesco",
         "last": "Rosso",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1991,
         "ovr": 60,
         "pot": 60
        }
       ]
      },
      {
       "name": "SS Lazzio",
       "short": "Lazzio",
       "city": "Roma",
       "colors": [
        "#87d8f7",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Mattia",
         "last": "Zaccagno",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1995,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Ivan",
         "last": "Provedal",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Alessio",
         "last": "Romagnolo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1995,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Mario",
         "last": "Gile",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2000,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Nicolo",
         "last": "Rovello",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 2001,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Nuno",
         "last": "Tavarez",
         "pos": "D",
         "nat": "POR",
         "p": "DL",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Adam",
         "last": "Marusich",
         "pos": "D",
         "nat": "MNE",
         "p": "DR",
         "born": 1992,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Boulaye",
         "last": "Dya",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Gustav",
         "last": "Isaksan",
         "pos": "F",
         "nat": "DEN",
         "p": "AMR",
         "born": 2001,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Pedro",
         "last": "Rodrigez",
         "pos": "F",
         "nat": "ESP",
         "p": "AMR",
         "born": 1987,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Matias",
         "last": "Vecina",
         "pos": "M",
         "nat": "URU",
         "p": "MC",
         "born": 1991,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Fisayo",
         "last": "Dele-Bashiro",
         "pos": "M",
         "nat": "NGA",
         "p": "MC",
         "born": 2001,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Tijjani",
         "last": "Noslen",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 1999,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Matteo",
         "last": "Cancelliero",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Danilo",
         "last": "Cataldo",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Christos",
         "last": "Mandes",
         "pos": "G",
         "nat": "GRE",
         "p": "GK",
         "born": 2001,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Manuel",
         "last": "Lazzaro",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Luca",
         "last": "Pellegrino",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1999,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Oliver",
         "last": "Provstgard",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 2003,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Patricio",
         "last": "Gabarran",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Toma",
         "last": "Basich",
         "pos": "M",
         "nat": "CRO",
         "p": "MC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Kenneth",
         "last": "Tailor",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        }
       ]
      },
      {
       "name": "Bologno FC",
       "short": "Bologno",
       "city": "Bologna",
       "colors": [
        "#a21c26",
        "#1a2f48"
       ],
       "players": [
        {
         "first": "Riccardo",
         "last": "Orsolino",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1997,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Santiago",
         "last": "Castra",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 2004,
         "ovr": 79,
         "pot": 85
        },
        {
         "first": "Lukasz",
         "last": "Skorupsky",
         "pos": "G",
         "nat": "POL",
         "p": "GK",
         "born": 1991,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Jhon",
         "last": "Lucume",
         "pos": "D",
         "nat": "COL",
         "p": "DC",
         "born": 1998,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Remo",
         "last": "Freuller",
         "pos": "M",
         "nat": "SUI",
         "p": "DM",
         "born": 1992,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Lewis",
         "last": "Fergason",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 1999,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Jens",
         "last": "Odgard",
         "pos": "F",
         "nat": "DEN",
         "p": "AMC",
         "born": 1999,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Juan",
         "last": "Mirande",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Emil",
         "last": "Holn",
         "pos": "D",
         "nat": "SWE",
         "p": "DR",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Nikola",
         "last": "Mora",
         "pos": "M",
         "nat": "CRO",
         "p": "MC",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Tommaso",
         "last": "Pobego",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Nicolo",
         "last": "Cambiaghe",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Federico",
         "last": "Bernardesci",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jonathan",
         "last": "Rowa",
         "pos": "F",
         "nat": "ENG",
         "p": "AML",
         "born": 2003,
         "ovr": 76,
         "pot": 81
        },
        {
         "first": "Ciro",
         "last": "Immobili",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1990,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Thijs",
         "last": "Dallinge",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Torbjorn",
         "last": "Heggen",
         "pos": "D",
         "nat": "NOR",
         "p": "DC",
         "born": 1999,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Giovanni",
         "last": "Fabbien",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2003,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Federico",
         "last": "Ravaglio",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1999,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Nadir",
         "last": "Zortia",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Charalampos",
         "last": "Lykogiannes",
         "pos": "D",
         "nat": "GRE",
         "p": "DL",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Martin",
         "last": "Vitek",
         "pos": "D",
         "nat": "CZE",
         "p": "DC",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Nicolo",
         "last": "Casala",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Benjamin",
         "last": "Dominguaz",
         "pos": "F",
         "nat": "ARG",
         "p": "AML",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        }
       ]
      },
      {
       "name": "Fiorentino",
       "short": "Fiorentino",
       "city": "Firenze",
       "colors": [
        "#592c82",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Moise",
         "last": "Kaen",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2000,
         "ovr": 83,
         "pot": 84
        },
        {
         "first": "David",
         "last": "de Gia",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1990,
         "ovr": 83,
         "pot": 83
        },
        {
         "first": "Albert",
         "last": "Gudmundsen",
         "pos": "F",
         "nat": "ISL",
         "p": "AMC",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Robin",
         "last": "Gosans",
         "pos": "D",
         "nat": "GER",
         "p": "WBL",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Dodo",
         "last": "Cordeira",
         "pos": "D",
         "nat": "BRA",
         "p": "DR",
         "born": 1998,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Nicolo",
         "last": "Fagiolo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2001,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Rolando",
         "last": "Mandragore",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Marin",
         "last": "Pongracich",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Luca",
         "last": "Raniero",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pietro",
         "last": "Comuzzi",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Roberto",
         "last": "Piccolo",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Hans",
         "last": "Nicolussi Caviglio",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Simon",
         "last": "Sohn",
         "pos": "M",
         "nat": "SUI",
         "p": "MC",
         "born": 2001,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Cher",
         "last": "Ndur",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2004,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Jacopo",
         "last": "Fazzino",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2003,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Fabiano",
         "last": "Parise",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Tommaso",
         "last": "Martinello",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2006,
         "ovr": 68,
         "pot": 80
        },
        {
         "first": "Pablo",
         "last": "Mary",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Mattia",
         "last": "Vito",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2002,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Niccolo",
         "last": "Fortino",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2006,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Manor",
         "last": "Solomen",
         "pos": "F",
         "nat": "ISR",
         "p": "AML",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Luca",
         "last": "Lezzerino",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1995,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Tariq",
         "last": "Lampty",
         "pos": "D",
         "nat": "GHA",
         "p": "DR",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        }
       ]
      },
      {
       "name": "Comu 1907",
       "short": "Comu",
       "city": "Como",
       "colors": [
        "#1f4e9e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Nico",
         "last": "Pez",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 2004,
         "ovr": 83,
         "pot": 90
        },
        {
         "first": "Jean",
         "last": "Butaz",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1995,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Assane",
         "last": "Diau",
         "pos": "F",
         "nat": "SEN",
         "p": "AML",
         "born": 2005,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Maximo",
         "last": "Perrona",
         "pos": "M",
         "nat": "ARG",
         "p": "DM",
         "born": 2003,
         "ovr": 78,
         "pot": 82
        },
        {
         "first": "Alvaro",
         "last": "Morate",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Lucas",
         "last": "Da Cunya",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 77,
         "pot": 79
        },
        {
         "first": "Jesus",
         "last": "Rodriguaz",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Anastasios",
         "last": "Douvikes",
         "pos": "F",
         "nat": "GRE",
         "p": "ST",
         "born": 1999,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Martin",
         "last": "Baturine",
         "pos": "F",
         "nat": "CRO",
         "p": "AMC",
         "born": 2003,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Jacobo",
         "last": "Ramonn",
         "pos": "D",
         "nat": "ESP",
         "p": "DC",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Marc-Oliver",
         "last": "Kempt",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Diego",
         "last": "Karlos",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Alex",
         "last": "Vallo",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 2004,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Mergim",
         "last": "Vojvode",
         "pos": "D",
         "nat": "KOS",
         "p": "DR",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Ivan",
         "last": "Smolcich",
         "pos": "D",
         "nat": "CRO",
         "p": "DR",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Maxence",
         "last": "Caquerat",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Jayden",
         "last": "Adday",
         "pos": "F",
         "nat": "NED",
         "p": "AMR",
         "born": 2005,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Sergi",
         "last": "Roberta",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Alberto",
         "last": "Morena",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Edoardo",
         "last": "Goldanigo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Nicolas",
         "last": "Kuhm",
         "pos": "F",
         "nat": "GER",
         "p": "AMR",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Ignace",
         "last": "Van der Brempd",
         "pos": "D",
         "nat": "BEL",
         "p": "DR",
         "born": 2002,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Mauro",
         "last": "Vigorita",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1990,
         "ovr": 62,
         "pot": 62
        },
        {
         "first": "Stefan",
         "last": "Posh",
         "pos": "D",
         "nat": "AUT",
         "p": "DR",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        }
       ]
      },
      {
       "name": "Torimo FC",
       "short": "Torimo",
       "city": "Torino",
       "colors": [
        "#8a1e03",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Duvan",
         "last": "Zapate",
         "pos": "F",
         "nat": "COL",
         "p": "ST",
         "born": 1991,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Giovanni",
         "last": "Simeoni",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 1995,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Nikola",
         "last": "Vlasich",
         "pos": "F",
         "nat": "CRO",
         "p": "AMC",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Che",
         "last": "Addams",
         "pos": "F",
         "nat": "SCO",
         "p": "ST",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Saul",
         "last": "Coko",
         "pos": "D",
         "nat": "EQG",
         "p": "DC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Guillermo",
         "last": "Maripen",
         "pos": "D",
         "nat": "CHI",
         "p": "DC",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Cesare",
         "last": "Casadeo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Kristjan",
         "last": "Asllano",
         "pos": "M",
         "nat": "ALB",
         "p": "DM",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Franco",
         "last": "Izrael",
         "pos": "G",
         "nat": "URU",
         "p": "GK",
         "born": 2000,
         "ovr": 74,
         "pot": 76
        },
        {
         "first": "Ivan",
         "last": "Ilich",
         "pos": "M",
         "nat": "SRB",
         "p": "MC",
         "born": 2001,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Cyril",
         "last": "Ngongo",
         "pos": "F",
         "nat": "BEL",
         "p": "AMR",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Valentino",
         "last": "Lazaru",
         "pos": "D",
         "nat": "AUT",
         "p": "WBR",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Cristiano",
         "last": "Biraghe",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Adrien",
         "last": "Tamezo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Gvidas",
         "last": "Gineites",
         "pos": "M",
         "nat": "LTU",
         "p": "MC",
         "born": 2004,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Ardian",
         "last": "Ismajlo",
         "pos": "D",
         "nat": "ALB",
         "p": "DC",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Marcus",
         "last": "Pedersan",
         "pos": "D",
         "nat": "NOR",
         "p": "DR",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Alberto",
         "last": "Palearo",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Zakaria",
         "last": "Aboukhlel",
         "pos": "F",
         "nat": "MAR",
         "p": "AMR",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Tino",
         "last": "Anjoren",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2001,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Niels",
         "last": "Nkounko",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2000,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Adam",
         "last": "Masino",
         "pos": "D",
         "nat": "MAR",
         "p": "DC",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Alieu",
         "last": "Njia",
         "pos": "F",
         "nat": "SWE",
         "p": "AML",
         "born": 2005,
         "ovr": 68,
         "pot": 77
        },
        {
         "first": "Mihai",
         "last": "Pope",
         "pos": "G",
         "nat": "ROU",
         "p": "GK",
         "born": 2000,
         "ovr": 62,
         "pot": 63
        }
       ]
      },
      {
       "name": "Udinesa",
       "short": "Udinesa",
       "city": "Udine",
       "colors": [
        "#000000",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Keinan",
         "last": "Daviz",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Nicolo",
         "last": "Zaniola",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Arthur",
         "last": "Atte",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2003,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Oumar",
         "last": "Solat",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2000,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Jesper",
         "last": "Karlstrem",
         "pos": "M",
         "nat": "SWE",
         "p": "DM",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Maduka",
         "last": "Okoya",
         "pos": "G",
         "nat": "NGA",
         "p": "GK",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Thomas",
         "last": "Kristenson",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Jakub",
         "last": "Piotrovski",
         "pos": "M",
         "nat": "POL",
         "p": "MC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Sandi",
         "last": "Lovrich",
         "pos": "M",
         "nat": "SVN",
         "p": "MC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Hassane",
         "last": "Kamare",
         "pos": "D",
         "nat": "CIV",
         "p": "DL",
         "born": 1994,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Kingsley",
         "last": "Ehizibua",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Jordan",
         "last": "Zemure",
         "pos": "D",
         "nat": "ZIM",
         "p": "DL",
         "born": 1999,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Adam",
         "last": "Bukse",
         "pos": "F",
         "nat": "POL",
         "p": "ST",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Iker",
         "last": "Brava",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2005,
         "ovr": 70,
         "pot": 78
        },
        {
         "first": "Jurgen",
         "last": "Ekkelenkamb",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Christian",
         "last": "Kabasela",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Lennon",
         "last": "Millar",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 2006,
         "ovr": 70,
         "pot": 80
        },
        {
         "first": "Razvan",
         "last": "Sova",
         "pos": "G",
         "nat": "ROU",
         "p": "GK",
         "born": 2002,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Nicolo",
         "last": "Bertolo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2003,
         "ovr": 71,
         "pot": 76
        },
        {
         "first": "Saba",
         "last": "Goglichidzi",
         "pos": "D",
         "nat": "GEO",
         "p": "DC",
         "born": 2004,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Alessandro",
         "last": "Zanola",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Oier",
         "last": "Zarrago",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1999,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Idrissa",
         "last": "Gueya",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2006,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Vakoun",
         "last": "Bayu",
         "pos": "F",
         "nat": "CIV",
         "p": "ST",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        }
       ]
      },
      {
       "name": "Genoe CFC",
       "short": "Genoe",
       "city": "Genova",
       "colors": [
        "#ad1919",
        "#00285e"
       ],
       "players": [
        {
         "first": "Nicola",
         "last": "Lealo",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Johan",
         "last": "Vasquaz",
         "pos": "D",
         "nat": "MEX",
         "p": "DC",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Morten",
         "last": "Frendrap",
         "pos": "M",
         "nat": "DEN",
         "p": "DM",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Ruslan",
         "last": "Malinevskyi",
         "pos": "F",
         "nat": "UKR",
         "p": "AMC",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Leo",
         "last": "Ostigerd",
         "pos": "D",
         "nat": "NOR",
         "p": "DC",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Vitor",
         "last": "Vitinho",
         "pos": "F",
         "nat": "POR",
         "p": "ST",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Lorenzo",
         "last": "Colomba",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Brooke",
         "last": "Norton-Cuffi",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 2004,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Aaron",
         "last": "Martim",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Patrizio",
         "last": "Masino",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Morten",
         "last": "Thorsbi",
         "pos": "M",
         "nat": "NOR",
         "p": "MC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Valentin",
         "last": "Carbone",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 2005,
         "ovr": 72,
         "pot": 80
        },
        {
         "first": "Jeff",
         "last": "Ekhater",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2006,
         "ovr": 69,
         "pot": 79
        },
        {
         "first": "Caleb",
         "last": "Ekuben",
         "pos": "F",
         "nat": "GHA",
         "p": "ST",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Junior",
         "last": "Mesias",
         "pos": "F",
         "nat": "BRA",
         "p": "AMR",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Albert",
         "last": "Gronbek",
         "pos": "F",
         "nat": "DEN",
         "p": "AMC",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Stefano",
         "last": "Sabello",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Alessandro",
         "last": "Marcandallo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2002,
         "ovr": 71,
         "pot": 75
        },
        {
         "first": "Mikael",
         "last": "Ellertsen",
         "pos": "M",
         "nat": "ISL",
         "p": "ML",
         "born": 2002,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Benjamin",
         "last": "Siegrest",
         "pos": "G",
         "nat": "SUI",
         "p": "GK",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Jean",
         "last": "Onane",
         "pos": "M",
         "nat": "CMR",
         "p": "DM",
         "born": 2000,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Maxwel",
         "last": "Cornat",
         "pos": "F",
         "nat": "CIV",
         "p": "AML",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Justin",
         "last": "Bijlou",
         "pos": "G",
         "nat": "NED",
         "p": "GK",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Tommaso",
         "last": "Baldanzo",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2003,
         "ovr": 75,
         "pot": 79
        }
       ]
      },
      {
       "name": "Sassuola",
       "short": "Sassuola",
       "city": "Sassuolo",
       "colors": [
        "#00a752",
        "#000000"
       ],
       "players": [
        {
         "first": "Domenico",
         "last": "Berardo",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Armand",
         "last": "Lauriante",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Andrea",
         "last": "Pinamonte",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Nemanja",
         "last": "Matich",
         "pos": "M",
         "nat": "SRB",
         "p": "DM",
         "born": 1988,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Kristian",
         "last": "Thorstvet",
         "pos": "M",
         "nat": "NOR",
         "p": "MC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Ismael",
         "last": "Konie",
         "pos": "M",
         "nat": "CAN",
         "p": "MC",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Arijanet",
         "last": "Murich",
         "pos": "G",
         "nat": "KOS",
         "p": "GK",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Jay",
         "last": "Idzez",
         "pos": "D",
         "nat": "IDN",
         "p": "DC",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Tarik",
         "last": "Muharemovich",
         "pos": "D",
         "nat": "BIH",
         "p": "DC",
         "born": 2003,
         "ovr": 75,
         "pot": 81
        },
        {
         "first": "Sebastian",
         "last": "Walukievicz",
         "pos": "D",
         "nat": "POL",
         "p": "DR",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Josh",
         "last": "Doyg",
         "pos": "D",
         "nat": "SCO",
         "p": "DL",
         "born": 2002,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Woyo",
         "last": "Coulibalie",
         "pos": "D",
         "nat": "MLI",
         "p": "DR",
         "born": 1999,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Alieu",
         "last": "Fadere",
         "pos": "F",
         "nat": "GAM",
         "p": "AMR",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Cristian",
         "last": "Volpata",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 2003,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Daniel",
         "last": "Boloka",
         "pos": "M",
         "nat": "ROU",
         "p": "MC",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Luca",
         "last": "Lipano",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2005,
         "ovr": 70,
         "pot": 78
        },
        {
         "first": "Fali",
         "last": "Kande",
         "pos": "D",
         "nat": "GNB",
         "p": "DL",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Stefano",
         "last": "Turato",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2001,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Filippo",
         "last": "Romagno",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Edoardo",
         "last": "Iannone",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2001,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Aster",
         "last": "Vranck",
         "pos": "M",
         "nat": "BEL",
         "p": "MC",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Walid",
         "last": "Cheddiro",
         "pos": "F",
         "nat": "MAR",
         "p": "ST",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Giacomo",
         "last": "Satalina",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1999,
         "ovr": 63,
         "pot": 63
        },
        {
         "first": "Laurs",
         "last": "Skjellerap",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2002,
         "ovr": 69,
         "pot": 71
        }
       ]
      },
      {
       "name": "Cagliaro",
       "short": "Cagliaro",
       "city": "Cagliari",
       "colors": [
        "#a21c26",
        "#12234b"
       ],
       "players": [
        {
         "first": "Elia",
         "last": "Caprili",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2001,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Yerry",
         "last": "Mine",
         "pos": "D",
         "nat": "COL",
         "p": "DC",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Sebastiano",
         "last": "Espozito",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Sebastiano",
         "last": "Luperta",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Marco",
         "last": "Palestro",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2005,
         "ovr": 76,
         "pot": 84
        },
        {
         "first": "Gianluca",
         "last": "Gaetani",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Michael",
         "last": "Folorunsha",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Andrea",
         "last": "Belotto",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Michel",
         "last": "Adopa",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Alessandro",
         "last": "Deiolo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Matteo",
         "last": "Prato",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 2003,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Gabriele",
         "last": "Zappo",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1999,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Adam",
         "last": "Obart",
         "pos": "D",
         "nat": "SVK",
         "p": "DL",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Semih",
         "last": "Kilicsoi",
         "pos": "F",
         "nat": "TUR",
         "p": "ST",
         "born": 2005,
         "ovr": 72,
         "pot": 81
        },
        {
         "first": "Zito",
         "last": "Luvumba",
         "pos": "F",
         "nat": "ANG",
         "p": "AML",
         "born": 2002,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Mattia",
         "last": "Felice",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 2001,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Gennaro",
         "last": "Borrello",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Leonardo",
         "last": "Pavoletto",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1988,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Ze",
         "last": "Pedru",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Juan",
         "last": "Rodrigues",
         "pos": "D",
         "nat": "URU",
         "p": "DC",
         "born": 2005,
         "ovr": 70,
         "pot": 78
        },
        {
         "first": "Riyad",
         "last": "Idrisso",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2005,
         "ovr": 68,
         "pot": 76
        },
        {
         "first": "Luca",
         "last": "Mazzitello",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Giuseppe",
         "last": "Ciocco",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2002,
         "ovr": 62,
         "pot": 64
        },
        {
         "first": "Boris",
         "last": "Radunovich",
         "pos": "G",
         "nat": "SRB",
         "p": "GK",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        }
       ]
      },
      {
       "name": "Parna Calcio",
       "short": "Parna",
       "city": "Parma",
       "colors": [
        "#ffd200",
        "#1b4094"
       ],
       "players": [
        {
         "first": "Zion",
         "last": "Suzuke",
         "pos": "G",
         "nat": "JPN",
         "p": "GK",
         "born": 2002,
         "ovr": 78,
         "pot": 83
        },
        {
         "first": "Mateo",
         "last": "Pellegrina",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 2001,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Adrian",
         "last": "Bernabo",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2001,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Mandela",
         "last": "Keite",
         "pos": "M",
         "nat": "BEL",
         "p": "DM",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Enrico",
         "last": "Delprata",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Emanuele",
         "last": "Valero",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Alessandro",
         "last": "Circato",
         "pos": "D",
         "nat": "AUS",
         "p": "DC",
         "born": 2003,
         "ovr": 73,
         "pot": 78
        },
        {
         "first": "Patrick",
         "last": "Cutroni",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Oliver",
         "last": "Sorenson",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2002,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Abdoulaye",
         "last": "Ndiaya",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Mariano",
         "last": "Troila",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 2003,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Sascha",
         "last": "Britschge",
         "pos": "D",
         "nat": "SUI",
         "p": "DR",
         "born": 2006,
         "ovr": 70,
         "pot": 79
        },
        {
         "first": "Christian",
         "last": "Ordonaz",
         "pos": "M",
         "nat": "ARG",
         "p": "MC",
         "born": 2004,
         "ovr": 71,
         "pot": 78
        },
        {
         "first": "Pontus",
         "last": "Almkvist",
         "pos": "F",
         "nat": "SWE",
         "p": "AMR",
         "born": 1999,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Nahuel",
         "last": "Estevaz",
         "pos": "M",
         "nat": "ARG",
         "p": "DM",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Gaetano",
         "last": "Oristanyo",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Jacob",
         "last": "Ondrejke",
         "pos": "F",
         "nat": "SWE",
         "p": "AMC",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Edoardo",
         "last": "Corvo",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2001,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Lautaro",
         "last": "Valento",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1999,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Mathias",
         "last": "Lovick",
         "pos": "D",
         "nat": "NOR",
         "p": "DL",
         "born": 2003,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Adrian",
         "last": "Benedyczek",
         "pos": "F",
         "nat": "POL",
         "p": "ST",
         "born": 2000,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Benjamin",
         "last": "Cremasco",
         "pos": "M",
         "nat": "USA",
         "p": "MC",
         "born": 2005,
         "ovr": 70,
         "pot": 78
        },
        {
         "first": "Vicente",
         "last": "Guaito",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1987,
         "ovr": 72,
         "pot": 72
        }
       ]
      },
      {
       "name": "US Lecca",
       "short": "Lecca",
       "city": "Lecce",
       "colors": [
        "#ffed00",
        "#db0a1b"
       ],
       "players": [
        {
         "first": "Wladimiro",
         "last": "Falconi",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Lameck",
         "last": "Bande",
         "pos": "F",
         "nat": "ZAM",
         "p": "AML",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Lassana",
         "last": "Coulibali",
         "pos": "M",
         "nat": "MLI",
         "p": "MC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Ylber",
         "last": "Ramadano",
         "pos": "M",
         "nat": "ALB",
         "p": "DM",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Kialonda",
         "last": "Gasper",
         "pos": "D",
         "nat": "ANG",
         "p": "DC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Tiago",
         "last": "Gabryel",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 2004,
         "ovr": 73,
         "pot": 81
        },
        {
         "first": "Antonino",
         "last": "Gallu",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Danilo",
         "last": "Veige",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 2002,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Medon",
         "last": "Berishe",
         "pos": "M",
         "nat": "ALB",
         "p": "MC",
         "born": 2003,
         "ovr": 71,
         "pot": 78
        },
        {
         "first": "Thorir",
         "last": "Helgasen",
         "pos": "M",
         "nat": "ISL",
         "p": "MC",
         "born": 2000,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Santiago",
         "last": "Pierotto",
         "pos": "F",
         "nat": "ARG",
         "p": "AMR",
         "born": 2001,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Nikola",
         "last": "Stulich",
         "pos": "F",
         "nat": "SRB",
         "p": "ST",
         "born": 2001,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Francesco",
         "last": "Camarde",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2008,
         "ovr": 68,
         "pot": 84
        },
        {
         "first": "Tete",
         "last": "Morenti",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Konan",
         "last": "N'Dry",
         "pos": "F",
         "nat": "CIV",
         "p": "AMR",
         "born": 2000,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Mohamed",
         "last": "Kabe",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Jamil",
         "last": "Siebart",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 2002,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Christian",
         "last": "Fruchtel",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Riccardo",
         "last": "Sottilo",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1999,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Corrie",
         "last": "Ndabe",
         "pos": "D",
         "nat": "IRL",
         "p": "DL",
         "born": 1999,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Balthazar",
         "last": "Pierrot",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Filip",
         "last": "Marchvinski",
         "pos": "F",
         "nat": "POL",
         "p": "AMC",
         "born": 2002,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Omri",
         "last": "Gandelmen",
         "pos": "M",
         "nat": "ISR",
         "p": "MC",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Jasper",
         "last": "Samooje",
         "pos": "G",
         "nat": "FIN",
         "p": "GK",
         "born": 2003,
         "ovr": 60,
         "pot": 63
        }
       ]
      },
      {
       "name": "Cremonesa",
       "short": "Cremonesa",
       "city": "Cremona",
       "colors": [
        "#8c8c8c",
        "#d2122e"
       ],
       "players": [
        {
         "first": "Emil",
         "last": "Audera",
         "pos": "G",
         "nat": "IDN",
         "p": "GK",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jamie",
         "last": "Vardi",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 1987,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Federico",
         "last": "Baschirotti",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1996,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Federico",
         "last": "Bonazzolo",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Franco",
         "last": "Vazquaz",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 1989,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jari",
         "last": "Vandeputta",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Giuseppe",
         "last": "Pezzello",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Alessio",
         "last": "Zerbino",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1999,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Michele",
         "last": "Collocola",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1999,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Matteo",
         "last": "Bianchetto",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Filippo",
         "last": "Terraccieno",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2003,
         "ovr": 71,
         "pot": 75
        },
        {
         "first": "Martin",
         "last": "Payera",
         "pos": "M",
         "nat": "ARG",
         "p": "MC",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Alberto",
         "last": "Grasso",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Warren",
         "last": "Bonda",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2003,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Antonio",
         "last": "Sanabrie",
         "pos": "F",
         "nat": "PAR",
         "p": "ST",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "David",
         "last": "Okereka",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Marco",
         "last": "Silvestro",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1991,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Romano",
         "last": "Floriani Mussolino",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2003,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Faris",
         "last": "Moumbagne",
         "pos": "F",
         "nat": "CMR",
         "p": "ST",
         "born": 2000,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Tommaso",
         "last": "Barbiero",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2002,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Federico",
         "last": "Ceccherino",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Mikayil",
         "last": "Fayo",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2004,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Dennis",
         "last": "Johnsan",
         "pos": "F",
         "nat": "NOR",
         "p": "AML",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Lapo",
         "last": "Navo",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2004,
         "ovr": 60,
         "pot": 70
        }
       ]
      }
     ]
    },
    {
     "name": "İtalya İkinci Ligi",
     "short": "ITA 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5900,
     "repBottom": 4000,
     "teams": [
      {
       "name": "Venezio FC",
       "short": "Venezio",
       "city": "Venezia",
       "colors": [
        "#f47b20",
        "#0a6e3a"
       ],
       "players": [
        {
         "first": "Gianluca",
         "last": "Busyo",
         "pos": "M",
         "nat": "USA",
         "p": "MC",
         "born": 2002,
         "ovr": 72,
         "pot": 75
        },
        {
         "first": "John",
         "last": "Yeboa",
         "pos": "F",
         "nat": "ECU",
         "p": "ST",
         "born": 2000,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Andrea",
         "last": "Adoranti",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2000,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Filip",
         "last": "Stankovich",
         "pos": "G",
         "nat": "SRB",
         "p": "GK",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Michael",
         "last": "Svobode",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Issa",
         "last": "Doumbya",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2003,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Ridgeciano",
         "last": "Happs",
         "pos": "D",
         "nat": "SUR",
         "p": "DL",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Kike",
         "last": "Peres",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Marin",
         "last": "Sverka",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Antonio",
         "last": "Cassas",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Joel",
         "last": "Schingtienna",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Bjarki",
         "last": "Bjarkasen",
         "pos": "M",
         "nat": "ISL",
         "p": "ML",
         "born": 2000,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Alfred",
         "last": "Duncen",
         "pos": "M",
         "nat": "GHA",
         "p": "MC",
         "born": 1993,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Daniel",
         "last": "Filo",
         "pos": "F",
         "nat": "CZE",
         "p": "ST",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        }
       ]
      },
      {
       "name": "AC Monze",
       "short": "Monze",
       "city": "Monza",
       "colors": [
        "#e4002b",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Dany",
         "last": "Motta",
         "pos": "F",
         "nat": "POR",
         "p": "ST",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Armando",
         "last": "Izzu",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Matteo",
         "last": "Pessino",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Keita",
         "last": "Baldi",
         "pos": "F",
         "nat": "SEN",
         "p": "AML",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Andrea",
         "last": "Petagno",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Andrea",
         "last": "Carbona",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Samuele",
         "last": "Birindello",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1999,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Patrick",
         "last": "Ciurrio",
         "pos": "M",
         "nat": "ITA",
         "p": "MR",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Pedro",
         "last": "Obieng",
         "pos": "M",
         "nat": "EQG",
         "p": "MC",
         "born": 1992,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Demba",
         "last": "Thyam",
         "pos": "G",
         "nat": "SEN",
         "p": "GK",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Luca",
         "last": "Ravanello",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Paulo",
         "last": "Azzo",
         "pos": "D",
         "nat": "BRA",
         "p": "DL",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Andrea",
         "last": "Colpano",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1999,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Agustin",
         "last": "Alvares",
         "pos": "F",
         "nat": "URU",
         "p": "ST",
         "born": 2001,
         "ovr": 67,
         "pot": 68
        }
       ]
      },
      {
       "name": "Palerno FC",
       "short": "Palerno",
       "city": "Palermo",
       "colors": [
        "#f4a6c0",
        "#000000"
       ],
       "players": [
        {
         "first": "Joel",
         "last": "Pohjanpala",
         "pos": "F",
         "nat": "FIN",
         "p": "ST",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Matteo",
         "last": "Brunoro",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Antonio",
         "last": "Palumba",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jacopo",
         "last": "Segri",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Claudio",
         "last": "Gomez",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2000,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Mattia",
         "last": "Bano",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Pietro",
         "last": "Ceccarone",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1995,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Niccolo",
         "last": "Pierozzo",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2001,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Tommaso",
         "last": "Augelli",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Jesse",
         "last": "Joronan",
         "pos": "G",
         "nat": "FIN",
         "p": "GK",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Filippo",
         "last": "Ranocchio",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2001,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Patryk",
         "last": "Pedo",
         "pos": "D",
         "nat": "POL",
         "p": "DC",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Jeremy",
         "last": "Le Douarin",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Emmanuel",
         "last": "Gyaso",
         "pos": "F",
         "nat": "GHA",
         "p": "AML",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "Empolo FC",
       "short": "Empolo",
       "city": "Empoli",
       "colors": [
        "#0055a4",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Stiven",
         "last": "Shpende",
         "pos": "F",
         "nat": "ALB",
         "p": "ST",
         "born": 2003,
         "ovr": 69,
         "pot": 74
        },
        {
         "first": "Andrea",
         "last": "Fulignato",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Matteo",
         "last": "Lovati",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Gabriele",
         "last": "Guarini",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2004,
         "ovr": 67,
         "pot": 74
        },
        {
         "first": "Bohdan",
         "last": "Popow",
         "pos": "F",
         "nat": "UKR",
         "p": "ST",
         "born": 2007,
         "ovr": 66,
         "pot": 78
        },
        {
         "first": "Marco",
         "last": "Nasto",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2003,
         "ovr": 67,
         "pot": 72
        },
        {
         "first": "Salvatore",
         "last": "Elio",
         "pos": "M",
         "nat": "ITA",
         "p": "MR",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Gerard",
         "last": "Yepez",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Nicolas",
         "last": "Haaz",
         "pos": "M",
         "nat": "SUI",
         "p": "MC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Duccio",
         "last": "Degli Innocento",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2003,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Rares",
         "last": "Ilia",
         "pos": "F",
         "nat": "ROU",
         "p": "AMC",
         "born": 2003,
         "ovr": 67,
         "pot": 70
        },
        {
         "first": "Franco",
         "last": "Carbono",
         "pos": "D",
         "nat": "ARG",
         "p": "DL",
         "born": 2003,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Marco",
         "last": "Curta",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1999,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Sampdorio",
       "short": "Sampdorio",
       "city": "Genova",
       "colors": [
        "#1b5faa",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Massimo",
         "last": "Codda",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1988,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Fabio",
         "last": "Depaolo",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Alex",
         "last": "Ferraro",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Simone",
         "last": "Ghidotto",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Leonardo",
         "last": "Benedetto",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2000,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Liam",
         "last": "Hendersen",
         "pos": "M",
         "nat": "SCO",
         "p": "MC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Simone",
         "last": "Giordani",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2001,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Alessandro",
         "last": "Riccia",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2002,
         "ovr": 65,
         "pot": 67
        },
        {
         "first": "Marvin",
         "last": "Cuny",
         "pos": "F",
         "nat": "ALB",
         "p": "ST",
         "born": 2001,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Antonin",
         "last": "Barek",
         "pos": "F",
         "nat": "CZE",
         "p": "AMC",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Simone",
         "last": "Pafundo",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2006,
         "ovr": 66,
         "pot": 78
        },
        {
         "first": "Matteo",
         "last": "Ricco",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Oliver",
         "last": "Abildgard",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Luigi",
         "last": "Cherubino",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 2004,
         "ovr": 65,
         "pot": 72
        }
       ]
      },
      {
       "name": "Frosinona",
       "short": "Frosinona",
       "city": "Frosinone",
       "colors": [
        "#ffe100",
        "#00529f"
       ],
       "players": [
        {
         "first": "Ilario",
         "last": "Monteriso",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2001,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Giorgi",
         "last": "Kvernadzi",
         "pos": "F",
         "nat": "GEO",
         "p": "AML",
         "born": 2003,
         "ovr": 67,
         "pot": 73
        },
        {
         "first": "Fares",
         "last": "Ghedjemes",
         "pos": "F",
         "nat": "ALG",
         "p": "AMR",
         "born": 2002,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Giacomo",
         "last": "Calu",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Riccardo",
         "last": "Marchizzo",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Francesco",
         "last": "Gello",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Anthony",
         "last": "Oyona",
         "pos": "D",
         "nat": "GAB",
         "p": "DR",
         "born": 2001,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Ilias",
         "last": "Koutsoupies",
         "pos": "M",
         "nat": "GRE",
         "p": "MC",
         "born": 2001,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Lorenzo",
         "last": "Palmisano",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2004,
         "ovr": 65,
         "pot": 73
        },
        {
         "first": "Gabriele",
         "last": "Bracaglio",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2003,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Antonio",
         "last": "Raimonda",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2004,
         "ovr": 67,
         "pot": 73
        },
        {
         "first": "Massimo",
         "last": "Zillo",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2002,
         "ovr": 64,
         "pot": 66
        },
        {
         "first": "Giorgio",
         "last": "Cittadino",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        }
       ]
      },
      {
       "name": "Modeno FC",
       "short": "Modeno",
       "city": "Modena",
       "colors": [
        "#ffd500",
        "#12244b"
       ],
       "players": [
        {
         "first": "Ettore",
         "last": "Gliozzo",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Leandro",
         "last": "Chichizole",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1990,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Francesco",
         "last": "Zampani",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Simone",
         "last": "Santori",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1999,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Pedro",
         "last": "Mendez",
         "pos": "F",
         "nat": "POR",
         "p": "ST",
         "born": 1999,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Fabio",
         "last": "Gerlo",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Davide",
         "last": "Adorno",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Gregoire",
         "last": "Defrell",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1991,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Daniel",
         "last": "Tonolo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Luca",
         "last": "Magnina",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Bryant",
         "last": "Nielink",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2002,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Yanis",
         "last": "Massolen",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 2002,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Matteo",
         "last": "Cotalo",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Niklas",
         "last": "Pyyhtio",
         "pos": "M",
         "nat": "FIN",
         "p": "MC",
         "born": 2003,
         "ovr": 66,
         "pot": 69
        }
       ]
      },
      {
       "name": "Spezio Calcio",
       "short": "Spezio",
       "city": "La Spezia",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Petko",
         "last": "Hristow",
         "pos": "D",
         "nat": "BUL",
         "p": "DC",
         "born": 1999,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Przemyslaw",
         "last": "Wisnievski",
         "pos": "D",
         "nat": "POL",
         "p": "DC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Salvatore",
         "last": "Espozita",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 2000,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Gianluca",
         "last": "Lapadule",
         "pos": "F",
         "nat": "PER",
         "p": "ST",
         "born": 1990,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Luca",
         "last": "Vignalo",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Adam",
         "last": "Nagi",
         "pos": "M",
         "nat": "HUN",
         "p": "MC",
         "born": 1995,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Giuseppe",
         "last": "Aurelia",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 2000,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Rachid",
         "last": "Kuda",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2002,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Filippo",
         "last": "Bandinello",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Vanja",
         "last": "Vlahovitch",
         "pos": "F",
         "nat": "SRB",
         "p": "ST",
         "born": 2004,
         "ovr": 66,
         "pot": 74
        },
        {
         "first": "Ales",
         "last": "Mateja",
         "pos": "D",
         "nat": "CZE",
         "p": "DR",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Gabriele",
         "last": "Artistica",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Pietro",
         "last": "Beruatta",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Diego",
         "last": "Mascardo",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2006,
         "ovr": 62,
         "pot": 72
        }
       ]
      },
      {
       "name": "SSC Bary",
       "short": "Bary",
       "city": "Bari",
       "colors": [
        "#ffffff",
        "#d2122e"
       ],
       "players": [
        {
         "first": "Christian",
         "last": "Gytkjar",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 1990,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Gabriele",
         "last": "Moncino",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Michele",
         "last": "Cerofolino",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1999,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Mehdi",
         "last": "Dorvall",
         "pos": "D",
         "nat": "ALG",
         "p": "DL",
         "born": 2001,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Raffaele",
         "last": "Pucina",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1991,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Francesco",
         "last": "Vicaro",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Matthias",
         "last": "Verret",
         "pos": "M",
         "nat": "BEL",
         "p": "MC",
         "born": 1998,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Raffaele",
         "last": "Maiella",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1991,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Gaetano",
         "last": "Castrovillo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Dimitrios",
         "last": "Nikolau",
         "pos": "D",
         "nat": "GRE",
         "p": "DC",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Riccardo",
         "last": "Pagana",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2004,
         "ovr": 66,
         "pot": 73
        },
        {
         "first": "Emanuele",
         "last": "Rau",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 2006,
         "ovr": 64,
         "pot": 74
        },
        {
         "first": "Anthony",
         "last": "Partipila",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Mirko",
         "last": "Antonucco",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1999,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Cesene FC",
       "short": "Cesene",
       "city": "Cesena",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Cristian",
         "last": "Shpendy",
         "pos": "F",
         "nat": "ALB",
         "p": "ST",
         "born": 2003,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Jonathan",
         "last": "Klinsman",
         "pos": "G",
         "nat": "USA",
         "p": "GK",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Simone",
         "last": "Bastono",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Tommaso",
         "last": "Berto",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2004,
         "ovr": 68,
         "pot": 76
        },
        {
         "first": "Andrea",
         "last": "Ciofo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1999,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Massimiliano",
         "last": "Mangravito",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Dimitri",
         "last": "Bisolo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Jalen",
         "last": "Blese",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2003,
         "ovr": 66,
         "pot": 71
        },
        {
         "first": "Gianluca",
         "last": "Frabotto",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1999,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Giuseppe",
         "last": "Ciervu",
         "pos": "M",
         "nat": "ITA",
         "p": "MR",
         "born": 2002,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Matteo",
         "last": "Francescono",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2004,
         "ovr": 66,
         "pot": 72
        },
        {
         "first": "Giacomo",
         "last": "Zaru",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Michele",
         "last": "Castagnetto",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1989,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Catanzara",
       "short": "Catanzara",
       "city": "Catanzaro",
       "colors": [
        "#ffd100",
        "#d2122e"
       ],
       "players": [
        {
         "first": "Pietro",
         "last": "Iemmelo",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Mirko",
         "last": "Pigliacello",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Jacopo",
         "last": "Petriccioni",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1995,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Simone",
         "last": "Pontiso",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1997,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Nicolo",
         "last": "Brighento",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1989,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Matias",
         "last": "Antonino",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Marco",
         "last": "Pompetto",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2000,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Tommaso",
         "last": "Cassandra",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Filippo",
         "last": "Pittarelo",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Federico",
         "last": "Di Francesca",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Costantino",
         "last": "Favasulo",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 2004,
         "ovr": 65,
         "pot": 71
        },
        {
         "first": "Alphadjo",
         "last": "Cissey",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2006,
         "ovr": 66,
         "pot": 78
        },
        {
         "first": "Davide",
         "last": "Bettello",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        }
       ]
      },
      {
       "name": "Juve Stabio",
       "short": "J. Stabio",
       "city": "Castellammare di Stabia",
       "colors": [
        "#ffd400",
        "#12326e"
       ],
       "players": [
        {
         "first": "Leonardo",
         "last": "Candellona",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Marco",
         "last": "Bellic",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1999,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Alessandro",
         "last": "Confenti",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Marco",
         "last": "Ruggera",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Kevin",
         "last": "Piscopa",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Nicola",
         "last": "Mosto",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Giuseppe",
         "last": "Leoni",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Marco",
         "last": "Varniar",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Alessandro",
         "last": "Gabriellone",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1994,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Omar",
         "last": "Correio",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Lorenzo",
         "last": "Carissono",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Fabio",
         "last": "Maistru",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Rares",
         "last": "Burneta",
         "pos": "F",
         "nat": "ROU",
         "p": "ST",
         "born": 2004,
         "ovr": 63,
         "pot": 69
        }
       ]
      },
      {
       "name": "US Avellina",
       "short": "Avellina",
       "city": "Avellino",
       "colors": [
        "#00843d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Cosimo",
         "last": "Patierna",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1991,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Facundo",
         "last": "Lescana",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Raffaele",
         "last": "Russu",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1999,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Roberto",
         "last": "Insigni",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Luca",
         "last": "Palmiera",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Dimitrios",
         "last": "Sounes",
         "pos": "M",
         "nat": "GRE",
         "p": "MC",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Tommaso",
         "last": "Biasco",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1994,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Giovanni",
         "last": "Daffaro",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2004,
         "ovr": 65,
         "pot": 73
        },
        {
         "first": "Federico",
         "last": "Cancellotto",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1992,
         "ovr": 63,
         "pot": 63
        },
        {
         "first": "Antony",
         "last": "Iannarillo",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1990,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Lorenzo",
         "last": "Simich",
         "pos": "D",
         "nat": "CRO",
         "p": "DC",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Martin",
         "last": "Palumbu",
         "pos": "M",
         "nat": "NOR",
         "p": "MC",
         "born": 2002,
         "ovr": 66,
         "pot": 68
        },
        {
         "first": "Michele",
         "last": "Besaggia",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2002,
         "ovr": 65,
         "pot": 67
        },
        {
         "first": "Gennaro",
         "last": "Tutina",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1996,
         "ovr": 68,
         "pot": 68
        }
       ]
      },
      {
       "name": "AC Reggiano",
       "short": "Reggiano",
       "city": "Reggio Emilia",
       "colors": [
        "#8b1a2b",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Manolo",
         "last": "Portanove",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Cedric",
         "last": "Gonda",
         "pos": "F",
         "nat": "CIV",
         "p": "ST",
         "born": 1996,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Andrea",
         "last": "Merone",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Tobias",
         "last": "Reinhard",
         "pos": "M",
         "nat": "ARG",
         "p": "DM",
         "born": 2000,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Paolo",
         "last": "Rozzo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1992,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Natan",
         "last": "Girme",
         "pos": "F",
         "nat": "SUI",
         "p": "AMR",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Edoardo",
         "last": "Motte",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2005,
         "ovr": 65,
         "pot": 74
        },
        {
         "first": "Manuel",
         "last": "Marraz",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1993,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Andrija",
         "last": "Novakovic",
         "pos": "F",
         "nat": "USA",
         "p": "ST",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Lorenzo",
         "last": "Libutto",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1997,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Matteo",
         "last": "Rovar",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1999,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Alessandro",
         "last": "Tripaldello",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1999,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Andrea",
         "last": "Papetto",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2002,
         "ovr": 65,
         "pot": 67
        }
       ]
      },
      {
       "name": "Mantove 1911",
       "short": "Mantove",
       "city": "Mantova",
       "colors": [
        "#d2122e",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Leonardo",
         "last": "Mancusi",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1992,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Marco",
         "last": "Feste",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 1992,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Salvatore",
         "last": "Burray",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1987,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Simone",
         "last": "Trimbolo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2002,
         "ovr": 67,
         "pot": 71
        },
        {
         "first": "Davis",
         "last": "Mensa",
         "pos": "F",
         "nat": "GHA",
         "p": "ST",
         "born": 1991,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Francesco",
         "last": "Ruocca",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 2001,
         "ovr": 64,
         "pot": 65
        },
        {
         "first": "Stefano",
         "last": "Cello",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2001,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Nicolo",
         "last": "Radaello",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1999,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Federico",
         "last": "Artiolo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2001,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Alessio",
         "last": "Castellino",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2003,
         "ovr": 65,
         "pot": 70
        },
        {
         "first": "Francesco",
         "last": "Galuppino",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 1993,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "David",
         "last": "Wiesar",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2002,
         "ovr": 64,
         "pot": 66
        }
       ]
      },
      {
       "name": "Calcio Padove",
       "short": "Padove",
       "city": "Padova",
       "colors": [
        "#ffffff",
        "#d2122e"
       ],
       "players": [
        {
         "first": "Alejandro",
         "last": "Gomes",
         "pos": "F",
         "nat": "ARG",
         "p": "AMC",
         "born": 1988,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Mattia",
         "last": "Bortolusso",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Kevin",
         "last": "Lasagne",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Antonio",
         "last": "Barreco",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1995,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Mattia",
         "last": "Fortim",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2003,
         "ovr": 64,
         "pot": 70
        },
        {
         "first": "Marco",
         "last": "Perrotto",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1994,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Lorenzo",
         "last": "Crisetich",
         "pos": "M",
         "nat": "ITA",
         "p": "DM",
         "born": 1993,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Pietro",
         "last": "Fuso",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2002,
         "ovr": 64,
         "pot": 66
        },
        {
         "first": "Kevin",
         "last": "Varaz",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Carlo",
         "last": "Faedu",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2000,
         "ovr": 64,
         "pot": 65
        },
        {
         "first": "Cristian",
         "last": "Buonaiuta",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1992,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Alessandro",
         "last": "Sorrentina",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2002,
         "ovr": 64,
         "pot": 66
        },
        {
         "first": "Filippo",
         "last": "Sgarbo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1997,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "Pescaro",
       "short": "Pescaro",
       "city": "Pescara",
       "colors": [
        "#6cace4",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Lorenzo",
         "last": "Insigna",
         "pos": "F",
         "nat": "ITA",
         "p": "AML",
         "born": 1991,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Davide",
         "last": "Merolo",
         "pos": "F",
         "nat": "ITA",
         "p": "AMR",
         "born": 2000,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Riccardo",
         "last": "Brosko",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 1991,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Luca",
         "last": "Valzanio",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Matteo",
         "last": "Dagassi",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2004,
         "ovr": 67,
         "pot": 75
        },
        {
         "first": "Sebastiano",
         "last": "Desplanche",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2003,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Giacomo",
         "last": "Olzar",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Antonio",
         "last": "Di Nardi",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Gaetano",
         "last": "Letizio",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1990,
         "ovr": 63,
         "pot": 63
        },
        {
         "first": "Lorenzo",
         "last": "Meazzo",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2001,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Riccardo",
         "last": "Capellino",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Davide",
         "last": "Faraone",
         "pos": "D",
         "nat": "ITA",
         "p": "DR",
         "born": 1991,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Gabriele",
         "last": "Corbu",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Andrew",
         "last": "Gravillan",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "FC Sudtyrol",
       "short": "Sudtyrol",
       "city": "Bolzano",
       "colors": [
        "#ffffff",
        "#d2122e"
       ],
       "players": [
        {
         "first": "Raphael",
         "last": "Odogwo",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 1991,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Daniele",
         "last": "Casiraghe",
         "pos": "F",
         "nat": "ITA",
         "p": "AMC",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Fabian",
         "last": "Tayt",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 1993,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Silvio",
         "last": "Merkay",
         "pos": "F",
         "nat": "ALB",
         "p": "ST",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Hamza",
         "last": "El Kaouakibe",
         "pos": "D",
         "nat": "MAR",
         "p": "DR",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Marius",
         "last": "Adamones",
         "pos": "G",
         "nat": "LTU",
         "p": "GK",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Salvatore",
         "last": "Moline",
         "pos": "M",
         "nat": "ITA",
         "p": "MR",
         "born": 1992,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Simone",
         "last": "Davy",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1999,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Emanuele",
         "last": "Pecorina",
         "pos": "F",
         "nat": "ITA",
         "p": "ST",
         "born": 2001,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Frederic",
         "last": "Vesely",
         "pos": "D",
         "nat": "ALB",
         "p": "DC",
         "born": 1992,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Nicola",
         "last": "Pietrangelo",
         "pos": "D",
         "nat": "ITA",
         "p": "DC",
         "born": 2000,
         "ovr": 64,
         "pot": 65
        },
        {
         "first": "Jacopo",
         "last": "Martino",
         "pos": "M",
         "nat": "ITA",
         "p": "MC",
         "born": 2004,
         "ovr": 65,
         "pot": 71
        },
        {
         "first": "Filipe",
         "last": "Bordan",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2005,
         "ovr": 64,
         "pot": 72
        },
        {
         "first": "Karim",
         "last": "Zedadke",
         "pos": "M",
         "nat": "ALG",
         "p": "MR",
         "born": 2000,
         "ovr": 64,
         "pot": 65
        }
       ]
      }
     ]
    }
   ],
   "wealth": 1.2,
   "foreignLimit": 12
  },
  {
   "code": "FRA",
   "name": "Fransa",
   "firstNames": [
    "Jean",
    "Pierre",
    "Michel",
    "André",
    "Philippe",
    "Louis",
    "Nicolas",
    "Julien",
    "Thomas",
    "Antoine",
    "Alexandre",
    "Maxime",
    "Kevin",
    "Romain",
    "Florian",
    "Guillaume",
    "Mathieu",
    "Clément",
    "Quentin",
    "Benjamin",
    "Hugo",
    "Lucas",
    "Théo",
    "Enzo",
    "Léo",
    "Nathan",
    "Baptiste",
    "Adrien",
    "Valentin",
    "Arthur",
    "Jules",
    "Raphaël",
    "Gabriel",
    "Paul",
    "Victor",
    "Martin",
    "Simon",
    "Bastien",
    "Corentin",
    "Dylan",
    "Jordan",
    "Anthony",
    "Jérémy",
    "Damien",
    "Fabien",
    "Sébastien",
    "Laurent",
    "Olivier",
    "Christophe",
    "Stéphane",
    "Franck",
    "Didier",
    "Pascal",
    "Thierry",
    "Yann",
    "Loïc",
    "Gaël",
    "Erwan",
    "Mathis",
    "Noah",
    "Ethan",
    "Tom",
    "Axel",
    "Rémi",
    "Cédric",
    "Vincent",
    "Xavier",
    "Étienne",
    "Marius",
    "Samuel",
    "Tristan",
    "Robin",
    "Aurélien",
    "Mickaël",
    "Ludovic",
    "Grégory",
    "Cyril",
    "Hervé",
    "Émile",
    "Léon"
   ],
   "lastNames": [
    "Martin",
    "Bernard",
    "Dubois",
    "Thomas",
    "Robert",
    "Richard",
    "Petit",
    "Durand",
    "Leroy",
    "Moreau",
    "Simon",
    "Laurent",
    "Lefebvre",
    "Michel",
    "Garcia",
    "David",
    "Bertrand",
    "Roux",
    "Vincent",
    "Fournier",
    "Morel",
    "Girard",
    "André",
    "Lefèvre",
    "Mercier",
    "Dupont",
    "Lambert",
    "Bonnet",
    "François",
    "Martinez",
    "Legrand",
    "Garnier",
    "Faure",
    "Rousseau",
    "Blanc",
    "Guérin",
    "Muller",
    "Henry",
    "Roussel",
    "Nicolas",
    "Perrin",
    "Morin",
    "Mathieu",
    "Clément",
    "Gauthier",
    "Dumont",
    "Lopez",
    "Fontaine",
    "Chevalier",
    "Robin",
    "Masson",
    "Sanchez",
    "Gérard",
    "Nguyen",
    "Boyer",
    "Denis",
    "Lemaire",
    "Duval",
    "Joly",
    "Gautier",
    "Roger",
    "Roche",
    "Roy",
    "Noël",
    "Meyer",
    "Lucas",
    "Meunier",
    "Jean",
    "Perez",
    "Marchand",
    "Dufour",
    "Blanchard",
    "Marie",
    "Barbier",
    "Brun",
    "Dumas",
    "Brunet",
    "Schmitt",
    "Leroux",
    "Colin",
    "Fernandez",
    "Pierre",
    "Renard",
    "Arnaud",
    "Rolland",
    "Caron",
    "Aubert",
    "Giraud",
    "Leclerc",
    "Vidal",
    "Bourgeois",
    "Renaud",
    "Lemoine",
    "Picard",
    "Gaillard",
    "Philippe",
    "Leclercq",
    "Lacroix",
    "Fabre",
    "Dupuis"
   ],
   "blockedNames": [
    "Thierry Henry",
    "Antoine Griezmann",
    "Hugo Lloris",
    "Olivier Giroud",
    "Lucas Hernandez",
    "Théo Hernandez",
    "Benjamin Pavard",
    "Raphaël Varane",
    "Paul Pogba",
    "Michel Platini",
    "Didier Deschamps",
    "Laurent Blanc",
    "Franck Ribéry",
    "Florian Thauvin",
    "Nabil Fekir",
    "Adrien Rabiot",
    "Jules Koundé",
    "Kingsley Coman",
    "Jordan Veretout",
    "Mathieu Valbuena",
    "Mathieu Debuchy",
    "Clément Lenglet",
    "Lucas Digne",
    "Kevin Gameiro",
    "Anthony Martial",
    "Alexandre Lacazette",
    "Maxime Gonalons",
    "Jérémy Mathieu",
    "Jérémy Ménez",
    "Sébastien Frey",
    "Christophe Dugarry",
    "Pascal Nouma",
    "Yann M'Vila",
    "Loïc Rémy",
    "Rémi Garde",
    "Bixente Lizarazu",
    "Jean-Pierre Papin",
    "Just Fontaine",
    "Louis Saha",
    "Robert Pirès",
    "Benjamin Mendy",
    "Baptiste Santamaria",
    "Valentin Rongier",
    "Romain Faivre",
    "Quentin Merlin",
    "Enzo Le Fée",
    "Hugo Ekitike",
    "Mathis Rayan",
    "Thomas Lemar",
    "Jonathan Clauss"
   ],
   "cities": [
    {
     "name": "Paris",
     "pop": 2150
    },
    {
     "name": "Marseille",
     "pop": 870
    },
    {
     "name": "Lyon",
     "pop": 520
    },
    {
     "name": "Toulouse",
     "pop": 500
    },
    {
     "name": "Nice",
     "pop": 345
    },
    {
     "name": "Nantes",
     "pop": 320
    },
    {
     "name": "Montpellier",
     "pop": 300
    },
    {
     "name": "Strasbourg",
     "pop": 290
    },
    {
     "name": "Bordeaux",
     "pop": 260
    },
    {
     "name": "Lille",
     "pop": 235
    },
    {
     "name": "Rennes",
     "pop": 222
    },
    {
     "name": "Reims",
     "pop": 180
    },
    {
     "name": "Saint-Étienne",
     "pop": 173
    },
    {
     "name": "Toulon",
     "pop": 180
    },
    {
     "name": "Le Havre",
     "pop": 166
    },
    {
     "name": "Grenoble",
     "pop": 158
    },
    {
     "name": "Dijon",
     "pop": 159
    },
    {
     "name": "Angers",
     "pop": 157
    },
    {
     "name": "Nîmes",
     "pop": 148
    },
    {
     "name": "Clermont-Ferrand",
     "pop": 147
    },
    {
     "name": "Le Mans",
     "pop": 145
    },
    {
     "name": "Aix-en-Provence",
     "pop": 147
    },
    {
     "name": "Brest",
     "pop": 140
    },
    {
     "name": "Tours",
     "pop": 137
    },
    {
     "name": "Amiens",
     "pop": 134
    },
    {
     "name": "Limoges",
     "pop": 130
    },
    {
     "name": "Annecy",
     "pop": 131
    },
    {
     "name": "Perpignan",
     "pop": 119
    },
    {
     "name": "Metz",
     "pop": 120
    },
    {
     "name": "Besançon",
     "pop": 118
    },
    {
     "name": "Orléans",
     "pop": 116
    },
    {
     "name": "Rouen",
     "pop": 114
    },
    {
     "name": "Mulhouse",
     "pop": 108
    },
    {
     "name": "Caen",
     "pop": 106
    },
    {
     "name": "Nancy",
     "pop": 104
    },
    {
     "name": "Avignon",
     "pop": 91
    },
    {
     "name": "Poitiers",
     "pop": 90
    },
    {
     "name": "Pau",
     "pop": 77
    },
    {
     "name": "Calais",
     "pop": 67
    },
    {
     "name": "La Rochelle",
     "pop": 78
    }
   ],
   "clubPatterns": [
    "{word} {city}",
    "FC {word} {city}",
    "{city} {word} FC",
    "{word} {city}",
    "AS {word} {city}"
   ],
   "clubWords": [
    "Faucons",
    "Comète",
    "Aigles",
    "Tritons",
    "Volcan",
    "Marée",
    "Phare",
    "Tonnerre",
    "Éclair",
    "Lynx",
    "Lions",
    "Galions",
    "Navigateurs",
    "Sommet",
    "Rivage",
    "Mistral",
    "Aurore",
    "Baie",
    "Oliviers",
    "Dragons",
    "Griffons",
    "Tempête",
    "Foudre",
    "Titans",
    "Corsaires",
    "Gladiateurs",
    "Centaures",
    "Hirondelles",
    "Sangliers",
    "Cigognes",
    "Mouettes",
    "Loups",
    "Renards",
    "Cerfs",
    "Hérons",
    "Éperviers",
    "Remparts",
    "Citadelle",
    "Beffroi",
    "Vignoble",
    "Garrigue",
    "Bocage",
    "Zénith",
    "Horizon",
    "Tramontane",
    "Soleil Levant",
    "Lavande",
    "Menhir"
   ],
   "blockedClubs": [
    "Paris Saint-Germain",
    "Olympique de Marseille",
    "Olympique Lyonnais",
    "AS Monaco",
    "LOSC Lille",
    "OGC Nice",
    "Stade Rennais",
    "RC Lens",
    "FC Nantes",
    "Montpellier HSC",
    "RC Strasbourg",
    "Girondins de Bordeaux",
    "Toulouse FC",
    "AS Saint-Étienne",
    "Stade de Reims",
    "Stade Brestois",
    "Angers SCO",
    "FC Metz",
    "AS Nancy",
    "Le Havre AC",
    "SM Caen",
    "Dijon FCO",
    "Nîmes Olympique",
    "Clermont Foot",
    "Le Mans FC",
    "Amiens SC",
    "Grenoble Foot",
    "FC Rouen",
    "Tours FC",
    "FC Annecy",
    "Pau FC",
    "US Orléans",
    "FC Mulhouse",
    "Stade Poitevin",
    "Limoges FC",
    "SC Toulon",
    "Paris FC",
    "Red Star",
    "AC Ajaccio",
    "SC Bastia"
   ],
   "colors": [
    [
     "#c62828",
     "#ffffff"
    ],
    [
     "#1565c0",
     "#ffffff"
    ],
    [
     "#f9a825",
     "#1a237e"
    ],
    [
     "#2e7d32",
     "#ffffff"
    ],
    [
     "#111111",
     "#f5f5f5"
    ],
    [
     "#6a1b9a",
     "#ffffff"
    ],
    [
     "#ef6c00",
     "#111111"
    ],
    [
     "#00838f",
     "#ffffff"
    ],
    [
     "#ad1457",
     "#ffffff"
    ],
    [
     "#283593",
     "#fdd835"
    ],
    [
     "#4e342e",
     "#ffe0b2"
    ],
    [
     "#00695c",
     "#fdd835"
    ],
    [
     "#b71c1c",
     "#111111"
    ],
    [
     "#0d47a1",
     "#e53935"
    ],
    [
     "#1b5e20",
     "#fbc02d"
    ],
    [
     "#37474f",
     "#ffffff"
    ],
    [
     "#d84315",
     "#ffffff"
    ],
    [
     "#4527a0",
     "#ffb300"
    ],
    [
     "#558b2f",
     "#111111"
    ],
    [
     "#0277bd",
     "#ffeb3b"
    ],
    [
     "#880e4f",
     "#90caf9"
    ],
    [
     "#f57f17",
     "#2e7d32"
    ],
    [
     "#263238",
     "#ef5350"
    ],
    [
     "#5d4037",
     "#ffffff"
    ],
    [
     "#1e88e5",
     "#111111"
    ],
    [
     "#e53935",
     "#fdd835"
    ],
    [
     "#00796b",
     "#ffffff"
    ],
    [
     "#7b1fa2",
     "#fdd835"
    ],
    [
     "#3949ab",
     "#ffffff"
    ],
    [
     "#c0ca33",
     "#1b5e20"
    ]
   ],
   "leagues": [
    {
     "name": "Fransa Birinci Ligi",
     "short": "FRA 1",
     "clubs": 18,
     "promoted": 0,
     "relegated": 3,
     "weekday": 5,
     "repTop": 8700,
     "repBottom": 5600,
     "teams": [
      {
       "name": "Paris Saint-Germein",
       "short": "PS Germein",
       "city": "Paris",
       "colors": [
        "#004170",
        "#da291c"
       ],
       "players": [
        {
         "first": "Ousmane",
         "last": "Dembelo",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1997,
         "ovr": 91,
         "pot": 91
        },
        {
         "first": "Vitor",
         "last": "Vitinhe",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 2000,
         "ovr": 89,
         "pot": 90
        },
        {
         "first": "Achraf",
         "last": "Hakimy",
         "pos": "D",
         "nat": "MAR",
         "p": "DR",
         "born": 1998,
         "ovr": 88,
         "pot": 88
        },
        {
         "first": "Khvicha",
         "last": "Kvaratskhelya",
         "pos": "F",
         "nat": "GEO",
         "p": "AML",
         "born": 2001,
         "ovr": 87,
         "pot": 89
        },
        {
         "first": "Desire",
         "last": "Douet",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2005,
         "ovr": 86,
         "pot": 93
        },
        {
         "first": "Joao",
         "last": "Nevas",
         "pos": "M",
         "nat": "POR",
         "p": "MC",
         "born": 2004,
         "ovr": 86,
         "pot": 92
        },
        {
         "first": "Nuno",
         "last": "Mendez",
         "pos": "D",
         "nat": "POR",
         "p": "DL",
         "born": 2002,
         "ovr": 87,
         "pot": 90
        },
        {
         "first": "Marcos",
         "last": "Marquinhoz",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1994,
         "ovr": 85,
         "pot": 85
        },
        {
         "first": "Willian",
         "last": "Pacha",
         "pos": "D",
         "nat": "ECU",
         "p": "DC",
         "born": 2001,
         "ovr": 85,
         "pot": 88
        },
        {
         "first": "Bradley",
         "last": "Barcole",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2002,
         "ovr": 83,
         "pot": 87
        },
        {
         "first": "Fabian",
         "last": "Ruis",
         "pos": "M",
         "nat": "ESP",
         "p": "MC",
         "born": 1996,
         "ovr": 84,
         "pot": 84
        },
        {
         "first": "Lucas",
         "last": "Chevaliar",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2001,
         "ovr": 82,
         "pot": 86
        },
        {
         "first": "Warren",
         "last": "Zaire-Emory",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2006,
         "ovr": 82,
         "pot": 90
        },
        {
         "first": "Goncalo",
         "last": "Ramoz",
         "pos": "F",
         "nat": "POR",
         "p": "ST",
         "born": 2001,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Illia",
         "last": "Zabarni",
         "pos": "D",
         "nat": "UKR",
         "p": "DC",
         "born": 2002,
         "ovr": 81,
         "pot": 85
        },
        {
         "first": "Lee",
         "last": "Kang-en",
         "pos": "F",
         "nat": "KOR",
         "p": "AMR",
         "born": 2001,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Lucas",
         "last": "Hernandaz",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Matvey",
         "last": "Safonev",
         "pos": "G",
         "nat": "RUS",
         "p": "GK",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Lucas",
         "last": "Beralda",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2003,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Senny",
         "last": "Mayula",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 2006,
         "ovr": 75,
         "pot": 85
        },
        {
         "first": "Ibrahim",
         "last": "Mbayo",
         "pos": "F",
         "nat": "SEN",
         "p": "AMR",
         "born": 2008,
         "ovr": 72,
         "pot": 86
        },
        {
         "first": "Quentin",
         "last": "Ndjanto",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2007,
         "ovr": 68,
         "pot": 82
        },
        {
         "first": "Renato",
         "last": "Maren",
         "pos": "G",
         "nat": "ITA",
         "p": "GK",
         "born": 2006,
         "ovr": 64,
         "pot": 76
        },
        {
         "first": "Dro",
         "last": "Fernandes",
         "pos": "F",
         "nat": "ESP",
         "p": "AMC",
         "born": 2008,
         "ovr": 68,
         "pot": 85
        }
       ]
      },
      {
       "name": "Olympique Marseile",
       "short": "Marseile",
       "city": "Marseille",
       "colors": [
        "#2faee0",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Mason",
         "last": "Greenwod",
         "pos": "F",
         "nat": "ENG",
         "p": "AMR",
         "born": 2001,
         "ovr": 84,
         "pot": 86
        },
        {
         "first": "Pierre-Emerick",
         "last": "Aubameyeng",
         "pos": "F",
         "nat": "GAB",
         "p": "ST",
         "born": 1989,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Pierre-Emile",
         "last": "Hojbjarg",
         "pos": "M",
         "nat": "DEN",
         "p": "DM",
         "born": 1995,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Geronimo",
         "last": "Rullo",
         "pos": "G",
         "nat": "ARG",
         "p": "GK",
         "born": 1992,
         "ovr": 82,
         "pot": 82
        },
        {
         "first": "Leonardo",
         "last": "Balerdo",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1999,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Benjamin",
         "last": "Pavart",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1996,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Nayef",
         "last": "Aguert",
         "pos": "D",
         "nat": "MAR",
         "p": "DC",
         "born": 1996,
         "ovr": 80,
         "pot": 80
        },
        {
         "first": "Igor",
         "last": "Paixau",
         "pos": "F",
         "nat": "BRA",
         "p": "AML",
         "born": 2000,
         "ovr": 80,
         "pot": 82
        },
        {
         "first": "Amine",
         "last": "Gouiry",
         "pos": "F",
         "nat": "ALG",
         "p": "ST",
         "born": 2000,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Angel",
         "last": "Gomas",
         "pos": "M",
         "nat": "ENG",
         "p": "MC",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Matt",
         "last": "O'Reiley",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Timothy",
         "last": "Weha",
         "pos": "F",
         "nat": "USA",
         "p": "AMR",
         "born": 2000,
         "ovr": 77,
         "pot": 78
        },
        {
         "first": "Emerson",
         "last": "Palmiero",
         "pos": "D",
         "nat": "ITA",
         "p": "DL",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Facundo",
         "last": "Medine",
         "pos": "D",
         "nat": "ARG",
         "p": "DC",
         "born": 1999,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Geoffrey",
         "last": "Kondogbie",
         "pos": "M",
         "nat": "CAF",
         "p": "DM",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Amir",
         "last": "Murilo",
         "pos": "D",
         "nat": "PAN",
         "p": "DR",
         "born": 2001,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Arthur",
         "last": "Vermeeran",
         "pos": "M",
         "nat": "BEL",
         "p": "MC",
         "born": 2005,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Jeffrey",
         "last": "de Lenge",
         "pos": "G",
         "nat": "NED",
         "p": "GK",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "CJ",
         "last": "Egan-Rilay",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2003,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Bilal",
         "last": "Nader",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 2003,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Hamed",
         "last": "Traorey",
         "pos": "F",
         "nat": "CIV",
         "p": "AMC",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Quinten",
         "last": "Timbar",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 2001,
         "ovr": 80,
         "pot": 81
        },
        {
         "first": "Darryl",
         "last": "Bakolo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2007,
         "ovr": 66,
         "pot": 80
        }
       ]
      },
      {
       "name": "AS Monako",
       "short": "Monako",
       "city": "Monaco",
       "colors": [
        "#e63027",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Maghnes",
         "last": "Akliouch",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2002,
         "ovr": 81,
         "pot": 86
        },
        {
         "first": "Lamine",
         "last": "Camare",
         "pos": "M",
         "nat": "SEN",
         "p": "DM",
         "born": 2004,
         "ovr": 79,
         "pot": 85
        },
        {
         "first": "Folarin",
         "last": "Balogan",
         "pos": "F",
         "nat": "USA",
         "p": "ST",
         "born": 2001,
         "ovr": 79,
         "pot": 81
        },
        {
         "first": "Denis",
         "last": "Zakarie",
         "pos": "M",
         "nat": "SUI",
         "p": "DM",
         "born": 1996,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Takumi",
         "last": "Minamina",
         "pos": "F",
         "nat": "JPN",
         "p": "AML",
         "born": 1995,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Ansu",
         "last": "Faty",
         "pos": "F",
         "nat": "ESP",
         "p": "AML",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Aleksandr",
         "last": "Golovyn",
         "pos": "F",
         "nat": "RUS",
         "p": "AMC",
         "born": 1996,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Mika",
         "last": "Bierath",
         "pos": "F",
         "nat": "DEN",
         "p": "ST",
         "born": 2003,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Paul",
         "last": "Pogbe",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Lukas",
         "last": "Hradesky",
         "pos": "G",
         "nat": "FIN",
         "p": "GK",
         "born": 1989,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Eric",
         "last": "Dyer",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 1994,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Thilo",
         "last": "Kehrar",
         "pos": "D",
         "nat": "GER",
         "p": "DC",
         "born": 1996,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Vanderson",
         "last": "Campoz",
         "pos": "D",
         "nat": "BRA",
         "p": "DR",
         "born": 2001,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Caio",
         "last": "Henrike",
         "pos": "D",
         "nat": "BRA",
         "p": "DL",
         "born": 1997,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Mohammed",
         "last": "Salisou",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Jordan",
         "last": "Tezi",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 1999,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Christian",
         "last": "Mawisse",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 75,
         "pot": 83
        },
        {
         "first": "Philipp",
         "last": "Koehm",
         "pos": "G",
         "nat": "SUI",
         "p": "GK",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Aladji",
         "last": "Bambe",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2006,
         "ovr": 70,
         "pot": 80
        },
        {
         "first": "Mamadou",
         "last": "Coulibalu",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2004,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Krepin",
         "last": "Diatte",
         "pos": "M",
         "nat": "SEN",
         "p": "MR",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Kassoum",
         "last": "Ouattare",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2004,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Yann",
         "last": "Lienart",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2003,
         "ovr": 64,
         "pot": 70
        }
       ]
      },
      {
       "name": "Olympique Lyonn",
       "short": "Lyonn",
       "city": "Lyon",
       "colors": [
        "#ffffff",
        "#da291c"
       ],
       "players": [
        {
         "first": "Corentin",
         "last": "Tolisse",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1994,
         "ovr": 81,
         "pot": 81
        },
        {
         "first": "Malick",
         "last": "Fofano",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 2005,
         "ovr": 79,
         "pot": 86
        },
        {
         "first": "Tyler",
         "last": "Mortan",
         "pos": "M",
         "nat": "ENG",
         "p": "DM",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Moussa",
         "last": "Niakhaty",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 1996,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Nicolas",
         "last": "Tagliafiko",
         "pos": "D",
         "nat": "ARG",
         "p": "DL",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Pavel",
         "last": "Sulz",
         "pos": "F",
         "nat": "CZE",
         "p": "AMC",
         "born": 2000,
         "ovr": 78,
         "pot": 79
        },
        {
         "first": "Endrik",
         "last": "Felipo",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2006,
         "ovr": 79,
         "pot": 88
        },
        {
         "first": "Ainsley",
         "last": "Maitland-Nilez",
         "pos": "D",
         "nat": "ENG",
         "p": "DR",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Clinton",
         "last": "Mate",
         "pos": "D",
         "nat": "ANG",
         "p": "DC",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Dominik",
         "last": "Greyf",
         "pos": "G",
         "nat": "SVK",
         "p": "GK",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Tanner",
         "last": "Tesmann",
         "pos": "M",
         "nat": "USA",
         "p": "DM",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Abner",
         "last": "Vinicios",
         "pos": "D",
         "nat": "BRA",
         "p": "DL",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Adam",
         "last": "Karabek",
         "pos": "F",
         "nat": "CZE",
         "p": "AMC",
         "born": 2003,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Khalis",
         "last": "Merak",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2007,
         "ovr": 72,
         "pot": 82
        },
        {
         "first": "Afonso",
         "last": "Moreire",
         "pos": "F",
         "nat": "POR",
         "p": "AML",
         "born": 2005,
         "ovr": 74,
         "pot": 81
        },
        {
         "first": "Ernest",
         "last": "Nuameh",
         "pos": "F",
         "nat": "GHA",
         "p": "AMR",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Martin",
         "last": "Satriana",
         "pos": "F",
         "nat": "URU",
         "p": "ST",
         "born": 2001,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Remy",
         "last": "Descamp",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1996,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Ruben",
         "last": "Kluivart",
         "pos": "D",
         "nat": "NED",
         "p": "DC",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Orel",
         "last": "Mangale",
         "pos": "M",
         "nat": "BEL",
         "p": "MC",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Hans",
         "last": "Hateboor",
         "pos": "D",
         "nat": "NED",
         "p": "DR",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Rachid",
         "last": "Ghezzel",
         "pos": "F",
         "nat": "ALG",
         "p": "AMR",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Noah",
         "last": "Nartay",
         "pos": "M",
         "nat": "DEN",
         "p": "MC",
         "born": 2005,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Roman",
         "last": "Yaremchik",
         "pos": "F",
         "nat": "UKR",
         "p": "ST",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        }
       ]
      },
      {
       "name": "LOSC Lile",
       "short": "Lile",
       "city": "Lille",
       "colors": [
        "#e01e13",
        "#20325f"
       ],
       "players": [
        {
         "first": "Hakon",
         "last": "Haraldsen",
         "pos": "M",
         "nat": "ISL",
         "p": "MC",
         "born": 2003,
         "ovr": 79,
         "pot": 83
        },
        {
         "first": "Olivier",
         "last": "Girout",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1986,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Ayyoub",
         "last": "Bouadi",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2007,
         "ovr": 79,
         "pot": 89
        },
        {
         "first": "Benjamin",
         "last": "Andrey",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1997,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Berke",
         "last": "Ozar",
         "pos": "G",
         "nat": "TUR",
         "p": "GK",
         "born": 2000,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Hamza",
         "last": "Igamene",
         "pos": "F",
         "nat": "MAR",
         "p": "ST",
         "born": 2002,
         "ovr": 77,
         "pot": 80
        },
        {
         "first": "Thomas",
         "last": "Meuniar",
         "pos": "D",
         "nat": "BEL",
         "p": "DR",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Alexsandro",
         "last": "Ribeira",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1999,
         "ovr": 79,
         "pot": 80
        },
        {
         "first": "Felix",
         "last": "Correya",
         "pos": "F",
         "nat": "POR",
         "p": "AML",
         "born": 2001,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Matias",
         "last": "Fernandez-Parda",
         "pos": "F",
         "nat": "BEL",
         "p": "AMR",
         "born": 2005,
         "ovr": 75,
         "pot": 82
        },
        {
         "first": "Nabil",
         "last": "Bentalab",
         "pos": "M",
         "nat": "ALG",
         "p": "MC",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Romain",
         "last": "Perraut",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Aissa",
         "last": "Mandy",
         "pos": "D",
         "nat": "ALG",
         "p": "DC",
         "born": 1991,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Nathan",
         "last": "Ngoi",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 2003,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Ngal'ayel",
         "last": "Mukao",
         "pos": "M",
         "nat": "COD",
         "p": "MC",
         "born": 2004,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Ethan",
         "last": "Mbappi",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2006,
         "ovr": 72,
         "pot": 81
        },
        {
         "first": "Osame",
         "last": "Sahraui",
         "pos": "F",
         "nat": "MAR",
         "p": "AML",
         "born": 2001,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Tiago",
         "last": "Santoz",
         "pos": "D",
         "nat": "POR",
         "p": "DR",
         "born": 2002,
         "ovr": 76,
         "pot": 79
        },
        {
         "first": "Chancel",
         "last": "Mbembe",
         "pos": "D",
         "nat": "COD",
         "p": "DC",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Calvin",
         "last": "Verdonck",
         "pos": "D",
         "nat": "IDN",
         "p": "DL",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Marius",
         "last": "Brohelm",
         "pos": "F",
         "nat": "NOR",
         "p": "AMR",
         "born": 2004,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Arnaud",
         "last": "Bodard",
         "pos": "G",
         "nat": "BEL",
         "p": "GK",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Soriba",
         "last": "Diaoun",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2007,
         "ovr": 68,
         "pot": 80
        },
        {
         "first": "Marc-Aurele",
         "last": "Caillart",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1994,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "RC Lenz",
       "short": "Lenz",
       "city": "Lens",
       "colors": [
        "#ed1c24",
        "#fff200"
       ],
       "players": [
        {
         "first": "Florian",
         "last": "Thauvan",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1993,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Robin",
         "last": "Rissar",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2004,
         "ovr": 77,
         "pot": 84
        },
        {
         "first": "Adrien",
         "last": "Thomassen",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1993,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Wesley",
         "last": "Sayd",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Odsonne",
         "last": "Eduard",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Mamadou",
         "last": "Sangari",
         "pos": "M",
         "nat": "MLI",
         "p": "DM",
         "born": 2002,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Malang",
         "last": "Sar",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Samson",
         "last": "Baydoo",
         "pos": "D",
         "nat": "AUT",
         "p": "DC",
         "born": 2004,
         "ovr": 76,
         "pot": 82
        },
        {
         "first": "Matthieu",
         "last": "Udoll",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Jonathan",
         "last": "Gradet",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1992,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Ruben",
         "last": "Aguilor",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Andrija",
         "last": "Bulatovich",
         "pos": "M",
         "nat": "MNE",
         "p": "DM",
         "born": 2006,
         "ovr": 71,
         "pot": 80
        },
        {
         "first": "Florian",
         "last": "Sotoka",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1990,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Morgan",
         "last": "Guilavogi",
         "pos": "F",
         "nat": "GUI",
         "p": "ST",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Saud",
         "last": "Abdulhamed",
         "pos": "D",
         "nat": "KSA",
         "p": "DR",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Abdallah",
         "last": "Syma",
         "pos": "F",
         "nat": "SEN",
         "p": "AMR",
         "born": 2001,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Ismaelo",
         "last": "Ganiu",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 72,
         "pot": 80
        },
        {
         "first": "Rayan",
         "last": "Fofanna",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2006,
         "ovr": 70,
         "pot": 80
        },
        {
         "first": "Regis",
         "last": "Gurtnar",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1986,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Amadou",
         "last": "Haidaro",
         "pos": "M",
         "nat": "MLI",
         "p": "MC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Nidal",
         "last": "Celic",
         "pos": "D",
         "nat": "BIH",
         "p": "DC",
         "born": 2006,
         "ovr": 70,
         "pot": 80
        },
        {
         "first": "Deiver",
         "last": "Machada",
         "pos": "D",
         "nat": "COL",
         "p": "DL",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Anthony",
         "last": "Bermond",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2005,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Allan",
         "last": "Saint-Maximen",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        }
       ]
      },
      {
       "name": "RC Strasbourgh",
       "short": "Strasbourgh",
       "city": "Strasbourg",
       "colors": [
        "#009fe3",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Emanuel",
         "last": "Emeghe",
         "pos": "F",
         "nat": "NED",
         "p": "ST",
         "born": 2003,
         "ovr": 79,
         "pot": 84
        },
        {
         "first": "Joaquin",
         "last": "Panichello",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 2002,
         "ovr": 79,
         "pot": 82
        },
        {
         "first": "Valentin",
         "last": "Barko",
         "pos": "M",
         "nat": "ARG",
         "p": "MC",
         "born": 2004,
         "ovr": 78,
         "pot": 83
        },
        {
         "first": "Diego",
         "last": "Moreiro",
         "pos": "F",
         "nat": "BEL",
         "p": "AML",
         "born": 2004,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Mike",
         "last": "Pendars",
         "pos": "G",
         "nat": "BEL",
         "p": "GK",
         "born": 2005,
         "ovr": 76,
         "pot": 85
        },
        {
         "first": "Ismael",
         "last": "Doukoury",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2003,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Guela",
         "last": "Douey",
         "pos": "D",
         "nat": "CIV",
         "p": "DR",
         "born": 2002,
         "ovr": 77,
         "pot": 81
        },
        {
         "first": "Mamadou",
         "last": "Sarre",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 76,
         "pot": 83
        },
        {
         "first": "Ben",
         "last": "Chilwel",
         "pos": "D",
         "nat": "ENG",
         "p": "DL",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Julio",
         "last": "Encizo",
         "pos": "F",
         "nat": "PAR",
         "p": "AMC",
         "born": 2004,
         "ovr": 77,
         "pot": 82
        },
        {
         "first": "Kendry",
         "last": "Paes",
         "pos": "F",
         "nat": "ECU",
         "p": "AMC",
         "born": 2007,
         "ovr": 74,
         "pot": 87
        },
        {
         "first": "Felix",
         "last": "Lemarechel",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 2003,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Samir",
         "last": "El Mourabit",
         "pos": "M",
         "nat": "MAR",
         "p": "DM",
         "born": 2005,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Sebastian",
         "last": "Nanasy",
         "pos": "F",
         "nat": "SWE",
         "p": "AML",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Martial",
         "last": "Goddo",
         "pos": "F",
         "nat": "CIV",
         "p": "AML",
         "born": 2003,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Andrew",
         "last": "Omobamidelo",
         "pos": "D",
         "nat": "IRL",
         "p": "DC",
         "born": 2002,
         "ovr": 74,
         "pot": 77
        },
        {
         "first": "Maxi",
         "last": "Oyedelo",
         "pos": "M",
         "nat": "POL",
         "p": "MC",
         "born": 2004,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Lucas",
         "last": "Hogsbarg",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 2006,
         "ovr": 72,
         "pot": 80
        },
        {
         "first": "Abdoul",
         "last": "Ouattaro",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2005,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Karl-Johan",
         "last": "Johnssen",
         "pos": "G",
         "nat": "SWE",
         "p": "GK",
         "born": 1990,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Rafael",
         "last": "Luiz",
         "pos": "M",
         "nat": "POR",
         "p": "DM",
         "born": 2005,
         "ovr": 71,
         "pot": 79
        },
        {
         "first": "Mathis",
         "last": "Amougo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2006,
         "ovr": 70,
         "pot": 80
        },
        {
         "first": "Eduard",
         "last": "Sobal",
         "pos": "D",
         "nat": "UKR",
         "p": "DL",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        }
       ]
      },
      {
       "name": "OGC Nise",
       "short": "Nise",
       "city": "Nice",
       "colors": [
        "#e2001a",
        "#000000"
       ],
       "players": [
        {
         "first": "Yehvann",
         "last": "Diouff",
         "pos": "G",
         "nat": "SEN",
         "p": "GK",
         "born": 1999,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Sofiane",
         "last": "Diope",
         "pos": "F",
         "nat": "MAR",
         "p": "AMC",
         "born": 2000,
         "ovr": 76,
         "pot": 77
        },
        {
         "first": "Terem",
         "last": "Moffy",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Jonathan",
         "last": "Claus",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1992,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Hicham",
         "last": "Boudaui",
         "pos": "M",
         "nat": "ALG",
         "p": "MC",
         "born": 1999,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Dante",
         "last": "Bonfin",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 1983,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Melvin",
         "last": "Bart",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Morgan",
         "last": "Sansen",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1994,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Jeremie",
         "last": "Bogga",
         "pos": "F",
         "nat": "CIV",
         "p": "AML",
         "born": 1997,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Mohamed-Ali",
         "last": "Sho",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2004,
         "ovr": 74,
         "pot": 79
        },
        {
         "first": "Charles",
         "last": "Vanhoute",
         "pos": "M",
         "nat": "BEL",
         "p": "DM",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Isak",
         "last": "Janssen",
         "pos": "F",
         "nat": "SWE",
         "p": "AMR",
         "born": 2002,
         "ovr": 72,
         "pot": 74
        },
        {
         "first": "Juma",
         "last": "Bahh",
         "pos": "D",
         "nat": "SLE",
         "p": "DC",
         "born": 2006,
         "ovr": 73,
         "pot": 81
        },
        {
         "first": "Tom",
         "last": "Louchat",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2003,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Kevin",
         "last": "Karlos",
         "pos": "F",
         "nat": "ESP",
         "p": "ST",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Ali",
         "last": "Abdy",
         "pos": "D",
         "nat": "TUN",
         "p": "DL",
         "born": 1993,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Tanguy",
         "last": "Ndombelo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Maxime",
         "last": "Dupet",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Antoine",
         "last": "Mendi",
         "pos": "D",
         "nat": "SEN",
         "p": "DR",
         "born": 2004,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Kojo",
         "last": "Oppang",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 2004,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Moise",
         "last": "Bombita",
         "pos": "D",
         "nat": "CAN",
         "p": "DC",
         "born": 2000,
         "ovr": 76,
         "pot": 78
        },
        {
         "first": "Salis",
         "last": "Abdul Samad",
         "pos": "M",
         "nat": "GHA",
         "p": "DM",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Elye",
         "last": "Wahy",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2003,
         "ovr": 74,
         "pot": 78
        },
        {
         "first": "Mohamed",
         "last": "Abdelmonim",
         "pos": "D",
         "nat": "EGY",
         "p": "DC",
         "born": 1999,
         "ovr": 73,
         "pot": 73
        }
       ]
      },
      {
       "name": "Stade Rennas",
       "short": "Rennas",
       "city": "Rennes",
       "colors": [
        "#e13327",
        "#000000"
       ],
       "players": [
        {
         "first": "Brice",
         "last": "Sambe",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1994,
         "ovr": 79,
         "pot": 79
        },
        {
         "first": "Esteban",
         "last": "Lepol",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2000,
         "ovr": 78,
         "pot": 80
        },
        {
         "first": "Breel",
         "last": "Embola",
         "pos": "F",
         "nat": "SUI",
         "p": "ST",
         "born": 1997,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Ludovic",
         "last": "Blaz",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Jeremy",
         "last": "Jacquat",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 78,
         "pot": 86
        },
        {
         "first": "Valentin",
         "last": "Rongie",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1994,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Mahdi",
         "last": "Kamara",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Djaoui",
         "last": "Cissey",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2004,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Seko",
         "last": "Fofanah",
         "pos": "M",
         "nat": "CIV",
         "p": "MC",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Mousa",
         "last": "Al-Tamary",
         "pos": "F",
         "nat": "JOR",
         "p": "AMR",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Anthony",
         "last": "Rouaut",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2001,
         "ovr": 75,
         "pot": 76
        },
        {
         "first": "Lilian",
         "last": "Brassie",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Przemyslaw",
         "last": "Frankovski",
         "pos": "D",
         "nat": "POL",
         "p": "WBR",
         "born": 1995,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Quentin",
         "last": "Merlan",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2002,
         "ovr": 75,
         "pot": 78
        },
        {
         "first": "Kader",
         "last": "Meitey",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2007,
         "ovr": 73,
         "pot": 84
        },
        {
         "first": "Alidu",
         "last": "Seydu",
         "pos": "D",
         "nat": "GHA",
         "p": "DR",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Mahamadou",
         "last": "Nagide",
         "pos": "D",
         "nat": "CMR",
         "p": "DL",
         "born": 2005,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Abdelhamid",
         "last": "Ait Boudlel",
         "pos": "D",
         "nat": "MAR",
         "p": "DC",
         "born": 2006,
         "ovr": 72,
         "pot": 82
        },
        {
         "first": "Sebastian",
         "last": "Szymansky",
         "pos": "F",
         "nat": "POL",
         "p": "AMC",
         "born": 1999,
         "ovr": 78,
         "pot": 78
        },
        {
         "first": "Nordan",
         "last": "Mukielo",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2006,
         "ovr": 68,
         "pot": 78
        },
        {
         "first": "Mathys",
         "last": "Silistri",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2005,
         "ovr": 65,
         "pot": 75
        },
        {
         "first": "Yassir",
         "last": "Zabiry",
         "pos": "F",
         "nat": "MAR",
         "p": "ST",
         "born": 2005,
         "ovr": 70,
         "pot": 80
        }
       ]
      },
      {
       "name": "Toulouze FC",
       "short": "Toulouze",
       "city": "Toulouse",
       "colors": [
        "#5f259f",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Guillaume",
         "last": "Restez",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2005,
         "ovr": 78,
         "pot": 86
        },
        {
         "first": "Charlie",
         "last": "Creswall",
         "pos": "D",
         "nat": "ENG",
         "p": "DC",
         "born": 2002,
         "ovr": 76,
         "pot": 80
        },
        {
         "first": "Yann",
         "last": "Gbohou",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2001,
         "ovr": 75,
         "pot": 77
        },
        {
         "first": "Aron",
         "last": "Donnun",
         "pos": "F",
         "nat": "NOR",
         "p": "AMR",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Frank",
         "last": "Magry",
         "pos": "F",
         "nat": "CMR",
         "p": "ST",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Mark",
         "last": "McKenzy",
         "pos": "D",
         "nat": "USA",
         "p": "DC",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Rasmus",
         "last": "Nicolaisan",
         "pos": "D",
         "nat": "DEN",
         "p": "DC",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Cristian",
         "last": "Casserez",
         "pos": "M",
         "nat": "VEN",
         "p": "DM",
         "born": 2000,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Emersonn",
         "last": "Koreia",
         "pos": "F",
         "nat": "BRA",
         "p": "ST",
         "born": 2004,
         "ovr": 73,
         "pot": 79
        },
        {
         "first": "Djibril",
         "last": "Sidiby",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1992,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Dayann",
         "last": "Methaly",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2006,
         "ovr": 72,
         "pot": 81
        },
        {
         "first": "Santiago",
         "last": "Hidalga",
         "pos": "F",
         "nat": "ARG",
         "p": "AMR",
         "born": 2005,
         "ovr": 70,
         "pot": 78
        },
        {
         "first": "Abu",
         "last": "Francys",
         "pos": "M",
         "nat": "GHA",
         "p": "MC",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Mario",
         "last": "Sauar",
         "pos": "M",
         "nat": "SVK",
         "p": "MC",
         "born": 2004,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Warren",
         "last": "Kamanzy",
         "pos": "D",
         "nat": "NOR",
         "p": "DR",
         "born": 2000,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Pape",
         "last": "Demba Dyop",
         "pos": "M",
         "nat": "SEN",
         "p": "MC",
         "born": 2003,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Kjetil",
         "last": "Haugg",
         "pos": "G",
         "nat": "NOR",
         "p": "GK",
         "born": 1998,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Rafik",
         "last": "Messaly",
         "pos": "F",
         "nat": "ALG",
         "p": "AML",
         "born": 2003,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Julian",
         "last": "Vignola",
         "pos": "F",
         "nat": "ARG",
         "p": "ST",
         "born": 2007,
         "ovr": 68,
         "pot": 79
        },
        {
         "first": "Noah",
         "last": "Edjoumo",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2005,
         "ovr": 70,
         "pot": 77
        },
        {
         "first": "Alex",
         "last": "Domingues",
         "pos": "G",
         "nat": "ESP",
         "p": "GK",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Stade Brast",
       "short": "Brast",
       "city": "Brest",
       "colors": [
        "#e30613",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Ludovic",
         "last": "Ajorke",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1994,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Romain",
         "last": "Del Castilo",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1996,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Kamory",
         "last": "Doumbie",
         "pos": "F",
         "nat": "MLI",
         "p": "AMC",
         "born": 1999,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Hugo",
         "last": "Magnetto",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Brendan",
         "last": "Chardonney",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Kenny",
         "last": "Lalla",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1991,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Bradley",
         "last": "Loko",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Mama",
         "last": "Baldey",
         "pos": "F",
         "nat": "GNB",
         "p": "AML",
         "born": 1995,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Gregoire",
         "last": "Coudart",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1999,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Soumaila",
         "last": "Coulibaley",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2003,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Joris",
         "last": "Chotart",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Pathe",
         "last": "Mbup",
         "pos": "F",
         "nat": "SEN",
         "p": "AML",
         "born": 2003,
         "ovr": 71,
         "pot": 75
        },
        {
         "first": "Remy",
         "last": "Labeau Lascari",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2003,
         "ovr": 71,
         "pot": 75
        },
        {
         "first": "Eric",
         "last": "Dina Ebimbo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Daouda",
         "last": "Guinda",
         "pos": "D",
         "nat": "MLI",
         "p": "DL",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Lucas",
         "last": "Tousard",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Radoslaw",
         "last": "Majecky",
         "pos": "G",
         "nat": "POL",
         "p": "GK",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Julien",
         "last": "Le Cardinel",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Luck",
         "last": "Zogbo",
         "pos": "D",
         "nat": "CIV",
         "p": "DR",
         "born": 2005,
         "ovr": 70,
         "pot": 76
        }
       ]
      },
      {
       "name": "Parris FC",
       "short": "Parris FC",
       "city": "Paris",
       "colors": [
        "#0a2240",
        "#6cace4"
       ],
       "players": [
        {
         "first": "Ilan",
         "last": "Kebball",
         "pos": "F",
         "nat": "ALG",
         "p": "AMC",
         "born": 1998,
         "ovr": 77,
         "pot": 77
        },
        {
         "first": "Jean-Philippe",
         "last": "Krassu",
         "pos": "F",
         "nat": "CIV",
         "p": "ST",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Maxime",
         "last": "Lopes",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1997,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Moses",
         "last": "Symon",
         "pos": "F",
         "nat": "NGA",
         "p": "AML",
         "born": 1995,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Pierre",
         "last": "Lees-Melu",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1993,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Kevin",
         "last": "Trap",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1990,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Willem",
         "last": "Geubels",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2001,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Jonathan",
         "last": "Ikoney",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Otavio",
         "last": "Ataido",
         "pos": "D",
         "nat": "BRA",
         "p": "DC",
         "born": 2002,
         "ovr": 75,
         "pot": 79
        },
        {
         "first": "Moustapha",
         "last": "Mbov",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Thibault",
         "last": "De Smit",
         "pos": "D",
         "nat": "BEL",
         "p": "DL",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Nhoa",
         "last": "Sangi",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2006,
         "ovr": 70,
         "pot": 79
        },
        {
         "first": "Samir",
         "last": "Chergi",
         "pos": "D",
         "nat": "ALG",
         "p": "DR",
         "born": 1999,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Adama",
         "last": "Camarah",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Vincent",
         "last": "Marchetto",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Alimami",
         "last": "Gori",
         "pos": "F",
         "nat": "MLI",
         "p": "AML",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Hamari",
         "last": "Traory",
         "pos": "D",
         "nat": "MLI",
         "p": "DR",
         "born": 1992,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Obed",
         "last": "Nkambadyo",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2003,
         "ovr": 72,
         "pot": 77
        },
        {
         "first": "Marshall",
         "last": "Munetso",
         "pos": "M",
         "nat": "ZIM",
         "p": "MC",
         "born": 1996,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Lohann",
         "last": "Doucat",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Julien",
         "last": "Lopaz",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Timothee",
         "last": "Kolodziejczek",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1991,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Pierre-Yves",
         "last": "Hamal",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        }
       ]
      },
      {
       "name": "FC Nantez",
       "short": "Nantez",
       "city": "Nantes",
       "colors": [
        "#fcd405",
        "#00843d"
       ],
       "players": [
        {
         "first": "Anthony",
         "last": "Lopez",
         "pos": "G",
         "nat": "POR",
         "p": "GK",
         "born": 1990,
         "ovr": 76,
         "pot": 76
        },
        {
         "first": "Matthis",
         "last": "Ablin",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2003,
         "ovr": 75,
         "pot": 80
        },
        {
         "first": "Mostafa",
         "last": "Mohamad",
         "pos": "F",
         "nat": "EGY",
         "p": "ST",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Kelvin",
         "last": "Amien",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Johann",
         "last": "Lepenent",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Francis",
         "last": "Coquelan",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1991,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Chidozie",
         "last": "Awazien",
         "pos": "D",
         "nat": "NGA",
         "p": "DC",
         "born": 1997,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Tylel",
         "last": "Taty",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2008,
         "ovr": 72,
         "pot": 84
        },
        {
         "first": "Nicolas",
         "last": "Coza",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1999,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Bahereba",
         "last": "Guirassi",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2005,
         "ovr": 70,
         "pot": 77
        },
        {
         "first": "Kwon",
         "last": "Hyeok-kyo",
         "pos": "M",
         "nat": "KOR",
         "p": "DM",
         "born": 2001,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Hong",
         "last": "Hyun-seuk",
         "pos": "M",
         "nat": "KOR",
         "p": "MC",
         "born": 1999,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Junior",
         "last": "Mwange",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2003,
         "ovr": 70,
         "pot": 73
        },
        {
         "first": "Youssef",
         "last": "El-Araby",
         "pos": "F",
         "nat": "MAR",
         "p": "ST",
         "born": 1987,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Fabien",
         "last": "Centonzi",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Louis",
         "last": "Lerou",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2006,
         "ovr": 71,
         "pot": 80
        },
        {
         "first": "Patrik",
         "last": "Carlgran",
         "pos": "G",
         "nat": "SWE",
         "p": "GK",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Dehmaine",
         "last": "Tabibu",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2005,
         "ovr": 71,
         "pot": 79
        },
        {
         "first": "Uros",
         "last": "Radakovich",
         "pos": "D",
         "nat": "SRB",
         "p": "DC",
         "born": 1994,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Mayckel",
         "last": "Lahdu",
         "pos": "F",
         "nat": "SWE",
         "p": "AMR",
         "born": 2002,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Yassine",
         "last": "Benhattib",
         "pos": "F",
         "nat": "ALG",
         "p": "AML",
         "born": 2002,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Remy",
         "last": "Cabello",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1990,
         "ovr": 72,
         "pot": 72
        }
       ]
      },
      {
       "name": "AJ Auxere",
       "short": "Auxere",
       "city": "Auxerre",
       "colors": [
        "#ffffff",
        "#0055a4"
       ],
       "players": [
        {
         "first": "Donovan",
         "last": "Leonn",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1998,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Lassine",
         "last": "Sinayoka",
         "pos": "F",
         "nat": "MLI",
         "p": "ST",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Sinaly",
         "last": "Diomandy",
         "pos": "D",
         "nat": "CIV",
         "p": "DC",
         "born": 2001,
         "ovr": 74,
         "pot": 75
        },
        {
         "first": "Clement",
         "last": "Akpe",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2001,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Gideon",
         "last": "Mensach",
         "pos": "D",
         "nat": "GHA",
         "p": "DL",
         "born": 1998,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Kevin",
         "last": "Danoy",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2004,
         "ovr": 74,
         "pot": 80
        },
        {
         "first": "Elisha",
         "last": "Owuso",
         "pos": "M",
         "nat": "GHA",
         "p": "DM",
         "born": 1997,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Josue",
         "last": "Casimyr",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Danny",
         "last": "Namasso",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Ibrahim",
         "last": "Osmann",
         "pos": "F",
         "nat": "GHA",
         "p": "AML",
         "born": 2004,
         "ovr": 72,
         "pot": 78
        },
        {
         "first": "Sekou",
         "last": "Marra",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Oussama",
         "last": "El Azzouzy",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 2001,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Fredrik",
         "last": "Oppegart",
         "pos": "D",
         "nat": "NOR",
         "p": "DL",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Marvin",
         "last": "Senaye",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2001,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Assane",
         "last": "Diousso",
         "pos": "M",
         "nat": "SEN",
         "p": "MC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Francisco",
         "last": "Sierralte",
         "pos": "D",
         "nat": "CHI",
         "p": "DC",
         "born": 1997,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Romain",
         "last": "Faivra",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Theo",
         "last": "De Percen",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Lamine",
         "last": "Syl",
         "pos": "D",
         "nat": "SEN",
         "p": "DR",
         "born": 2002,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Lasso",
         "last": "Coulibalo",
         "pos": "F",
         "nat": "CIV",
         "p": "AMR",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Nathan",
         "last": "Buayi-Kialo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2004,
         "ovr": 68,
         "pot": 74
        }
       ]
      },
      {
       "name": "FC Loriant",
       "short": "Loriant",
       "city": "Lorient",
       "colors": [
        "#f58113",
        "#000000"
       ],
       "players": [
        {
         "first": "Yvon",
         "last": "Mvoga",
         "pos": "G",
         "nat": "SUI",
         "p": "GK",
         "born": 1994,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Laurent",
         "last": "Abergal",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1993,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Montassar",
         "last": "Talby",
         "pos": "D",
         "nat": "TUN",
         "p": "DC",
         "born": 1998,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Bamba",
         "last": "Dyeng",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Tosin",
         "last": "Aiyegon",
         "pos": "F",
         "nat": "BEN",
         "p": "ST",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Pablo",
         "last": "Pagiz",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 2002,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Mohamed",
         "last": "Bambah",
         "pos": "F",
         "nat": "CIV",
         "p": "ST",
         "born": 2001,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Arthur",
         "last": "Avon",
         "pos": "M",
         "nat": "CMR",
         "p": "DM",
         "born": 2004,
         "ovr": 72,
         "pot": 79
        },
        {
         "first": "Theo",
         "last": "Le Bri",
         "pos": "M",
         "nat": "FRA",
         "p": "MR",
         "born": 2002,
         "ovr": 73,
         "pot": 75
        },
        {
         "first": "Darlin",
         "last": "Yongwe",
         "pos": "D",
         "nat": "CMR",
         "p": "DL",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Igor",
         "last": "Silvah",
         "pos": "D",
         "nat": "BRA",
         "p": "DR",
         "born": 1996,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Nathaniel",
         "last": "Adjey",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 2002,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Jean-Victor",
         "last": "Makenga",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Sambou",
         "last": "Soumana",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2001,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Joel",
         "last": "Mvuke",
         "pos": "F",
         "nat": "NOR",
         "p": "AML",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Dermane",
         "last": "Karym",
         "pos": "M",
         "nat": "TOG",
         "p": "MC",
         "born": 2003,
         "ovr": 70,
         "pot": 76
        },
        {
         "first": "Panos",
         "last": "Katseres",
         "pos": "D",
         "nat": "GRE",
         "p": "DR",
         "born": 2001,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Noah",
         "last": "Cadiu",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2004,
         "ovr": 69,
         "pot": 75
        },
        {
         "first": "Bingourou",
         "last": "Kamaro",
         "pos": "G",
         "nat": "SEN",
         "p": "GK",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Isaak",
         "last": "Touro",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2003,
         "ovr": 71,
         "pot": 76
        },
        {
         "first": "Abdoulaye",
         "last": "Fayu",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2005,
         "ovr": 72,
         "pot": 80
        },
        {
         "first": "Arsene",
         "last": "Kouasso",
         "pos": "D",
         "nat": "BFA",
         "p": "DL",
         "born": 2004,
         "ovr": 71,
         "pot": 77
        },
        {
         "first": "Bandiougou",
         "last": "Fadigo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 70,
         "pot": 71
        }
       ]
      },
      {
       "name": "Le Havra AC",
       "short": "Le Havra",
       "city": "Le Havre",
       "colors": [
        "#75b2dd",
        "#12284c"
       ],
       "players": [
        {
         "first": "Mory",
         "last": "Dyaw",
         "pos": "G",
         "nat": "SEN",
         "p": "GK",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Arouna",
         "last": "Sangantey",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2002,
         "ovr": 73,
         "pot": 76
        },
        {
         "first": "Gautier",
         "last": "Loris",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Abdoulaye",
         "last": "Tourey",
         "pos": "M",
         "nat": "GUI",
         "p": "DM",
         "born": 1994,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Issa",
         "last": "Soumary",
         "pos": "F",
         "nat": "SEN",
         "p": "AML",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Loic",
         "last": "Neggo",
         "pos": "D",
         "nat": "HUN",
         "p": "DR",
         "born": 1991,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Etienne",
         "last": "Youte Kinkou",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2002,
         "ovr": 71,
         "pot": 73
        },
        {
         "first": "Rassoul",
         "last": "Ndiayo",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Yassine",
         "last": "Kechte",
         "pos": "M",
         "nat": "MAR",
         "p": "MC",
         "born": 2002,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Simon",
         "last": "Ebonok",
         "pos": "M",
         "nat": "CMR",
         "p": "DM",
         "born": 2004,
         "ovr": 69,
         "pot": 76
        },
        {
         "first": "Fode",
         "last": "Doucoury",
         "pos": "D",
         "nat": "MLI",
         "p": "DR",
         "born": 2001,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Ayumu",
         "last": "Sekko",
         "pos": "D",
         "nat": "JPN",
         "p": "DC",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Sofiane",
         "last": "Boufel",
         "pos": "F",
         "nat": "MAR",
         "p": "AML",
         "born": 1993,
         "ovr": 72,
         "pot": 72
        },
        {
         "first": "Mbwana",
         "last": "Samatte",
         "pos": "F",
         "nat": "TAN",
         "p": "ST",
         "born": 1992,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Timothee",
         "last": "Pembely",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2002,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Godson",
         "last": "Kyeremah",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2000,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Lionel",
         "last": "Mpazi",
         "pos": "G",
         "nat": "COD",
         "p": "GK",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Yanis",
         "last": "Zouaouy",
         "pos": "D",
         "nat": "ALG",
         "p": "DL",
         "born": 1999,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Lucas",
         "last": "Gourna-Douat",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2003,
         "ovr": 73,
         "pot": 77
        },
        {
         "first": "Felix",
         "last": "Mambimbo",
         "pos": "F",
         "nat": "SUI",
         "p": "ST",
         "born": 2001,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Younes",
         "last": "Namly",
         "pos": "F",
         "nat": "DEN",
         "p": "AMC",
         "born": 1994,
         "ovr": 69,
         "pot": 69
        }
       ]
      },
      {
       "name": "Angiers SCO",
       "short": "Angiers",
       "city": "Angers",
       "colors": [
        "#000000",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Herve",
         "last": "Koffy",
         "pos": "G",
         "nat": "BFA",
         "p": "GK",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Himad",
         "last": "Abdelly",
         "pos": "F",
         "nat": "ALG",
         "p": "AMC",
         "born": 1999,
         "ovr": 75,
         "pot": 75
        },
        {
         "first": "Sidiki",
         "last": "Sherif",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2006,
         "ovr": 73,
         "pot": 83
        },
        {
         "first": "Jordan",
         "last": "Lefor",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1993,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Haris",
         "last": "Belkeble",
         "pos": "M",
         "nat": "ALG",
         "p": "DM",
         "born": 1994,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Emmanuel",
         "last": "Biumle",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 69,
         "pot": 76
        },
        {
         "first": "Yassin",
         "last": "Belkhdin",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2002,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Carlens",
         "last": "Arkus",
         "pos": "D",
         "nat": "HAI",
         "p": "DR",
         "born": 1996,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Florent",
         "last": "Hanen",
         "pos": "D",
         "nat": "ALG",
         "p": "DL",
         "born": 1990,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Ousmane",
         "last": "Camarra",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2003,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Lilian",
         "last": "Raolisoe",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2000,
         "ovr": 69,
         "pot": 70
        },
        {
         "first": "Jacques",
         "last": "Ekomiey",
         "pos": "D",
         "nat": "GAB",
         "p": "DL",
         "born": 2003,
         "ovr": 70,
         "pot": 74
        },
        {
         "first": "Amine",
         "last": "Sbay",
         "pos": "F",
         "nat": "MAR",
         "p": "AML",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Marius",
         "last": "Courcoult",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2007,
         "ovr": 67,
         "pot": 76
        },
        {
         "first": "Pierrick",
         "last": "Capel",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1987,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Louis",
         "last": "Moutton",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2002,
         "ovr": 70,
         "pot": 72
        },
        {
         "first": "Jim",
         "last": "Allevinha",
         "pos": "F",
         "nat": "GAB",
         "p": "AMR",
         "born": 1995,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Melvin",
         "last": "Zinge",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2002,
         "ovr": 66,
         "pot": 70
        },
        {
         "first": "Prosper",
         "last": "Petar",
         "pos": "F",
         "nat": "NGA",
         "p": "ST",
         "born": 2007,
         "ovr": 68,
         "pot": 79
        },
        {
         "first": "Lanroy",
         "last": "Machina",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2005,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Goduine",
         "last": "Koyalipo",
         "pos": "F",
         "nat": "CAF",
         "p": "ST",
         "born": 2000,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Abdoulaye",
         "last": "Bambo",
         "pos": "D",
         "nat": "CIV",
         "p": "DC",
         "born": 1990,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Branco",
         "last": "van den Boomin",
         "pos": "M",
         "nat": "NED",
         "p": "MC",
         "born": 1995,
         "ovr": 72,
         "pot": 72
        }
       ]
      },
      {
       "name": "FC Mets",
       "short": "Mets",
       "city": "Metz",
       "colors": [
        "#6e0f2d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Gauthier",
         "last": "Hain",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1996,
         "ovr": 73,
         "pot": 73
        },
        {
         "first": "Jonathan",
         "last": "Fisher",
         "pos": "G",
         "nat": "GER",
         "p": "GK",
         "born": 1991,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Habib",
         "last": "Dialo",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1995,
         "ovr": 74,
         "pot": 74
        },
        {
         "first": "Jean-Philippe",
         "last": "Gbamen",
         "pos": "M",
         "nat": "CIV",
         "p": "DM",
         "born": 1995,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Koffi",
         "last": "Kouau",
         "pos": "D",
         "nat": "CIV",
         "p": "DR",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Sadibou",
         "last": "Sanne",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 2003,
         "ovr": 72,
         "pot": 76
        },
        {
         "first": "Cheikh",
         "last": "Sabali",
         "pos": "F",
         "nat": "SEN",
         "p": "AML",
         "born": 1999,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Jessy",
         "last": "Deminguey",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Alpha",
         "last": "Tourre",
         "pos": "M",
         "nat": "SEN",
         "p": "DM",
         "born": 2005,
         "ovr": 71,
         "pot": 79
        },
        {
         "first": "Benjamin",
         "last": "Stambouly",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1990,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Boubacar",
         "last": "Traorre",
         "pos": "M",
         "nat": "MLI",
         "p": "MC",
         "born": 2001,
         "ovr": 71,
         "pot": 72
        },
        {
         "first": "Giorgi",
         "last": "Tsitaishvile",
         "pos": "F",
         "nat": "GEO",
         "p": "AML",
         "born": 2000,
         "ovr": 72,
         "pot": 73
        },
        {
         "first": "Giorgi",
         "last": "Abuashvile",
         "pos": "F",
         "nat": "GEO",
         "p": "AMC",
         "born": 2003,
         "ovr": 70,
         "pot": 75
        },
        {
         "first": "Maxime",
         "last": "Collin",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1991,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Fode",
         "last": "Ballo-Tourey",
         "pos": "D",
         "nat": "SEN",
         "p": "DL",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Terry",
         "last": "Yegbey",
         "pos": "D",
         "nat": "GHA",
         "p": "DC",
         "born": 2001,
         "ovr": 70,
         "pot": 71
        },
        {
         "first": "Ibou",
         "last": "Sanney",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2005,
         "ovr": 69,
         "pot": 76
        },
        {
         "first": "Pape",
         "last": "Sye",
         "pos": "G",
         "nat": "SEN",
         "p": "GK",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Urie-Michel",
         "last": "Mboulo",
         "pos": "D",
         "nat": "GAB",
         "p": "DC",
         "born": 2003,
         "ovr": 69,
         "pot": 73
        },
        {
         "first": "Lucas",
         "last": "Michol",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 2005,
         "ovr": 70,
         "pot": 77
        }
       ]
      }
     ]
    },
    {
     "name": "Fransa İkinci Ligi",
     "short": "FRA 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5500,
     "repBottom": 3700,
     "teams": [
      {
       "name": "AS Saint-Etienn",
       "short": "St-Etienn",
       "city": "Saint-Étienne",
       "colors": [
        "#009e60",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Lucas",
         "last": "Stassen",
         "pos": "F",
         "nat": "BEL",
         "p": "ST",
         "born": 2004,
         "ovr": 73,
         "pot": 80
        },
        {
         "first": "Zuriko",
         "last": "Davitashvile",
         "pos": "F",
         "nat": "GEO",
         "p": "AML",
         "born": 2001,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Gautier",
         "last": "Larsonneux",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1997,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Florian",
         "last": "Tardieux",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1992,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Irvin",
         "last": "Cardone",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Augustine",
         "last": "Boakyo",
         "pos": "F",
         "nat": "GHA",
         "p": "AMR",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Mickael",
         "last": "Nadey",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1999,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Dennis",
         "last": "Appia",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 1992,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Aimen",
         "last": "Mouefek",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Mahmoud",
         "last": "Jabar",
         "pos": "M",
         "nat": "ISR",
         "p": "MC",
         "born": 1999,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Maxime",
         "last": "Bernauar",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Joshua",
         "last": "Duffas",
         "pos": "F",
         "nat": "ENG",
         "p": "ST",
         "born": 2005,
         "ovr": 68,
         "pot": 75
        },
        {
         "first": "Ebenezer",
         "last": "Annen",
         "pos": "D",
         "nat": "GHA",
         "p": "DL",
         "born": 2002,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Chico",
         "last": "Lambo",
         "pos": "D",
         "nat": "POR",
         "p": "DC",
         "born": 2003,
         "ovr": 68,
         "pot": 72
        }
       ]
      },
      {
       "name": "Stade de Reins",
       "short": "Reins",
       "city": "Reims",
       "colors": [
        "#e2001a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Keito",
         "last": "Nakamure",
         "pos": "F",
         "nat": "JPN",
         "p": "AML",
         "born": 2000,
         "ovr": 73,
         "pot": 74
        },
        {
         "first": "Teddy",
         "last": "Teume",
         "pos": "M",
         "nat": "MLT",
         "p": "MC",
         "born": 1993,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Sergio",
         "last": "Akiemo",
         "pos": "D",
         "nat": "ESP",
         "p": "DL",
         "born": 1998,
         "ovr": 69,
         "pot": 69
        },
        {
         "first": "Joseph",
         "last": "Okumo",
         "pos": "D",
         "nat": "KEN",
         "p": "DC",
         "born": 1997,
         "ovr": 70,
         "pot": 70
        },
        {
         "first": "Hiroki",
         "last": "Sekino",
         "pos": "D",
         "nat": "JPN",
         "p": "DR",
         "born": 2002,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Ewen",
         "last": "Jaouan",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2005,
         "ovr": 67,
         "pot": 76
        },
        {
         "first": "Mory",
         "last": "Gbanne",
         "pos": "M",
         "nat": "MLI",
         "p": "DM",
         "born": 2000,
         "ovr": 68,
         "pot": 69
        },
        {
         "first": "Amine",
         "last": "Salame",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2000,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Patrick",
         "last": "Zaby",
         "pos": "M",
         "nat": "CIV",
         "p": "MC",
         "born": 2006,
         "ovr": 67,
         "pot": 76
        },
        {
         "first": "Yaya",
         "last": "Fofanu",
         "pos": "M",
         "nat": "MLI",
         "p": "MC",
         "born": 2004,
         "ovr": 67,
         "pot": 73
        },
        {
         "first": "Nicolas",
         "last": "Palloix",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1987,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Adama",
         "last": "Bojeng",
         "pos": "F",
         "nat": "GAM",
         "p": "ST",
         "born": 2004,
         "ovr": 66,
         "pot": 72
        },
        {
         "first": "Abdoul",
         "last": "Konie",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2005,
         "ovr": 68,
         "pot": 76
        },
        {
         "first": "Norman",
         "last": "Bassetta",
         "pos": "F",
         "nat": "BEL",
         "p": "ST",
         "born": 2004,
         "ovr": 67,
         "pot": 73
        }
       ]
      },
      {
       "name": "Montpelier HSC",
       "short": "Montpelier",
       "city": "Montpellier",
       "colors": [
        "#f58220",
        "#12285c"
       ],
       "players": [
        {
         "first": "Teji",
         "last": "Savaniar",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1991,
         "ovr": 71,
         "pot": 71
        },
        {
         "first": "Becir",
         "last": "Omeragich",
         "pos": "D",
         "nat": "SUI",
         "p": "DC",
         "born": 2002,
         "ovr": 69,
         "pot": 71
        },
        {
         "first": "Khalil",
         "last": "Fayed",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2004,
         "ovr": 67,
         "pot": 74
        },
        {
         "first": "Christopher",
         "last": "Julien",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Alexandre",
         "last": "Mendi",
         "pos": "F",
         "nat": "GNB",
         "p": "ST",
         "born": 1994,
         "ovr": 68,
         "pot": 68
        },
        {
         "first": "Theo",
         "last": "Sainte-Lucie",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 1998,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Nathanael",
         "last": "Mbuko",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2002,
         "ovr": 67,
         "pot": 69
        },
        {
         "first": "Lucas",
         "last": "Mincarello",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2004,
         "ovr": 66,
         "pot": 72
        }
       ]
      },
      {
       "name": "ES Troyas",
       "short": "Troyas",
       "city": "Troyes",
       "colors": [
        "#0a4c9a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Tawfik",
         "last": "Bentayab",
         "pos": "F",
         "nat": "MAR",
         "p": "ST",
         "born": 2002,
         "ovr": 68,
         "pot": 70
        },
        {
         "first": "Martin",
         "last": "Adelin",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2003,
         "ovr": 68,
         "pot": 73
        },
        {
         "first": "Mathys",
         "last": "Detourbay",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2007,
         "ovr": 67,
         "pot": 78
        },
        {
         "first": "Renaud",
         "last": "Ripard",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1993,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Adrien",
         "last": "Monfrey",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1990,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Ismael",
         "last": "Bourra",
         "pos": "D",
         "nat": "FRA",
         "p": "DL",
         "born": 2000,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Merwan",
         "last": "Ifnaui",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Antoine",
         "last": "Milla",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Hillel",
         "last": "Konato",
         "pos": "G",
         "nat": "BFA",
         "p": "GK",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Xavier",
         "last": "Chavaleren",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1991,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "EA Guingamb",
       "short": "Guingamb",
       "city": "Guingamp",
       "colors": [
        "#e2001a",
        "#000000"
       ],
       "players": [
        {
         "first": "Louis",
         "last": "Mafoute",
         "pos": "F",
         "nat": "CAF",
         "p": "ST",
         "born": 1994,
         "ovr": 67,
         "pot": 67
        },
        {
         "first": "Amine",
         "last": "Hemya",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 1998,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Dylan",
         "last": "Louiser",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Donatien",
         "last": "Gomiz",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Kalidou",
         "last": "Sidibey",
         "pos": "M",
         "nat": "MLI",
         "p": "DM",
         "born": 1999,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Enzo",
         "last": "Basilyo",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1994,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Jacques",
         "last": "Siwa",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        }
       ]
      },
      {
       "name": "USL Dunkerke",
       "short": "Dunkerke",
       "city": "Dunkerque",
       "colors": [
        "#1c3f94",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Enzo",
         "last": "Bardelli",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 2001,
         "ovr": 67,
         "pot": 68
        },
        {
         "first": "Gessime",
         "last": "Yassin",
         "pos": "F",
         "nat": "MAR",
         "p": "AMR",
         "born": 2005,
         "ovr": 68,
         "pot": 76
        },
        {
         "first": "Opa",
         "last": "Sangantie",
         "pos": "D",
         "nat": "SEN",
         "p": "DC",
         "born": 1991,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Vincent",
         "last": "Sassu",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1991,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "SC Bastio",
       "short": "Bastio",
       "city": "Bastia",
       "colors": [
        "#0055a4",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Johny",
         "last": "Placida",
         "pos": "G",
         "nat": "HAI",
         "p": "GK",
         "born": 1988,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Amine",
         "last": "Boutra",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 2000,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Anthony",
         "last": "Roncaglio",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Dominique",
         "last": "Guido",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1996,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Tom",
         "last": "Ducroc",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1999,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Christophe",
         "last": "Vincant",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1992,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Felix",
         "last": "Tomy",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2000,
         "ovr": 64,
         "pot": 65
        },
        {
         "first": "Florian",
         "last": "Bohnart",
         "pos": "D",
         "nat": "LUX",
         "p": "DL",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Amiems SC",
       "short": "Amiems",
       "city": "Amiens",
       "colors": [
        "#ffffff",
        "#000000"
       ],
       "players": [
        {
         "first": "Kylian",
         "last": "Kaibou",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Antoine",
         "last": "Leautay",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Victor",
         "last": "Lobri",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        }
       ]
      },
      {
       "name": "Pao FC",
       "short": "Pao FC",
       "city": "Pau",
       "colors": [
        "#ffd100",
        "#0a3a7a"
       ],
       "players": [
        {
         "first": "Steeve",
         "last": "Beusnart",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1992,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Kyliane",
         "last": "Dongh",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2004,
         "ovr": 65,
         "pot": 71
        },
        {
         "first": "Antonin",
         "last": "Bobichan",
         "pos": "F",
         "nat": "FRA",
         "p": "AMC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Jean",
         "last": "Ruis",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Clermond Foot",
       "short": "Clermond",
       "city": "Clermont-Ferrand",
       "colors": [
        "#c8102e",
        "#0a2a66"
       ],
       "players": [
        {
         "first": "Johan",
         "last": "Gastian",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1988,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Massamba",
         "last": "Ndiay",
         "pos": "G",
         "nat": "SEN",
         "p": "GK",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Maximiliano",
         "last": "Caufries",
         "pos": "D",
         "nat": "BEL",
         "p": "DC",
         "born": 1997,
         "ovr": 67,
         "pot": 67
        }
       ]
      },
      {
       "name": "Red Ster FC",
       "short": "Red Ster",
       "city": "Saint-Ouen",
       "colors": [
        "#00843d",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Damien",
         "last": "Durant",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Josue",
         "last": "Escartan",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 2003,
         "ovr": 65,
         "pot": 68
        },
        {
         "first": "Pepe",
         "last": "Bonnet",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 2003,
         "ovr": 64,
         "pot": 67
        },
        {
         "first": "Ryad",
         "last": "Hachen",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Grenobla Foot 38",
       "short": "Grenobla",
       "city": "Grenoble",
       "colors": [
        "#0a4c9a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Yadaly",
         "last": "Diabi",
         "pos": "F",
         "nat": "GUI",
         "p": "AML",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Jessy",
         "last": "Benay",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1995,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Theo",
         "last": "Vals",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1995,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "FC Annecie",
       "short": "Annecie",
       "city": "Annecy",
       "colors": [
        "#e2001a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Florian",
         "last": "Escalez",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Yohann",
         "last": "Demoncie",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1996,
         "ovr": 66,
         "pot": 66
        },
        {
         "first": "Vincent",
         "last": "Pajod",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1990,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Clement",
         "last": "Billemas",
         "pos": "F",
         "nat": "FRA",
         "p": "AML",
         "born": 1997,
         "ovr": 65,
         "pot": 65
        }
       ]
      },
      {
       "name": "Stade Lavel",
       "short": "Lavel",
       "city": "Laval",
       "colors": [
        "#f58220",
        "#000000"
       ],
       "players": [
        {
         "first": "Mamadou",
         "last": "Samasse",
         "pos": "G",
         "nat": "MLI",
         "p": "GK",
         "born": 1990,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Malik",
         "last": "Tchokounty",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 1988,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Thibaut",
         "last": "Vargaz",
         "pos": "D",
         "nat": "FRA",
         "p": "DR",
         "born": 2000,
         "ovr": 66,
         "pot": 67
        },
        {
         "first": "Sam",
         "last": "Sanne",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Yohan",
         "last": "Tavaris",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1988,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "Rodes AF",
       "short": "Rodes",
       "city": "Rodez",
       "colors": [
        "#e2001a",
        "#ffd100"
       ],
       "players": [
        {
         "first": "Giovanni",
         "last": "Haak",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2000,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Tairyk",
         "last": "Arcont",
         "pos": "F",
         "nat": "FRA",
         "p": "ST",
         "born": 2003,
         "ovr": 67,
         "pot": 73
        },
        {
         "first": "Ibrahima",
         "last": "Baldie",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2003,
         "ovr": 66,
         "pot": 69
        },
        {
         "first": "Wilitty",
         "last": "Younousse",
         "pos": "M",
         "nat": "FRA",
         "p": "DM",
         "born": 2001,
         "ovr": 66,
         "pot": 67
        }
       ]
      },
      {
       "name": "Le Manz FC",
       "short": "Le Manz",
       "city": "Le Mans",
       "colors": [
        "#e2001a",
        "#ffd100"
       ],
       "players": [
        {
         "first": "Dame",
         "last": "Gueyo",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 1995,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Nicolas",
         "last": "Kocyk",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1998,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Edwin",
         "last": "Quarshi",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 1998,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "AS Nancie",
       "short": "Nancie",
       "city": "Nancy",
       "colors": [
        "#e2001a",
        "#ffffff"
       ],
       "players": [
        {
         "first": "Cheikh",
         "last": "Tourie",
         "pos": "F",
         "nat": "SEN",
         "p": "ST",
         "born": 2001,
         "ovr": 65,
         "pot": 66
        },
        {
         "first": "Martin",
         "last": "Sourzak",
         "pos": "G",
         "nat": "FRA",
         "p": "GK",
         "born": 1992,
         "ovr": 64,
         "pot": 64
        },
        {
         "first": "Teddy",
         "last": "Bouriau",
         "pos": "M",
         "nat": "FRA",
         "p": "MC",
         "born": 2001,
         "ovr": 64,
         "pot": 65
        },
        {
         "first": "Nicolas",
         "last": "Saint-Ruff",
         "pos": "D",
         "nat": "FRA",
         "p": "DC",
         "born": 1992,
         "ovr": 65,
         "pot": 65
        },
        {
         "first": "Walid",
         "last": "Bouabdelli",
         "pos": "F",
         "nat": "FRA",
         "p": "AMR",
         "born": 1999,
         "ovr": 64,
         "pot": 64
        }
       ]
      },
      {
       "name": "US Boulonge",
       "short": "Boulonge",
       "city": "Boulogne-sur-Mer",
       "colors": [
        "#e2001a",
        "#000000"
       ],
       "players": []
      }
     ]
    }
   ],
   "wealth": 1.1,
   "foreignLimit": 0
  },
  {
   "code": "BRA",
   "name": "Brezilya",
   "firstNames": [
    "João",
    "Pedro",
    "Lucas",
    "Gabriel",
    "Matheus",
    "Rafael",
    "Gustavo",
    "Felipe",
    "Bruno",
    "Thiago",
    "Leonardo",
    "Rodrigo",
    "Vinícius",
    "Diego",
    "Carlos",
    "Eduardo",
    "André",
    "Marcelo",
    "Fernando",
    "Ricardo",
    "Daniel",
    "Caio",
    "Igor",
    "Renan",
    "Guilherme",
    "Henrique",
    "Fábio",
    "Leandro",
    "Alex",
    "Márcio",
    "Paulo",
    "Luiz",
    "Antônio",
    "José",
    "Marcos",
    "Júlio",
    "Davi",
    "Samuel",
    "Wesley",
    "Douglas",
    "Everton",
    "Willian"
   ],
   "lastNames": [
    "Silva",
    "Santos",
    "Oliveira",
    "Souza",
    "Rodrigues",
    "Ferreira",
    "Alves",
    "Pereira",
    "Lima",
    "Gomes",
    "Costa",
    "Ribeiro",
    "Martins",
    "Carvalho",
    "Almeida",
    "Lopes",
    "Soares",
    "Fernandes",
    "Vieira",
    "Barbosa",
    "Rocha",
    "Dias",
    "Nascimento",
    "Andrade",
    "Moreira",
    "Nunes",
    "Marques",
    "Machado",
    "Mendes",
    "Freitas",
    "Cardoso",
    "Ramos",
    "Gonçalves",
    "Santana",
    "Teixeira",
    "Araújo",
    "Pinto",
    "Correia",
    "Moura",
    "Cavalcanti",
    "Batista",
    "Campos",
    "Monteiro",
    "Melo",
    "Barros",
    "Borges",
    "Castro",
    "Cunha",
    "Duarte",
    "Farias",
    "Fonseca",
    "Guimarães",
    "Miranda",
    "Moraes",
    "Neves",
    "Pires",
    "Reis",
    "Rezende",
    "Sales",
    "Tavares",
    "Xavier",
    "Azevedo"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ffdf00",
     "#009c3b"
    ],
    [
     "#002776",
     "#ffffff"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "ARG",
   "name": "Arjantin",
   "firstNames": [
    "Juan",
    "Santiago",
    "Mateo",
    "Nicolás",
    "Lautaro",
    "Joaquín",
    "Facundo",
    "Agustín",
    "Tomás",
    "Franco",
    "Martín",
    "Lucas",
    "Matías",
    "Federico",
    "Gonzalo",
    "Ezequiel",
    "Leandro",
    "Maximiliano",
    "Sebastián",
    "Diego",
    "Emiliano",
    "Ignacio",
    "Julián",
    "Cristian",
    "Pablo",
    "Rodrigo",
    "Ramiro",
    "Bruno",
    "Thiago",
    "Valentín",
    "Marcos",
    "Alejandro",
    "Germán",
    "Hernán",
    "Mariano",
    "Esteban",
    "Gabriel",
    "Luciano",
    "Nahuel",
    "Iván",
    "Enzo",
    "Gastón"
   ],
   "lastNames": [
    "González",
    "Rodríguez",
    "Gómez",
    "Fernández",
    "López",
    "Díaz",
    "Martínez",
    "Pérez",
    "García",
    "Sánchez",
    "Romero",
    "Sosa",
    "Torres",
    "Álvarez",
    "Ruiz",
    "Ramírez",
    "Flores",
    "Benítez",
    "Acosta",
    "Medina",
    "Herrera",
    "Suárez",
    "Aguirre",
    "Giménez",
    "Gutiérrez",
    "Pereyra",
    "Rojas",
    "Molina",
    "Castro",
    "Ortiz",
    "Silva",
    "Núñez",
    "Luna",
    "Juárez",
    "Cabrera",
    "Ríos",
    "Morales",
    "Godoy",
    "Moreno",
    "Ferreyra",
    "Domínguez",
    "Carrizo",
    "Peralta",
    "Castillo",
    "Ledesma",
    "Quiroga",
    "Vega",
    "Vera",
    "Muñoz",
    "Ojeda",
    "Ponce",
    "Villalba",
    "Cardozo",
    "Navarro",
    "Coronel",
    "Vázquez",
    "Ramos",
    "Vargas",
    "Cáceres",
    "Arias",
    "Figueroa",
    "Córdoba"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#75aadb",
     "#ffffff"
    ],
    [
     "#1c2c5b",
     "#f6b40e"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "NED",
   "name": "Hollanda",
   "firstNames": [
    "Jan",
    "Daan",
    "Sem",
    "Lucas",
    "Levi",
    "Finn",
    "Luuk",
    "Milan",
    "Bram",
    "Thijs",
    "Jesse",
    "Tim",
    "Ruben",
    "Lars",
    "Stijn",
    "Sven",
    "Niels",
    "Joris",
    "Wouter",
    "Pieter",
    "Bas",
    "Koen",
    "Rick",
    "Jeroen",
    "Mark",
    "Dennis",
    "Tom",
    "Thomas",
    "Maarten",
    "Gijs",
    "Floris",
    "Sander",
    "Jasper",
    "Hugo",
    "Teun",
    "Noah",
    "Mees",
    "Kees",
    "Willem",
    "Jelle",
    "Stefan",
    "Robin"
   ],
   "lastNames": [
    "de Jong",
    "Jansen",
    "de Vries",
    "van den Berg",
    "van Dijk",
    "Bakker",
    "Janssen",
    "Visser",
    "Smit",
    "Meijer",
    "de Boer",
    "Mulder",
    "de Groot",
    "Bos",
    "Vos",
    "Peters",
    "Hendriks",
    "van Leeuwen",
    "Dekker",
    "Brouwer",
    "de Wit",
    "Dijkstra",
    "Smits",
    "de Graaf",
    "van der Meer",
    "van der Linden",
    "Kok",
    "Jacobs",
    "de Haan",
    "Vermeulen",
    "van den Heuvel",
    "van der Veen",
    "van den Broek",
    "de Bruijn",
    "van der Heijden",
    "Schouten",
    "van Beek",
    "Willems",
    "van Vliet",
    "Hoekstra",
    "Maas",
    "Verhoeven",
    "Koster",
    "van Dam",
    "Prins",
    "Blom",
    "Huisman",
    "Peeters",
    "Kuipers",
    "van Veen",
    "Post",
    "Kuiper",
    "Veenstra",
    "Kramer",
    "van den Brink",
    "Scholten",
    "van Wijk",
    "Postma",
    "Martens",
    "Vink",
    "de Ruiter",
    "Timmermans"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#f36c21",
     "#ffffff"
    ],
    [
     "#21468b",
     "#f36c21"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "POR",
   "name": "Portekiz",
   "firstNames": [
    "João",
    "Francisco",
    "Afonso",
    "Duarte",
    "Tomás",
    "Martim",
    "Rodrigo",
    "Santiago",
    "Miguel",
    "Gonçalo",
    "Tiago",
    "Diogo",
    "Pedro",
    "Rui",
    "Nuno",
    "Bruno",
    "Ricardo",
    "André",
    "Hugo",
    "Luís",
    "Paulo",
    "Carlos",
    "Manuel",
    "António",
    "José",
    "Rafael",
    "Bernardo",
    "Vasco",
    "Filipe",
    "Sérgio",
    "Fábio",
    "Nélson",
    "Hélder",
    "Vítor",
    "Daniel",
    "Renato",
    "Salvador",
    "Gustavo",
    "Xavier",
    "Simão",
    "Joaquim",
    "Domingos"
   ],
   "lastNames": [
    "Silva",
    "Santos",
    "Ferreira",
    "Pereira",
    "Oliveira",
    "Costa",
    "Rodrigues",
    "Martins",
    "Jesus",
    "Sousa",
    "Fernandes",
    "Gonçalves",
    "Gomes",
    "Lopes",
    "Marques",
    "Alves",
    "Almeida",
    "Ribeiro",
    "Pinto",
    "Carvalho",
    "Teixeira",
    "Moreira",
    "Correia",
    "Mendes",
    "Nunes",
    "Soares",
    "Vieira",
    "Monteiro",
    "Cardoso",
    "Rocha",
    "Raposo",
    "Neves",
    "Coelho",
    "Cruz",
    "Cunha",
    "Pires",
    "Ramos",
    "Reis",
    "Simões",
    "Antunes",
    "Matos",
    "Fonseca",
    "Machado",
    "Araújo",
    "Barbosa",
    "Tavares",
    "Lourenço",
    "Castro",
    "Figueiredo",
    "Azevedo",
    "Freitas",
    "Magalhães",
    "Henriques",
    "Lima",
    "Guerreiro",
    "Batista",
    "Pinheiro",
    "Faria",
    "Miranda",
    "Barros",
    "Morais",
    "Nogueira"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#da291c",
     "#046a38"
    ],
    [
     "#046a38",
     "#ffe900"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "SEN",
   "name": "Senegal",
   "firstNames": [
    "Mamadou",
    "Ibrahima",
    "Moussa",
    "Cheikh",
    "Abdoulaye",
    "Ousmane",
    "Aliou",
    "Pape",
    "Modou",
    "Babacar",
    "Amadou",
    "Serigne",
    "Assane",
    "Lamine",
    "Idrissa",
    "Ismaïla",
    "Khadim",
    "Malick",
    "Mbaye",
    "Omar",
    "Saliou",
    "Souleymane",
    "Youssou",
    "Boubacar",
    "Demba",
    "El Hadji",
    "Fallou",
    "Habib",
    "Massamba",
    "Landing",
    "Mame",
    "Moustapha",
    "Ndiaga",
    "Pathé",
    "Sadio",
    "Samba",
    "Seydou",
    "Tidiane",
    "Alassane",
    "Bamba",
    "Daouda",
    "Abdou"
   ],
   "lastNames": [
    "Ndiaye",
    "Diop",
    "Fall",
    "Sow",
    "Ba",
    "Diallo",
    "Faye",
    "Gueye",
    "Sarr",
    "Sy",
    "Cissé",
    "Diouf",
    "Mbaye",
    "Ndour",
    "Thiam",
    "Seck",
    "Kane",
    "Diagne",
    "Mbengue",
    "Niang",
    "Sène",
    "Touré",
    "Wade",
    "Samb",
    "Dieng",
    "Ndao",
    "Camara",
    "Badji",
    "Diatta",
    "Mendy",
    "Gomis",
    "Sané",
    "Coly",
    "Diédhiou",
    "Sagna",
    "Mané",
    "Ka",
    "Lô",
    "Ly",
    "Mbodj",
    "Niasse",
    "Sall",
    "Tall",
    "Dia",
    "Dramé",
    "Cissokho",
    "Konaté",
    "Diakhaté",
    "Diarra",
    "Baldé",
    "Bodian",
    "Sonko",
    "Tamba",
    "Thiaw",
    "Kébé",
    "Mboup",
    "Ndoye",
    "Ngom",
    "Sylla",
    "Thioune",
    "Diaw",
    "Kandji",
    "Lopy",
    "Dione",
    "Sidibé"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#00853f",
     "#fdef42"
    ],
    [
     "#ffffff",
     "#00853f"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "BEL",
   "name": "Belçika",
   "firstNames": [
    "Lucas",
    "Louis",
    "Arthur",
    "Noah",
    "Liam",
    "Adam",
    "Jules",
    "Victor",
    "Thomas",
    "Maxime",
    "Nathan",
    "Hugo",
    "Simon",
    "Julien",
    "Kevin",
    "Thibaut",
    "Romain",
    "Olivier",
    "Nicolas",
    "Jan",
    "Pieter",
    "Wout",
    "Lars",
    "Jens",
    "Dries",
    "Bram",
    "Stijn",
    "Tom",
    "Koen",
    "Bart",
    "Jeroen",
    "Mathias",
    "Matthias",
    "Robbe",
    "Senne",
    "Arne",
    "Yannick",
    "Dylan",
    "Cédric",
    "Laurent",
    "Benoît",
    "Axel"
   ],
   "lastNames": [
    "Peeters",
    "Janssens",
    "Maes",
    "Jacobs",
    "Mertens",
    "Willems",
    "Claes",
    "Goossens",
    "Wouters",
    "De Smet",
    "Dubois",
    "Lambert",
    "Martin",
    "Dupont",
    "Simon",
    "Claeys",
    "Hermans",
    "Pauwels",
    "Aerts",
    "Michiels",
    "De Clercq",
    "Desmet",
    "Smets",
    "Hendrickx",
    "Leclercq",
    "Stevens",
    "De Backer",
    "Vermeulen",
    "Van den Broeck",
    "Lemmens",
    "Dumont",
    "Leroy",
    "Janssen",
    "Segers",
    "De Cock",
    "Van Damme",
    "Verhoeven",
    "Renard",
    "François",
    "Laurent",
    "Denis",
    "Lejeune",
    "Coppens",
    "Cools",
    "Thys",
    "Baert",
    "Bogaert",
    "De Wilde",
    "Verstraete",
    "Vandenberghe",
    "Declercq",
    "Lenaerts",
    "Vermeiren",
    "Wauters",
    "Martens",
    "De Pauw",
    "Gérard",
    "Petit",
    "Noël",
    "Charlier",
    "Verbeke",
    "Van Hoof"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#e30613",
     "#000000"
    ],
    [
     "#fdda24",
     "#000000"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "DEN",
   "name": "Danimarka",
   "firstNames": [
    "William",
    "Noah",
    "Oscar",
    "Lucas",
    "Emil",
    "Oliver",
    "Magnus",
    "Frederik",
    "Mikkel",
    "Mathias",
    "Rasmus",
    "Christian",
    "Andreas",
    "Jonas",
    "Simon",
    "Kasper",
    "Jesper",
    "Lasse",
    "Nikolaj",
    "Søren",
    "Anders",
    "Jens",
    "Peter",
    "Lars",
    "Morten",
    "Thomas",
    "Martin",
    "Henrik",
    "Jakob",
    "Daniel",
    "Tobias",
    "Viktor",
    "Malthe",
    "Asger",
    "Mads",
    "Niklas",
    "Sebastian",
    "Victor",
    "Joakim",
    "Philip",
    "Marcus",
    "Carl"
   ],
   "lastNames": [
    "Nielsen",
    "Jensen",
    "Hansen",
    "Andersen",
    "Pedersen",
    "Christensen",
    "Larsen",
    "Sørensen",
    "Rasmussen",
    "Jørgensen",
    "Petersen",
    "Madsen",
    "Kristensen",
    "Olsen",
    "Thomsen",
    "Christiansen",
    "Poulsen",
    "Johansen",
    "Møller",
    "Mortensen",
    "Knudsen",
    "Jakobsen",
    "Jacobsen",
    "Mikkelsen",
    "Olesen",
    "Frederiksen",
    "Laursen",
    "Henriksen",
    "Lund",
    "Holm",
    "Schmidt",
    "Eriksen",
    "Kristiansen",
    "Simonsen",
    "Clausen",
    "Svendsen",
    "Andreasen",
    "Iversen",
    "Østergaard",
    "Jeppesen",
    "Vestergaard",
    "Nissen",
    "Lauridsen",
    "Kjær",
    "Jespersen",
    "Mogensen",
    "Nørgaard",
    "Jepsen",
    "Frandsen",
    "Søndergaard",
    "Jessen",
    "Carlsen",
    "Dahl",
    "Christoffersen",
    "Skov",
    "Bertelsen",
    "Bruun",
    "Lassen",
    "Bach",
    "Gregersen",
    "Friis",
    "Johnsen"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#c8102e",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#c8102e"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "CRO",
   "name": "Hırvatistan",
   "firstNames": [
    "Luka",
    "Ivan",
    "Marko",
    "Josip",
    "Ante",
    "Mateo",
    "Filip",
    "Petar",
    "Duje",
    "Nikola",
    "Tomislav",
    "Mario",
    "Dario",
    "Domagoj",
    "Kristijan",
    "Marin",
    "Borna",
    "Lovro",
    "Karlo",
    "Stipe",
    "Mislav",
    "Hrvoje",
    "Zvonimir",
    "Dominik",
    "Bruno",
    "Toni",
    "Šime",
    "Vedran",
    "Goran",
    "Robert",
    "Dejan",
    "Mate",
    "Antonio",
    "Fran",
    "Roko",
    "Jakov",
    "Leon",
    "David",
    "Martin",
    "Niko",
    "Tin",
    "Juraj"
   ],
   "lastNames": [
    "Horvat",
    "Kovačević",
    "Babić",
    "Marić",
    "Jurić",
    "Novak",
    "Kovačić",
    "Knežević",
    "Vuković",
    "Marković",
    "Petrović",
    "Matić",
    "Tomić",
    "Pavlović",
    "Kovač",
    "Božić",
    "Blažević",
    "Grgić",
    "Pavić",
    "Radić",
    "Perić",
    "Filipović",
    "Šarić",
    "Lovrić",
    "Vidović",
    "Perković",
    "Popović",
    "Bošnjak",
    "Jukić",
    "Barišić",
    "Bašić",
    "Klarić",
    "Živković",
    "Jakovljević",
    "Galić",
    "Ivanković",
    "Lončar",
    "Martinović",
    "Miletić",
    "Rukavina",
    "Stanić",
    "Šimić",
    "Tadić",
    "Ćosić",
    "Dujmović",
    "Herceg",
    "Ivančić",
    "Jelić",
    "Katić",
    "Lukić",
    "Mandić",
    "Matijević",
    "Mikulić",
    "Nikolić",
    "Posavec",
    "Rašić",
    "Sertić",
    "Šimunović",
    "Topić",
    "Vukelić",
    "Zorić",
    "Brkić"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ff0000",
     "#ffffff"
    ],
    [
     "#171796",
     "#ff0000"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "MAR",
   "name": "Fas",
   "firstNames": [
    "Mohamed",
    "Ahmed",
    "Youssef",
    "Achraf",
    "Hamza",
    "Ayoub",
    "Yassine",
    "Mehdi",
    "Amine",
    "Omar",
    "Anas",
    "Bilal",
    "Zakaria",
    "Soufiane",
    "Ismail",
    "Karim",
    "Rachid",
    "Khalid",
    "Said",
    "Hicham",
    "Nabil",
    "Younes",
    "Adil",
    "Abdelilah",
    "Mustapha",
    "Hassan",
    "Driss",
    "Jawad",
    "Walid",
    "Reda",
    "Marouane",
    "Oussama",
    "Ilyas",
    "Tarik",
    "Imad",
    "Aziz",
    "Badr",
    "Noureddine",
    "Abderrazak",
    "Munir",
    "Selim",
    "Sofyan"
   ],
   "lastNames": [
    "El Amrani",
    "Benali",
    "Alaoui",
    "Idrissi",
    "Tazi",
    "Bennani",
    "El Fassi",
    "Berrada",
    "Chraibi",
    "Lahlou",
    "Benjelloun",
    "El Idrissi",
    "Ouazzani",
    "Belhaj",
    "Naciri",
    "Bouzidi",
    "El Khattabi",
    "Amrani",
    "Saidi",
    "Ziani",
    "Hamdaoui",
    "El Mansouri",
    "Bakkali",
    "Raji",
    "Cherkaoui",
    "Filali",
    "Kabbaj",
    "Sefrioui",
    "Skalli",
    "Zniber",
    "Ait Lahcen",
    "Ouali",
    "El Yousfi",
    "Boutaleb",
    "Daoudi",
    "Haddad",
    "Jabri",
    "Kettani",
    "Lamrani",
    "Mernissi",
    "Nejjar",
    "Rami",
    "Slaoui",
    "Tahiri",
    "Zerouali",
    "El Ouardi",
    "Bouhaddi",
    "Chafik",
    "Dahbi",
    "El Harrak",
    "Fikri",
    "Ghazali",
    "Hilali",
    "Jaidi",
    "Karimi",
    "Lazrak",
    "Mouline",
    "Qasmi",
    "Rahmouni",
    "Sabri",
    "Toumi",
    "Belkadi"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#c1272d",
     "#006233"
    ],
    [
     "#006233",
     "#ffffff"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "SUI",
   "name": "İsviçre",
   "firstNames": [
    "Noah",
    "Liam",
    "Luca",
    "Leon",
    "Elias",
    "Nico",
    "Jan",
    "David",
    "Simon",
    "Fabian",
    "Michael",
    "Daniel",
    "Marco",
    "Reto",
    "Urs",
    "Beat",
    "Stefan",
    "Thomas",
    "Patrick",
    "Pascal",
    "Roger",
    "Remo",
    "Silvan",
    "Cédric",
    "Yann",
    "Loïc",
    "Kevin",
    "Dominik",
    "Jonas",
    "Lukas",
    "Manuel",
    "Samuel",
    "Matteo",
    "Gian",
    "Flurin",
    "Livio",
    "Nils",
    "Tim",
    "Julian",
    "Raphael",
    "Sandro",
    "Andrin"
   ],
   "lastNames": [
    "Müller",
    "Meier",
    "Schmid",
    "Keller",
    "Weber",
    "Huber",
    "Schneider",
    "Meyer",
    "Steiner",
    "Fischer",
    "Gerber",
    "Brunner",
    "Baumann",
    "Frei",
    "Zimmermann",
    "Moser",
    "Widmer",
    "Wyss",
    "Graf",
    "Roth",
    "Kaufmann",
    "Bühler",
    "Suter",
    "Hofer",
    "Lüthi",
    "Bachmann",
    "Studer",
    "Koch",
    "Kunz",
    "Marti",
    "Zürcher",
    "Arnold",
    "Aebi",
    "Favre",
    "Rochat",
    "Bianchi",
    "Bernasconi",
    "Ammann",
    "Egli",
    "Hess",
    "Kohler",
    "Lehmann",
    "Maurer",
    "Pfister",
    "Schwab",
    "Stalder",
    "Vogel",
    "Wenger",
    "Zbinden",
    "Burri",
    "Christen",
    "Flückiger",
    "Gasser",
    "Hofmann",
    "Imhof",
    "Jost",
    "Küng",
    "Leuenberger",
    "Näf",
    "Oberholzer",
    "Rüegg",
    "Sutter"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#da291c",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#da291c"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "CIV",
   "name": "Fildişi Sahili",
   "firstNames": [
    "Kouadio",
    "Kouassi",
    "Koffi",
    "Yao",
    "Konan",
    "Kouamé",
    "N'Guessan",
    "Aka",
    "Serge",
    "Didier",
    "Ibrahim",
    "Seydou",
    "Moussa",
    "Adama",
    "Souleymane",
    "Lacina",
    "Drissa",
    "Bakary",
    "Mamadou",
    "Siaka",
    "Abdoulaye",
    "Ismaël",
    "Franck",
    "Wilfried",
    "Jean-Michel",
    "Arouna",
    "Salomon",
    "Emmanuel",
    "Gervais",
    "Christian",
    "Hervé",
    "Cheick",
    "Max",
    "Simon",
    "Jérémie",
    "Ghislain",
    "Eric",
    "Oumar",
    "Karim",
    "Sékou",
    "Yaya",
    "Odilon"
   ],
   "lastNames": [
    "Kouassi",
    "Koné",
    "Traoré",
    "Kouamé",
    "Ouattara",
    "Coulibaly",
    "Konan",
    "Yao",
    "Koffi",
    "N'Guessan",
    "Bamba",
    "Touré",
    "Diomandé",
    "Kouadio",
    "Diabaté",
    "Fofana",
    "Soro",
    "Sangaré",
    "Doumbia",
    "Cissé",
    "Bakayoko",
    "Dosso",
    "Gnagne",
    "Aka",
    "Assi",
    "Ehui",
    "Yapi",
    "Yapo",
    "Zadi",
    "Zoro",
    "Akpa",
    "Amani",
    "Assalé",
    "Boka",
    "Brou",
    "Dago",
    "Djédjé",
    "Ettien",
    "Gohou",
    "Kacou",
    "Kipré",
    "Kodjo",
    "Kouakou",
    "Lago",
    "Loukou",
    "Méité",
    "N'Dri",
    "Oulaï",
    "Séri",
    "Silué",
    "Tanoh",
    "Tiéné",
    "Zézé",
    "Bohui",
    "Gnahoré",
    "Kalou",
    "Gbohouo",
    "Sylla",
    "Kéita",
    "Dao",
    "Angoua",
    "Tiehi",
    "Ahoussou",
    "Beugré"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ff8200",
     "#009a44"
    ],
    [
     "#ffffff",
     "#ff8200"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "SWE",
   "name": "İsveç",
   "firstNames": [
    "William",
    "Lucas",
    "Liam",
    "Oscar",
    "Elias",
    "Hugo",
    "Oliver",
    "Axel",
    "Erik",
    "Karl",
    "Lars",
    "Anders",
    "Johan",
    "Per",
    "Nils",
    "Mikael",
    "Jonas",
    "Fredrik",
    "Daniel",
    "Andreas",
    "Marcus",
    "Mattias",
    "Henrik",
    "Gustav",
    "Emil",
    "Viktor",
    "Filip",
    "Isak",
    "Anton",
    "Simon",
    "Sebastian",
    "Rasmus",
    "Ludvig",
    "Albin",
    "Jesper",
    "Pontus",
    "Magnus",
    "Niklas",
    "Robin",
    "Joakim",
    "Kristoffer",
    "Linus"
   ],
   "lastNames": [
    "Andersson",
    "Johansson",
    "Karlsson",
    "Nilsson",
    "Eriksson",
    "Larsson",
    "Olsson",
    "Persson",
    "Svensson",
    "Gustafsson",
    "Pettersson",
    "Jonsson",
    "Jansson",
    "Hansson",
    "Bengtsson",
    "Jönsson",
    "Lindberg",
    "Jakobsson",
    "Magnusson",
    "Olofsson",
    "Lindström",
    "Lindqvist",
    "Lindgren",
    "Axelsson",
    "Berg",
    "Bergström",
    "Lundberg",
    "Lind",
    "Lundgren",
    "Lundqvist",
    "Mattsson",
    "Berglund",
    "Fredriksson",
    "Sandberg",
    "Henriksson",
    "Forsberg",
    "Sjöberg",
    "Wallin",
    "Engström",
    "Eklund",
    "Danielsson",
    "Lundin",
    "Håkansson",
    "Björk",
    "Bergman",
    "Gunnarsson",
    "Holm",
    "Wikström",
    "Samuelsson",
    "Isaksson",
    "Fransson",
    "Bergqvist",
    "Nyström",
    "Holmberg",
    "Arvidsson",
    "Löfgren",
    "Söderberg",
    "Nyberg",
    "Blomqvist",
    "Claesson",
    "Nordström",
    "Mårtensson"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#fecc02",
     "#006aa7"
    ],
    [
     "#006aa7",
     "#fecc02"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "NGA",
   "name": "Nijerya",
   "firstNames": [
    "Chinedu",
    "Emeka",
    "Chukwuma",
    "Ikechukwu",
    "Obinna",
    "Uche",
    "Nnamdi",
    "Kelechi",
    "Ifeanyi",
    "Chidi",
    "Oluwaseun",
    "Olumide",
    "Babatunde",
    "Adebayo",
    "Ayodele",
    "Femi",
    "Kayode",
    "Tunde",
    "Segun",
    "Wale",
    "Musa",
    "Ibrahim",
    "Abubakar",
    "Sani",
    "Aminu",
    "Usman",
    "Yakubu",
    "Garba",
    "Ahmed",
    "Kabiru",
    "Victor",
    "Samuel",
    "Emmanuel",
    "Daniel",
    "Moses",
    "Joseph",
    "Sunday",
    "Godwin",
    "Kenneth",
    "Peter",
    "Taiwo",
    "Kehinde"
   ],
   "lastNames": [
    "Okafor",
    "Okonkwo",
    "Eze",
    "Nwosu",
    "Okeke",
    "Obi",
    "Nwankwo",
    "Chukwu",
    "Onyeka",
    "Uzor",
    "Adeyemi",
    "Adebayo",
    "Ogunleye",
    "Oladipo",
    "Afolabi",
    "Balogun",
    "Adewale",
    "Ogunbiyi",
    "Akinola",
    "Olawale",
    "Bello",
    "Musa",
    "Abubakar",
    "Ibrahim",
    "Sani",
    "Lawal",
    "Yusuf",
    "Aliyu",
    "Mohammed",
    "Suleiman",
    "Okoro",
    "Nwachukwu",
    "Emenike",
    "Igwe",
    "Onuoha",
    "Anyanwu",
    "Ezeh",
    "Ikpeba",
    "Udoh",
    "Etim",
    "Effiong",
    "Okon",
    "Bassey",
    "Ekpo",
    "Idowu",
    "Ajayi",
    "Oyelaran",
    "Adeleke",
    "Babatunde",
    "Fashola",
    "Ogundipe",
    "Salami",
    "Owolabi",
    "Odion",
    "Osagie",
    "Omoregie",
    "Aigbogun",
    "Ehizibue",
    "Danjuma",
    "Garba",
    "Shehu",
    "Umar"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#008751",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#008751"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "USA",
   "name": "ABD",
   "firstNames": [
    "James",
    "John",
    "Michael",
    "William",
    "David",
    "Christopher",
    "Matthew",
    "Joshua",
    "Andrew",
    "Daniel",
    "Tyler",
    "Brandon",
    "Ryan",
    "Justin",
    "Kevin",
    "Jason",
    "Brian",
    "Eric",
    "Kyle",
    "Zachary",
    "Ethan",
    "Jacob",
    "Noah",
    "Mason",
    "Logan",
    "Aiden",
    "Caleb",
    "Dylan",
    "Jordan",
    "Austin",
    "Cody",
    "Chase",
    "Hunter",
    "Cameron",
    "Connor",
    "Trevor",
    "Blake",
    "Tanner",
    "Weston",
    "Timothy",
    "Sean",
    "Nathan"
   ],
   "lastNames": [
    "Smith",
    "Johnson",
    "Williams",
    "Brown",
    "Jones",
    "Miller",
    "Davis",
    "Wilson",
    "Anderson",
    "Thomas",
    "Taylor",
    "Moore",
    "Jackson",
    "Martin",
    "Lee",
    "Thompson",
    "White",
    "Harris",
    "Clark",
    "Lewis",
    "Robinson",
    "Walker",
    "Young",
    "Allen",
    "King",
    "Wright",
    "Scott",
    "Hill",
    "Green",
    "Adams",
    "Nelson",
    "Baker",
    "Hall",
    "Campbell",
    "Mitchell",
    "Carter",
    "Roberts",
    "Phillips",
    "Evans",
    "Turner",
    "Parker",
    "Collins",
    "Edwards",
    "Stewart",
    "Morris",
    "Murphy",
    "Cook",
    "Rogers",
    "Morgan",
    "Cooper",
    "Peterson",
    "Bailey",
    "Reed",
    "Kelly",
    "Howard",
    "Ward",
    "Cox",
    "Richardson",
    "Wood",
    "Watson",
    "Brooks",
    "Bennett"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ffffff",
     "#002868"
    ],
    [
     "#002868",
     "#bf0a30"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "GHA",
   "name": "Gana",
   "firstNames": [
    "Kwame",
    "Kofi",
    "Kwesi",
    "Kwabena",
    "Kwaku",
    "Yaw",
    "Kojo",
    "Kweku",
    "Akwasi",
    "Ebo",
    "Fiifi",
    "Nana",
    "Nii",
    "Emmanuel",
    "Samuel",
    "Daniel",
    "Isaac",
    "Joseph",
    "Richard",
    "Stephen",
    "Abdul",
    "Mohammed",
    "Ibrahim",
    "Mubarak",
    "Baba",
    "Abu",
    "Sulley",
    "Majeed",
    "Fatawu",
    "Rashid",
    "Jordan",
    "Thomas",
    "Jonathan",
    "Christian",
    "Benjamin",
    "Ernest",
    "Frank",
    "Gideon",
    "Felix",
    "Prince",
    "Edwin",
    "Bernard"
   ],
   "lastNames": [
    "Mensah",
    "Owusu",
    "Boateng",
    "Asante",
    "Osei",
    "Appiah",
    "Agyemang",
    "Addo",
    "Amoah",
    "Ansah",
    "Asamoah",
    "Opoku",
    "Gyamfi",
    "Acheampong",
    "Adjei",
    "Darko",
    "Frimpong",
    "Ofori",
    "Sarpong",
    "Yeboah",
    "Amponsah",
    "Antwi",
    "Badu",
    "Bonsu",
    "Danso",
    "Donkor",
    "Kyei",
    "Nkansah",
    "Oppong",
    "Quaye",
    "Tetteh",
    "Lartey",
    "Lamptey",
    "Nartey",
    "Quartey",
    "Annan",
    "Aidoo",
    "Arthur",
    "Essien",
    "Quansah",
    "Abubakar",
    "Alhassan",
    "Iddrisu",
    "Issah",
    "Mahama",
    "Sulemana",
    "Wakaso",
    "Yakubu",
    "Agbeko",
    "Amegashie",
    "Dogbe",
    "Kpodo",
    "Nyarko",
    "Obeng",
    "Amankwah",
    "Afriyie",
    "Baah",
    "Boakye",
    "Duah",
    "Fosu",
    "Konadu",
    "Manu"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ffffff",
     "#ce1126"
    ],
    [
     "#fcd116",
     "#006b3f"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "NOR",
   "name": "Norveç",
   "firstNames": [
    "Jakob",
    "Emil",
    "Noah",
    "Oliver",
    "Filip",
    "William",
    "Lucas",
    "Liam",
    "Henrik",
    "Oskar",
    "Magnus",
    "Mathias",
    "Kristian",
    "Jonas",
    "Andreas",
    "Martin",
    "Sander",
    "Tobias",
    "Markus",
    "Erik",
    "Lars",
    "Ole",
    "Per",
    "Jan",
    "Bjørn",
    "Knut",
    "Svein",
    "Geir",
    "Morten",
    "Stian",
    "Espen",
    "Håkon",
    "Sindre",
    "Vegard",
    "Eirik",
    "Even",
    "Fredrik",
    "Marius",
    "Petter",
    "Torbjørn",
    "Sondre",
    "Aksel"
   ],
   "lastNames": [
    "Hansen",
    "Johansen",
    "Olsen",
    "Larsen",
    "Andersen",
    "Pedersen",
    "Nilsen",
    "Kristiansen",
    "Jensen",
    "Karlsen",
    "Johnsen",
    "Pettersen",
    "Eriksen",
    "Berg",
    "Haugen",
    "Hagen",
    "Johannessen",
    "Andreassen",
    "Jacobsen",
    "Dahl",
    "Jørgensen",
    "Henriksen",
    "Lund",
    "Halvorsen",
    "Sørensen",
    "Jakobsen",
    "Moen",
    "Gundersen",
    "Iversen",
    "Strand",
    "Solberg",
    "Svendsen",
    "Eide",
    "Knutsen",
    "Martinsen",
    "Paulsen",
    "Bakken",
    "Kristoffersen",
    "Mathisen",
    "Lie",
    "Amundsen",
    "Rasmussen",
    "Lunde",
    "Solheim",
    "Berge",
    "Moe",
    "Nygård",
    "Bakke",
    "Kristensen",
    "Fredriksen",
    "Holm",
    "Lien",
    "Hauge",
    "Christensen",
    "Andresen",
    "Nielsen",
    "Knudsen",
    "Evensen",
    "Sæther",
    "Aas",
    "Myhre",
    "Hanssen"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ba0c2f",
     "#00205b"
    ],
    [
     "#ffffff",
     "#ba0c2f"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "SCO",
   "name": "İskoçya",
   "firstNames": [
    "Jack",
    "James",
    "Lewis",
    "Callum",
    "Ryan",
    "Scott",
    "Andrew",
    "Craig",
    "Ross",
    "Stuart",
    "Kieran",
    "Liam",
    "Fraser",
    "Angus",
    "Hamish",
    "Ewan",
    "Finlay",
    "Rory",
    "Calum",
    "Cameron",
    "Connor",
    "Declan",
    "Euan",
    "Greg",
    "Grant",
    "Iain",
    "Jamie",
    "John",
    "Kenny",
    "Kyle",
    "Lachlan",
    "Malcolm",
    "Murray",
    "Neil",
    "Blair",
    "Gordon",
    "Duncan",
    "Alasdair",
    "Graeme",
    "Colin",
    "Dougal",
    "Struan"
   ],
   "lastNames": [
    "Smith",
    "Brown",
    "Wilson",
    "Campbell",
    "Stewart",
    "Thomson",
    "Robertson",
    "Anderson",
    "MacDonald",
    "Scott",
    "Reid",
    "Murray",
    "Taylor",
    "Clark",
    "Ross",
    "Watson",
    "Morrison",
    "Paterson",
    "Young",
    "Mitchell",
    "Walker",
    "Fraser",
    "Miller",
    "McDonald",
    "Gray",
    "Henderson",
    "Hamilton",
    "Johnston",
    "Duncan",
    "Graham",
    "Ferguson",
    "Kerr",
    "Davidson",
    "Bell",
    "Cameron",
    "Kelly",
    "Martin",
    "Hunter",
    "Allan",
    "MacKenzie",
    "Grant",
    "Simpson",
    "MacKay",
    "McLean",
    "MacLeod",
    "Black",
    "Russell",
    "Marshall",
    "Wallace",
    "Gibson",
    "Kennedy",
    "Gordon",
    "Burns",
    "Sutherland",
    "Stevenson",
    "Munro",
    "Milne",
    "Watt",
    "Craig",
    "Wood",
    "Muir",
    "Ritchie"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#0b1f4b",
     "#ffffff"
    ],
    [
     "#005eb8",
     "#ffffff"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "AUT",
   "name": "Avusturya",
   "firstNames": [
    "Lukas",
    "Maximilian",
    "Jakob",
    "David",
    "Tobias",
    "Paul",
    "Jonas",
    "Felix",
    "Elias",
    "Alexander",
    "Florian",
    "Stefan",
    "Thomas",
    "Michael",
    "Christoph",
    "Andreas",
    "Martin",
    "Markus",
    "Daniel",
    "Patrick",
    "Dominik",
    "Manuel",
    "Philipp",
    "Sebastian",
    "Fabian",
    "Simon",
    "Julian",
    "Marcel",
    "Kevin",
    "Mario",
    "Gerhard",
    "Wolfgang",
    "Franz",
    "Johann",
    "Josef",
    "Georg",
    "Bernhard",
    "Matthias",
    "Raphael",
    "Valentin",
    "Konstantin",
    "Xaver"
   ],
   "lastNames": [
    "Gruber",
    "Huber",
    "Bauer",
    "Wagner",
    "Müller",
    "Pichler",
    "Steiner",
    "Moser",
    "Mayer",
    "Hofer",
    "Leitner",
    "Berger",
    "Fuchs",
    "Eder",
    "Fischer",
    "Schmid",
    "Winkler",
    "Weber",
    "Schwarz",
    "Maier",
    "Schneider",
    "Reiter",
    "Mayr",
    "Schmidt",
    "Wimmer",
    "Egger",
    "Brunner",
    "Lang",
    "Baumgartner",
    "Auer",
    "Binder",
    "Lechner",
    "Wolf",
    "Wallner",
    "Aigner",
    "Ebner",
    "Koller",
    "Lehner",
    "Haas",
    "Schuster",
    "Holzer",
    "Strasser",
    "Stadler",
    "Haider",
    "Kaiser",
    "Riegler",
    "Böhm",
    "Lackner",
    "Kogler",
    "Hofbauer",
    "Weiss",
    "Kainz",
    "Zach",
    "Hauser",
    "Neubauer",
    "Resch",
    "Hartl",
    "Karner",
    "Thaler",
    "Rainer",
    "Seidl",
    "Pfeiffer"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ed2939",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#ed2939"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "POL",
   "name": "Polonya",
   "firstNames": [
    "Jakub",
    "Jan",
    "Szymon",
    "Filip",
    "Kacper",
    "Mateusz",
    "Michał",
    "Piotr",
    "Paweł",
    "Tomasz",
    "Krzysztof",
    "Marcin",
    "Łukasz",
    "Adam",
    "Kamil",
    "Bartosz",
    "Dawid",
    "Maciej",
    "Wojciech",
    "Grzegorz",
    "Rafał",
    "Karol",
    "Sebastian",
    "Damian",
    "Patryk",
    "Przemysław",
    "Arkadiusz",
    "Dominik",
    "Hubert",
    "Igor",
    "Oskar",
    "Antoni",
    "Franciszek",
    "Stanisław",
    "Mikołaj",
    "Wiktor",
    "Radosław",
    "Artur",
    "Robert",
    "Marek",
    "Andrzej",
    "Jacek"
   ],
   "lastNames": [
    "Nowak",
    "Kowalski",
    "Wiśniewski",
    "Wójcik",
    "Kowalczyk",
    "Kamiński",
    "Lewandowski",
    "Zieliński",
    "Szymański",
    "Woźniak",
    "Dąbrowski",
    "Kozłowski",
    "Jankowski",
    "Mazur",
    "Wojciechowski",
    "Kwiatkowski",
    "Krawczyk",
    "Kaczmarek",
    "Piotrowski",
    "Grabowski",
    "Zając",
    "Pawłowski",
    "Michalski",
    "Król",
    "Wieczorek",
    "Jabłoński",
    "Wróbel",
    "Nowakowski",
    "Majewski",
    "Olszewski",
    "Stępień",
    "Malinowski",
    "Jaworski",
    "Adamczyk",
    "Dudek",
    "Nowicki",
    "Pawlak",
    "Górski",
    "Witkowski",
    "Walczak",
    "Sikora",
    "Baran",
    "Rutkowski",
    "Michalak",
    "Szewczyk",
    "Ostrowski",
    "Tomaszewski",
    "Pietrzak",
    "Zalewski",
    "Wróblewski",
    "Marciniak",
    "Jasiński",
    "Zawadzki",
    "Bąk",
    "Jakubowski",
    "Sadowski",
    "Duda",
    "Włodarczyk",
    "Wilk",
    "Chmielewski",
    "Borkowski",
    "Sokołowski"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ffffff",
     "#dc143c"
    ],
    [
     "#dc143c",
     "#ffffff"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "JPN",
   "name": "Japonya",
   "firstNames": [
    "Haruto",
    "Yuto",
    "Sota",
    "Yuki",
    "Hayato",
    "Haruki",
    "Ryota",
    "Kaito",
    "Takumi",
    "Kenta",
    "Daiki",
    "Shota",
    "Ren",
    "Riku",
    "Sho",
    "Tsubasa",
    "Kazuki",
    "Naoki",
    "Takeshi",
    "Hiroshi",
    "Kenji",
    "Koji",
    "Satoshi",
    "Makoto",
    "Daichi",
    "Ryo",
    "Yuya",
    "Shun",
    "Kei",
    "Taro",
    "Ichiro",
    "Keisuke",
    "Shinji",
    "Yusuke",
    "Tatsuya",
    "Masato",
    "Kota",
    "Wataru",
    "Ayumu",
    "Itsuki",
    "Hiroki",
    "Junya"
   ],
   "lastNames": [
    "Sato",
    "Suzuki",
    "Takahashi",
    "Tanaka",
    "Watanabe",
    "Ito",
    "Yamamoto",
    "Nakamura",
    "Kobayashi",
    "Kato",
    "Yoshida",
    "Yamada",
    "Sasaki",
    "Yamaguchi",
    "Matsumoto",
    "Inoue",
    "Kimura",
    "Hayashi",
    "Shimizu",
    "Saito",
    "Yamazaki",
    "Mori",
    "Abe",
    "Ikeda",
    "Hashimoto",
    "Yamashita",
    "Ishikawa",
    "Nakajima",
    "Maeda",
    "Fujita",
    "Ogawa",
    "Goto",
    "Okada",
    "Hasegawa",
    "Murakami",
    "Kondo",
    "Ishii",
    "Sakamoto",
    "Endo",
    "Aoki",
    "Fujii",
    "Nishimura",
    "Fukuda",
    "Ota",
    "Miura",
    "Fujiwara",
    "Okamoto",
    "Matsuda",
    "Nakagawa",
    "Nakano",
    "Harada",
    "Ono",
    "Tamura",
    "Takeuchi",
    "Kaneko",
    "Wada",
    "Nakayama",
    "Ishida",
    "Ueda",
    "Morita",
    "Hara",
    "Shibata"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#0a1e5e",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#bc002d"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "SRB",
   "name": "Sırbistan",
   "firstNames": [
    "Nikola",
    "Marko",
    "Stefan",
    "Luka",
    "Aleksandar",
    "Miloš",
    "Nemanja",
    "Dušan",
    "Filip",
    "Lazar",
    "Jovan",
    "Đorđe",
    "Uroš",
    "Vuk",
    "Ognjen",
    "Petar",
    "Milan",
    "Dejan",
    "Dragan",
    "Zoran",
    "Goran",
    "Nenad",
    "Vladimir",
    "Bojan",
    "Darko",
    "Igor",
    "Ivan",
    "Mihajlo",
    "Strahinja",
    "Veljko",
    "Andrija",
    "Pavle",
    "Sava",
    "Srđan",
    "Predrag",
    "Branislav",
    "Slobodan",
    "Radovan",
    "Miroslav",
    "Danilo",
    "Vanja",
    "Aleksa"
   ],
   "lastNames": [
    "Jovanović",
    "Petrović",
    "Nikolić",
    "Marković",
    "Đorđević",
    "Stojanović",
    "Ilić",
    "Stanković",
    "Pavlović",
    "Milošević",
    "Todorović",
    "Kostić",
    "Stevanović",
    "Popović",
    "Ristić",
    "Simić",
    "Lazić",
    "Mitrović",
    "Živković",
    "Tomić",
    "Janković",
    "Kovačević",
    "Lukić",
    "Savić",
    "Vasić",
    "Obradović",
    "Milovanović",
    "Radovanović",
    "Stojković",
    "Antić",
    "Bogdanović",
    "Cvetković",
    "Dimitrijević",
    "Filipović",
    "Gajić",
    "Maksimović",
    "Milenković",
    "Mladenović",
    "Nedeljković",
    "Perić",
    "Radosavljević",
    "Spasić",
    "Tasić",
    "Vuković",
    "Zdravković",
    "Arsić",
    "Blagojević",
    "Đokić",
    "Grujić",
    "Ivanović",
    "Jokić",
    "Krstić",
    "Matić",
    "Mijatović",
    "Ninković",
    "Pantić",
    "Rakić",
    "Stefanović",
    "Tadić",
    "Veselinović",
    "Vučković",
    "Živanović"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#c6363c",
     "#ffffff"
    ],
    [
     "#0c4076",
     "#ffffff"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "MLI",
   "name": "Mali",
   "firstNames": [
    "Moussa",
    "Mamadou",
    "Amadou",
    "Ibrahim",
    "Seydou",
    "Adama",
    "Bakary",
    "Boubacar",
    "Cheick",
    "Drissa",
    "Fousseni",
    "Hamari",
    "Issa",
    "Kalifa",
    "Lassana",
    "Modibo",
    "Nouhoum",
    "Oumar",
    "Sékou",
    "Souleymane",
    "Yacouba",
    "Youssouf",
    "Abdoulaye",
    "Aliou",
    "Daouda",
    "Diadie",
    "Falaye",
    "Mahamadou",
    "Massadio",
    "Molla",
    "Salif",
    "Sambou",
    "Samba",
    "Siaka",
    "Soumaila",
    "Tiémoko",
    "Bourama",
    "Kassim",
    "Lamine",
    "Mamoutou",
    "Ousmane",
    "Zoumana"
   ],
   "lastNames": [
    "Traoré",
    "Diarra",
    "Coulibaly",
    "Keïta",
    "Koné",
    "Sidibé",
    "Diallo",
    "Touré",
    "Sangaré",
    "Cissé",
    "Dembélé",
    "Doumbia",
    "Maïga",
    "Konaté",
    "Sissoko",
    "Camara",
    "Diakité",
    "Samaké",
    "Bagayoko",
    "Kanté",
    "Sacko",
    "Fofana",
    "Haïdara",
    "Sow",
    "Tounkara",
    "Diabaté",
    "Kouyaté",
    "Dicko",
    "Togola",
    "Sanogo",
    "Ballo",
    "Berthé",
    "Bathily",
    "Dao",
    "Diawara",
    "Doucouré",
    "Dramé",
    "Guindo",
    "Kamissoko",
    "Kanouté",
    "Koita",
    "Mariko",
    "N'Diaye",
    "Niaré",
    "Ouattara",
    "Sogoba",
    "Sylla",
    "Tangara",
    "Tembely",
    "Yattara",
    "Bamba",
    "Dolo",
    "Goïta",
    "Simpara",
    "Soumaré",
    "Tall",
    "Wagué",
    "Niakaté",
    "Magassa",
    "Bocoum",
    "Cissoko",
    "Danté",
    "Fané",
    "Kodio"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#fcd116",
     "#14b53a"
    ],
    [
     "#14b53a",
     "#ce1126"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "IRL",
   "name": "İrlanda",
   "firstNames": [
    "Conor",
    "Sean",
    "Jack",
    "James",
    "Daniel",
    "Cian",
    "Oisín",
    "Fionn",
    "Liam",
    "Darragh",
    "Patrick",
    "Michael",
    "Eoin",
    "Aaron",
    "Shane",
    "Niall",
    "Ciarán",
    "Cillian",
    "Tadhg",
    "Rory",
    "Declan",
    "Kevin",
    "Brian",
    "Colm",
    "Padraig",
    "Seamus",
    "Aidan",
    "Donal",
    "Ronan",
    "Killian",
    "Callum",
    "Evan",
    "Luke",
    "Adam",
    "Ryan",
    "Dylan",
    "Josh",
    "Mark",
    "Stephen",
    "Gavin",
    "Enda",
    "Diarmuid"
   ],
   "lastNames": [
    "Murphy",
    "Kelly",
    "O'Sullivan",
    "Walsh",
    "Smith",
    "O'Brien",
    "Byrne",
    "Ryan",
    "O'Connor",
    "O'Neill",
    "O'Reilly",
    "Doyle",
    "McCarthy",
    "Gallagher",
    "O'Doherty",
    "Kennedy",
    "Lynch",
    "Murray",
    "Quinn",
    "Moore",
    "McLoughlin",
    "O'Carroll",
    "Connolly",
    "Daly",
    "O'Connell",
    "Wilson",
    "Dunne",
    "Brennan",
    "Burke",
    "Collins",
    "Campbell",
    "Clarke",
    "Johnston",
    "Hughes",
    "O'Farrell",
    "Fitzgerald",
    "Brown",
    "Martin",
    "Maguire",
    "Nolan",
    "Flynn",
    "Thompson",
    "O'Callaghan",
    "O'Donnell",
    "Duffy",
    "O'Mahony",
    "Boyle",
    "Healy",
    "O'Shea",
    "White",
    "Sweeney",
    "Hayes",
    "Kavanagh",
    "Power",
    "McGrath",
    "Moran",
    "Brady",
    "Stewart",
    "Casey",
    "Foley",
    "Fitzpatrick",
    "O'Leary"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#169b62",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#ff883e"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "CMR",
   "name": "Kamerun",
   "firstNames": [
    "Jean",
    "Pierre",
    "Paul",
    "Samuel",
    "Emmanuel",
    "André",
    "Joseph",
    "Christian",
    "Eric",
    "Patrick",
    "Stéphane",
    "Vincent",
    "Rigobert",
    "Achille",
    "Alain",
    "Benjamin",
    "Bertrand",
    "Blaise",
    "Brice",
    "Clinton",
    "Collins",
    "Didier",
    "Fabrice",
    "Georges",
    "Gaëtan",
    "Hervé",
    "Ignatius",
    "Joël",
    "Karl",
    "Landry",
    "Martin",
    "Marcel",
    "Nicolas",
    "Olivier",
    "Pascal",
    "Raymond",
    "Serge",
    "Thierry",
    "Yannick",
    "Zacharie",
    "Ibrahim",
    "Aboubakar"
   ],
   "lastNames": [
    "Mbarga",
    "Nkoulou",
    "Ngono",
    "Essomba",
    "Atangana",
    "Abena",
    "Fouda",
    "Mballa",
    "Ondoa",
    "Owona",
    "Etoundi",
    "Manga",
    "Ndongo",
    "Onana",
    "Zambo",
    "Bassogog",
    "Biyik",
    "Ekambi",
    "Eyong",
    "Fotso",
    "Kamga",
    "Kuete",
    "Mbia",
    "Moukandjo",
    "Ngadeu",
    "Ngamaleu",
    "Njie",
    "Nkoudou",
    "Nyom",
    "Oyongo",
    "Song",
    "Tchami",
    "Tchoumi",
    "Wome",
    "Tagne",
    "Talla",
    "Tamo",
    "Kouam",
    "Kamdem",
    "Fokou",
    "Djoum",
    "Djomo",
    "Bella",
    "Belinga",
    "Ateba",
    "Ayissi",
    "Bekolo",
    "Ebogo",
    "Ekotto",
    "Enoh",
    "Makoun",
    "Matip",
    "Mbida",
    "Meyong",
    "Ngom",
    "Nguemo",
    "Njitap",
    "Olinga",
    "Tchakounté",
    "Nana",
    "Simo",
    "Wamba",
    "Aboubakar",
    "Hamadou"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#007a5e",
     "#ce1126"
    ],
    [
     "#fcd116",
     "#007a5e"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "ALB",
   "name": "Arnavutluk",
   "firstNames": [
    "Arben",
    "Besnik",
    "Dritan",
    "Erion",
    "Fatjon",
    "Gentian",
    "Ilir",
    "Klodian",
    "Ledian",
    "Mirel",
    "Altin",
    "Ardit",
    "Armando",
    "Blerim",
    "Elseid",
    "Endri",
    "Ergys",
    "Florian",
    "Gëzim",
    "Kristi",
    "Lorik",
    "Marash",
    "Mërgim",
    "Odise",
    "Qazim",
    "Rei",
    "Sokol",
    "Taulant",
    "Ylber",
    "Andi",
    "Bekim",
    "Elvis",
    "Agon",
    "Kastriot",
    "Luan",
    "Shkëlzen",
    "Valon",
    "Edmond",
    "Alban",
    "Arlind",
    "Jetmir",
    "Renato"
   ],
   "lastNames": [
    "Hoxha",
    "Shehu",
    "Prifti",
    "Dervishi",
    "Leka",
    "Çela",
    "Kola",
    "Gjoka",
    "Marku",
    "Hysa",
    "Basha",
    "Bajrami",
    "Kurti",
    "Meta",
    "Sinani",
    "Hasani",
    "Rama",
    "Topi",
    "Duka",
    "Gjoni",
    "Kuka",
    "Lleshi",
    "Muça",
    "Ndoj",
    "Pasha",
    "Qosja",
    "Ruci",
    "Sula",
    "Tafa",
    "Xhafa",
    "Zeneli",
    "Alia",
    "Bici",
    "Cani",
    "Dedja",
    "Elezi",
    "Fejzo",
    "Gashi",
    "Halili",
    "Isufi",
    "Jaku",
    "Koci",
    "Lika",
    "Malaj",
    "Nika",
    "Osmani",
    "Peci",
    "Ramadani",
    "Sadiku",
    "Shkurti",
    "Toska",
    "Uka",
    "Veliu",
    "Ymeri",
    "Zeka",
    "Balla",
    "Dauti",
    "Doda",
    "Hila",
    "Kaja",
    "Lala",
    "Mema",
    "Vata"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#e41e20",
     "#000000"
    ],
    [
     "#ffffff",
     "#e41e20"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "ALG",
   "name": "Cezayir",
   "firstNames": [
    "Mohamed",
    "Ahmed",
    "Riyad",
    "Islam",
    "Sofiane",
    "Yacine",
    "Ismaël",
    "Aïssa",
    "Ramy",
    "Youcef",
    "Nabil",
    "Karim",
    "Rachid",
    "Farid",
    "Djamel",
    "Abdelkader",
    "Mourad",
    "Hakim",
    "Samir",
    "Kamel",
    "Walid",
    "Amine",
    "Bilal",
    "Zinedine",
    "Houssem",
    "Adlène",
    "Mehdi",
    "Saïd",
    "Baghdad",
    "Hillal",
    "Rafik",
    "Madjid",
    "Lakhdar",
    "Abdelmoumene",
    "Hicham",
    "Oussama",
    "Fares",
    "Anis",
    "Ryad",
    "Billel",
    "Toufik",
    "Nassim"
   ],
   "lastNames": [
    "Benali",
    "Bouzid",
    "Saidi",
    "Mansouri",
    "Belkacem",
    "Hamidi",
    "Brahimi",
    "Bensalem",
    "Meziane",
    "Boudiaf",
    "Cherif",
    "Haddad",
    "Khelifi",
    "Rahmani",
    "Slimani",
    "Zerrouki",
    "Belaïd",
    "Benaissa",
    "Bouras",
    "Dahmani",
    "Ferhat",
    "Guerroudj",
    "Hadj",
    "Kaci",
    "Lounis",
    "Medjani",
    "Messaoudi",
    "Mokrani",
    "Naït",
    "Ouali",
    "Rezgui",
    "Saadi",
    "Taleb",
    "Yahia",
    "Ziani",
    "Amrani",
    "Belhadj",
    "Bencherif",
    "Bouazza",
    "Chaouchi",
    "Djebbar",
    "Ghezzal",
    "Halliche",
    "Kadri",
    "Laouar",
    "Mebarki",
    "Nekkache",
    "Ouldali",
    "Sahraoui",
    "Tahar",
    "Zeghdoud",
    "Abdelli",
    "Bouguerra",
    "Chikhi",
    "Derradji",
    "Hamdani",
    "Khaldi",
    "Larbi",
    "Mazouz",
    "Benyahia",
    "Boukhari",
    "Toumi",
    "Lahmar",
    "Belkadi"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ffffff",
     "#006633"
    ],
    [
     "#006633",
     "#d21034"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "URU",
   "name": "Uruguay",
   "firstNames": [
    "Juan",
    "Santiago",
    "Matías",
    "Nicolás",
    "Diego",
    "Federico",
    "Rodrigo",
    "Martín",
    "Sebastián",
    "Gonzalo",
    "Maximiliano",
    "Facundo",
    "Agustín",
    "Bruno",
    "Lucas",
    "Mauro",
    "Guillermo",
    "Álvaro",
    "Pablo",
    "Fernando",
    "Gastón",
    "Cristian",
    "Jonathan",
    "Camilo",
    "Emiliano",
    "Ignacio",
    "Joaquín",
    "Leandro",
    "Marcelo",
    "Mathías",
    "Nahitan",
    "Brian",
    "Darwin",
    "Edinson",
    "Ronald",
    "Giorgian",
    "Franco",
    "Manuel",
    "Carlos",
    "Jorge",
    "Washington",
    "Walter"
   ],
   "lastNames": [
    "Rodríguez",
    "González",
    "Martínez",
    "García",
    "Fernández",
    "López",
    "Pérez",
    "Silva",
    "Sosa",
    "Suárez",
    "Díaz",
    "Álvarez",
    "Pereira",
    "Núñez",
    "Cabrera",
    "Olivera",
    "Acosta",
    "Méndez",
    "Ferreira",
    "Giménez",
    "Machado",
    "Castro",
    "Vázquez",
    "Romero",
    "De León",
    "Viera",
    "Hernández",
    "Benítez",
    "Ramos",
    "Cardozo",
    "Correa",
    "Lima",
    "Techera",
    "Da Silva",
    "Dos Santos",
    "Barrios",
    "Torres",
    "Gómez",
    "Rivero",
    "Morales",
    "Sánchez",
    "Alonso",
    "Píriz",
    "Bentancur",
    "Arambarri",
    "Cáceres",
    "Varela",
    "Pintos",
    "Fagúndez",
    "Umpiérrez",
    "Larrosa",
    "Abreu",
    "Aguirre",
    "Cuello",
    "Duarte",
    "Etcheverry",
    "Bueno",
    "Lemos",
    "Medina",
    "Rocha",
    "Pereyra",
    "Tabárez"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#5cbfeb",
     "#000000"
    ],
    [
     "#ffffff",
     "#5cbfeb"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "BIH",
   "name": "Bosna-Hersek",
   "firstNames": [
    "Amar",
    "Edin",
    "Haris",
    "Emir",
    "Miralem",
    "Senad",
    "Sead",
    "Elvir",
    "Adnan",
    "Armin",
    "Kenan",
    "Tarik",
    "Dino",
    "Anel",
    "Ermin",
    "Vedad",
    "Muhamed",
    "Samir",
    "Jasmin",
    "Mirza",
    "Nermin",
    "Almir",
    "Admir",
    "Eldin",
    "Damir",
    "Zlatan",
    "Ajdin",
    "Benjamin",
    "Dženan",
    "Sanjin",
    "Ognjen",
    "Miroslav",
    "Toni",
    "Ivan",
    "Nikola",
    "Marko",
    "Darko",
    "Ibrahim",
    "Rijad",
    "Faruk",
    "Amer",
    "Semir"
   ],
   "lastNames": [
    "Hodžić",
    "Hadžić",
    "Čengić",
    "Delić",
    "Demirović",
    "Kovačević",
    "Tahirović",
    "Ferhatović",
    "Muratović",
    "Ibrahimović",
    "Hasanović",
    "Mehmedović",
    "Salihović",
    "Halilović",
    "Begić",
    "Bajramović",
    "Omerović",
    "Mujić",
    "Suljić",
    "Avdić",
    "Husić",
    "Karić",
    "Kadrić",
    "Alić",
    "Bešić",
    "Ćatić",
    "Dedić",
    "Efendić",
    "Fazlić",
    "Gušić",
    "Hrustić",
    "Imamović",
    "Jusić",
    "Kahrimanović",
    "Lulić",
    "Mešić",
    "Nuhanović",
    "Osmić",
    "Pašić",
    "Ramić",
    "Sarajlić",
    "Softić",
    "Šabanović",
    "Terzić",
    "Zukić",
    "Žunić",
    "Ahmetović",
    "Bajrić",
    "Čolić",
    "Duraković",
    "Hukić",
    "Kapetanović",
    "Kurtović",
    "Memić",
    "Mujkić",
    "Smajić",
    "Zahirović",
    "Petrović",
    "Marković",
    "Jurić",
    "Jovanović",
    "Hadžiahmetović",
    "Bašić",
    "Redžić"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#002395",
     "#fecb00"
    ],
    [
     "#ffffff",
     "#002395"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "KOS",
   "name": "Kosova",
   "firstNames": [
    "Arber",
    "Besart",
    "Milot",
    "Vedat",
    "Amir",
    "Florent",
    "Lirim",
    "Mergim",
    "Bernard",
    "Edon",
    "Zymer",
    "Elbasan",
    "Fidan",
    "Leart",
    "Valon",
    "Bersant",
    "Arijanet",
    "Donat",
    "Hekuran",
    "Ibrahim",
    "Samir",
    "Fisnik",
    "Liridon",
    "Blendi",
    "Kreshnik",
    "Driton",
    "Granit",
    "Shpend",
    "Arian",
    "Ardian",
    "Burim",
    "Visar",
    "Agim",
    "Naim",
    "Fatos",
    "Ilir",
    "Jeton",
    "Kushtrim",
    "Lulzim",
    "Mentor",
    "Petrit",
    "Shkumbin"
   ],
   "lastNames": [
    "Krasniqi",
    "Gashi",
    "Berisha",
    "Morina",
    "Shala",
    "Bytyqi",
    "Hoxha",
    "Kastrati",
    "Rexhepi",
    "Hasani",
    "Kryeziu",
    "Thaçi",
    "Zeqiri",
    "Ahmeti",
    "Bajrami",
    "Beqiri",
    "Dervishi",
    "Elezi",
    "Fazliu",
    "Haliti",
    "Ismajli",
    "Jashari",
    "Kelmendi",
    "Limani",
    "Maloku",
    "Mustafa",
    "Neziri",
    "Osmani",
    "Pllana",
    "Qerimi",
    "Rama",
    "Sadiku",
    "Selimi",
    "Syla",
    "Tahiri",
    "Uka",
    "Veseli",
    "Xhemajli",
    "Ymeri",
    "Zogaj",
    "Aliu",
    "Bislimi",
    "Çitaku",
    "Demiri",
    "Emini",
    "Ferizi",
    "Gjinovci",
    "Hyseni",
    "Ibrahimi",
    "Kadriu",
    "Lushtaku",
    "Mehmeti",
    "Murati",
    "Nuhiu",
    "Paçarada",
    "Rashica",
    "Rrahmani",
    "Salihu",
    "Shabani",
    "Vojvoda",
    "Zeneli",
    "Halimi"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#244aa5",
     "#d0a650"
    ],
    [
     "#ffffff",
     "#244aa5"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "GRE",
   "name": "Yunanistan",
   "firstNames": [
    "Georgios",
    "Dimitrios",
    "Konstantinos",
    "Ioannis",
    "Nikolaos",
    "Christos",
    "Panagiotis",
    "Vasilios",
    "Athanasios",
    "Evangelos",
    "Michail",
    "Emmanouil",
    "Spyridon",
    "Anastasios",
    "Theodoros",
    "Andreas",
    "Alexandros",
    "Stavros",
    "Petros",
    "Sotirios",
    "Antonios",
    "Ilias",
    "Charalampos",
    "Apostolos",
    "Stylianos",
    "Lampros",
    "Kyriakos",
    "Grigorios",
    "Pavlos",
    "Fotios",
    "Odysseas",
    "Orestis",
    "Giannis",
    "Kostas",
    "Dimitris",
    "Nikos",
    "Vangelis",
    "Thanasis",
    "Manolis",
    "Tasos",
    "Stelios",
    "Lefteris"
   ],
   "lastNames": [
    "Papadopoulos",
    "Papadakis",
    "Georgiou",
    "Dimitriou",
    "Ioannou",
    "Nikolaou",
    "Konstantinou",
    "Vasileiou",
    "Oikonomou",
    "Makris",
    "Vlachos",
    "Papageorgiou",
    "Karagiannis",
    "Antoniou",
    "Athanasiou",
    "Christodoulou",
    "Panagiotopoulos",
    "Giannopoulos",
    "Anagnostou",
    "Mylonas",
    "Katsaros",
    "Alexiou",
    "Raptis",
    "Pappas",
    "Kostopoulos",
    "Theodorou",
    "Angelopoulos",
    "Michailidis",
    "Samaras",
    "Zervas",
    "Tsolakis",
    "Stavropoulos",
    "Sideris",
    "Lambrou",
    "Galanis",
    "Kyriakou",
    "Petrou",
    "Apostolou",
    "Vasilakis",
    "Xenakis",
    "Karras",
    "Kontos",
    "Liakos",
    "Manolas",
    "Nikolaidis",
    "Pavlidis",
    "Rallis",
    "Spanos",
    "Triantafyllou",
    "Tzimas",
    "Voulgaris",
    "Zafeiriou",
    "Bakas",
    "Dellas",
    "Economou",
    "Fotiou",
    "Gekas",
    "Kalogeras",
    "Lazaridis",
    "Mitropoulos",
    "Stamatopoulos",
    "Chatzis"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#0d5eaf",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#0d5eaf"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "HUN",
   "name": "Macaristan",
   "firstNames": [
    "Bence",
    "Máté",
    "Levente",
    "Dávid",
    "Dominik",
    "Ádám",
    "Balázs",
    "Péter",
    "Gábor",
    "Zoltán",
    "László",
    "István",
    "János",
    "József",
    "Ferenc",
    "Attila",
    "Tamás",
    "Zsolt",
    "András",
    "Csaba",
    "Gergő",
    "Krisztián",
    "Márk",
    "Milán",
    "Norbert",
    "Roland",
    "Szabolcs",
    "Tibor",
    "Viktor",
    "Bálint",
    "Botond",
    "Barnabás",
    "Dániel",
    "Kristóf",
    "Marcell",
    "Mihály",
    "Sándor",
    "Imre",
    "Ákos",
    "Richárd",
    "Bendegúz",
    "Zalán"
   ],
   "lastNames": [
    "Nagy",
    "Kovács",
    "Tóth",
    "Szabó",
    "Horváth",
    "Varga",
    "Kiss",
    "Molnár",
    "Németh",
    "Farkas",
    "Balogh",
    "Papp",
    "Takács",
    "Juhász",
    "Lakatos",
    "Mészáros",
    "Oláh",
    "Simon",
    "Rácz",
    "Fekete",
    "Szilágyi",
    "Török",
    "Fehér",
    "Balázs",
    "Gál",
    "Kis",
    "Szűcs",
    "Kocsis",
    "Orsós",
    "Pintér",
    "Fodor",
    "Szalai",
    "Sipos",
    "Magyar",
    "Lukács",
    "Gulyás",
    "Biró",
    "Király",
    "Katona",
    "László",
    "Jakab",
    "Bogdán",
    "Sándor",
    "Boros",
    "Fazekas",
    "Kelemen",
    "Antal",
    "Somogyi",
    "Orosz",
    "Vincze",
    "Hegedűs",
    "Deák",
    "Bodnár",
    "Pál",
    "Vass",
    "Fülöp",
    "Veres",
    "Budai",
    "Bálint",
    "Illés",
    "Szőke",
    "Vörös"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ce2939",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#477050"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "COL",
   "name": "Kolombiya",
   "firstNames": [
    "Juan",
    "Santiago",
    "Sebastián",
    "Andrés",
    "Carlos",
    "Luis",
    "Jorge",
    "David",
    "Daniel",
    "Camilo",
    "Felipe",
    "Alejandro",
    "Cristian",
    "Diego",
    "Jhon",
    "Yerry",
    "Wilmar",
    "Duván",
    "Radamel",
    "Freddy",
    "Mateus",
    "Jefferson",
    "Edwin",
    "Óscar",
    "Fabián",
    "Jaime",
    "Iván",
    "Mauricio",
    "Julián",
    "Miguel",
    "Esteban",
    "Nicolás",
    "Kevin",
    "Brayan",
    "Stiven",
    "Yeison",
    "Harold",
    "Gustavo",
    "Hernán",
    "Álvaro",
    "Rafael",
    "Víctor"
   ],
   "lastNames": [
    "Rodríguez",
    "Gómez",
    "González",
    "Martínez",
    "García",
    "López",
    "Hernández",
    "Sánchez",
    "Ramírez",
    "Pérez",
    "Díaz",
    "Muñoz",
    "Rojas",
    "Moreno",
    "Jiménez",
    "Torres",
    "Vargas",
    "Castro",
    "Ortiz",
    "Gutiérrez",
    "Álvarez",
    "Ruiz",
    "Suárez",
    "Romero",
    "Herrera",
    "Valencia",
    "Mosquera",
    "Cuadrado",
    "Zapata",
    "Córdoba",
    "Mina",
    "Murillo",
    "Arias",
    "Quintero",
    "Cardona",
    "Ospina",
    "Restrepo",
    "Giraldo",
    "Mejía",
    "Medina",
    "Marín",
    "Salazar",
    "Londoño",
    "Betancur",
    "Rincón",
    "Palacios",
    "Hurtado",
    "Caicedo",
    "Cortés",
    "Osorio",
    "Castaño",
    "Arango",
    "Montoya",
    "Bedoya",
    "Vélez",
    "Uribe",
    "Acosta",
    "Barrios",
    "Borja",
    "Lerma",
    "Perea",
    "Angulo"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#fcd116",
     "#003893"
    ],
    [
     "#003893",
     "#ce1126"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "CZE",
   "name": "Çekya",
   "firstNames": [
    "Jakub",
    "Jan",
    "Tomáš",
    "Adam",
    "Matyáš",
    "Filip",
    "Vojtěch",
    "Ondřej",
    "David",
    "Lukáš",
    "Martin",
    "Petr",
    "Pavel",
    "Michal",
    "Jiří",
    "Josef",
    "Václav",
    "Karel",
    "Zdeněk",
    "Milan",
    "Marek",
    "Daniel",
    "Patrik",
    "Dominik",
    "Štěpán",
    "Šimon",
    "Matěj",
    "Radek",
    "Roman",
    "Vladimír",
    "Stanislav",
    "Antonín",
    "František",
    "Libor",
    "Aleš",
    "Bohumil",
    "Kryštof",
    "Vít",
    "Denis",
    "Robin",
    "Jaroslav",
    "Miroslav"
   ],
   "lastNames": [
    "Novák",
    "Svoboda",
    "Novotný",
    "Dvořák",
    "Černý",
    "Procházka",
    "Kučera",
    "Veselý",
    "Horák",
    "Němec",
    "Marek",
    "Pospíšil",
    "Pokorný",
    "Hájek",
    "Král",
    "Jelínek",
    "Růžička",
    "Beneš",
    "Fiala",
    "Sedláček",
    "Doležal",
    "Zeman",
    "Kolář",
    "Navrátil",
    "Čermák",
    "Urban",
    "Vaněk",
    "Blažek",
    "Kříž",
    "Kovář",
    "Kratochvíl",
    "Bartoš",
    "Vlček",
    "Polák",
    "Musil",
    "Kopecký",
    "Šimek",
    "Konečný",
    "Malý",
    "Holub",
    "Čech",
    "Štěpánek",
    "Staněk",
    "Kadlec",
    "Dostál",
    "Soukup",
    "Šťastný",
    "Mareš",
    "Moravec",
    "Sýkora",
    "Tichý",
    "Valenta",
    "Vávra",
    "Matoušek",
    "Říha",
    "Bláha",
    "Ševčík",
    "Hruška",
    "Mach",
    "Pavlík",
    "Janda",
    "Bureš"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#d7141a",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#11457e"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "KOR",
   "name": "Güney Kore",
   "firstNames": [
    "Min-jun",
    "Seo-jun",
    "Do-yun",
    "Ji-ho",
    "Ju-won",
    "Ha-jun",
    "Ye-jun",
    "Si-woo",
    "Jun-seo",
    "Hyun-woo",
    "Ji-hoon",
    "Sung-min",
    "Jae-hyun",
    "Dong-hyun",
    "Min-ho",
    "Seung-woo",
    "Tae-yang",
    "Young-jae",
    "Jin-woo",
    "Kyung-ho",
    "Sang-woo",
    "Woo-jin",
    "Chang-min",
    "Jung-ho",
    "Hee-chan",
    "In-beom",
    "Kang-in",
    "Ki-hoon",
    "Gun-hee",
    "Yong-woo",
    "Seung-ho",
    "Jae-sung",
    "Hyeon-gyu",
    "Chan-hee",
    "Dae-won",
    "Eun-ho",
    "Gi-hyuk",
    "Han-beom",
    "Joon-ho",
    "Myung-soo",
    "Seok-ho",
    "Tae-hwan"
   ],
   "lastNames": [
    "Kim",
    "Lee",
    "Park",
    "Choi",
    "Jung",
    "Kang",
    "Cho",
    "Yoon",
    "Jang",
    "Lim",
    "Han",
    "Oh",
    "Seo",
    "Shin",
    "Kwon",
    "Hwang",
    "Ahn",
    "Song",
    "Yoo",
    "Hong",
    "Jeon",
    "Ko",
    "Moon",
    "Yang",
    "Son",
    "Bae",
    "Baek",
    "Heo",
    "Nam",
    "Sim",
    "Noh",
    "Ha",
    "Kwak",
    "Sung",
    "Cha",
    "Joo",
    "Woo",
    "Koo",
    "Min",
    "Ryu",
    "Na",
    "Jin",
    "Ji",
    "Eom",
    "Chae",
    "Won",
    "Cheon",
    "Bang",
    "Kong",
    "Hyun",
    "Ham",
    "Byun",
    "Yeom",
    "Yeo",
    "Chu",
    "Do",
    "So",
    "Seok",
    "Seon",
    "Seol",
    "Ma",
    "Gil",
    "Pyo",
    "Myung"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#cd2e3a",
     "#000000"
    ],
    [
     "#ffffff",
     "#0047a0"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "COD",
   "name": "Kongo DC",
   "firstNames": [
    "Jean",
    "Joseph",
    "Pierre",
    "Patrick",
    "Christian",
    "Cédric",
    "Chancel",
    "Arthur",
    "Yannick",
    "Dieumerci",
    "Meschack",
    "Jonathan",
    "Neeskens",
    "Glody",
    "Trésor",
    "Héritier",
    "Fiston",
    "Junior",
    "Gaël",
    "Samuel",
    "Merveille",
    "Distel",
    "Jordan",
    "Jackson",
    "Marcel",
    "Paul-José",
    "Ben",
    "Chadrac",
    "Youssouf",
    "Joël",
    "Fabrice",
    "Nathan",
    "Elia",
    "Silas",
    "Théo",
    "Grady",
    "Simon",
    "Dodi",
    "Lionel",
    "Aaron",
    "Rocky",
    "Djos"
   ],
   "lastNames": [
    "Kabongo",
    "Ilunga",
    "Mbuyi",
    "Kalala",
    "Tshibangu",
    "Mutombo",
    "Kasongo",
    "Ngoy",
    "Mukendi",
    "Kabamba",
    "Mulumba",
    "Kalonji",
    "Mwamba",
    "Banza",
    "Kazadi",
    "Lukusa",
    "Mbemba",
    "Bolasie",
    "Bakambu",
    "Mbokani",
    "Kakuta",
    "Wissa",
    "Masuaku",
    "Mpoku",
    "Kebano",
    "Akolo",
    "Bongonda",
    "Luyindama",
    "Ngonda",
    "Mputu",
    "Kimwaki",
    "Kidiaba",
    "Kasusula",
    "Lomalisa",
    "Bope",
    "Mabidi",
    "Mayele",
    "Kayembe",
    "Tshimanga",
    "Nzuzi",
    "Mbala",
    "Matondo",
    "Nsimba",
    "Makiese",
    "Lutumba",
    "Mavinga",
    "Diakiese",
    "Mafuta",
    "Nkongolo",
    "Kanku",
    "Mpiana",
    "Lumbala",
    "Ngalula",
    "Bukasa",
    "Kalombo",
    "Mayamba",
    "Kiala",
    "Luzolo",
    "Nzinga",
    "Makengo",
    "Mulamba",
    "Kanda",
    "Ntumba",
    "Mwepu",
    "Kitenge",
    "Ilondo",
    "Elongo",
    "Lema",
    "Tshiala"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#007fff",
     "#f7d618"
    ],
    [
     "#ce1021",
     "#f7d618"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "WAL",
   "name": "Galler",
   "firstNames": [
    "Dylan",
    "Rhys",
    "Owen",
    "Gareth",
    "Ieuan",
    "Aled",
    "Dafydd",
    "Gethin",
    "Iwan",
    "Osian",
    "Tomos",
    "Harri",
    "Morgan",
    "Evan",
    "Ethan",
    "Aaron",
    "Joe",
    "Ben",
    "Connor",
    "Daniel",
    "Neco",
    "Kieffer",
    "Brennan",
    "Wayne",
    "Chris",
    "Sam",
    "Tom",
    "Jack",
    "Luke",
    "Harry",
    "Rhodri",
    "Emyr",
    "Geraint",
    "Huw",
    "Llion",
    "Macsen",
    "Cai",
    "Steffan",
    "Sion",
    "Carwyn",
    "Elis",
    "Gwilym"
   ],
   "lastNames": [
    "Jones",
    "Williams",
    "Davies",
    "Evans",
    "Thomas",
    "Roberts",
    "Lewis",
    "Hughes",
    "Morgan",
    "Griffiths",
    "Edwards",
    "Owen",
    "James",
    "Morris",
    "Price",
    "Rees",
    "Phillips",
    "Jenkins",
    "Lloyd",
    "Powell",
    "Harris",
    "Howells",
    "Parry",
    "Bowen",
    "Pritchard",
    "Vaughan",
    "Bevan",
    "Probert",
    "Pugh",
    "Prosser",
    "Llewellyn",
    "Jarvis",
    "Humphreys",
    "Richards",
    "Matthews",
    "Watkins",
    "John",
    "Rowlands",
    "Ellis",
    "Hopkins",
    "Gough",
    "Gwynne",
    "Meredith",
    "Maddock",
    "Tudor",
    "Bennett",
    "Beynon",
    "Cadwallader",
    "Davis",
    "Francis",
    "George",
    "Hopkin",
    "Isaac",
    "Kendrick",
    "Landeg",
    "Mathias",
    "Nicholas",
    "Perkins",
    "Reynolds",
    "Samuel",
    "Treharne",
    "Wynne",
    "Yorath",
    "Blevins",
    "Craddock",
    "Gittins",
    "Howell"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#c8102e",
     "#00b140"
    ],
    [
     "#ffffff",
     "#00b140"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "SVK",
   "name": "Slovakya",
   "firstNames": [
    "Jakub",
    "Samuel",
    "Adam",
    "Michal",
    "Martin",
    "Tomáš",
    "Lukáš",
    "Peter",
    "Ján",
    "Jozef",
    "Milan",
    "Marek",
    "Patrik",
    "Dávid",
    "Filip",
    "Matej",
    "Róbert",
    "Juraj",
    "Stanislav",
    "Ondrej",
    "Dominik",
    "Erik",
    "Denis",
    "Ľubomír",
    "Vladimír",
    "Miroslav",
    "Pavol",
    "Andrej",
    "Branislav",
    "Dušan",
    "Igor",
    "Ivan",
    "László",
    "Norbert",
    "Oliver",
    "Richard",
    "Šimon",
    "Timotej",
    "Viktor",
    "Zdenko",
    "Matúš",
    "Kristián"
   ],
   "lastNames": [
    "Horváth",
    "Kováč",
    "Varga",
    "Tóth",
    "Nagy",
    "Baláž",
    "Szabó",
    "Molnár",
    "Balog",
    "Lukáč",
    "Novák",
    "Kovács",
    "Polák",
    "Kollár",
    "Oravec",
    "Hudák",
    "Krajčí",
    "Urban",
    "Kučera",
    "Bartoš",
    "Čonka",
    "Gajdoš",
    "Švec",
    "Kráľ",
    "Vavro",
    "Šimko",
    "Mikuláš",
    "Sloboda",
    "Blaho",
    "Pavlík",
    "Hruška",
    "Greguš",
    "Ďurica",
    "Mak",
    "Marko",
    "Hudec",
    "Duda",
    "Kubík",
    "Bielik",
    "Benko",
    "Kováčik",
    "Šulc",
    "Rusnák",
    "Sabo",
    "Rodák",
    "Vavrík",
    "Bednár",
    "Chovanec",
    "Danko",
    "Fabian",
    "Gregor",
    "Holub",
    "Ivanič",
    "Jurčo",
    "Kmeť",
    "Lacko",
    "Majer",
    "Mráz",
    "Ondruš",
    "Paulík",
    "Sedlák",
    "Tkáč",
    "Zelenák",
    "Hlavatý"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#0b4ea2",
     "#ffffff"
    ],
    [
     "#ffffff",
     "#ee1c25"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "UKR",
   "name": "Ukrayna",
   "firstNames": [
    "Oleksandr",
    "Andriy",
    "Serhiy",
    "Volodymyr",
    "Mykola",
    "Ivan",
    "Dmytro",
    "Oleh",
    "Yuriy",
    "Vasyl",
    "Viktor",
    "Mykhailo",
    "Taras",
    "Bohdan",
    "Roman",
    "Vitaliy",
    "Maksym",
    "Artem",
    "Denys",
    "Yevhen",
    "Ruslan",
    "Ihor",
    "Pavlo",
    "Petro",
    "Anatoliy",
    "Vladyslav",
    "Nazar",
    "Ostap",
    "Illia",
    "Danylo",
    "Heorhiy",
    "Oleksiy",
    "Kyrylo",
    "Stanislav",
    "Yaroslav",
    "Tymofiy",
    "Marko",
    "Matviy",
    "Zakhar",
    "Rostyslav",
    "Valeriy",
    "Hryhoriy"
   ],
   "lastNames": [
    "Melnyk",
    "Shevchenko",
    "Kovalenko",
    "Bondarenko",
    "Boyko",
    "Tkachenko",
    "Kravchenko",
    "Kovalchuk",
    "Koval",
    "Oliynyk",
    "Shevchuk",
    "Polishchuk",
    "Bondar",
    "Tkachuk",
    "Moroz",
    "Marchenko",
    "Lysenko",
    "Rudenko",
    "Savchenko",
    "Petrenko",
    "Kravchuk",
    "Klymenko",
    "Pavlenko",
    "Savchuk",
    "Kuzmenko",
    "Shvets",
    "Havrylyuk",
    "Ivanov",
    "Kharchenko",
    "Ponomarenko",
    "Melnychuk",
    "Vasylenko",
    "Mazur",
    "Khomenko",
    "Levchenko",
    "Karpenko",
    "Kushnir",
    "Sydorenko",
    "Romanyuk",
    "Martynyuk",
    "Kostenko",
    "Pavlyuk",
    "Tkach",
    "Panchenko",
    "Yurchenko",
    "Kolesnyk",
    "Humenyuk",
    "Nazarenko",
    "Kostyuk",
    "Prykhodko",
    "Honcharenko",
    "Fedorenko",
    "Semenyuk",
    "Tereshchenko",
    "Kulyk",
    "Yakovenko",
    "Zinchenko",
    "Dmytrenko",
    "Babenko",
    "Hrytsenko",
    "Stepanenko",
    "Zaychenko"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ffd700",
     "#0057b7"
    ],
    [
     "#0057b7",
     "#ffd700"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  },
  {
   "code": "GEO",
   "name": "Gürcistan",
   "firstNames": [
    "Giorgi",
    "Davit",
    "Luka",
    "Nika",
    "Saba",
    "Lasha",
    "Levan",
    "Irakli",
    "Zurab",
    "Tornike",
    "Giga",
    "Guram",
    "Otar",
    "Vakhtang",
    "Shota",
    "Mamuka",
    "Nodar",
    "Temur",
    "Revaz",
    "Mikheil",
    "Aleksandre",
    "Beka",
    "Budu",
    "Khvicha",
    "Jaba",
    "Valeri",
    "Zviad",
    "Gocha",
    "Kakha",
    "Tamaz",
    "Avtandil",
    "Soso",
    "Sandro",
    "Anzor",
    "Badri",
    "Demetre",
    "Ilia",
    "Jano",
    "Koba",
    "Merab",
    "Vazha",
    "Archil"
   ],
   "lastNames": [
    "Beridze",
    "Kapanadze",
    "Gelashvili",
    "Maisuradze",
    "Giorgadze",
    "Lomidze",
    "Tsiklauri",
    "Bolkvadze",
    "Nozadze",
    "Khutsishvili",
    "Shengelia",
    "Abuladze",
    "Mikeladze",
    "Tabatadze",
    "Mchedlishvili",
    "Dzneladze",
    "Chikovani",
    "Gogoladze",
    "Kobakhidze",
    "Kiknadze",
    "Lobzhanidze",
    "Japaridze",
    "Gabunia",
    "Chkheidze",
    "Tsereteli",
    "Kvirkvelia",
    "Kashia",
    "Kankava",
    "Dvali",
    "Daushvili",
    "Aburjania",
    "Arveladze",
    "Kaladze",
    "Ketsbaia",
    "Kinkladze",
    "Jorbenadze",
    "Gvilia",
    "Okriashvili",
    "Papunashvili",
    "Qazaishvili",
    "Chakvetadze",
    "Zivzivadze",
    "Mikautadze",
    "Kochorashvili",
    "Mekvabishvili",
    "Davitashvili",
    "Gugeshashvili",
    "Loria",
    "Sigua",
    "Tsitaishvili",
    "Gocholeishvili",
    "Shubitidze",
    "Margvelashvili",
    "Svanidze",
    "Tsertsvadze",
    "Gogichaishvili",
    "Kharaishvili",
    "Natsvlishvili",
    "Tavadze",
    "Basilashvili",
    "Gurgenidze",
    "Mamardashvili"
   ],
   "blockedNames": [],
   "cities": [],
   "clubPatterns": [],
   "clubWords": [],
   "blockedClubs": [],
   "colors": [
    [
     "#ffffff",
     "#da291c"
    ],
    [
     "#da291c",
     "#ffffff"
    ]
   ],
   "leagues": [],
   "wealth": 1,
   "foreignLimit": 0
  }
 ]
};
