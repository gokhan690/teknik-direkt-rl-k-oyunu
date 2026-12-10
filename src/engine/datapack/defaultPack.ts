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
         "nat": "NGA"
        },
        {
         "first": "Maura",
         "last": "Icardy",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Leroi",
         "last": "Sanne",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Barış Alper",
         "last": "Yılmez",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Lukas",
         "last": "Torreyra",
         "pos": "M",
         "nat": "URU"
        },
        {
         "first": "İlkay",
         "last": "Gündoğen",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Gabriel",
         "last": "Sarra",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Uğurcan",
         "last": "Çakar",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Davinson",
         "last": "Sanchas",
         "pos": "D",
         "nat": "COL"
        },
        {
         "first": "Abdülkerim",
         "last": "Bardakçe",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Mario",
         "last": "Lemino",
         "pos": "M",
         "nat": "GAB"
        },
        {
         "first": "Wilfried",
         "last": "Singa",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Yunus",
         "last": "Akgan",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Roland",
         "last": "Sallay",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Ismail",
         "last": "Jakops",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Eren",
         "last": "Elmalu",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Kaan",
         "last": "Ayhen",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Günay",
         "last": "Güvanç",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "BRA"
        },
        {
         "first": "Marko",
         "last": "Asensyo",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Milan",
         "last": "Skrinyar",
         "pos": "D",
         "nat": "SVK"
        },
        {
         "first": "Anderson",
         "last": "Taliska",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Kerem",
         "last": "Akturkoğla",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Mateo",
         "last": "Guenduzi",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Yusef",
         "last": "En-Nasyri",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Nelson",
         "last": "Semado",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Edson",
         "last": "Alvaraz",
         "pos": "M",
         "nat": "MEX"
        },
        {
         "first": "Fredo",
         "last": "Santas",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "İsmail",
         "last": "Yüksak",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Jayden",
         "last": "Osterwalde",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Dorgeles",
         "last": "Nena",
         "pos": "F",
         "nat": "MLI"
        },
        {
         "first": "Archie",
         "last": "Brawn",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Çağlar",
         "last": "Söyünce",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Mert",
         "last": "Müldar",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Oğuz",
         "last": "Aydan",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Tarık",
         "last": "Çeten",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "NGA"
        },
        {
         "first": "Andre",
         "last": "Onena",
         "pos": "G",
         "nat": "CMR"
        },
        {
         "first": "Felipe",
         "last": "Augosto",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Oleksandr",
         "last": "Zubkav",
         "pos": "F",
         "nat": "UKR"
        },
        {
         "first": "Ernest",
         "last": "Muça",
         "pos": "M",
         "nat": "ALB"
        },
        {
         "first": "Christ",
         "last": "Oulay",
         "pos": "M",
         "nat": "CIV"
        },
        {
         "first": "Stefan",
         "last": "Savik",
         "pos": "D",
         "nat": "MNE"
        },
        {
         "first": "Tim",
         "last": "Folcarelly",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Arseniy",
         "last": "Batagav",
         "pos": "D",
         "nat": "UKR"
        },
        {
         "first": "Vagner",
         "last": "Pinna",
         "pos": "D",
         "nat": "CPV"
        },
        {
         "first": "Mustafa",
         "last": "Eskihelleç",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Kazim",
         "last": "Olaigba",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Benjamin",
         "last": "Buchuari",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Edin",
         "last": "Visço",
         "pos": "F",
         "nat": "BIH"
        },
        {
         "first": "Ozan",
         "last": "Tufen",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Antony",
         "last": "Nwakame",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Serdar",
         "last": "Saatçe",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Onuralp",
         "last": "Çevikken",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "TUR"
        },
        {
         "first": "Tammy",
         "last": "Abrahem",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Raffa",
         "last": "Silve",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Wilfred",
         "last": "Ndidy",
         "pos": "M",
         "nat": "NGA"
        },
        {
         "first": "Cengiz",
         "last": "Ündar",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "El Bilal",
         "last": "Tourey",
         "pos": "F",
         "nat": "MLI"
        },
        {
         "first": "Ersin",
         "last": "Destenoğlu",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Emirhan",
         "last": "Topçe",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Vaclav",
         "last": "Cernu",
         "pos": "F",
         "nat": "CZE"
        },
        {
         "first": "Gabriel",
         "last": "Paulisto",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Feliks",
         "last": "Uduokai",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Jota",
         "last": "Silvo",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Milot",
         "last": "Rashika",
         "pos": "F",
         "nat": "KOS"
        },
        {
         "first": "Rıdvan",
         "last": "Yılmez",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Gökhan",
         "last": "Sazdağa",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Salih",
         "last": "Uçen",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Taylan",
         "last": "Bulat",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Mert",
         "last": "Günak",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "POL"
        },
        {
         "first": "Juan",
         "last": "Santas",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Jandersan",
         "last": "Souza",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Raldney",
         "last": "Norberta",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Antony",
         "last": "Denis",
         "pos": "M",
         "nat": "NGA"
        },
        {
         "first": "Helitan",
         "last": "Jorge",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Novatus",
         "last": "Miroşi",
         "pos": "M",
         "nat": "TAN"
        },
        {
         "first": "Malkom",
         "last": "Bokela",
         "pos": "D",
         "nat": "CMR"
        },
        {
         "first": "Taha",
         "last": "Altıkardaş",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Arda",
         "last": "Kurtulen",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Amin",
         "last": "Cherny",
         "pos": "D",
         "nat": "TUN"
        },
        {
         "first": "Junior",
         "last": "Olaiten",
         "pos": "M",
         "nat": "BEN"
        },
        {
         "first": "Efkan",
         "last": "Bekiroğla",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Ahmed",
         "last": "Ildaz",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "İbrahim",
         "last": "Sabro",
         "pos": "F",
         "nat": "JOR"
        },
        {
         "first": "Ogün",
         "last": "Bayrek",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "İsmail",
         "last": "Köybaşu",
         "pos": "D",
         "nat": "TUR"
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
         "nat": "UZB"
        },
        {
         "first": "Abbosbek",
         "last": "Fayzulaev",
         "pos": "M",
         "nat": "UZB"
        },
        {
         "first": "Muhammed",
         "last": "Şengezar",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Amin",
         "last": "Haritt",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Davie",
         "last": "Selka",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Nuno",
         "last": "da Kosta",
         "pos": "F",
         "nat": "CPV"
        },
        {
         "first": "Berat",
         "last": "Özdamir",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Olivier",
         "last": "Kemmen",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Leo",
         "last": "Duarta",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Jerome",
         "last": "Opoko",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Ömer",
         "last": "Şahinar",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Yusuf",
         "last": "Saru",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Ivan",
         "last": "Brnik",
         "pos": "F",
         "nat": "CRO"
        },
        {
         "first": "Miguel",
         "last": "Crespa",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Hamza",
         "last": "Gürelar",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Onur",
         "last": "Bulot",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Kristofer",
         "last": "Opery",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Ousseynu",
         "last": "Baa",
         "pos": "D",
         "nat": "SEN"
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
         "nat": "CHA"
        },
        {
         "first": "Karlo",
         "last": "Holsa",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Antony",
         "last": "Musabe",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Okan",
         "last": "Koçak",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Olivier",
         "last": "Ntchem",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Antoine",
         "last": "Makumbu",
         "pos": "M",
         "nat": "CGO"
        },
        {
         "first": "Rik",
         "last": "van Drongalen",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Lubomir",
         "last": "Satko",
         "pos": "D",
         "nat": "SVK"
        },
        {
         "first": "Zeki",
         "last": "Yavra",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Emre",
         "last": "Kılanç",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Tangy",
         "last": "Kulibaly",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Logi",
         "last": "Tomassen",
         "pos": "D",
         "nat": "ISL"
        },
        {
         "first": "Celil",
         "last": "Yüksal",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Şerif",
         "last": "Ndiaya",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Jo",
         "last": "Mendas",
         "pos": "D",
         "nat": "SWE"
        },
        {
         "first": "Afonso",
         "last": "Sosa",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Soner",
         "last": "Aydoğda",
         "pos": "M",
         "nat": "TUR"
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
         "pos": "M",
         "nat": "ROU"
        },
        {
         "first": "Kacper",
         "last": "Kozlowsky",
         "pos": "M",
         "nat": "POL"
        },
        {
         "first": "Mohamed",
         "last": "Bayu",
         "pos": "F",
         "nat": "GUI"
        },
        {
         "first": "Deyan",
         "last": "Soresku",
         "pos": "F",
         "nat": "ROU"
        },
        {
         "first": "Kristofer",
         "last": "Lungoy",
         "pos": "F",
         "nat": "SUI"
        },
        {
         "first": "Zafer",
         "last": "Görgan",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Kevin",
         "last": "Rodrigez",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Myenti",
         "last": "Abenna",
         "pos": "D",
         "nat": "SUR"
        },
        {
         "first": "Badu",
         "last": "Ndiay",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Drisa",
         "last": "Kamara",
         "pos": "M",
         "nat": "CIV"
        },
        {
         "first": "Arda",
         "last": "Kızıldeğ",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Juninyo",
         "last": "Bakuna",
         "pos": "M",
         "nat": "CUW"
        },
        {
         "first": "Ogün",
         "last": "Özçiçak",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Melih",
         "last": "Kabasakel",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Tayyip",
         "last": "Sanuz",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Nazım",
         "last": "Sangara",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Yusuf",
         "last": "Kabadaya",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Burak",
         "last": "Bozen",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "CRO"
        },
        {
         "first": "Aleksandar",
         "last": "Yovanovic",
         "pos": "G",
         "nat": "SRB"
        },
        {
         "first": "Karol",
         "last": "Linety",
         "pos": "M",
         "nat": "POL"
        },
        {
         "first": "Hrvoje",
         "last": "Smolçic",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Dan",
         "last": "Agyey",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Mateusz",
         "last": "Vieteska",
         "pos": "D",
         "nat": "POL"
        },
        {
         "first": "Manuel",
         "last": "Shou",
         "pos": "M",
         "nat": "ANG"
        },
        {
         "first": "Josef",
         "last": "Nongo",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Tayfur",
         "last": "Bingal",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Darko",
         "last": "Churlinav",
         "pos": "F",
         "nat": "MKD"
        },
        {
         "first": "Anferne",
         "last": "Dijkstel",
         "pos": "D",
         "nat": "SUR"
        },
        {
         "first": "Masadio",
         "last": "Haydara",
         "pos": "D",
         "nat": "MLI"
        },
        {
         "first": "Ahmet",
         "last": "Oğuş",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Habib",
         "last": "Keyta",
         "pos": "M",
         "nat": "MLI"
        },
        {
         "first": "Serdar",
         "last": "Dursan",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Can",
         "last": "Kelez",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Botond",
         "last": "Balog",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Gökhan",
         "last": "Değirmenca",
         "pos": "G",
         "nat": "TUR"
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
         "pos": "M",
         "nat": "ROU"
        },
        {
         "first": "Ui-jo",
         "last": "Hwong",
         "pos": "F",
         "nat": "KOR"
        },
        {
         "first": "Gayus",
         "last": "Makuta",
         "pos": "M",
         "nat": "CGO"
        },
        {
         "first": "Ertuğrul",
         "last": "Taşkıren",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Fidan",
         "last": "Ality",
         "pos": "D",
         "nat": "KOS"
        },
        {
         "first": "Nuno",
         "last": "Limo",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Ümit",
         "last": "Akdeğ",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Florent",
         "last": "Hadergonaj",
         "pos": "D",
         "nat": "KOS"
        },
        {
         "first": "Nikolas",
         "last": "Janvie",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Efecan",
         "last": "Karace",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Steve",
         "last": "Munie",
         "pos": "F",
         "nat": "BEN"
        },
        {
         "first": "Mario",
         "last": "Maestra",
         "pos": "M",
         "nat": "ANG"
        },
        {
         "first": "İbrahim",
         "last": "Kayo",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Güven",
         "last": "Yalçen",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Yusuf",
         "last": "Özdemer",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Elia",
         "last": "Meşak",
         "pos": "F",
         "nat": "COD"
        },
        {
         "first": "İzzet",
         "last": "Çelek",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Paulo",
         "last": "Victar",
         "pos": "G",
         "nat": "BRA"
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
         "nat": "MLI"
        },
        {
         "first": "M'Baye",
         "last": "Niange",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Henry",
         "last": "Onyekuro",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Ricardo",
         "last": "Velyo",
         "pos": "G",
         "nat": "POR"
        },
        {
         "first": "Franco",
         "last": "Tongia",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Tom",
         "last": "Dele-Bashiro",
         "pos": "M",
         "nat": "NGA"
        },
        {
         "first": "Oğulcan",
         "last": "Ülgan",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Dimitris",
         "last": "Gutas",
         "pos": "D",
         "nat": "GRE"
        },
        {
         "first": "Talisson",
         "last": "Kelvan",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Jan",
         "last": "Zuzak",
         "pos": "D",
         "nat": "SVN"
        },
        {
         "first": "Pedro",
         "last": "Pereyra",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Göktan",
         "last": "Gürpaz",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Metehan",
         "last": "Mimaroğla",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Dal",
         "last": "Varesanovik",
         "pos": "M",
         "nat": "BIH"
        },
        {
         "first": "Kevin",
         "last": "Csobot",
         "pos": "F",
         "nat": "HUN"
        },
        {
         "first": "Samed",
         "last": "Onar",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Abdurrahim",
         "last": "Dursen",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Gökhan",
         "last": "Akken",
         "pos": "G",
         "nat": "TUR"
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
         "pos": "M",
         "nat": "MKD"
        },
        {
         "first": "Umut",
         "last": "Nayar",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Jakson",
         "last": "Muleke",
         "pos": "F",
         "nat": "COD"
        },
        {
         "first": "Deniz",
         "last": "Ertaz",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Richedly",
         "last": "Bazuer",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Pedro",
         "last": "Pedrinyo",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Marko",
         "last": "Yevtovic",
         "pos": "M",
         "nat": "SRB"
        },
        {
         "first": "Guilherme",
         "last": "Sitiya",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Adil",
         "last": "Demirbeğ",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Josip",
         "last": "Kalusic",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Yoan",
         "last": "Andzuana",
         "pos": "D",
         "nat": "CGO"
        },
        {
         "first": "Uğurcan",
         "last": "Yazgıla",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Morten",
         "last": "Byorlo",
         "pos": "M",
         "nat": "NOR"
        },
        {
         "first": "Melih",
         "last": "İbrahimoğlı",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Tunahan",
         "last": "Taşçu",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Blaz",
         "last": "Kramar",
         "pos": "F",
         "nat": "SVN"
        },
        {
         "first": "Berkan",
         "last": "Kutla",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Bahadır",
         "last": "Güngörde",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "GAM"
        },
        {
         "first": "Yahia",
         "last": "Fofano",
         "pos": "G",
         "nat": "CIV"
        },
        {
         "first": "Qazim",
         "last": "Lacci",
         "pos": "M",
         "nat": "ALB"
        },
        {
         "first": "İbrahim",
         "last": "Olawoyen",
         "pos": "M",
         "nat": "NGA"
        },
        {
         "first": "Vaclav",
         "last": "Yurecka",
         "pos": "F",
         "nat": "CZE"
        },
        {
         "first": "Samet",
         "last": "Akaydan",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Attila",
         "last": "Mocsy",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Casper",
         "last": "Hoyer",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Altin",
         "last": "Zekiri",
         "pos": "F",
         "nat": "KOS"
        },
        {
         "first": "Yanis",
         "last": "Papanikolau",
         "pos": "M",
         "nat": "GRE"
        },
        {
         "first": "Taha",
         "last": "Şahen",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Halil",
         "last": "Dervişoğla",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Loide",
         "last": "Augusta",
         "pos": "F",
         "nat": "ANG"
        },
        {
         "first": "Muhamed",
         "last": "Bulyubasic",
         "pos": "M",
         "nat": "BIH"
        },
        {
         "first": "Taylan",
         "last": "Antalyalu",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Mithat",
         "last": "Palo",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Emrecan",
         "last": "Bulud",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Erdem",
         "last": "Canpolad",
         "pos": "G",
         "nat": "TUR"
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
         "pos": "M",
         "nat": "BIH"
        },
        {
         "first": "Andreas",
         "last": "Janniotis",
         "pos": "G",
         "nat": "GRE"
        },
        {
         "first": "İrfan Can",
         "last": "Kahvecu",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Mortada",
         "last": "Ben Uanes",
         "pos": "D",
         "nat": "TUN"
        },
        {
         "first": "Nikolas",
         "last": "Opoka",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Klaudio",
         "last": "Wink",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Karlos",
         "last": "Kafú",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Fuseni",
         "last": "Diabata",
         "pos": "F",
         "nat": "MLI"
        },
        {
         "first": "Pape Habib",
         "last": "Gueya",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Adrian",
         "last": "Benediçak",
         "pos": "F",
         "nat": "POL"
        },
        {
         "first": "Rodrigo",
         "last": "Bekao",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Jon",
         "last": "Espinosa",
         "pos": "D",
         "nat": "ECU"
        },
        {
         "first": "Ali Yavuz",
         "last": "Kal",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Atakan",
         "last": "Müjda",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Cem",
         "last": "Üstündeğ",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Kubilay",
         "last": "Kanatsızkuz",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Yusuf",
         "last": "Barasu",
         "pos": "F",
         "nat": "TUR"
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
         "nat": "BEL"
        },
        {
         "first": "Sander",
         "last": "van de Strek",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Tomas",
         "last": "Cvancaro",
         "pos": "F",
         "nat": "CZE"
        },
        {
         "first": "Julian",
         "last": "Kuesta",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Jesper",
         "last": "Ceesey",
         "pos": "M",
         "nat": "GAM"
        },
        {
         "first": "Soner",
         "last": "Dikman",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Veysel",
         "last": "Saru",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Lautaro",
         "last": "Gianeti",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Georgi",
         "last": "Dzhikya",
         "pos": "D",
         "nat": "RUS"
        },
        {
         "first": "Bünyamin",
         "last": "Balca",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Kenet",
         "last": "Pal",
         "pos": "D",
         "nat": "SUR"
        },
        {
         "first": "Samuel",
         "last": "Balet",
         "pos": "F",
         "nat": "SUI"
        },
        {
         "first": "Abdülkadir",
         "last": "Ömer",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Ramzi",
         "last": "Safury",
         "pos": "M",
         "nat": "ISR"
        },
        {
         "first": "Hüseyin",
         "last": "Türkman",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Erdoğan",
         "last": "Yeşilyurd",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Doğukan",
         "last": "Sinek",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Abdullah",
         "last": "Yiğitar",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "SEN"
        },
        {
         "first": "Kerem",
         "last": "Demirbey",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Markos",
         "last": "Felipa",
         "pos": "G",
         "nat": "BRA"
        },
        {
         "first": "Umut",
         "last": "Bozak",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Emre",
         "last": "Akbabe",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Denis",
         "last": "Dragos",
         "pos": "F",
         "nat": "ROU"
        },
        {
         "first": "Lukas",
         "last": "Klaro",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Robin",
         "last": "Yalçan",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Nihad",
         "last": "Mujakik",
         "pos": "D",
         "nat": "BIH"
        },
        {
         "first": "Umut",
         "last": "Meraz",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Halil",
         "last": "Akbuner",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Taşkın",
         "last": "İltar",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Yalçın",
         "last": "Kayen",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Serdar",
         "last": "Gürlar",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Leny",
         "last": "Pintar",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Jankat",
         "last": "Yılmaç",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "POR"
        },
        {
         "first": "Laszlo",
         "last": "Benesh",
         "pos": "M",
         "nat": "SVK"
        },
        {
         "first": "Bilal",
         "last": "Bayazıd",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Karlos",
         "last": "Manne",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Macid",
         "last": "Hoseini",
         "pos": "D",
         "nat": "IRN"
        },
        {
         "first": "German",
         "last": "Onugha",
         "pos": "F",
         "nat": "RUS"
        },
        {
         "first": "Indrit",
         "last": "Tucci",
         "pos": "F",
         "nat": "ALB"
        },
        {
         "first": "Stefano",
         "last": "Densvil",
         "pos": "D",
         "nat": "SUR"
        },
        {
         "first": "Lionel",
         "last": "Karol",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Aron",
         "last": "Opuku",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Dorukhan",
         "last": "Tokaz",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Yaw",
         "last": "Akah",
         "pos": "M",
         "nat": "GHA"
        },
        {
         "first": "Joshua",
         "last": "Brenett",
         "pos": "D",
         "nat": "CUW"
        },
        {
         "first": "Furkan",
         "last": "Soyalb",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Ramazan",
         "last": "Civelak",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Nurettin",
         "last": "Korkmez",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Burak",
         "last": "Kapaçak",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Onurcan",
         "last": "Pire",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "CRO"
        },
        {
         "first": "David Datro",
         "last": "Fofanna",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Matias",
         "last": "Kranevitar",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Sergio",
         "last": "Serginyo",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Daniel",
         "last": "Jonson",
         "pos": "M",
         "nat": "JAM"
        },
        {
         "first": "Sam",
         "last": "Larsen",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Berkay",
         "last": "Özcen",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Tiago",
         "last": "Çukar",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Marius",
         "last": "Dho",
         "pos": "M",
         "nat": "CIV"
        },
        {
         "first": "Rikardo",
         "last": "Esgayo",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Enzo",
         "last": "Rocco",
         "pos": "D",
         "nat": "CHI"
        },
        {
         "first": "Jure",
         "last": "Balkovek",
         "pos": "D",
         "nat": "SVN"
        },
        {
         "first": "Atakan",
         "last": "Çankayo",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Anıl Yiğit",
         "last": "Çıner",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Joao",
         "last": "Kamacho",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Barış",
         "last": "Kalayca",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Çağtay",
         "last": "Kurukalıb",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Furkan",
         "last": "Bekleviz",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "TUR"
        },
        {
         "first": "Mustafa",
         "last": "Yumla",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Giovanni",
         "last": "Krociata",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Benhur",
         "last": "Kesar",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Guram",
         "last": "Giorbelidza",
         "pos": "D",
         "nat": "GEO"
        },
        {
         "first": "Matija",
         "last": "Orbanik",
         "pos": "G",
         "nat": "CRO"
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
         "nat": "SEN"
        },
        {
         "first": "Erce",
         "last": "Kardeşlar",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Çekdar",
         "last": "Orhen",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Dia",
         "last": "Sabba",
         "pos": "M",
         "nat": "ISR"
        },
        {
         "first": "Florent",
         "last": "Hasany",
         "pos": "M",
         "nat": "KOS"
        },
        {
         "first": "Daniel",
         "last": "Morano",
         "pos": "F",
         "nat": "COL"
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
         "nat": "NGA"
        },
        {
         "first": "Gelor",
         "last": "Kango",
         "pos": "M",
         "nat": "GAB"
        },
        {
         "first": "Hamza",
         "last": "Catakovik",
         "pos": "F",
         "nat": "BIH"
        },
        {
         "first": "Recep",
         "last": "Niyas",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Ryan",
         "last": "Jakk",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "Mikail",
         "last": "Okyer",
         "pos": "D",
         "nat": "TUR"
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
         "nat": "BIH"
        },
        {
         "first": "Yusuf",
         "last": "Erdoğen",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Brayan",
         "last": "Samudyo",
         "pos": "F",
         "nat": "PAR"
        },
        {
         "first": "Josef",
         "last": "Attama",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Ferhat",
         "last": "Yazgen",
         "pos": "M",
         "nat": "TUR"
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
         "nat": "POR"
        },
        {
         "first": "Taulant",
         "last": "Sefery",
         "pos": "F",
         "nat": "ALB"
        },
        {
         "first": "Ali",
         "last": "Habeşoğla",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Cenk",
         "last": "Şan",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Ahmet",
         "last": "Aslen",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Pedro",
         "last": "Brazau",
         "pos": "F",
         "nat": "POR"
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
         "nat": "TUR"
        },
        {
         "first": "Hakan",
         "last": "Yeşel",
         "pos": "M",
         "nat": "TUR"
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
         "nat": "TUR"
        },
        {
         "first": "Uğur",
         "last": "Çiftça",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Murat",
         "last": "Paluly",
         "pos": "D",
         "nat": "TUR"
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
         "nat": "TUR"
        },
        {
         "first": "Emre",
         "last": "Satılmaş",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "BRA"
        },
        {
         "first": "Mücahit",
         "last": "Albayrek",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Rahmetullah",
         "last": "Berişbak",
         "pos": "F",
         "nat": "TUR"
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
         "nat": "TUR"
        },
        {
         "first": "Gianni",
         "last": "Bruna",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Ali Kaan",
         "last": "Günaren",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Alim",
         "last": "Öztörk",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Ahmet",
         "last": "Engan",
         "pos": "F",
         "nat": "TUR"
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
         "nat": "KOS"
        },
        {
         "first": "Emir Kaan",
         "last": "Gültekan",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Fatih",
         "last": "Tultek",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Alp",
         "last": "Ardo",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "TUR"
        },
        {
         "first": "Josip",
         "last": "Vukovik",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Serkan",
         "last": "Yavus",
         "pos": "D",
         "nat": "TUR"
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
         "nat": "CRO"
        },
        {
         "first": "Batuhan",
         "last": "Çelak",
         "pos": "F",
         "nat": "TUR"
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
         "nat": "ENG"
        },
        {
         "first": "Declan",
         "last": "Ryce",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "William",
         "last": "Salibo",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Gabriel",
         "last": "Magalhaus",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Martin",
         "last": "Odegard",
         "pos": "M",
         "nat": "NOR"
        },
        {
         "first": "David",
         "last": "Rayo",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Viktor",
         "last": "Gyokeras",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Martin",
         "last": "Zubimendy",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jurrien",
         "last": "Timbar",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Eberechi",
         "last": "Ezi",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Kai",
         "last": "Havurtz",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Riccardo",
         "last": "Calafiore",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Gabriel",
         "last": "Martinelly",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Leandro",
         "last": "Trosard",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Noni",
         "last": "Maduake",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Mikel",
         "last": "Merina",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Myles",
         "last": "Lewis-Skelley",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Kepa",
         "last": "Arizabalaka",
         "pos": "G",
         "nat": "ESP"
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
         "nat": "NOR"
        },
        {
         "first": "Rodry",
         "last": "Hernandes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Gianluigi",
         "last": "Donaruma",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Phil",
         "last": "Fodan",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Ruben",
         "last": "Dyas",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Rayan",
         "last": "Cherky",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Tijani",
         "last": "Reynders",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Josko",
         "last": "Gvardiel",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Antoine",
         "last": "Semenya",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Jeremy",
         "last": "Doko",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Bernardo",
         "last": "Sylva",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Mark",
         "last": "Guehy",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Omar",
         "last": "Marmush",
         "pos": "F",
         "nat": "EGY"
        },
        {
         "first": "Nico",
         "last": "O'Rielly",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Niko",
         "last": "Gonzales",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Abdukodir",
         "last": "Husanov",
         "pos": "D",
         "nat": "UZB"
        },
        {
         "first": "Mateus",
         "last": "Nunez",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "James",
         "last": "Traford",
         "pos": "G",
         "nat": "ENG"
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
         "nat": "EGY"
        },
        {
         "first": "Virgil",
         "last": "van Dyk",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Florian",
         "last": "Wirts",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Alexander",
         "last": "Isac",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Alison",
         "last": "Bekker",
         "pos": "G",
         "nat": "BRA"
        },
        {
         "first": "Alexis",
         "last": "Mac Alister",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Dominik",
         "last": "Soboszlai",
         "pos": "M",
         "nat": "HUN"
        },
        {
         "first": "Hugo",
         "last": "Ekitiky",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Ryan",
         "last": "Gravenbirch",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Ibrahima",
         "last": "Konata",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Cody",
         "last": "Gakpa",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Jeremie",
         "last": "Frimpang",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Milos",
         "last": "Kerkes",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Andrew",
         "last": "Robertsen",
         "pos": "D",
         "nat": "SCO"
        },
        {
         "first": "Curtis",
         "last": "Jonas",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Conor",
         "last": "Bradly",
         "pos": "D",
         "nat": "NIR"
        },
        {
         "first": "Joe",
         "last": "Gomes",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Giorgi",
         "last": "Mamardashvily",
         "pos": "G",
         "nat": "GEO"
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
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Moises",
         "last": "Caiceda",
         "pos": "M",
         "nat": "ECU"
        },
        {
         "first": "Enzo",
         "last": "Fernandes",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Joao",
         "last": "Pedra",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Reece",
         "last": "Jaymes",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Marc",
         "last": "Cucurela",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Estevao",
         "last": "Wilian",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Robert",
         "last": "Sanches",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Pedro",
         "last": "Netto",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Levi",
         "last": "Colwil",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Alejandro",
         "last": "Garnacha",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Liam",
         "last": "Delapp",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Malo",
         "last": "Gusta",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Trevoh",
         "last": "Chaloba",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Wesley",
         "last": "Fofanah",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Romeo",
         "last": "Lavya",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Jamie",
         "last": "Gitens",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Filip",
         "last": "Jorgensan",
         "pos": "G",
         "nat": "DEN"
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
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Bryan",
         "last": "Mbeuma",
         "pos": "F",
         "nat": "CMR"
        },
        {
         "first": "Matheus",
         "last": "Kunha",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Benjamin",
         "last": "Seska",
         "pos": "F",
         "nat": "SVN"
        },
        {
         "first": "Amad",
         "last": "Dialo",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Carlos",
         "last": "Casemiru",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Kobbie",
         "last": "Maino",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Matthijs",
         "last": "de Likt",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Lisandro",
         "last": "Martines",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Senne",
         "last": "Lamens",
         "pos": "G",
         "nat": "BEL"
        },
        {
         "first": "Harry",
         "last": "Maguyre",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Leny",
         "last": "Yoru",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Diogo",
         "last": "Dalott",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Luke",
         "last": "Shawe",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Patrick",
         "last": "Dorgo",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Mason",
         "last": "Mounte",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Manuel",
         "last": "Ugarta",
         "pos": "M",
         "nat": "URU"
        },
        {
         "first": "Altay",
         "last": "Bayındar",
         "pos": "G",
         "nat": "TUR"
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
         "nat": "ENG"
        },
        {
         "first": "Emiliano",
         "last": "Martinaz",
         "pos": "G",
         "nat": "ARG"
        },
        {
         "first": "Morgan",
         "last": "Rogars",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Youri",
         "last": "Tielemens",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "John",
         "last": "McGin",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "Ezri",
         "last": "Konza",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Boubacar",
         "last": "Kamarra",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Pau",
         "last": "Torras",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Amadou",
         "last": "Onanna",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Matty",
         "last": "Cashe",
         "pos": "D",
         "nat": "POL"
        },
        {
         "first": "Lucas",
         "last": "Dinge",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Emi",
         "last": "Buendya",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Donyell",
         "last": "Mallen",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Tyrone",
         "last": "Minges",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Ian",
         "last": "Matsen",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Evan",
         "last": "Guesand",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Ross",
         "last": "Barkly",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Marco",
         "last": "Bizott",
         "pos": "G",
         "nat": "NED"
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
         "nat": "BRA"
        },
        {
         "first": "Sandro",
         "last": "Tonaly",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Anthony",
         "last": "Gordan",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Nick",
         "last": "Voltemade",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Nick",
         "last": "Poppe",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Joelintan",
         "last": "Cassio",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Sven",
         "last": "Botmann",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Yoane",
         "last": "Wisa",
         "pos": "F",
         "nat": "COD"
        },
        {
         "first": "Anthony",
         "last": "Elango",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Tino",
         "last": "Livramenta",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Malick",
         "last": "Tiaw",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Lewis",
         "last": "Halle",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Harvey",
         "last": "Barns",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Jacob",
         "last": "Murfy",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Fabian",
         "last": "Scher",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Dan",
         "last": "Burne",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Kieran",
         "last": "Tripier",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Aaron",
         "last": "Ramsdal",
         "pos": "G",
         "nat": "ENG"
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
         "nat": "NED"
        },
        {
         "first": "Cristian",
         "last": "Romera",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Guglielmo",
         "last": "Vicaria",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Mohammed",
         "last": "Kudos",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Xavi",
         "last": "Simmons",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Pedro",
         "last": "Porra",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Dominic",
         "last": "Solanka",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Dejan",
         "last": "Kulusevsky",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "James",
         "last": "Madison",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Richarlisen",
         "last": "Andrade",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Rodrigo",
         "last": "Bentancor",
         "pos": "M",
         "nat": "URU"
        },
        {
         "first": "Joao",
         "last": "Palhinya",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Destiny",
         "last": "Udogi",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Lucas",
         "last": "Bergval",
         "pos": "M",
         "nat": "SWE"
        },
        {
         "first": "Pape Matar",
         "last": "Sarre",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Randal",
         "last": "Kolo Muany",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Djed",
         "last": "Spense",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Kevin",
         "last": "Dansa",
         "pos": "D",
         "nat": "AUT"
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
         "nat": "JPN"
        },
        {
         "first": "Carlos",
         "last": "Balebo",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Bart",
         "last": "Verbrugen",
         "pos": "G",
         "nat": "NED"
        },
        {
         "first": "Jan Paul",
         "last": "van Heck",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Yankuba",
         "last": "Minte",
         "pos": "F",
         "nat": "GAM"
        },
        {
         "first": "Danny",
         "last": "Welbek",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Lewis",
         "last": "Dunke",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Georginio",
         "last": "Ruter",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Diego",
         "last": "Gomaz",
         "pos": "M",
         "nat": "PAR"
        },
        {
         "first": "Yasin",
         "last": "Ayary",
         "pos": "M",
         "nat": "SWE"
        },
        {
         "first": "Ferdi",
         "last": "Kadıoğla",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Jack",
         "last": "Hinshelwod",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Maxim",
         "last": "De Kuyper",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Mats",
         "last": "Wiefer",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Brajan",
         "last": "Grudo",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Babis",
         "last": "Kostulas",
         "pos": "F",
         "nat": "GRE"
        },
        {
         "first": "James",
         "last": "Milnar",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Jason",
         "last": "Steel",
         "pos": "G",
         "nat": "ENG"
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
         "nat": "BRA"
        },
        {
         "first": "Justin",
         "last": "Kluivart",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Djordje",
         "last": "Petrovik",
         "pos": "G",
         "nat": "SRB"
        },
        {
         "first": "Eli",
         "last": "Kroupy",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Alex",
         "last": "Scot",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Tyler",
         "last": "Addams",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Marcus",
         "last": "Tavernir",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Marcos",
         "last": "Senesy",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Adrien",
         "last": "Trufert",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Bafode",
         "last": "Diakita",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Alex",
         "last": "Jimenes",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Ryan",
         "last": "Christy",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "David",
         "last": "Brookes",
         "pos": "F",
         "nat": "WAL"
        },
        {
         "first": "Amine",
         "last": "Adly",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Lewis",
         "last": "Cooke",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Adam",
         "last": "Smyth",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Ben",
         "last": "Gannon-Doke",
         "pos": "F",
         "nat": "SCO"
        },
        {
         "first": "Enes",
         "last": "Ünel",
         "pos": "F",
         "nat": "TUR"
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
         "nat": "BRA"
        },
        {
         "first": "Kevin",
         "last": "Shade",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Caoimhin",
         "last": "Keleher",
         "pos": "G",
         "nat": "IRL"
        },
        {
         "first": "Mikkel",
         "last": "Damsgard",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Dango",
         "last": "Uattara",
         "pos": "F",
         "nat": "BFA"
        },
        {
         "first": "Nathan",
         "last": "Colins",
         "pos": "D",
         "nat": "IRL"
        },
        {
         "first": "Sepp",
         "last": "van den Burg",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Michael",
         "last": "Kayodi",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Yehor",
         "last": "Yarmolyak",
         "pos": "M",
         "nat": "UKR"
        },
        {
         "first": "Jordan",
         "last": "Hendersen",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Mathias",
         "last": "Jenson",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Keane",
         "last": "Lewis-Poter",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Vitaly",
         "last": "Yanelt",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Rico",
         "last": "Henri",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Kristoffer",
         "last": "Ayer",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Ethan",
         "last": "Pinnok",
         "pos": "D",
         "nat": "JAM"
        },
        {
         "first": "Fabio",
         "last": "Carvalyo",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Hakon",
         "last": "Valdimarsen",
         "pos": "G",
         "nat": "ISL"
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
         "nat": "FRA"
        },
        {
         "first": "Adam",
         "last": "Warton",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Ismaila",
         "last": "Saar",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Dean",
         "last": "Hendersan",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Daniel",
         "last": "Munyoz",
         "pos": "D",
         "nat": "COL"
        },
        {
         "first": "Maxence",
         "last": "Lacrois",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Daichi",
         "last": "Kamado",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Tyrick",
         "last": "Mitchel",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Chris",
         "last": "Richarts",
         "pos": "D",
         "nat": "USA"
        },
        {
         "first": "Yeremy",
         "last": "Pinno",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Brennan",
         "last": "Jonson",
         "pos": "F",
         "nat": "WAL"
        },
        {
         "first": "Jorgen",
         "last": "Strand Larsan",
         "pos": "F",
         "nat": "NOR"
        },
        {
         "first": "Jefferson",
         "last": "Lermo",
         "pos": "M",
         "nat": "COL"
        },
        {
         "first": "Will",
         "last": "Hughs",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Eddie",
         "last": "Nketia",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Jaydee",
         "last": "Canvo",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Borna",
         "last": "Soso",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Walter",
         "last": "Benitas",
         "pos": "G",
         "nat": "ARG"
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
         "nat": "ENG"
        },
        {
         "first": "Iliman",
         "last": "Ndiaya",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Jarrad",
         "last": "Branthwait",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Jack",
         "last": "Grealesh",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Kiernan",
         "last": "Dewsbury-Hull",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "James",
         "last": "Tarkovski",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "James",
         "last": "Garnar",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Idrissa",
         "last": "Guey",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Thierno",
         "last": "Bary",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Norberto",
         "last": "Betto",
         "pos": "F",
         "nat": "GNB"
        },
        {
         "first": "Vitalii",
         "last": "Mikolenko",
         "pos": "D",
         "nat": "UKR"
        },
        {
         "first": "Jake",
         "last": "O'Brian",
         "pos": "D",
         "nat": "IRL"
        },
        {
         "first": "Dwight",
         "last": "McNeal",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Tyler",
         "last": "Dibbling",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Charly",
         "last": "Alkaraz",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Michael",
         "last": "Kean",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Tim",
         "last": "Iroegbunem",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Seamus",
         "last": "Colman",
         "pos": "D",
         "nat": "IRL"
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
         "nat": "GER"
        },
        {
         "first": "Raul",
         "last": "Jimenas",
         "pos": "F",
         "nat": "MEX"
        },
        {
         "first": "Alex",
         "last": "Iwoby",
         "pos": "M",
         "nat": "NGA"
        },
        {
         "first": "Antonee",
         "last": "Robinsen",
         "pos": "D",
         "nat": "USA"
        },
        {
         "first": "Joachim",
         "last": "Andersan",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Calvin",
         "last": "Bassy",
         "pos": "D",
         "nat": "NGA"
        },
        {
         "first": "Harry",
         "last": "Willson",
         "pos": "F",
         "nat": "WAL"
        },
        {
         "first": "Emile",
         "last": "Smith Row",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Sander",
         "last": "Berga",
         "pos": "M",
         "nat": "NOR"
        },
        {
         "first": "Sasa",
         "last": "Lukik",
         "pos": "M",
         "nat": "SRB"
        },
        {
         "first": "Rodrigo",
         "last": "Munis",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Samuel",
         "last": "Chukwuze",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Kevin",
         "last": "Masedo",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Josh",
         "last": "Kinge",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Kenny",
         "last": "Tetey",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Adama",
         "last": "Traory",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Timothy",
         "last": "Castane",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Tom",
         "last": "Cairny",
         "pos": "M",
         "nat": "SCO"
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
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Elliot",
         "last": "Andersen",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Murilo",
         "last": "Santyago",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Chris",
         "last": "Woode",
         "pos": "F",
         "nat": "NZL"
        },
        {
         "first": "Matz",
         "last": "Selz",
         "pos": "G",
         "nat": "BEL"
        },
        {
         "first": "Nikola",
         "last": "Milenkovik",
         "pos": "D",
         "nat": "SRB"
        },
        {
         "first": "Callum",
         "last": "Hudson-Odoy",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Igor",
         "last": "Jezus",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Dan",
         "last": "Ndoya",
         "pos": "F",
         "nat": "SUI"
        },
        {
         "first": "Neco",
         "last": "Wiliams",
         "pos": "D",
         "nat": "WAL"
        },
        {
         "first": "Ola",
         "last": "Ayna",
         "pos": "D",
         "nat": "NGA"
        },
        {
         "first": "Omari",
         "last": "Hutchinsen",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Arnaud",
         "last": "Kalimuenda",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Ibrahim",
         "last": "Sangary",
         "pos": "M",
         "nat": "CIV"
        },
        {
         "first": "Nicolas",
         "last": "Domingues",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Nicolo",
         "last": "Savonna",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "James",
         "last": "McAtie",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Ryan",
         "last": "Yeates",
         "pos": "M",
         "nat": "ENG"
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
         "nat": "SUI"
        },
        {
         "first": "Robin",
         "last": "Roeffs",
         "pos": "G",
         "nat": "NED"
        },
        {
         "first": "Noah",
         "last": "Sadiky",
         "pos": "M",
         "nat": "COD"
        },
        {
         "first": "Habib",
         "last": "Diara",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Enzo",
         "last": "Le Fey",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Nordi",
         "last": "Mukiel",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Omar",
         "last": "Aldereta",
         "pos": "D",
         "nat": "PAR"
        },
        {
         "first": "Brian",
         "last": "Brobey",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Wilson",
         "last": "Izidor",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Chemsdine",
         "last": "Talby",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Simon",
         "last": "Adingro",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Dan",
         "last": "Balard",
         "pos": "D",
         "nat": "NIR"
        },
        {
         "first": "Eliezer",
         "last": "Mayendo",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Reinildo",
         "last": "Mandavo",
         "pos": "D",
         "nat": "MOZ"
        },
        {
         "first": "Trai",
         "last": "Humm",
         "pos": "D",
         "nat": "NIR"
        },
        {
         "first": "Lutsharel",
         "last": "Gertruida",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Chris",
         "last": "Rigge",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Luke",
         "last": "O'Nian",
         "pos": "D",
         "nat": "ENG"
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
         "nat": "ENG"
        },
        {
         "first": "Lucas",
         "last": "Pery",
         "pos": "G",
         "nat": "BRA"
        },
        {
         "first": "Anton",
         "last": "Stak",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Ethan",
         "last": "Ampado",
         "pos": "M",
         "nat": "WAL"
        },
        {
         "first": "Ao",
         "last": "Tanako",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Lukas",
         "last": "Nmeka",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Noah",
         "last": "Okafar",
         "pos": "F",
         "nat": "SUI"
        },
        {
         "first": "Joe",
         "last": "Roddon",
         "pos": "D",
         "nat": "WAL"
        },
        {
         "first": "Pascal",
         "last": "Struik",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Jaka",
         "last": "Biyol",
         "pos": "D",
         "nat": "SVN"
        },
        {
         "first": "Gabriel",
         "last": "Gudmundsen",
         "pos": "D",
         "nat": "SWE"
        },
        {
         "first": "Sean",
         "last": "Longstaf",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Brenden",
         "last": "Aronson",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Wilfried",
         "last": "Gnonta",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Daniel",
         "last": "Jamez",
         "pos": "F",
         "nat": "WAL"
        },
        {
         "first": "Jayden",
         "last": "Bogel",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Joel",
         "last": "Piroo",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Illan",
         "last": "Meslie",
         "pos": "G",
         "nat": "FRA"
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
         "nat": "ENG"
        },
        {
         "first": "Lucas",
         "last": "Paqueto",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Mateus",
         "last": "Fernandis",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Crysencio",
         "last": "Sumerville",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Mads",
         "last": "Hermansan",
         "pos": "G",
         "nat": "DEN"
        },
        {
         "first": "Malick",
         "last": "Diuf",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Aaron",
         "last": "Wan-Bisaka",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Tomas",
         "last": "Souchek",
         "pos": "M",
         "nat": "CZE"
        },
        {
         "first": "Valentin",
         "last": "Castelanos",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Jean-Clair",
         "last": "Todiba",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Max",
         "last": "Killman",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Callum",
         "last": "Wilsen",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Sungutu",
         "last": "Magasa",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Dinos",
         "last": "Mavropanis",
         "pos": "D",
         "nat": "GRE"
        },
        {
         "first": "Kyle",
         "last": "Walker-Peeters",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Freddie",
         "last": "Pots",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Ollie",
         "last": "Scarls",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Alphonse",
         "last": "Areolo",
         "pos": "G",
         "nat": "FRA"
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
         "nat": "USA"
        },
        {
         "first": "Jack",
         "last": "Rudony",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Carl",
         "last": "Rushwerth",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Tatsuhiro",
         "last": "Sakamota",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Brandon",
         "last": "Thomas-Asanti",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Viktor",
         "last": "Torpe",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Matt",
         "last": "Grymes",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Milan",
         "last": "van Ewik",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Ephron",
         "last": "Mason-Clarke",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Bobby",
         "last": "Tomas",
         "pos": "D",
         "nat": "ENG"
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
         "nat": "ENG"
        },
        {
         "first": "Jack",
         "last": "Clarck",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "George",
         "last": "Hirste",
         "pos": "F",
         "nat": "SCO"
        },
        {
         "first": "Marcelino",
         "last": "Nunyez",
         "pos": "M",
         "nat": "CHI"
        },
        {
         "first": "Sammie",
         "last": "Smodics",
         "pos": "F",
         "nat": "IRL"
        },
        {
         "first": "Christian",
         "last": "Waltan",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Dara",
         "last": "O'Shay",
         "pos": "D",
         "nat": "IRL"
        },
        {
         "first": "Jacob",
         "last": "Greeves",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Leif",
         "last": "Davies",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Azor",
         "last": "Matusiva",
         "pos": "M",
         "nat": "NED"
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
         "nat": "ENG"
        },
        {
         "first": "Morgan",
         "last": "Whitaker",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Tommy",
         "last": "Conwey",
         "pos": "F",
         "nat": "SCO"
        },
        {
         "first": "David",
         "last": "Strelek",
         "pos": "F",
         "nat": "SVK"
        },
        {
         "first": "Aidan",
         "last": "Moris",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Sol",
         "last": "Brinn",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Dael",
         "last": "Frye",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Luke",
         "last": "Ayleng",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Matt",
         "last": "Target",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Delano",
         "last": "Burgsorg",
         "pos": "F",
         "nat": "NED"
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
         "nat": "ENG"
        },
        {
         "first": "Taylor",
         "last": "Harwood-Belis",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Finn",
         "last": "Azzaz",
         "pos": "M",
         "nat": "IRL"
        },
        {
         "first": "Gavin",
         "last": "Bazuno",
         "pos": "G",
         "nat": "IRL"
        },
        {
         "first": "Tom",
         "last": "Felows",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Leo",
         "last": "Sienza",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Flynn",
         "last": "Downs",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Shea",
         "last": "Charls",
         "pos": "M",
         "nat": "NIR"
        },
        {
         "first": "Ryan",
         "last": "Maning",
         "pos": "D",
         "nat": "IRL"
        },
        {
         "first": "Ross",
         "last": "Stuart",
         "pos": "F",
         "nat": "SCO"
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
         "nat": "SRB"
        },
        {
         "first": "Jake",
         "last": "Coopar",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Femi",
         "last": "Azeaz",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Tristan",
         "last": "Cramma",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Lukas",
         "last": "Jensan",
         "pos": "G",
         "nat": "DEN"
        },
        {
         "first": "Casper",
         "last": "De Nore",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Billy",
         "last": "Mitchall",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Japhet",
         "last": "Tangango",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Josh",
         "last": "Cobern",
         "pos": "F",
         "nat": "ENG"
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
         "nat": "SCO"
        },
        {
         "first": "Joe",
         "last": "Gelhart",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Ivor",
         "last": "Pandor",
         "pos": "G",
         "nat": "CRO"
        },
        {
         "first": "Matt",
         "last": "Crookes",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Regan",
         "last": "Slatter",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Charlie",
         "last": "Hughs",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "John",
         "last": "Eagan",
         "pos": "D",
         "nat": "IRL"
        },
        {
         "first": "Lewie",
         "last": "Coyl",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Kyle",
         "last": "Josef",
         "pos": "F",
         "nat": "SCO"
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
         "nat": "WAL"
        },
        {
         "first": "Josh",
         "last": "Windas",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Nathan",
         "last": "Broadhed",
         "pos": "F",
         "nat": "WAL"
        },
        {
         "first": "Lewis",
         "last": "O'Bryen",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Ben",
         "last": "Sheef",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Arthur",
         "last": "Okonkwa",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Callum",
         "last": "Doyl",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Max",
         "last": "Clewerth",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Sam",
         "last": "Smithe",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Liberato",
         "last": "Cacache",
         "pos": "D",
         "nat": "NZL"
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
         "nat": "ENG"
        },
        {
         "first": "Demarai",
         "last": "Grey",
         "pos": "F",
         "nat": "JAM"
        },
        {
         "first": "Kyogo",
         "last": "Furuhasi",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Seung-ho",
         "last": "Paek",
         "pos": "M",
         "nat": "KOR"
        },
        {
         "first": "Tomoki",
         "last": "Iwato",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Christoph",
         "last": "Klarrer",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Marvin",
         "last": "Duksch",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Bright",
         "last": "Osayi-Samuell",
         "pos": "D",
         "nat": "NGA"
        },
        {
         "first": "Alex",
         "last": "Cochran",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Ryan",
         "last": "Alsop",
         "pos": "G",
         "nat": "ENG"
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
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Callum",
         "last": "O'Hair",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Tyrese",
         "last": "Campbel",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Michael",
         "last": "Coopper",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Patrick",
         "last": "Bamferd",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Tom",
         "last": "Canon",
         "pos": "F",
         "nat": "IRL"
        },
        {
         "first": "Sydie",
         "last": "Pek",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Harrison",
         "last": "Burows",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Femi",
         "last": "Seriky",
         "pos": "D",
         "nat": "ENG"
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
         "nat": "GHA"
        },
        {
         "first": "Jordan",
         "last": "Ayeu",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Harry",
         "last": "Wincks",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Ricardo",
         "last": "Pereyra",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Jakub",
         "last": "Stolarczik",
         "pos": "G",
         "nat": "POL"
        },
        {
         "first": "Patson",
         "last": "Dakka",
         "pos": "F",
         "nat": "ZAM"
        },
        {
         "first": "Oliver",
         "last": "Skip",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Wout",
         "last": "Faas",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Jannik",
         "last": "Vestergard",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Stephy",
         "last": "Mavidydi",
         "pos": "F",
         "nat": "ENG"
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
         "nat": "ENG"
        },
        {
         "first": "Jayson",
         "last": "Molumbey",
         "pos": "M",
         "nat": "IRL"
        },
        {
         "first": "Mikey",
         "last": "Jonston",
         "pos": "F",
         "nat": "IRL"
        },
        {
         "first": "Isaac",
         "last": "Pryce",
         "pos": "M",
         "nat": "NIR"
        },
        {
         "first": "Josh",
         "last": "Griffits",
         "pos": "G",
         "nat": "ENG"
        },
        {
         "first": "Aune",
         "last": "Hegebo",
         "pos": "F",
         "nat": "NOR"
        },
        {
         "first": "Karlan",
         "last": "Grante",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Josh",
         "last": "Majah",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Callum",
         "last": "Stiles",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Darnell",
         "last": "Furlonge",
         "pos": "D",
         "nat": "ENG"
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
         "nat": "USA"
        },
        {
         "first": "Kenny",
         "last": "McLeen",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "Vladan",
         "last": "Kovacevik",
         "pos": "G",
         "nat": "BIH"
        },
        {
         "first": "Jovon",
         "last": "Makamma",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Mathias",
         "last": "Kvistgarden",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Jack",
         "last": "Stacy",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Harry",
         "last": "Darlinge",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Ante",
         "last": "Crnak",
         "pos": "F",
         "nat": "CRO"
        },
        {
         "first": "Jakov",
         "last": "Medik",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Kellen",
         "last": "Fischer",
         "pos": "D",
         "nat": "ENG"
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
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Jason",
         "last": "Knighte",
         "pos": "M",
         "nat": "IRL"
        },
        {
         "first": "Anis",
         "last": "Mehmety",
         "pos": "F",
         "nat": "ALB"
        },
        {
         "first": "Radek",
         "last": "Vitec",
         "pos": "G",
         "nat": "CZE"
        },
        {
         "first": "Rob",
         "last": "Dicky",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Zak",
         "last": "Viner",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Max",
         "last": "Byrd",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Emil",
         "last": "Rijs",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Sinclair",
         "last": "Armstrang",
         "pos": "F",
         "nat": "IRL"
        },
        {
         "first": "Ross",
         "last": "McCrory",
         "pos": "D",
         "nat": "SCO"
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
         "nat": "SWE"
        },
        {
         "first": "Million",
         "last": "Manhuf",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Jun-ho",
         "last": "Bay",
         "pos": "M",
         "nat": "KOR"
        },
        {
         "first": "Lewis",
         "last": "Bakar",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Sorba",
         "last": "Tomas",
         "pos": "F",
         "nat": "WAL"
        },
        {
         "first": "Ben",
         "last": "Wilmott",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Tatsuki",
         "last": "Seku",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Ben",
         "last": "Pearsen",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Divin",
         "last": "Mubamma",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Aaron",
         "last": "Creswell",
         "pos": "D",
         "nat": "ENG"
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
         "nat": "ENG"
        },
        {
         "first": "Ben",
         "last": "Brereton Dias",
         "pos": "F",
         "nat": "CHI"
        },
        {
         "first": "Jacob",
         "last": "Zeterstrom",
         "pos": "G",
         "nat": "SWE"
        },
        {
         "first": "Patrick",
         "last": "Agyeman",
         "pos": "F",
         "nat": "USA"
        },
        {
         "first": "Ebou",
         "last": "Adamms",
         "pos": "M",
         "nat": "GAM"
        },
        {
         "first": "Matt",
         "last": "Clarcke",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Craig",
         "last": "Forsythe",
         "pos": "D",
         "nat": "SCO"
        },
        {
         "first": "Lewis",
         "last": "Travies",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Callum",
         "last": "Eldar",
         "pos": "D",
         "nat": "AUS"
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
         "nat": "MAR"
        },
        {
         "first": "Edo",
         "last": "Kayemba",
         "pos": "M",
         "nat": "COD"
        },
        {
         "first": "Kwadwo",
         "last": "Bah",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Egil",
         "last": "Selvick",
         "pos": "G",
         "nat": "NOR"
        },
        {
         "first": "Nestory",
         "last": "Irankundo",
         "pos": "F",
         "nat": "AUS"
        },
        {
         "first": "Mamadou",
         "last": "Dumbia",
         "pos": "F",
         "nat": "MLI"
        },
        {
         "first": "Rocco",
         "last": "Vatta",
         "pos": "F",
         "nat": "IRL"
        },
        {
         "first": "Luca",
         "last": "Kjerumgard",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Mattie",
         "last": "Polock",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Jeremy",
         "last": "Ngakya",
         "pos": "D",
         "nat": "ENG"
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
         "nat": "SVN"
        },
        {
         "first": "Liam",
         "last": "Culen",
         "pos": "F",
         "nat": "WAL"
        },
        {
         "first": "Goncalo",
         "last": "Franko",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Lawrence",
         "last": "Vigoroux",
         "pos": "G",
         "nat": "CHI"
        },
        {
         "first": "Ronald",
         "last": "Pereyra",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Ben",
         "last": "Cabanga",
         "pos": "D",
         "nat": "WAL"
        },
        {
         "first": "Ethan",
         "last": "Galbreith",
         "pos": "M",
         "nat": "NIR"
        },
        {
         "first": "Josh",
         "last": "Tymen",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Josh",
         "last": "Keye",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Ji-sung",
         "last": "Eum",
         "pos": "F",
         "nat": "KOR"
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
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Karamoko",
         "last": "Dembela",
         "pos": "F",
         "nat": "SCO"
        },
        {
         "first": "Nicolas",
         "last": "Madsan",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Jimmy",
         "last": "Dunn",
         "pos": "D",
         "nat": "IRL"
        },
        {
         "first": "Koki",
         "last": "Saitu",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Richard",
         "last": "Konne",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Paul",
         "last": "Nardy",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Sam",
         "last": "Feild",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Jonathan",
         "last": "Varan",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Rumarn",
         "last": "Burell",
         "pos": "F",
         "nat": "JAM"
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
         "nat": "ENG"
        },
        {
         "first": "Jamal",
         "last": "Musialla",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Michael",
         "last": "Olisse",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Joshua",
         "last": "Kimich",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Luiz",
         "last": "Dias",
         "pos": "F",
         "nat": "COL"
        },
        {
         "first": "Manuel",
         "last": "Neuar",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Dayot",
         "last": "Upamekano",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Jonatan",
         "last": "Tha",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Alphonso",
         "last": "Daviss",
         "pos": "D",
         "nat": "CAN"
        },
        {
         "first": "Aleksandar",
         "last": "Pavlovich",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Leon",
         "last": "Goretzke",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Serge",
         "last": "Gnabri",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Konrad",
         "last": "Leimer",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Min-jae",
         "last": "Kimm",
         "pos": "D",
         "nat": "KOR"
        },
        {
         "first": "Josip",
         "last": "Stanisich",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Nicolas",
         "last": "Jakson",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Lennart",
         "last": "Karle",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Jonas",
         "last": "Urbik",
         "pos": "G",
         "nat": "GER"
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
         "nat": "SUI"
        },
        {
         "first": "Nico",
         "last": "Schloterbeck",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Serhou",
         "last": "Guirasy",
         "pos": "F",
         "nat": "GUI"
        },
        {
         "first": "Karim",
         "last": "Adeyemy",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Julian",
         "last": "Brant",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Felix",
         "last": "Nmeca",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Waldemar",
         "last": "Antun",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Marcel",
         "last": "Sabitzar",
         "pos": "M",
         "nat": "AUT"
        },
        {
         "first": "Julian",
         "last": "Ryersen",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Daniel",
         "last": "Svenson",
         "pos": "D",
         "nat": "SWE"
        },
        {
         "first": "Emre",
         "last": "Chan",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Jobe",
         "last": "Belingam",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Maximilian",
         "last": "Bayer",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Ramy",
         "last": "Bensebainy",
         "pos": "D",
         "nat": "ALG"
        },
        {
         "first": "Pascal",
         "last": "Gros",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Niklas",
         "last": "Süele",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Carney",
         "last": "Chukwuemeca",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Fabio",
         "last": "Sylva",
         "pos": "F",
         "nat": "POR"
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
         "nat": "ESP"
        },
        {
         "first": "Patrik",
         "last": "Schik",
         "pos": "F",
         "nat": "CZE"
        },
        {
         "first": "Edmond",
         "last": "Tapsobe",
         "pos": "D",
         "nat": "BFA"
        },
        {
         "first": "Mark",
         "last": "Fleken",
         "pos": "G",
         "nat": "NED"
        },
        {
         "first": "Jarell",
         "last": "Quansa",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Exequiel",
         "last": "Palasios",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Robert",
         "last": "Andrisch",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Aleix",
         "last": "Garsia",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Malik",
         "last": "Tilman",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Ibrahim",
         "last": "Mazza",
         "pos": "M",
         "nat": "ALG"
        },
        {
         "first": "Christian",
         "last": "Kofan",
         "pos": "F",
         "nat": "CMR"
        },
        {
         "first": "Eliesse",
         "last": "Ben Segir",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Loic",
         "last": "Baddé",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Ernest",
         "last": "Pokku",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Nathan",
         "last": "Tela",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Jonas",
         "last": "Hofman",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Lucas",
         "last": "Vaskez",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Janis",
         "last": "Blaswik",
         "pos": "G",
         "nat": "GER"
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
         "nat": "CIV"
        },
        {
         "first": "David",
         "last": "Raumm",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Willi",
         "last": "Orbann",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Castello",
         "last": "Lukebba",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Peter",
         "last": "Gulaczi",
         "pos": "G",
         "nat": "HUN"
        },
        {
         "first": "Christoph",
         "last": "Baumgartnar",
         "pos": "M",
         "nat": "AUT"
        },
        {
         "first": "Xaver",
         "last": "Schlagar",
         "pos": "M",
         "nat": "AUT"
        },
        {
         "first": "Nicolas",
         "last": "Seiwalt",
         "pos": "M",
         "nat": "AUT"
        },
        {
         "first": "Antonio",
         "last": "Nussa",
         "pos": "F",
         "nat": "NOR"
        },
        {
         "first": "Romulo",
         "last": "Cardozo",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Assan",
         "last": "Ouedraogu",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Johan",
         "last": "Bakayoco",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Ridle",
         "last": "Bakku",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Conrad",
         "last": "Hardar",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "El",
         "last": "Chadaille Bitshiabo",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Ezechiel",
         "last": "Banzuzzi",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Lukas",
         "last": "Klostermen",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Maarten",
         "last": "Vandevordt",
         "pos": "G",
         "nat": "BEL"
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
         "nat": "GER"
        },
        {
         "first": "Angelo",
         "last": "Stiler",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Alexander",
         "last": "Nübbel",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Maximilian",
         "last": "Mittelstedt",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Ermedin",
         "last": "Demirovich",
         "pos": "F",
         "nat": "BIH"
        },
        {
         "first": "Jamie",
         "last": "Lewelling",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Chris",
         "last": "Fürich",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Jeff",
         "last": "Chabbot",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Atakan",
         "last": "Karazorr",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Bilal",
         "last": "El Khanous",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Luca",
         "last": "Jakez",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Ramon",
         "last": "Hendrix",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Josha",
         "last": "Vagnomann",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Tiago",
         "last": "Tomaz",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Badredine",
         "last": "Bouanany",
         "pos": "F",
         "nat": "ALG"
        },
        {
         "first": "Finn",
         "last": "Jeltch",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Lorenz",
         "last": "Asignon",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Fabian",
         "last": "Bredlov",
         "pos": "G",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Can",
         "last": "Uzunn",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Ritsu",
         "last": "Doann",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Arthur",
         "last": "Theatte",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Robin",
         "last": "Kock",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Nathaniel",
         "last": "Braun",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Rasmus",
         "last": "Kristenssen",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Hugo",
         "last": "Larson",
         "pos": "M",
         "nat": "SWE"
        },
        {
         "first": "Mario",
         "last": "Götse",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Ellyes",
         "last": "Skiri",
         "pos": "M",
         "nat": "TUN"
        },
        {
         "first": "Ansgar",
         "last": "Knauf",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Jean-Matteo",
         "last": "Bahoia",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Fares",
         "last": "Chaibbi",
         "pos": "M",
         "nat": "ALG"
        },
        {
         "first": "Michael",
         "last": "Zeterer",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Kaua",
         "last": "Santoz",
         "pos": "G",
         "nat": "BRA"
        },
        {
         "first": "Nnamdi",
         "last": "Colins",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Elye",
         "last": "Wahy",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Michy",
         "last": "Batshuay",
         "pos": "F",
         "nat": "BEL"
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
         "nat": "CRO"
        },
        {
         "first": "Oliver",
         "last": "Bauman",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Fisnik",
         "last": "Aslani",
         "pos": "F",
         "nat": "KOS"
        },
        {
         "first": "Tim",
         "last": "Lemperli",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Bazoumana",
         "last": "Tourre",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Leon",
         "last": "Avdulahu",
         "pos": "M",
         "nat": "KOS"
        },
        {
         "first": "Wouter",
         "last": "Burgar",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Ozan",
         "last": "Kabbak",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Albian",
         "last": "Hajdary",
         "pos": "D",
         "nat": "KOS"
        },
        {
         "first": "Robin",
         "last": "Hranach",
         "pos": "D",
         "nat": "CZE"
        },
        {
         "first": "Vladimir",
         "last": "Coufall",
         "pos": "D",
         "nat": "CZE"
        },
        {
         "first": "Bernardo",
         "last": "Fernandez",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Alexander",
         "last": "Pras",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Muhammed",
         "last": "Dammar",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Grischa",
         "last": "Prömmel",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Valentin",
         "last": "Gendray",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Kevin",
         "last": "Akpogumma",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Luca",
         "last": "Philip",
         "pos": "G",
         "nat": "GER"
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
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Noah",
         "last": "Atubollu",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Matthias",
         "last": "Gintar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Philipp",
         "last": "Lienhard",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Johan",
         "last": "Manzamby",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Maximilian",
         "last": "Eggestain",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Christian",
         "last": "Güntar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Lukas",
         "last": "Küblar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Jan-Niklas",
         "last": "Besta",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Junior",
         "last": "Adamo",
         "pos": "F",
         "nat": "AUT"
        },
        {
         "first": "Igor",
         "last": "Matanovich",
         "pos": "F",
         "nat": "CRO"
        },
        {
         "first": "Lucas",
         "last": "Höller",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Yuito",
         "last": "Suzuky",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Derry",
         "last": "Scherhand",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Patrick",
         "last": "Osterhagen",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Philipp",
         "last": "Treuh",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Cyriaque",
         "last": "Irio",
         "pos": "F",
         "nat": "BFA"
        },
        {
         "first": "Florian",
         "last": "Müler",
         "pos": "G",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Robin",
         "last": "Zentnar",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Kaishu",
         "last": "Sanno",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Paul",
         "last": "Nebbel",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Jae-sung",
         "last": "Li",
         "pos": "M",
         "nat": "KOR"
        },
        {
         "first": "Dominik",
         "last": "Kohrr",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Stefan",
         "last": "Bel",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Danny",
         "last": "da Kosta",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Andreas",
         "last": "Hanche-Olssen",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Philipp",
         "last": "Mwenne",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Anthony",
         "last": "Cacci",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Silvan",
         "last": "Widmar",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Benedict",
         "last": "Holerbach",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Nelson",
         "last": "Weipar",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Armindo",
         "last": "Sib",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Nikolas",
         "last": "Veratschnik",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Sota",
         "last": "Kawasaky",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Lasse",
         "last": "Riss",
         "pos": "G",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Moritz",
         "last": "Nikolas",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Nico",
         "last": "Elveddi",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Haris",
         "last": "Tabakovich",
         "pos": "F",
         "nat": "BIH"
        },
        {
         "first": "Franck",
         "last": "Honoratt",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Robin",
         "last": "Hak",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Kevin",
         "last": "Stögar",
         "pos": "M",
         "nat": "AUT"
        },
        {
         "first": "Joe",
         "last": "Scaly",
         "pos": "D",
         "nat": "USA"
        },
        {
         "first": "Kevin",
         "last": "Dicks",
         "pos": "D",
         "nat": "IDN"
        },
        {
         "first": "Philipp",
         "last": "Sandar",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Yannik",
         "last": "Engelhart",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Florian",
         "last": "Neuhauss",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Shuto",
         "last": "Machinno",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Tim",
         "last": "Kleindinst",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Luca",
         "last": "Netts",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Giovanni",
         "last": "Reina",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Jens",
         "last": "Kastrop",
         "pos": "M",
         "nat": "KOR"
        },
        {
         "first": "Fabio",
         "last": "Chiarodea",
         "pos": "D",
         "nat": "ITA"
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
         "nat": "ALG"
        },
        {
         "first": "Kamil",
         "last": "Grabarra",
         "pos": "G",
         "nat": "POL"
        },
        {
         "first": "Maximilian",
         "last": "Arnolt",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Christian",
         "last": "Erikssen",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Konstantinos",
         "last": "Koulierakiss",
         "pos": "D",
         "nat": "GRE"
        },
        {
         "first": "Patrick",
         "last": "Wimer",
         "pos": "F",
         "nat": "AUT"
        },
        {
         "first": "Joakim",
         "last": "Maele",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Mattias",
         "last": "Svanberk",
         "pos": "M",
         "nat": "SWE"
        },
        {
         "first": "Lovro",
         "last": "Mayer",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Vinicius",
         "last": "Sousa",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Denis",
         "last": "Vavrro",
         "pos": "D",
         "nat": "SVK"
        },
        {
         "first": "Kilian",
         "last": "Fischar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Jonas",
         "last": "Vind",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Dzenan",
         "last": "Pejcinovich",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Adam",
         "last": "Dagim",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Andreas",
         "last": "Skov Olssen",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Yannick",
         "last": "Gerhart",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Marius",
         "last": "Müllar",
         "pos": "G",
         "nat": "GER"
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
         "pos": "M",
         "nat": "AUT"
        },
        {
         "first": "Jens",
         "last": "Stagge",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Marco",
         "last": "Fridl",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Mio",
         "last": "Backhauss",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Niklas",
         "last": "Starck",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Senne",
         "last": "Lynnen",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Justin",
         "last": "Njinma",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Marco",
         "last": "Gröll",
         "pos": "F",
         "nat": "AUT"
        },
        {
         "first": "Samuel",
         "last": "Mbangulla",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Yukinari",
         "last": "Sugawarra",
         "pos": "D",
         "nat": "JPN"
        },
        {
         "first": "Karim",
         "last": "Coulibali",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Felix",
         "last": "Aggu",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Victor",
         "last": "Bonifase",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Amos",
         "last": "Piepar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Cameron",
         "last": "Puertaz",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Leonardo",
         "last": "Bittencurt",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Keke",
         "last": "Top",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Karl",
         "last": "Hain",
         "pos": "G",
         "nat": "EST"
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
         "nat": "DEN"
        },
        {
         "first": "Danilho",
         "last": "Doeki",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Diogo",
         "last": "Leyte",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Leopold",
         "last": "Querfelt",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Rani",
         "last": "Kedira",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Andras",
         "last": "Schäffer",
         "pos": "M",
         "nat": "HUN"
        },
        {
         "first": "Aljoscha",
         "last": "Kemlain",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Oliver",
         "last": "Burk",
         "pos": "F",
         "nat": "SCO"
        },
        {
         "first": "Andrej",
         "last": "Ilich",
         "pos": "F",
         "nat": "SRB"
        },
        {
         "first": "Ilyas",
         "last": "Ansa",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Christopher",
         "last": "Trimel",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Derrick",
         "last": "Könn",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Tom",
         "last": "Rotha",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Janik",
         "last": "Haberar",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Woo-yeong",
         "last": "Jeon",
         "pos": "F",
         "nat": "KOR"
        },
        {
         "first": "Tim",
         "last": "Skarka",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Livan",
         "last": "Burcou",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Josip",
         "last": "Juranovich",
         "pos": "D",
         "nat": "CRO"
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
         "nat": "GER"
        },
        {
         "first": "Marvin",
         "last": "Schwäbbe",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Eric",
         "last": "Martell",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Jakub",
         "last": "Kaminsky",
         "pos": "F",
         "nat": "POL"
        },
        {
         "first": "Marius",
         "last": "Bültar",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Ragnar",
         "last": "Acke",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Jan",
         "last": "Thielman",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Luca",
         "last": "Waldschmit",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Timo",
         "last": "Hübbers",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Dominique",
         "last": "Heints",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Denis",
         "last": "Huseinbasich",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Isak",
         "last": "Johanneson",
         "pos": "M",
         "nat": "ISL"
        },
        {
         "first": "Tom",
         "last": "Kraus",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Kristoffer",
         "last": "Lunt",
         "pos": "D",
         "nat": "USA"
        },
        {
         "first": "Sebastian",
         "last": "Sebulonssen",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Linton",
         "last": "Mainna",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Rav",
         "last": "van den Berk",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Ron-Robert",
         "last": "Ziler",
         "pos": "G",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Jeffrey",
         "last": "Gouweleuw",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Keven",
         "last": "Schloterbek",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Chrislain",
         "last": "Matsimma",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Alexis",
         "last": "Claude-Morice",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Elvis",
         "last": "Rexbecaj",
         "pos": "M",
         "nat": "KOS"
        },
        {
         "first": "Kristijan",
         "last": "Jakich",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Fabian",
         "last": "Riedar",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Phillip",
         "last": "Titz",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Samuel",
         "last": "Esende",
         "pos": "F",
         "nat": "COD"
        },
        {
         "first": "Mert",
         "last": "Kömürr",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Dimitris",
         "last": "Gianoulis",
         "pos": "D",
         "nat": "GRE"
        },
        {
         "first": "Marius",
         "last": "Wolff",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Han-Noah",
         "last": "Masengo",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Cedric",
         "last": "Zesigar",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Noahkai",
         "last": "Bancks",
         "pos": "D",
         "nat": "USA"
        },
        {
         "first": "Elias",
         "last": "Saat",
         "pos": "F",
         "nat": "TUN"
        },
        {
         "first": "Anton",
         "last": "Kadde",
         "pos": "F",
         "nat": "GER"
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
         "nat": "POR"
        },
        {
         "first": "Luka",
         "last": "Vuskovich",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Fabio",
         "last": "Vieyra",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Albert",
         "last": "Sambi Lokongo",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Jean-Luc",
         "last": "Dompo",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Rayan",
         "last": "Philipe",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Ransford",
         "last": "Königsdörfer",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Yussuf",
         "last": "Poulson",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Nicolai",
         "last": "Rembergg",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Daniel",
         "last": "Elfadly",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Miro",
         "last": "Muhaim",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Jordan",
         "last": "Torunariga",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Nicolas",
         "last": "Capaldi",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Giorgi",
         "last": "Gocholeishvilli",
         "pos": "D",
         "nat": "GEO"
        },
        {
         "first": "Robert",
         "last": "Glatzell",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "William",
         "last": "Mikelbrensis",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Warmed",
         "last": "Omary",
         "pos": "D",
         "nat": "COM"
        },
        {
         "first": "Daniel",
         "last": "Perets",
         "pos": "G",
         "nat": "ISR"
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
         "nat": "BIH"
        },
        {
         "first": "Jackson",
         "last": "Irvin",
         "pos": "M",
         "nat": "AUS"
        },
        {
         "first": "Eric",
         "last": "Smiht",
         "pos": "D",
         "nat": "SWE"
        },
        {
         "first": "Hauke",
         "last": "Wahll",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Karol",
         "last": "Metz",
         "pos": "D",
         "nat": "EST"
        },
        {
         "first": "Danel",
         "last": "Sinnani",
         "pos": "M",
         "nat": "LUX"
        },
        {
         "first": "Joel",
         "last": "Chima Fujitta",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "James",
         "last": "Sandz",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Connor",
         "last": "Metcalf",
         "pos": "M",
         "nat": "AUS"
        },
        {
         "first": "Manolis",
         "last": "Saliakkas",
         "pos": "D",
         "nat": "GRE"
        },
        {
         "first": "Andreas",
         "last": "Hountonji",
         "pos": "F",
         "nat": "BEN"
        },
        {
         "first": "Martijn",
         "last": "Kars",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Mathias",
         "last": "Pereira Lagge",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Oladapo",
         "last": "Afolayann",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Arkadiusz",
         "last": "Pirka",
         "pos": "D",
         "nat": "POL"
        },
        {
         "first": "Louis",
         "last": "Opie",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Lars",
         "last": "Ritska",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Adam",
         "last": "Dzwigalla",
         "pos": "D",
         "nat": "POL"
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
         "nat": "GER"
        },
        {
         "first": "Diant",
         "last": "Ramay",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Marvin",
         "last": "Pieringar",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Budu",
         "last": "Zivzivadse",
         "pos": "F",
         "nat": "GEO"
        },
        {
         "first": "Niklas",
         "last": "Dorsh",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Jan",
         "last": "Schöpner",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Adrian",
         "last": "Bek",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Eren",
         "last": "Dinkchi",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Mathias",
         "last": "Honsack",
         "pos": "F",
         "nat": "AUT"
        },
        {
         "first": "Benedikt",
         "last": "Gimbar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Omar",
         "last": "Traorre",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Jonas",
         "last": "Föhrenbak",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Marnon",
         "last": "Bush",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Luca",
         "last": "Kerbar",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Stefan",
         "last": "Schimer",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Arijon",
         "last": "Ibrahimovich",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Tim",
         "last": "Sierslebenn",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Julian",
         "last": "Niehuez",
         "pos": "M",
         "nat": "GER"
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
         "nat": "TUR"
        },
        {
         "first": "Loris",
         "last": "Karyus",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Moussa",
         "last": "Syla",
         "pos": "F",
         "nat": "MLI"
        },
        {
         "first": "Edin",
         "last": "Dzekko",
         "pos": "F",
         "nat": "BIH"
        },
        {
         "first": "Nikola",
         "last": "Katich",
         "pos": "D",
         "nat": "BIH"
        },
        {
         "first": "Soufiane",
         "last": "El-Fauzi",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Ron",
         "last": "Schalenberg",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Timo",
         "last": "Beckar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Christopher",
         "last": "Antwi-Adjey",
         "pos": "F",
         "nat": "GHA"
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
         "nat": "GER"
        },
        {
         "first": "Tjark",
         "last": "Ernstt",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Michael",
         "last": "Cuisanse",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Toni",
         "last": "Leistnar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Marton",
         "last": "Darday",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Paul",
         "last": "Segin",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Diego",
         "last": "Deme",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Kennet",
         "last": "Eichorn",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Dawid",
         "last": "Kownaki",
         "pos": "F",
         "nat": "POL"
        },
        {
         "first": "Deyovaisio",
         "last": "Zefuik",
         "pos": "D",
         "nat": "NED"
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
         "nat": "GER"
        },
        {
         "first": "Nahuel",
         "last": "Nol",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Marcel",
         "last": "Halstenberk",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Boris",
         "last": "Tomiack",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Phil",
         "last": "Neuman",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Benjamin",
         "last": "Kalman",
         "pos": "F",
         "nat": "FIN"
        },
        {
         "first": "Virgil",
         "last": "Gitta",
         "pos": "D",
         "nat": "ROU"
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
         "nat": "GER"
        },
        {
         "first": "Philipp",
         "last": "Hofmman",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Maximilian",
         "last": "Witek",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Matus",
         "last": "Berro",
         "pos": "M",
         "nat": "SVK"
        },
        {
         "first": "Gerrit",
         "last": "Holtman",
         "pos": "F",
         "nat": "PHI"
        },
        {
         "first": "Felix",
         "last": "Paslack",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Erhan",
         "last": "Masovich",
         "pos": "D",
         "nat": "SRB"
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
         "nat": "GER"
        },
        {
         "first": "Raphael",
         "last": "Obermayr",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Dennis",
         "last": "Seiman",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Calvin",
         "last": "Brackelman",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Tjark",
         "last": "Schelller",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Laurin",
         "last": "Kurda",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Santiago",
         "last": "Castanieda",
         "pos": "M",
         "nat": "USA"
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
         "nat": "GER"
        },
        {
         "first": "Lukas",
         "last": "Petkow",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Maximilian",
         "last": "Ror",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Lukas",
         "last": "Pinkert",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Tom",
         "last": "Zimmerschid",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Younes",
         "last": "Ebnutalib",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Bambase",
         "last": "Conta",
         "pos": "M",
         "nat": "GUI"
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
         "nat": "SWE"
        },
        {
         "first": "Marcel",
         "last": "Schuhenn",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Fraser",
         "last": "Hornbi",
         "pos": "F",
         "nat": "SCO"
        },
        {
         "first": "Luca",
         "last": "Marseilar",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Killian",
         "last": "Coredor",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Kai",
         "last": "Klefish",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Aleksandar",
         "last": "Vukotich",
         "pos": "D",
         "nat": "SRB"
        },
        {
         "first": "Matej",
         "last": "Maglika",
         "pos": "D",
         "nat": "CRO"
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
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Julian",
         "last": "Kral",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Daniel",
         "last": "Hanslick",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Ivan",
         "last": "Prtayin",
         "pos": "F",
         "nat": "CRO"
        },
        {
         "first": "Luca",
         "last": "Sirsch",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Naatan",
         "last": "Skitta",
         "pos": "M",
         "nat": "FIN"
        },
        {
         "first": "Ji-soo",
         "last": "Kimm",
         "pos": "D",
         "nat": "KOR"
        },
        {
         "first": "Jan",
         "last": "Elvedy",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Semih",
         "last": "Shahin",
         "pos": "M",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Steven",
         "last": "Skrzybsky",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Phil",
         "last": "Hares",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Alexander",
         "last": "Bernhardson",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "David",
         "last": "Zetz",
         "pos": "D",
         "nat": "SVN"
        },
        {
         "first": "Lasse",
         "last": "Rosenbom",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Magnus",
         "last": "Knudssen",
         "pos": "M",
         "nat": "DEN"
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
         "nat": "GER"
        },
        {
         "first": "Cedric",
         "last": "Iten",
         "pos": "F",
         "nat": "SUI"
        },
        {
         "first": "Tim",
         "last": "Oberdorff",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Shinta",
         "last": "Apelkamp",
         "pos": "M",
         "nat": "JPN"
        },
        {
         "first": "Matthias",
         "last": "Zimerman",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Emmanuel",
         "last": "Iyoa",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Anouar",
         "last": "El Azouzi",
         "pos": "M",
         "nat": "MAR"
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
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Fabian",
         "last": "Schleusenar",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Marcel",
         "last": "Francke",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Dzenis",
         "last": "Burnich",
         "pos": "M",
         "nat": "BIH"
        },
        {
         "first": "Lilian",
         "last": "Eglof",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Hans",
         "last": "Christian Bernatt",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "David",
         "last": "Herolt",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Sebastian",
         "last": "Yung",
         "pos": "D",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Julian",
         "last": "Justvann",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Robin",
         "last": "Knoch",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Mohamed",
         "last": "Ali Zomma",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Rafael",
         "last": "Lubak",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Tim",
         "last": "Yanisch",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Luka",
         "last": "Lochoshvilli",
         "pos": "D",
         "nat": "GEO"
        },
        {
         "first": "Berkay",
         "last": "Yilmas",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Adriano",
         "last": "Grimaldy",
         "pos": "F",
         "nat": "ITA"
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
         "nat": "TUR"
        },
        {
         "first": "Dominik",
         "last": "Reiman",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Philipp",
         "last": "Herchar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Marcus",
         "last": "Mathissen",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Silas",
         "last": "Gnakka",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Laurin",
         "last": "Ulrick",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Alexander",
         "last": "Nolenberger",
         "pos": "D",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Mael",
         "last": "Corbos",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Maximilian",
         "last": "Groser",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Stefano",
         "last": "Ruso",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Christopher",
         "last": "Lanert",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Noah",
         "last": "Sarenren Baze",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Sam",
         "last": "Schrek",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Joel",
         "last": "Grodowsky",
         "pos": "F",
         "nat": "GER"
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
         "nat": "SWE"
        },
        {
         "first": "Noel",
         "last": "Futkeo",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Julian",
         "last": "Grean",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Felix",
         "last": "Klauss",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Jannik",
         "last": "Dem",
         "pos": "D",
         "nat": "GER"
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
         "nat": "GER"
        },
        {
         "first": "Stefan",
         "last": "Kutschka",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Christoph",
         "last": "Dafernar",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Jakob",
         "last": "Lemer",
         "pos": "F",
         "nat": "GER"
        },
        {
         "first": "Lars",
         "last": "Büning",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Tim",
         "last": "Schreibar",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Vinko",
         "last": "Casarr",
         "pos": "M",
         "nat": "CRO"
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
         "nat": "GER"
        },
        {
         "first": "Kevin",
         "last": "Ellers",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Lino",
         "last": "Tempelman",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Sven",
         "last": "Köhlar",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Johan",
         "last": "Gomes",
         "pos": "M",
         "nat": "USA"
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
         "nat": "GER"
        },
        {
         "first": "Jorrit",
         "last": "Hendricks",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Torge",
         "last": "Paetov",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Mikkel",
         "last": "Kirkeskow",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Charalambos",
         "last": "Makridiz",
         "pos": "F",
         "nat": "GER"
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
         "nat": "ESP"
        },
        {
         "first": "Pedro",
         "last": "Pedry",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Rafael",
         "last": "Raphinia",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Robert",
         "last": "Lewandovski",
         "pos": "F",
         "nat": "POL"
        },
        {
         "first": "Frenkie",
         "last": "de Yong",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Pau",
         "last": "Cubarsy",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Jules",
         "last": "Kounda",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Joan",
         "last": "Garsia",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Dani",
         "last": "Olmmo",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Fermin",
         "last": "Lopes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Alejandro",
         "last": "Baldo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Ronald",
         "last": "Arauho",
         "pos": "D",
         "nat": "URU"
        },
        {
         "first": "Marcus",
         "last": "Rashfort",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Ferran",
         "last": "Tores",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Pablo",
         "last": "Gavy",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Eric",
         "last": "Garcya",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Marc",
         "last": "Casaddo",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Wojciech",
         "last": "Szczesni",
         "pos": "G",
         "nat": "POL"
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
         "nat": "FRA"
        },
        {
         "first": "Vinicio",
         "last": "Junyor",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Jude",
         "last": "Bellingam",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Thibaut",
         "last": "Curtois",
         "pos": "G",
         "nat": "BEL"
        },
        {
         "first": "Federico",
         "last": "Valverdi",
         "pos": "M",
         "nat": "URU"
        },
        {
         "first": "Aurelien",
         "last": "Tchuameni",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Eder",
         "last": "Militau",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Dean",
         "last": "Huisen",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Trent",
         "last": "Alexander-Arnolt",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Arda",
         "last": "Gülar",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Rodrygo",
         "last": "Goez",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Eduardo",
         "last": "Camavinge",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Antonio",
         "last": "Rüdigar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Alvaro",
         "last": "Carrerras",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Dani",
         "last": "Carvahal",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Franco",
         "last": "Mastantuomo",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Brahim",
         "last": "Dias",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Andriy",
         "last": "Lunnin",
         "pos": "G",
         "nat": "UKR"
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
         "nat": "ARG"
        },
        {
         "first": "Jan",
         "last": "Oblack",
         "pos": "G",
         "nat": "SVN"
        },
        {
         "first": "Antoine",
         "last": "Griezman",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Pablo",
         "last": "Barrioz",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Marcos",
         "last": "Lorente",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Alex",
         "last": "Baenna",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Koke",
         "last": "Resurrecion",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Robin",
         "last": "Le Normant",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "David",
         "last": "Hancka",
         "pos": "D",
         "nat": "SVK"
        },
        {
         "first": "Giuliano",
         "last": "Simeoni",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Alexander",
         "last": "Sörlot",
         "pos": "F",
         "nat": "NOR"
        },
        {
         "first": "Jose",
         "last": "Maria Jimenez",
         "pos": "D",
         "nat": "URU"
        },
        {
         "first": "Thiago",
         "last": "Almadda",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Nahuel",
         "last": "Molinna",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Johnny",
         "last": "Cardozo",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Nicolas",
         "last": "Gonzales",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Matteo",
         "last": "Rugeri",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Juan",
         "last": "Muso",
         "pos": "G",
         "nat": "ARG"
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
         "nat": "ESP"
        },
        {
         "first": "Alberto",
         "last": "Moleyro",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Nicolas",
         "last": "Peppe",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Georges",
         "last": "Mikautadse",
         "pos": "F",
         "nat": "GEO"
        },
        {
         "first": "Luiz",
         "last": "Junyor",
         "pos": "G",
         "nat": "BRA"
        },
        {
         "first": "Dani",
         "last": "Parejjo",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Pape",
         "last": "Gueyye",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Santi",
         "last": "Comesanya",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Juan",
         "last": "Foit",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Renato",
         "last": "Veyga",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Santiago",
         "last": "Mourinho",
         "pos": "D",
         "nat": "URU"
        },
        {
         "first": "Sergi",
         "last": "Cardonna",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Alfonso",
         "last": "Pedrasa",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Tajon",
         "last": "Buchanon",
         "pos": "F",
         "nat": "CAN"
        },
        {
         "first": "Ayoze",
         "last": "Peres",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Thomas",
         "last": "Partei",
         "pos": "M",
         "nat": "GHA"
        },
        {
         "first": "Tani",
         "last": "Oluwasey",
         "pos": "F",
         "nat": "CAN"
        },
        {
         "first": "Arnau",
         "last": "Tennas",
         "pos": "G",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Unai",
         "last": "Simonn",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Oihan",
         "last": "Sanset",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Inaki",
         "last": "Wiliams",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Dani",
         "last": "Vivien",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Aymeric",
         "last": "Laport",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Mikel",
         "last": "Jauregisar",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Aitor",
         "last": "Paredez",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Inigo",
         "last": "Ruiz de Galareta",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Alex",
         "last": "Berenger",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Gorka",
         "last": "Guruzetta",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Yuri",
         "last": "Berchice",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Andoni",
         "last": "Gorosabell",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Jesus",
         "last": "Aresso",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Robert",
         "last": "Navaro",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Mikel",
         "last": "Vezga",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Maroan",
         "last": "Sanadi",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Alex",
         "last": "Padila",
         "pos": "G",
         "nat": "MEX"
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
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Antony",
         "last": "Santoz",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Giovani",
         "last": "Lo Selso",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Pablo",
         "last": "Fornalz",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Cucho",
         "last": "Hernandes",
         "pos": "F",
         "nat": "COL"
        },
        {
         "first": "Abde",
         "last": "Ezalzuli",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Sofyan",
         "last": "Amrabbat",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Natann",
         "last": "Sousa",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Marc",
         "last": "Bartrra",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Hector",
         "last": "Bellerinn",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Pau",
         "last": "Lopes",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Alvaro",
         "last": "Valés",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Rodrigo",
         "last": "Rikelme",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Junior",
         "last": "Firpu",
         "pos": "D",
         "nat": "DOM"
        },
        {
         "first": "Diego",
         "last": "Lorente",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Sergi",
         "last": "Altimirra",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Valentin",
         "last": "Gomes",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Cedric",
         "last": "Bakambo",
         "pos": "F",
         "nat": "COD"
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
         "nat": "ESP"
        },
        {
         "first": "Takefusa",
         "last": "Kubbo",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Alex",
         "last": "Remirro",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Brais",
         "last": "Mendes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Igor",
         "last": "Zubeldya",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Ander",
         "last": "Barrenechea",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Jon",
         "last": "Gorrochategi",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Carlos",
         "last": "Soller",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Luka",
         "last": "Sucich",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Jon",
         "last": "Aramburru",
         "pos": "D",
         "nat": "VEN"
        },
        {
         "first": "Sergio",
         "last": "Gomes",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Duje",
         "last": "Caleta-Kar",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Goncalo",
         "last": "Guedez",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Jon",
         "last": "Martinn",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Benat",
         "last": "Turientes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Orri",
         "last": "Oskarson",
         "pos": "F",
         "nat": "ISL"
        },
        {
         "first": "Yangel",
         "last": "Herera",
         "pos": "M",
         "nat": "VEN"
        },
        {
         "first": "Aihen",
         "last": "Munioz",
         "pos": "D",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Borja",
         "last": "Iglezias",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Ionut",
         "last": "Raddu",
         "pos": "G",
         "nat": "ROU"
        },
        {
         "first": "Oscar",
         "last": "Mingesa",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Ilaix",
         "last": "Moribba",
         "pos": "M",
         "nat": "GUI"
        },
        {
         "first": "Fran",
         "last": "Beltrann",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Bryan",
         "last": "Saragoza",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Carl",
         "last": "Starfeld",
         "pos": "D",
         "nat": "SWE"
        },
        {
         "first": "Marcos",
         "last": "Alonzo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Williot",
         "last": "Swedberk",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Ferran",
         "last": "Jutgle",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Pablo",
         "last": "Durann",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Hugo",
         "last": "Alvares",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Javi",
         "last": "Rodrigues",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Sergio",
         "last": "Carreyra",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Hugo",
         "last": "Sotello",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Javi",
         "last": "Ruedda",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Ivan",
         "last": "Vilar",
         "pos": "G",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Ruben",
         "last": "Vargaz",
         "pos": "F",
         "nat": "SUI"
        },
        {
         "first": "Odysseas",
         "last": "Vlachodimoz",
         "pos": "G",
         "nat": "GRE"
        },
        {
         "first": "Djibril",
         "last": "Sou",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Lucien",
         "last": "Agoumi",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jose",
         "last": "Angel Carmonna",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Akor",
         "last": "Adamz",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Alexis",
         "last": "Sanches",
         "pos": "F",
         "nat": "CHI"
        },
        {
         "first": "Kike",
         "last": "Sallas",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Cesar",
         "last": "Aspilicueta",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Gabriel",
         "last": "Suaso",
         "pos": "D",
         "nat": "CHI"
        },
        {
         "first": "Juanlu",
         "last": "Sanches",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Nemanja",
         "last": "Gudel",
         "pos": "M",
         "nat": "SRB"
        },
        {
         "first": "Chidera",
         "last": "Ejuki",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Batista",
         "last": "Mendi",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Marcao",
         "last": "Teixera",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Peque",
         "last": "Fernandes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Orjan",
         "last": "Nylan",
         "pos": "G",
         "nat": "NOR"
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
         "nat": "ESP"
        },
        {
         "first": "Jose",
         "last": "Luis Gaia",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Julen",
         "last": "Agirezabala",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Hugo",
         "last": "Durro",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Diego",
         "last": "Lopes",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Arnaut",
         "last": "Danjumma",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Luis",
         "last": "Riojja",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Pepelu",
         "last": "Garsia",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Cesar",
         "last": "Tarega",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Mouctar",
         "last": "Diakabi",
         "pos": "D",
         "nat": "GUI"
        },
        {
         "first": "Jose",
         "last": "Copette",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Baptiste",
         "last": "Santamarya",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Filip",
         "last": "Ugrinich",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Andre",
         "last": "Almeyda",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Lucas",
         "last": "Beltrand",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Dimitri",
         "last": "Foulkier",
         "pos": "D",
         "nat": "GLP"
        },
        {
         "first": "Thierry",
         "last": "Coreia",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Largie",
         "last": "Ramazany",
         "pos": "F",
         "nat": "BEL"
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
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Augusto",
         "last": "Batala",
         "pos": "G",
         "nat": "ARG"
        },
        {
         "first": "Jorge",
         "last": "de Frutoz",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Alvaro",
         "last": "Garsia",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Florian",
         "last": "Lejeun",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Andrei",
         "last": "Ratju",
         "pos": "D",
         "nat": "ROU"
        },
        {
         "first": "Pathe",
         "last": "Cis",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Pep",
         "last": "Chavaria",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Unai",
         "last": "Lopes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Oscar",
         "last": "Valentinn",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Pedro",
         "last": "Dias",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Sergio",
         "last": "Camelo",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Alexandre",
         "last": "Alemau",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Fran",
         "last": "Peres",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Ivan",
         "last": "Baliu",
         "pos": "D",
         "nat": "ALB"
        },
        {
         "first": "Alfonso",
         "last": "Espinno",
         "pos": "D",
         "nat": "URU"
        },
        {
         "first": "Luiz",
         "last": "Felippe",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Dani",
         "last": "Cardenaz",
         "pos": "G",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Marko",
         "last": "Dmitrovich",
         "pos": "G",
         "nat": "SRB"
        },
        {
         "first": "Leandro",
         "last": "Cabrerra",
         "pos": "D",
         "nat": "URU"
        },
        {
         "first": "Omar",
         "last": "El Hilaly",
         "pos": "D",
         "nat": "MAR"
        },
        {
         "first": "Carlos",
         "last": "Romerro",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Edu",
         "last": "Expozito",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Pol",
         "last": "Losano",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Urko",
         "last": "Gonzales",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Tyrhys",
         "last": "Dolann",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Roberto",
         "last": "Fernandes",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Kike",
         "last": "Garsia",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Pere",
         "last": "Mila",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Fernando",
         "last": "Calerro",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Clemens",
         "last": "Ridel",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Charles",
         "last": "Pikel",
         "pos": "M",
         "nat": "COD"
        },
        {
         "first": "Ramon",
         "last": "Terats",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jofre",
         "last": "Carrerras",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Ruben",
         "last": "Sanches",
         "pos": "D",
         "nat": "ESP"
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
         "nat": "CRO"
        },
        {
         "first": "Aimar",
         "last": "Oros",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Sergio",
         "last": "Herera",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Victor",
         "last": "Munioz",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Alejandro",
         "last": "Catenna",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Enzo",
         "last": "Boyommo",
         "pos": "D",
         "nat": "CMR"
        },
        {
         "first": "Lucas",
         "last": "Toro",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jon",
         "last": "Moncayolla",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Ruben",
         "last": "Garsya",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Juan",
         "last": "Crus",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Valentin",
         "last": "Rosié",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Abel",
         "last": "Bretonez",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Moi",
         "last": "Gomes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Raul",
         "last": "Garcia de Harro",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Jorge",
         "last": "Herrandi",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Iker",
         "last": "Munioz",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Sheraldo",
         "last": "Beker",
         "pos": "F",
         "nat": "SUR"
        },
        {
         "first": "Aitor",
         "last": "Fernandes",
         "pos": "G",
         "nat": "ESP"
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
         "nat": "UKR"
        },
        {
         "first": "Paulo",
         "last": "Gazzanigga",
         "pos": "G",
         "nat": "ARG"
        },
        {
         "first": "Azzedine",
         "last": "Ounahy",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Vladyslav",
         "last": "Vanatt",
         "pos": "F",
         "nat": "UKR"
        },
        {
         "first": "Cristhian",
         "last": "Stuanni",
         "pos": "F",
         "nat": "URU"
        },
        {
         "first": "Arnau",
         "last": "Martines",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Daley",
         "last": "Blint",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Vitor",
         "last": "Reiz",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Ivan",
         "last": "Martinn",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Bryan",
         "last": "Jil",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Alex",
         "last": "Morenno",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Axel",
         "last": "Witsell",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Alejandro",
         "last": "Franses",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "David",
         "last": "Lopes",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Cristian",
         "last": "Portuguez",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Thomas",
         "last": "Lemarr",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Joel",
         "last": "Rocca",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Dominik",
         "last": "Livakovich",
         "pos": "G",
         "nat": "CRO"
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
         "nat": "KOS"
        },
        {
         "first": "Leo",
         "last": "Romann",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Samu",
         "last": "Kosta",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Sergi",
         "last": "Dardder",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Antonio",
         "last": "Railo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Martin",
         "last": "Valyent",
         "pos": "D",
         "nat": "SVK"
        },
        {
         "first": "Pablo",
         "last": "Maffeu",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Johan",
         "last": "Mojika",
         "pos": "D",
         "nat": "COL"
        },
        {
         "first": "Pablo",
         "last": "Tore",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Omar",
         "last": "Mascarel",
         "pos": "M",
         "nat": "EQG"
        },
        {
         "first": "Manu",
         "last": "Morlanez",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Mateo",
         "last": "Josef",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Takuma",
         "last": "Asanno",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Jan",
         "last": "Virgily",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Marash",
         "last": "Kumbula",
         "pos": "D",
         "nat": "ALB"
        },
        {
         "first": "Antonio",
         "last": "Sanches",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Mateu",
         "last": "Morei",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Lucas",
         "last": "Bergstram",
         "pos": "G",
         "nat": "FIN"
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
         "nat": "ESP"
        },
        {
         "first": "Luis",
         "last": "Mila",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Mauro",
         "last": "Arambari",
         "pos": "M",
         "nat": "URU"
        },
        {
         "first": "Borja",
         "last": "Mayorall",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Djene",
         "last": "Dakonan",
         "pos": "D",
         "nat": "TOG"
        },
        {
         "first": "Domingos",
         "last": "Duartte",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Diego",
         "last": "Rikko",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Juan",
         "last": "Iglesiaz",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Kiko",
         "last": "Femenya",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Abdel",
         "last": "Abkar",
         "pos": "D",
         "nat": "MAR"
        },
        {
         "first": "Mario",
         "last": "Martinn",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Javi",
         "last": "Munioz",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Adrian",
         "last": "Lisso",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Alex",
         "last": "Sancriz",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Juanmi",
         "last": "Jimenes",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Allan",
         "last": "Nyomm",
         "pos": "D",
         "nat": "CMR"
        },
        {
         "first": "Yvan",
         "last": "Neyu",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Jiri",
         "last": "Letachek",
         "pos": "G",
         "nat": "CZE"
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
         "nat": "ESP"
        },
        {
         "first": "Carlos",
         "last": "Visente",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Antonio",
         "last": "Blancco",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Toni",
         "last": "Martines",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Lucas",
         "last": "Boyo",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Jon",
         "last": "Guridy",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Carles",
         "last": "Alenya",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Nahuel",
         "last": "Tenaglya",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Jonny",
         "last": "Oto",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Facundo",
         "last": "Garses",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Jon",
         "last": "Pachecco",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Ander",
         "last": "Gevara",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Pablo",
         "last": "Ibanes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Denis",
         "last": "Suares",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Victor",
         "last": "Paradda",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Abde",
         "last": "Rebbak",
         "pos": "F",
         "nat": "ALG"
        },
        {
         "first": "Mariano",
         "last": "Dias",
         "pos": "F",
         "nat": "DOM"
        },
        {
         "first": "Raul",
         "last": "Fernandes",
         "pos": "G",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Aleix",
         "last": "Febbas",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Matias",
         "last": "Diturro",
         "pos": "G",
         "nat": "ARG"
        },
        {
         "first": "Inaki",
         "last": "Penya",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "David",
         "last": "Affengrubar",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Marc",
         "last": "Aguaddo",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Andre",
         "last": "Sylva",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Alvaro",
         "last": "Rodrigez",
         "pos": "F",
         "nat": "URU"
        },
        {
         "first": "German",
         "last": "Valerra",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Pedro",
         "last": "Bigaz",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Victor",
         "last": "Chusst",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Leo",
         "last": "Petrott",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Alvaro",
         "last": "Nunies",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Hector",
         "last": "Forth",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Martim",
         "last": "Netto",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Rodrigo",
         "last": "Mendosa",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Josan",
         "last": "Ferrandes",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Grady",
         "last": "Diangane",
         "pos": "F",
         "nat": "COD"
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
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Adrian",
         "last": "Embarbba",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Andres",
         "last": "Fernandes",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Leo",
         "last": "Baptistau",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Nico",
         "last": "Melamet",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Dion",
         "last": "Loppy",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Alex",
         "last": "Centeles",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Chumi",
         "last": "Brandaris",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Arnau",
         "last": "Puigmall",
         "pos": "M",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Inigo",
         "last": "Visente",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Jokin",
         "last": "Eskieta",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Asier",
         "last": "Villalibbre",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Aritz",
         "last": "Aldasorro",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Javi",
         "last": "Kastro",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Alvaro",
         "last": "Mantila",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Gustavo",
         "last": "Puertta",
         "pos": "M",
         "nat": "COL"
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
         "nat": "ESP"
        },
        {
         "first": "David",
         "last": "Melya",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Diego",
         "last": "Vilares",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Mario",
         "last": "Sorianno",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Samuele",
         "last": "Mulatieri",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Zakaria",
         "last": "Eddachouri",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Ximo",
         "last": "Navaro",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Luismi",
         "last": "Crus",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "German",
         "last": "Parrenio",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Miguel",
         "last": "Loureyro",
         "pos": "D",
         "nat": "ESP"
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
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Kirian",
         "last": "Rodrigues",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Dinko",
         "last": "Horkaz",
         "pos": "G",
         "nat": "CRO"
        },
        {
         "first": "Manu",
         "last": "Fustter",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jese",
         "last": "Rodrigues",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Enzo",
         "last": "Loiodise",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Alex",
         "last": "Suares",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Marvin",
         "last": "Parck",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Sergio",
         "last": "Barsia",
         "pos": "D",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Jorge",
         "last": "Saens",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Seydouba",
         "last": "Sisse",
         "pos": "M",
         "nat": "GUI"
        },
        {
         "first": "Diego",
         "last": "Garsia",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Enric",
         "last": "Frankesa",
         "pos": "D",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Amath",
         "last": "Ndiay",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Stanko",
         "last": "Jurich",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Ivan",
         "last": "Chuky",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Guilherme",
         "last": "Fernandez",
         "pos": "G",
         "nat": "POR"
        },
        {
         "first": "Ivan",
         "last": "Alejjo",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "David",
         "last": "Tores",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Marcos",
         "last": "Andrey",
         "pos": "F",
         "nat": "BRA"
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
         "nat": "ESP"
        },
        {
         "first": "David",
         "last": "Larubia",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Dani",
         "last": "Lorenso",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Izan",
         "last": "Merinno",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Diego",
         "last": "Murilo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Einar",
         "last": "Galilleo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Carlos",
         "last": "Pugga",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Adrian",
         "last": "Ninio",
         "pos": "F",
         "nat": "ESP"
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
         "nat": "ARG"
        },
        {
         "first": "Alex",
         "last": "Calatrabba",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Israel",
         "last": "Suerro",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Alberto",
         "last": "Jimenes",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Awer",
         "last": "Mabill",
         "pos": "F",
         "nat": "AUS"
        },
        {
         "first": "Brian",
         "last": "Cipengo",
         "pos": "F",
         "nat": "COD"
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
         "nat": "COL"
        },
        {
         "first": "Cesar",
         "last": "Gelaberd",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jonathan",
         "last": "Dubazin",
         "pos": "F",
         "nat": "BLR"
        },
        {
         "first": "Ruben",
         "last": "Yanes",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Guille",
         "last": "Rozas",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Nacho",
         "last": "Mendes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Alex",
         "last": "Coredera",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Diego",
         "last": "Sanches",
         "pos": "D",
         "nat": "ESP"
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
         "nat": "ALG"
        },
        {
         "first": "Manu",
         "last": "Lamma",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Loic",
         "last": "Wiliams",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Sergio",
         "last": "Ruis",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Manu",
         "last": "Trigeros",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jorge",
         "last": "Pascuall",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Martin",
         "last": "Honglo",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Ruben",
         "last": "Alcaras",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Pedro",
         "last": "Alemani",
         "pos": "M",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Alex",
         "last": "Fernandes",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Iza",
         "last": "Carselen",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Suso",
         "last": "Fernandes",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Roger",
         "last": "Marty",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Brian",
         "last": "Okampo",
         "pos": "F",
         "nat": "URU"
        },
        {
         "first": "Victor",
         "last": "Asnar",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Mario",
         "last": "Climment",
         "pos": "D",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Cristian",
         "last": "Carasedo",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Isma",
         "last": "Ruis",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jacobo",
         "last": "Gonzales",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Carlos",
         "last": "Albaran",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Ruben",
         "last": "Alvez",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Adrian",
         "last": "Fuentez",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Sergi",
         "last": "Guardiolla",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Theo",
         "last": "Zidan",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "ESP"
        },
        {
         "first": "Aitor",
         "last": "Cordobba",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Miguel",
         "last": "Atiensa",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Curro",
         "last": "Sanches",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Fer",
         "last": "Ninio",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Grego",
         "last": "Siera",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "David",
         "last": "Gonzales",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Inigo",
         "last": "Cordobba",
         "pos": "F",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Anaitz",
         "last": "Arbila",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Jose",
         "last": "Corpaz",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Jon",
         "last": "Bautizta",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Sergio",
         "last": "Alvares",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Peru",
         "last": "Nolaskoein",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Xeber",
         "last": "Alkayn",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Javi",
         "last": "Martines",
         "pos": "F",
         "nat": "ESP"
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
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Riki",
         "last": "Rodrigues",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Raul",
         "last": "Lizoein",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Jon",
         "last": "Morsillo",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Jesus",
         "last": "Valejo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Antonio",
         "last": "Pachecco",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Jose",
         "last": "Carlos Lazzo",
         "pos": "F",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Jorge",
         "last": "Puliddo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Oscar",
         "last": "Sielba",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Sergi",
         "last": "Enrick",
         "pos": "F",
         "nat": "ESP"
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
         "nat": "ESP"
        },
        {
         "first": "Keidi",
         "last": "Barre",
         "pos": "M",
         "nat": "ALB"
        },
        {
         "first": "Mario",
         "last": "Soberonn",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Dani",
         "last": "Gomes",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Dani",
         "last": "Tasendi",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Pablo",
         "last": "Insoa",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Aleksandar",
         "last": "Radovanovich",
         "pos": "D",
         "nat": "SRB"
        },
        {
         "first": "Raul",
         "last": "Gutti",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Kenan",
         "last": "Kodrro",
         "pos": "F",
         "nat": "BIH"
        },
        {
         "first": "Esteban",
         "last": "Andradda",
         "pos": "G",
         "nat": "ARG"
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
         "nat": "ARG"
        },
        {
         "first": "Marcas",
         "last": "Thuran",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Nicolo",
         "last": "Barelle",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Hakan",
         "last": "Calhanoglo",
         "pos": "M",
         "nat": "TUR"
        },
        {
         "first": "Alessandro",
         "last": "Bastone",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Yan",
         "last": "Sommar",
         "pos": "G",
         "nat": "SUI"
        },
        {
         "first": "Federico",
         "last": "Dimarko",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Denzel",
         "last": "Dumfrias",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Henrik",
         "last": "Mkhitarian",
         "pos": "M",
         "nat": "ARM"
        },
        {
         "first": "Manuel",
         "last": "Akanjo",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Francesco",
         "last": "Acerbo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Piotr",
         "last": "Zielinsky",
         "pos": "M",
         "nat": "POL"
        },
        {
         "first": "Petar",
         "last": "Sucich",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Ange",
         "last": "Bonni",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Pio",
         "last": "Esposita",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Yann",
         "last": "Bissek",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Davide",
         "last": "Fratteso",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Josep",
         "last": "Martinex",
         "pos": "G",
         "nat": "ESP"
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
         "nat": "SCO"
        },
        {
         "first": "Kevin",
         "last": "De Bruyna",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Romelo",
         "last": "Lukako",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Rasmos",
         "last": "Hojlend",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Alex",
         "last": "Merat",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Amir",
         "last": "Rrahmeni",
         "pos": "D",
         "nat": "KOS"
        },
        {
         "first": "Alessandro",
         "last": "Buongiorna",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Giovanni",
         "last": "Di Lorenzi",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Stanislav",
         "last": "Lobotke",
         "pos": "M",
         "nat": "SVK"
        },
        {
         "first": "Frank",
         "last": "Anguisse",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Matteo",
         "last": "Politeno",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "David",
         "last": "Nerez",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Leonardo",
         "last": "Spinazzole",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Mathias",
         "last": "Olivero",
         "pos": "D",
         "nat": "URU"
        },
        {
         "first": "Sam",
         "last": "Beukeme",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Noa",
         "last": "Leng",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Billy",
         "last": "Gilmoor",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "Vanja",
         "last": "Milinkovic-Sevic",
         "pos": "G",
         "nat": "SRB"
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
         "nat": "TUR"
        },
        {
         "first": "Dusen",
         "last": "Vlahovich",
         "pos": "F",
         "nat": "SRB"
        },
        {
         "first": "Gleison",
         "last": "Bremar",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Khephren",
         "last": "Thuren",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Manuel",
         "last": "Locatello",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Michele",
         "last": "Di Gregoria",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Andrea",
         "last": "Cambiasa",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Pierre",
         "last": "Kalulo",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Francisco",
         "last": "Conceicau",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Jonatan",
         "last": "Davyd",
         "pos": "F",
         "nat": "CAN"
        },
        {
         "first": "Federico",
         "last": "Gatto",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Lois",
         "last": "Opende",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Teun",
         "last": "Koopmeinars",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Weston",
         "last": "McKennee",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Lloyd",
         "last": "Kelley",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Edon",
         "last": "Zhegrove",
         "pos": "F",
         "nat": "KOS"
        },
        {
         "first": "Fabio",
         "last": "Miretto",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Mattia",
         "last": "Perino",
         "pos": "G",
         "nat": "ITA"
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
         "nat": "FRA"
        },
        {
         "first": "Rafael",
         "last": "Leau",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Christian",
         "last": "Pulisec",
         "pos": "F",
         "nat": "USA"
        },
        {
         "first": "Luka",
         "last": "Modrich",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Adrien",
         "last": "Rabiat",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Fikayo",
         "last": "Tomore",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Strahinja",
         "last": "Pavlovich",
         "pos": "D",
         "nat": "SRB"
        },
        {
         "first": "Matteo",
         "last": "Gabbio",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Youssouf",
         "last": "Fofane",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Alexis",
         "last": "Saelemakers",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Christopher",
         "last": "Nkunko",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Santiago",
         "last": "Gimenaz",
         "pos": "F",
         "nat": "MEX"
        },
        {
         "first": "Ruben",
         "last": "Loftus-Cheak",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Davide",
         "last": "Bartesaghe",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Pervis",
         "last": "Estupinen",
         "pos": "D",
         "nat": "ECU"
        },
        {
         "first": "Samuele",
         "last": "Riccio",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Koni",
         "last": "De Wintar",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Pietro",
         "last": "Terraccianu",
         "pos": "G",
         "nat": "ITA"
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
         "nat": "ARG"
        },
        {
         "first": "Mile",
         "last": "Svilor",
         "pos": "G",
         "nat": "SRB"
        },
        {
         "first": "Manu",
         "last": "Konne",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Gianluca",
         "last": "Mancino",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Evan",
         "last": "Ndicke",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Matias",
         "last": "Soulet",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Lorenzo",
         "last": "Pellegrani",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Bryan",
         "last": "Cristanti",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Wesley",
         "last": "Franka",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Artem",
         "last": "Dovbik",
         "pos": "F",
         "nat": "UKR"
        },
        {
         "first": "Evan",
         "last": "Fergusen",
         "pos": "F",
         "nat": "IRL"
        },
        {
         "first": "Jose",
         "last": "Angelinho",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Zeki",
         "last": "Chelik",
         "pos": "D",
         "nat": "TUR"
        },
        {
         "first": "Mario",
         "last": "Hermoza",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Neil",
         "last": "El Aynaui",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Stephan",
         "last": "El Shaaravy",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Niccolo",
         "last": "Pisillo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Leon",
         "last": "Baily",
         "pos": "F",
         "nat": "JAM"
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
         "nat": "NGA"
        },
        {
         "first": "Charles",
         "last": "De Ketelare",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Ederson",
         "last": "Silve",
         "pos": "M",
         "nat": "BRA"
        },
        {
         "first": "Marco",
         "last": "Carnesecci",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Marten",
         "last": "de Ruun",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Gianluca",
         "last": "Scamacco",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Nikola",
         "last": "Krstovich",
         "pos": "F",
         "nat": "MNE"
        },
        {
         "first": "Isak",
         "last": "Hein",
         "pos": "D",
         "nat": "SWE"
        },
        {
         "first": "Berat",
         "last": "Djimsito",
         "pos": "D",
         "nat": "ALB"
        },
        {
         "first": "Sead",
         "last": "Kolasinec",
         "pos": "D",
         "nat": "BIH"
        },
        {
         "first": "Giorgio",
         "last": "Scalvino",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Raoul",
         "last": "Bellanove",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Davide",
         "last": "Zappacoste",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Mario",
         "last": "Pasalich",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Lazar",
         "last": "Samardzich",
         "pos": "M",
         "nat": "SRB"
        },
        {
         "first": "Kamaldeen",
         "last": "Sulemane",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Odilon",
         "last": "Kossouno",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Marco",
         "last": "Sportiella",
         "pos": "G",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Ivan",
         "last": "Provedal",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Alessio",
         "last": "Romagnolo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Matteo",
         "last": "Guendouzy",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Valentin",
         "last": "Castellanes",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Mario",
         "last": "Gile",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Nicolo",
         "last": "Rovello",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Nuno",
         "last": "Tavarez",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Adam",
         "last": "Marusich",
         "pos": "D",
         "nat": "MNE"
        },
        {
         "first": "Boulaye",
         "last": "Dya",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Gustav",
         "last": "Isaksan",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Pedro",
         "last": "Rodrigez",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Matias",
         "last": "Vecina",
         "pos": "M",
         "nat": "URU"
        },
        {
         "first": "Fisayo",
         "last": "Dele-Bashiro",
         "pos": "M",
         "nat": "NGA"
        },
        {
         "first": "Tijjani",
         "last": "Noslen",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Matteo",
         "last": "Cancelliero",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Danilo",
         "last": "Cataldo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Christos",
         "last": "Mandes",
         "pos": "G",
         "nat": "GRE"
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
         "nat": "ITA"
        },
        {
         "first": "Santiago",
         "last": "Castra",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Lukasz",
         "last": "Skorupsky",
         "pos": "G",
         "nat": "POL"
        },
        {
         "first": "Jhon",
         "last": "Lucume",
         "pos": "D",
         "nat": "COL"
        },
        {
         "first": "Remo",
         "last": "Freuller",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Lewis",
         "last": "Fergason",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "Jens",
         "last": "Odgard",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Juan",
         "last": "Mirande",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Emil",
         "last": "Holn",
         "pos": "D",
         "nat": "SWE"
        },
        {
         "first": "Nikola",
         "last": "Mora",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Tommaso",
         "last": "Pobego",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Nicolo",
         "last": "Cambiaghe",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Federico",
         "last": "Bernardesci",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Jonathan",
         "last": "Rowa",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Ciro",
         "last": "Immobili",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Thijs",
         "last": "Dallinge",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Torbjorn",
         "last": "Heggen",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Giovanni",
         "last": "Fabbien",
         "pos": "M",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "David",
         "last": "de Gia",
         "pos": "G",
         "nat": "ESP"
        },
        {
         "first": "Albert",
         "last": "Gudmundsen",
         "pos": "F",
         "nat": "ISL"
        },
        {
         "first": "Robin",
         "last": "Gosans",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Dodo",
         "last": "Cordeira",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Nicolo",
         "last": "Fagiolo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Rolando",
         "last": "Mandragore",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Marin",
         "last": "Pongracich",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Luca",
         "last": "Raniero",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Pietro",
         "last": "Comuzzi",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Roberto",
         "last": "Piccolo",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Hans",
         "last": "Nicolussi Caviglio",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Simon",
         "last": "Sohn",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Cher",
         "last": "Ndur",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Jacopo",
         "last": "Fazzino",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Fabiano",
         "last": "Parise",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Tommaso",
         "last": "Martinello",
         "pos": "G",
         "nat": "ITA"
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
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Jean",
         "last": "Butaz",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Assane",
         "last": "Diau",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Maximo",
         "last": "Perrona",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Alvaro",
         "last": "Morate",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Lucas",
         "last": "Da Cunya",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jesus",
         "last": "Rodriguaz",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Anastasios",
         "last": "Douvikes",
         "pos": "F",
         "nat": "GRE"
        },
        {
         "first": "Martin",
         "last": "Baturine",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Jacobo",
         "last": "Ramonn",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Marc-Oliver",
         "last": "Kempt",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Diego",
         "last": "Karlos",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Alex",
         "last": "Vallo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Mergim",
         "last": "Vojvode",
         "pos": "D",
         "nat": "KOS"
        },
        {
         "first": "Ivan",
         "last": "Smolcich",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Maxence",
         "last": "Caquerat",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jayden",
         "last": "Adday",
         "pos": "F",
         "nat": "NED"
        },
        {
         "first": "Sergi",
         "last": "Roberta",
         "pos": "M",
         "nat": "ESP"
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
         "nat": "COL"
        },
        {
         "first": "Giovanni",
         "last": "Simeoni",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Nikola",
         "last": "Vlasich",
         "pos": "M",
         "nat": "CRO"
        },
        {
         "first": "Che",
         "last": "Addams",
         "pos": "F",
         "nat": "SCO"
        },
        {
         "first": "Saul",
         "last": "Coko",
         "pos": "D",
         "nat": "EQG"
        },
        {
         "first": "Guillermo",
         "last": "Maripen",
         "pos": "D",
         "nat": "CHI"
        },
        {
         "first": "Cesare",
         "last": "Casadeo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Kristjan",
         "last": "Asllano",
         "pos": "M",
         "nat": "ALB"
        },
        {
         "first": "Franco",
         "last": "Izrael",
         "pos": "G",
         "nat": "URU"
        },
        {
         "first": "Ivan",
         "last": "Ilich",
         "pos": "M",
         "nat": "SRB"
        },
        {
         "first": "Cyril",
         "last": "Ngongo",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Valentino",
         "last": "Lazaru",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Cristiano",
         "last": "Biraghe",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Adrien",
         "last": "Tamezo",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Gvidas",
         "last": "Gineites",
         "pos": "M",
         "nat": "LTU"
        },
        {
         "first": "Ardian",
         "last": "Ismajlo",
         "pos": "D",
         "nat": "ALB"
        },
        {
         "first": "Marcus",
         "last": "Pedersan",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Alberto",
         "last": "Palearo",
         "pos": "G",
         "nat": "ITA"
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
         "nat": "ENG"
        },
        {
         "first": "Nicolo",
         "last": "Zaniola",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Arthur",
         "last": "Atte",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Oumar",
         "last": "Solat",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Jesper",
         "last": "Karlstrem",
         "pos": "M",
         "nat": "SWE"
        },
        {
         "first": "Maduka",
         "last": "Okoya",
         "pos": "G",
         "nat": "NGA"
        },
        {
         "first": "Thomas",
         "last": "Kristenson",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Jakub",
         "last": "Piotrovski",
         "pos": "M",
         "nat": "POL"
        },
        {
         "first": "Sandi",
         "last": "Lovrich",
         "pos": "M",
         "nat": "SVN"
        },
        {
         "first": "Hassane",
         "last": "Kamare",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Kingsley",
         "last": "Ehizibua",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Jordan",
         "last": "Zemure",
         "pos": "D",
         "nat": "ZIM"
        },
        {
         "first": "Adam",
         "last": "Bukse",
         "pos": "F",
         "nat": "POL"
        },
        {
         "first": "Iker",
         "last": "Brava",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Jurgen",
         "last": "Ekkelenkamb",
         "pos": "M",
         "nat": "NED"
        },
        {
         "first": "Christian",
         "last": "Kabasela",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Lennon",
         "last": "Millar",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "Razvan",
         "last": "Sova",
         "pos": "G",
         "nat": "ROU"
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
         "nat": "ITA"
        },
        {
         "first": "Johan",
         "last": "Vasquaz",
         "pos": "D",
         "nat": "MEX"
        },
        {
         "first": "Morten",
         "last": "Frendrap",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Ruslan",
         "last": "Malinevskyi",
         "pos": "M",
         "nat": "UKR"
        },
        {
         "first": "Leo",
         "last": "Ostigerd",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Vitor",
         "last": "Vitinho",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Lorenzo",
         "last": "Colomba",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Brooke",
         "last": "Norton-Cuffi",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Aaron",
         "last": "Martim",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Patrizio",
         "last": "Masino",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Morten",
         "last": "Thorsbi",
         "pos": "M",
         "nat": "NOR"
        },
        {
         "first": "Valentin",
         "last": "Carbone",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Jeff",
         "last": "Ekhater",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Caleb",
         "last": "Ekuben",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Junior",
         "last": "Mesias",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Albert",
         "last": "Gronbek",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Stefano",
         "last": "Sabello",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Alessandro",
         "last": "Marcandallo",
         "pos": "D",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Armand",
         "last": "Lauriante",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Andrea",
         "last": "Pinamonte",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Nemanja",
         "last": "Matich",
         "pos": "M",
         "nat": "SRB"
        },
        {
         "first": "Kristian",
         "last": "Thorstvet",
         "pos": "M",
         "nat": "NOR"
        },
        {
         "first": "Ismael",
         "last": "Konie",
         "pos": "M",
         "nat": "CAN"
        },
        {
         "first": "Arijanet",
         "last": "Murich",
         "pos": "G",
         "nat": "KOS"
        },
        {
         "first": "Jay",
         "last": "Idzez",
         "pos": "D",
         "nat": "IDN"
        },
        {
         "first": "Tarik",
         "last": "Muharemovich",
         "pos": "D",
         "nat": "BIH"
        },
        {
         "first": "Sebastian",
         "last": "Walukievicz",
         "pos": "D",
         "nat": "POL"
        },
        {
         "first": "Josh",
         "last": "Doyg",
         "pos": "D",
         "nat": "SCO"
        },
        {
         "first": "Woyo",
         "last": "Coulibalie",
         "pos": "D",
         "nat": "MLI"
        },
        {
         "first": "Alieu",
         "last": "Fadere",
         "pos": "F",
         "nat": "GAM"
        },
        {
         "first": "Cristian",
         "last": "Volpata",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Daniel",
         "last": "Boloka",
         "pos": "M",
         "nat": "ROU"
        },
        {
         "first": "Luca",
         "last": "Lipano",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Fali",
         "last": "Kande",
         "pos": "D",
         "nat": "GNB"
        },
        {
         "first": "Stefano",
         "last": "Turato",
         "pos": "G",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Yerry",
         "last": "Mine",
         "pos": "D",
         "nat": "COL"
        },
        {
         "first": "Sebastiano",
         "last": "Espozito",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Sebastiano",
         "last": "Luperta",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Marco",
         "last": "Palestro",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Gianluca",
         "last": "Gaetani",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Michael",
         "last": "Folorunsha",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Andrea",
         "last": "Belotto",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Michel",
         "last": "Adopa",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Alessandro",
         "last": "Deiolo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Matteo",
         "last": "Prato",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Gabriele",
         "last": "Zappo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Adam",
         "last": "Obart",
         "pos": "D",
         "nat": "SVK"
        },
        {
         "first": "Semih",
         "last": "Kilicsoi",
         "pos": "F",
         "nat": "TUR"
        },
        {
         "first": "Zito",
         "last": "Luvumba",
         "pos": "F",
         "nat": "ANG"
        },
        {
         "first": "Mattia",
         "last": "Felice",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Gennaro",
         "last": "Borrello",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Leonardo",
         "last": "Pavoletto",
         "pos": "F",
         "nat": "ITA"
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
         "nat": "JPN"
        },
        {
         "first": "Mateo",
         "last": "Pellegrina",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Adrian",
         "last": "Bernabo",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Mandela",
         "last": "Keite",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Enrico",
         "last": "Delprata",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Emanuele",
         "last": "Valero",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Alessandro",
         "last": "Circato",
         "pos": "D",
         "nat": "AUS"
        },
        {
         "first": "Patrick",
         "last": "Cutroni",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Oliver",
         "last": "Sorenson",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Abdoulaye",
         "last": "Ndiaya",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Mariano",
         "last": "Troila",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Sascha",
         "last": "Britschge",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Christian",
         "last": "Ordonaz",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Pontus",
         "last": "Almkvist",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Nahuel",
         "last": "Estevaz",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Gaetano",
         "last": "Oristanyo",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Jacob",
         "last": "Ondrejke",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Edoardo",
         "last": "Corvo",
         "pos": "G",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Lameck",
         "last": "Bande",
         "pos": "F",
         "nat": "ZAM"
        },
        {
         "first": "Lassana",
         "last": "Coulibali",
         "pos": "M",
         "nat": "MLI"
        },
        {
         "first": "Ylber",
         "last": "Ramadano",
         "pos": "M",
         "nat": "ALB"
        },
        {
         "first": "Kialonda",
         "last": "Gasper",
         "pos": "D",
         "nat": "ANG"
        },
        {
         "first": "Tiago",
         "last": "Gabryel",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Antonino",
         "last": "Gallu",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Danilo",
         "last": "Veige",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Medon",
         "last": "Berishe",
         "pos": "M",
         "nat": "ALB"
        },
        {
         "first": "Thorir",
         "last": "Helgasen",
         "pos": "M",
         "nat": "ISL"
        },
        {
         "first": "Santiago",
         "last": "Pierotto",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Nikola",
         "last": "Stulich",
         "pos": "F",
         "nat": "SRB"
        },
        {
         "first": "Francesco",
         "last": "Camarde",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Tete",
         "last": "Morenti",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Konan",
         "last": "N'Dry",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Mohamed",
         "last": "Kabe",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jamil",
         "last": "Siebart",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Christian",
         "last": "Fruchtel",
         "pos": "G",
         "nat": "GER"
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
         "nat": "IDN"
        },
        {
         "first": "Jamie",
         "last": "Vardi",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Federico",
         "last": "Baschirotti",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Federico",
         "last": "Bonazzolo",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Franco",
         "last": "Vazquaz",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Jari",
         "last": "Vandeputta",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Giuseppe",
         "last": "Pezzello",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Alessio",
         "last": "Zerbino",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Michele",
         "last": "Collocola",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Matteo",
         "last": "Bianchetto",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Filippo",
         "last": "Terraccieno",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Martin",
         "last": "Payera",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Alberto",
         "last": "Grasso",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Warren",
         "last": "Bonda",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Antonio",
         "last": "Sanabrie",
         "pos": "F",
         "nat": "PAR"
        },
        {
         "first": "David",
         "last": "Okereka",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Marco",
         "last": "Silvestro",
         "pos": "G",
         "nat": "ITA"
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
         "nat": "USA"
        },
        {
         "first": "John",
         "last": "Yeboa",
         "pos": "F",
         "nat": "ECU"
        },
        {
         "first": "Andrea",
         "last": "Adoranti",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Filip",
         "last": "Stankovich",
         "pos": "G",
         "nat": "SRB"
        },
        {
         "first": "Michael",
         "last": "Svobode",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Issa",
         "last": "Doumbya",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Ridgeciano",
         "last": "Happs",
         "pos": "D",
         "nat": "SUR"
        },
        {
         "first": "Kike",
         "last": "Peres",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Marin",
         "last": "Sverka",
         "pos": "D",
         "nat": "CRO"
        },
        {
         "first": "Antonio",
         "last": "Cassas",
         "pos": "F",
         "nat": "ESP"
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
         "nat": "POR"
        },
        {
         "first": "Armando",
         "last": "Izzu",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Matteo",
         "last": "Pessino",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Keita",
         "last": "Baldi",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Andrea",
         "last": "Petagno",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Andrea",
         "last": "Carbona",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Samuele",
         "last": "Birindello",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Patrick",
         "last": "Ciurrio",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Pedro",
         "last": "Obieng",
         "pos": "M",
         "nat": "EQG"
        },
        {
         "first": "Demba",
         "last": "Thyam",
         "pos": "G",
         "nat": "SEN"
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
         "nat": "FIN"
        },
        {
         "first": "Matteo",
         "last": "Brunoro",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Antonio",
         "last": "Palumba",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Jacopo",
         "last": "Segri",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Claudio",
         "last": "Gomez",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Mattia",
         "last": "Bano",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Pietro",
         "last": "Ceccarone",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Niccolo",
         "last": "Pierozzo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Tommaso",
         "last": "Augelli",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Jesse",
         "last": "Joronan",
         "pos": "G",
         "nat": "FIN"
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
         "nat": "ALB"
        },
        {
         "first": "Andrea",
         "last": "Fulignato",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Matteo",
         "last": "Lovati",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Gabriele",
         "last": "Guarini",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Bohdan",
         "last": "Popow",
         "pos": "F",
         "nat": "UKR"
        },
        {
         "first": "Marco",
         "last": "Nasto",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Salvatore",
         "last": "Elio",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Gerard",
         "last": "Yepez",
         "pos": "M",
         "nat": "ESP"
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
         "nat": "ITA"
        },
        {
         "first": "Fabio",
         "last": "Depaolo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Alex",
         "last": "Ferraro",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Simone",
         "last": "Ghidotto",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Leonardo",
         "last": "Benedetto",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Liam",
         "last": "Hendersen",
         "pos": "M",
         "nat": "SCO"
        },
        {
         "first": "Simone",
         "last": "Giordani",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Alessandro",
         "last": "Riccia",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Marvin",
         "last": "Cuny",
         "pos": "F",
         "nat": "ALB"
        },
        {
         "first": "Antonin",
         "last": "Barek",
         "pos": "M",
         "nat": "CZE"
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
         "nat": "ITA"
        },
        {
         "first": "Giorgi",
         "last": "Kvernadzi",
         "pos": "F",
         "nat": "GEO"
        },
        {
         "first": "Fares",
         "last": "Ghedjemes",
         "pos": "F",
         "nat": "ALG"
        },
        {
         "first": "Giacomo",
         "last": "Calu",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Riccardo",
         "last": "Marchizzo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Francesco",
         "last": "Gello",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Anthony",
         "last": "Oyona",
         "pos": "D",
         "nat": "GAB"
        },
        {
         "first": "Ilias",
         "last": "Koutsoupies",
         "pos": "M",
         "nat": "GRE"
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
         "nat": "ITA"
        },
        {
         "first": "Leandro",
         "last": "Chichizole",
         "pos": "G",
         "nat": "ARG"
        },
        {
         "first": "Francesco",
         "last": "Zampani",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Simone",
         "last": "Santori",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Pedro",
         "last": "Mendez",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Fabio",
         "last": "Gerlo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Davide",
         "last": "Adorno",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Gregoire",
         "last": "Defrell",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Daniel",
         "last": "Tonolo",
         "pos": "D",
         "nat": "ITA"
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
         "nat": "BUL"
        },
        {
         "first": "Przemyslaw",
         "last": "Wisnievski",
         "pos": "D",
         "nat": "POL"
        },
        {
         "first": "Salvatore",
         "last": "Espozita",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Gianluca",
         "last": "Lapadule",
         "pos": "F",
         "nat": "PER"
        },
        {
         "first": "Luca",
         "last": "Vignalo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Adam",
         "last": "Nagi",
         "pos": "M",
         "nat": "HUN"
        },
        {
         "first": "Giuseppe",
         "last": "Aurelia",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Rachid",
         "last": "Kuda",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Filippo",
         "last": "Bandinello",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Vanja",
         "last": "Vlahovitch",
         "pos": "F",
         "nat": "SRB"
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
         "nat": "DEN"
        },
        {
         "first": "Gabriele",
         "last": "Moncino",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Michele",
         "last": "Cerofolino",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Mehdi",
         "last": "Dorvall",
         "pos": "D",
         "nat": "ALG"
        },
        {
         "first": "Raffaele",
         "last": "Pucina",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Francesco",
         "last": "Vicaro",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Matthias",
         "last": "Verret",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Raffaele",
         "last": "Maiella",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Gaetano",
         "last": "Castrovillo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Dimitrios",
         "last": "Nikolau",
         "pos": "D",
         "nat": "GRE"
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
         "nat": "ALB"
        },
        {
         "first": "Jonathan",
         "last": "Klinsman",
         "pos": "G",
         "nat": "USA"
        },
        {
         "first": "Simone",
         "last": "Bastono",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Tommaso",
         "last": "Berto",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Andrea",
         "last": "Ciofo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Massimiliano",
         "last": "Mangravito",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Dimitri",
         "last": "Bisolo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Jalen",
         "last": "Blese",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Gianluca",
         "last": "Frabotto",
         "pos": "D",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Mirko",
         "last": "Pigliacello",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Jacopo",
         "last": "Petriccioni",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Simone",
         "last": "Pontiso",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Nicolo",
         "last": "Brighento",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Matias",
         "last": "Antonino",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Marco",
         "last": "Pompetto",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Tommaso",
         "last": "Cassandra",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Filippo",
         "last": "Pittarelo",
         "pos": "F",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Marco",
         "last": "Bellic",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Alessandro",
         "last": "Confenti",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Marco",
         "last": "Ruggera",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Kevin",
         "last": "Piscopa",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Nicola",
         "last": "Mosto",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Giuseppe",
         "last": "Leoni",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Marco",
         "last": "Varniar",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Alessandro",
         "last": "Gabriellone",
         "pos": "F",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Facundo",
         "last": "Lescana",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Raffaele",
         "last": "Russu",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Roberto",
         "last": "Insigni",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Luca",
         "last": "Palmiera",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Dimitrios",
         "last": "Sounes",
         "pos": "M",
         "nat": "GRE"
        },
        {
         "first": "Tommaso",
         "last": "Biasco",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Giovanni",
         "last": "Daffaro",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Federico",
         "last": "Cancellotto",
         "pos": "D",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Cedric",
         "last": "Gonda",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Andrea",
         "last": "Merone",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Tobias",
         "last": "Reinhard",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Paolo",
         "last": "Rozzo",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Natan",
         "last": "Girme",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Edoardo",
         "last": "Motte",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Manuel",
         "last": "Marraz",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Andrija",
         "last": "Novakovic",
         "pos": "F",
         "nat": "USA"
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
         "nat": "ITA"
        },
        {
         "first": "Marco",
         "last": "Feste",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Salvatore",
         "last": "Burray",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Simone",
         "last": "Trimbolo",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Davis",
         "last": "Mensa",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Francesco",
         "last": "Ruocca",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Stefano",
         "last": "Cello",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Nicolo",
         "last": "Radaello",
         "pos": "D",
         "nat": "ITA"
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
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Mattia",
         "last": "Bortolusso",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Kevin",
         "last": "Lasagne",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Antonio",
         "last": "Barreco",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Mattia",
         "last": "Fortim",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Marco",
         "last": "Perrotto",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Lorenzo",
         "last": "Crisetich",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Pietro",
         "last": "Fuso",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Kevin",
         "last": "Varaz",
         "pos": "M",
         "nat": "ESP"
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
         "nat": "ITA"
        },
        {
         "first": "Davide",
         "last": "Merolo",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Riccardo",
         "last": "Brosko",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Luca",
         "last": "Valzanio",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Matteo",
         "last": "Dagassi",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Sebastiano",
         "last": "Desplanche",
         "pos": "G",
         "nat": "ITA"
        },
        {
         "first": "Giacomo",
         "last": "Olzar",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Antonio",
         "last": "Di Nardi",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Gaetano",
         "last": "Letizio",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Lorenzo",
         "last": "Meazzo",
         "pos": "M",
         "nat": "ITA"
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
         "nat": "ITA"
        },
        {
         "first": "Daniele",
         "last": "Casiraghe",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Fabian",
         "last": "Tayt",
         "pos": "M",
         "nat": "ITA"
        },
        {
         "first": "Silvio",
         "last": "Merkay",
         "pos": "F",
         "nat": "ALB"
        },
        {
         "first": "Hamza",
         "last": "El Kaouakibe",
         "pos": "D",
         "nat": "MAR"
        },
        {
         "first": "Marius",
         "last": "Adamones",
         "pos": "G",
         "nat": "LTU"
        },
        {
         "first": "Salvatore",
         "last": "Moline",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Simone",
         "last": "Davy",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Emanuele",
         "last": "Pecorina",
         "pos": "F",
         "nat": "ITA"
        },
        {
         "first": "Frederic",
         "last": "Vesely",
         "pos": "D",
         "nat": "ALB"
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
         "nat": "FRA"
        },
        {
         "first": "Vitor",
         "last": "Vitinhe",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Achraf",
         "last": "Hakimy",
         "pos": "D",
         "nat": "MAR"
        },
        {
         "first": "Khvicha",
         "last": "Kvaratskhelya",
         "pos": "F",
         "nat": "GEO"
        },
        {
         "first": "Desire",
         "last": "Douet",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Joao",
         "last": "Nevas",
         "pos": "M",
         "nat": "POR"
        },
        {
         "first": "Nuno",
         "last": "Mendez",
         "pos": "D",
         "nat": "POR"
        },
        {
         "first": "Marcos",
         "last": "Marquinhoz",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Willian",
         "last": "Pacha",
         "pos": "D",
         "nat": "ECU"
        },
        {
         "first": "Bradley",
         "last": "Barcole",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Fabian",
         "last": "Ruis",
         "pos": "M",
         "nat": "ESP"
        },
        {
         "first": "Lucas",
         "last": "Chevaliar",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Warren",
         "last": "Zaire-Emory",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Goncalo",
         "last": "Ramoz",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Illia",
         "last": "Zabarni",
         "pos": "D",
         "nat": "UKR"
        },
        {
         "first": "Lee",
         "last": "Kang-en",
         "pos": "M",
         "nat": "KOR"
        },
        {
         "first": "Lucas",
         "last": "Hernandaz",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Matvey",
         "last": "Safonev",
         "pos": "G",
         "nat": "RUS"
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
         "nat": "ENG"
        },
        {
         "first": "Pierre-Emerick",
         "last": "Aubameyeng",
         "pos": "F",
         "nat": "GAB"
        },
        {
         "first": "Pierre-Emile",
         "last": "Hojbjarg",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Geronimo",
         "last": "Rullo",
         "pos": "G",
         "nat": "ARG"
        },
        {
         "first": "Leonardo",
         "last": "Balerdo",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Benjamin",
         "last": "Pavart",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Nayef",
         "last": "Aguert",
         "pos": "D",
         "nat": "MAR"
        },
        {
         "first": "Igor",
         "last": "Paixau",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Amine",
         "last": "Gouiry",
         "pos": "F",
         "nat": "ALG"
        },
        {
         "first": "Angel",
         "last": "Gomas",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Matt",
         "last": "O'Reiley",
         "pos": "M",
         "nat": "DEN"
        },
        {
         "first": "Timothy",
         "last": "Weha",
         "pos": "F",
         "nat": "USA"
        },
        {
         "first": "Emerson",
         "last": "Palmiero",
         "pos": "D",
         "nat": "ITA"
        },
        {
         "first": "Facundo",
         "last": "Medine",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Geoffrey",
         "last": "Kondogbie",
         "pos": "M",
         "nat": "CAF"
        },
        {
         "first": "Amir",
         "last": "Murilo",
         "pos": "D",
         "nat": "PAN"
        },
        {
         "first": "Arthur",
         "last": "Vermeeran",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Jeffrey",
         "last": "de Lenge",
         "pos": "G",
         "nat": "NED"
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
         "nat": "FRA"
        },
        {
         "first": "Lamine",
         "last": "Camare",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Folarin",
         "last": "Balogan",
         "pos": "F",
         "nat": "USA"
        },
        {
         "first": "Denis",
         "last": "Zakarie",
         "pos": "M",
         "nat": "SUI"
        },
        {
         "first": "Takumi",
         "last": "Minamina",
         "pos": "F",
         "nat": "JPN"
        },
        {
         "first": "Ansu",
         "last": "Faty",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Aleksandr",
         "last": "Golovyn",
         "pos": "M",
         "nat": "RUS"
        },
        {
         "first": "Mika",
         "last": "Bierath",
         "pos": "F",
         "nat": "DEN"
        },
        {
         "first": "Paul",
         "last": "Pogbe",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Lukas",
         "last": "Hradesky",
         "pos": "G",
         "nat": "FIN"
        },
        {
         "first": "Eric",
         "last": "Dyer",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Thilo",
         "last": "Kehrar",
         "pos": "D",
         "nat": "GER"
        },
        {
         "first": "Vanderson",
         "last": "Campoz",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Caio",
         "last": "Henrike",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Mohammed",
         "last": "Salisou",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Jordan",
         "last": "Tezi",
         "pos": "D",
         "nat": "NED"
        },
        {
         "first": "Christian",
         "last": "Mawisse",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Philipp",
         "last": "Koehm",
         "pos": "G",
         "nat": "SUI"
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
         "nat": "FRA"
        },
        {
         "first": "Malick",
         "last": "Fofano",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Tyler",
         "last": "Mortan",
         "pos": "M",
         "nat": "ENG"
        },
        {
         "first": "Moussa",
         "last": "Niakhaty",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Nicolas",
         "last": "Tagliafiko",
         "pos": "D",
         "nat": "ARG"
        },
        {
         "first": "Pavel",
         "last": "Sulz",
         "pos": "M",
         "nat": "CZE"
        },
        {
         "first": "Endrik",
         "last": "Felipo",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Ainsley",
         "last": "Maitland-Nilez",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Clinton",
         "last": "Mate",
         "pos": "D",
         "nat": "ANG"
        },
        {
         "first": "Dominik",
         "last": "Greyf",
         "pos": "G",
         "nat": "SVK"
        },
        {
         "first": "Tanner",
         "last": "Tesmann",
         "pos": "M",
         "nat": "USA"
        },
        {
         "first": "Abner",
         "last": "Vinicios",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Adam",
         "last": "Karabek",
         "pos": "M",
         "nat": "CZE"
        },
        {
         "first": "Khalis",
         "last": "Merak",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Afonso",
         "last": "Moreire",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Ernest",
         "last": "Nuameh",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Martin",
         "last": "Satriana",
         "pos": "F",
         "nat": "URU"
        },
        {
         "first": "Remy",
         "last": "Descamp",
         "pos": "G",
         "nat": "FRA"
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
         "nat": "ISL"
        },
        {
         "first": "Olivier",
         "last": "Girout",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Ayyoub",
         "last": "Bouadi",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Benjamin",
         "last": "Andrey",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Berke",
         "last": "Ozar",
         "pos": "G",
         "nat": "TUR"
        },
        {
         "first": "Hamza",
         "last": "Igamene",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Thomas",
         "last": "Meuniar",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Alexsandro",
         "last": "Ribeira",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Felix",
         "last": "Correya",
         "pos": "F",
         "nat": "POR"
        },
        {
         "first": "Matias",
         "last": "Fernandez-Parda",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Nabil",
         "last": "Bentalab",
         "pos": "M",
         "nat": "ALG"
        },
        {
         "first": "Romain",
         "last": "Perraut",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Aissa",
         "last": "Mandy",
         "pos": "D",
         "nat": "ALG"
        },
        {
         "first": "Nathan",
         "last": "Ngoi",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Ngal'ayel",
         "last": "Mukao",
         "pos": "M",
         "nat": "COD"
        },
        {
         "first": "Ethan",
         "last": "Mbappi",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Osame",
         "last": "Sahraui",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Tiago",
         "last": "Santoz",
         "pos": "D",
         "nat": "POR"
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
         "nat": "FRA"
        },
        {
         "first": "Robin",
         "last": "Rissar",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Adrien",
         "last": "Thomassen",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Wesley",
         "last": "Sayd",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Odsonne",
         "last": "Eduard",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Mamadou",
         "last": "Sangari",
         "pos": "M",
         "nat": "MLI"
        },
        {
         "first": "Malang",
         "last": "Sar",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Samson",
         "last": "Baydoo",
         "pos": "D",
         "nat": "AUT"
        },
        {
         "first": "Matthieu",
         "last": "Udoll",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Jonathan",
         "last": "Gradet",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Ruben",
         "last": "Aguilor",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Andrija",
         "last": "Bulatovich",
         "pos": "M",
         "nat": "MNE"
        },
        {
         "first": "Florian",
         "last": "Sotoka",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Morgan",
         "last": "Guilavogi",
         "pos": "F",
         "nat": "GUI"
        },
        {
         "first": "Saud",
         "last": "Abdulhamed",
         "pos": "D",
         "nat": "KSA"
        },
        {
         "first": "Abdallah",
         "last": "Syma",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Ismaelo",
         "last": "Ganiu",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Rayan",
         "last": "Fofanna",
         "pos": "F",
         "nat": "FRA"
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
         "nat": "NED"
        },
        {
         "first": "Joaquin",
         "last": "Panichello",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Valentin",
         "last": "Barko",
         "pos": "M",
         "nat": "ARG"
        },
        {
         "first": "Diego",
         "last": "Moreiro",
         "pos": "F",
         "nat": "BEL"
        },
        {
         "first": "Mike",
         "last": "Pendars",
         "pos": "G",
         "nat": "BEL"
        },
        {
         "first": "Ismael",
         "last": "Doukoury",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Guela",
         "last": "Douey",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Mamadou",
         "last": "Sarre",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Ben",
         "last": "Chilwel",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Julio",
         "last": "Encizo",
         "pos": "F",
         "nat": "PAR"
        },
        {
         "first": "Kendry",
         "last": "Paes",
         "pos": "M",
         "nat": "ECU"
        },
        {
         "first": "Felix",
         "last": "Lemarechel",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Samir",
         "last": "El Mourabit",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Sebastian",
         "last": "Nanasy",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Martial",
         "last": "Goddo",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Andrew",
         "last": "Omobamidelo",
         "pos": "D",
         "nat": "IRL"
        },
        {
         "first": "Maxi",
         "last": "Oyedelo",
         "pos": "M",
         "nat": "POL"
        },
        {
         "first": "Lucas",
         "last": "Hogsbarg",
         "pos": "D",
         "nat": "DEN"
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
         "nat": "FRA"
        },
        {
         "first": "Sofiane",
         "last": "Diope",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Terem",
         "last": "Moffy",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Jonathan",
         "last": "Claus",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Hicham",
         "last": "Boudaui",
         "pos": "M",
         "nat": "ALG"
        },
        {
         "first": "Dante",
         "last": "Bonfin",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Melvin",
         "last": "Bart",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Morgan",
         "last": "Sansen",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jeremie",
         "last": "Bogga",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Mohamed-Ali",
         "last": "Sho",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Charles",
         "last": "Vanhoute",
         "pos": "M",
         "nat": "BEL"
        },
        {
         "first": "Isak",
         "last": "Janssen",
         "pos": "F",
         "nat": "SWE"
        },
        {
         "first": "Juma",
         "last": "Bahh",
         "pos": "D",
         "nat": "SLE"
        },
        {
         "first": "Tom",
         "last": "Louchat",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Kevin",
         "last": "Karlos",
         "pos": "F",
         "nat": "ESP"
        },
        {
         "first": "Ali",
         "last": "Abdy",
         "pos": "D",
         "nat": "TUN"
        },
        {
         "first": "Tanguy",
         "last": "Ndombelo",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Maxime",
         "last": "Dupet",
         "pos": "G",
         "nat": "FRA"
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
         "nat": "FRA"
        },
        {
         "first": "Esteban",
         "last": "Lepol",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Breel",
         "last": "Embola",
         "pos": "F",
         "nat": "SUI"
        },
        {
         "first": "Ludovic",
         "last": "Blaz",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jeremy",
         "last": "Jacquat",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Valentin",
         "last": "Rongie",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Mahdi",
         "last": "Kamara",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Djaoui",
         "last": "Cissey",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Seko",
         "last": "Fofanah",
         "pos": "M",
         "nat": "CIV"
        },
        {
         "first": "Mousa",
         "last": "Al-Tamary",
         "pos": "F",
         "nat": "JOR"
        },
        {
         "first": "Anthony",
         "last": "Rouaut",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Lilian",
         "last": "Brassie",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Przemyslaw",
         "last": "Frankovski",
         "pos": "D",
         "nat": "POL"
        },
        {
         "first": "Quentin",
         "last": "Merlan",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Kader",
         "last": "Meitey",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Alidu",
         "last": "Seydu",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Mahamadou",
         "last": "Nagide",
         "pos": "D",
         "nat": "CMR"
        },
        {
         "first": "Abdelhamid",
         "last": "Ait Boudlel",
         "pos": "D",
         "nat": "MAR"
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
         "nat": "FRA"
        },
        {
         "first": "Charlie",
         "last": "Creswall",
         "pos": "D",
         "nat": "ENG"
        },
        {
         "first": "Yann",
         "last": "Gbohou",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Aron",
         "last": "Donnun",
         "pos": "F",
         "nat": "NOR"
        },
        {
         "first": "Frank",
         "last": "Magry",
         "pos": "F",
         "nat": "CMR"
        },
        {
         "first": "Mark",
         "last": "McKenzy",
         "pos": "D",
         "nat": "USA"
        },
        {
         "first": "Rasmus",
         "last": "Nicolaisan",
         "pos": "D",
         "nat": "DEN"
        },
        {
         "first": "Cristian",
         "last": "Casserez",
         "pos": "M",
         "nat": "VEN"
        },
        {
         "first": "Emersonn",
         "last": "Koreia",
         "pos": "F",
         "nat": "BRA"
        },
        {
         "first": "Djibril",
         "last": "Sidiby",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Dayann",
         "last": "Methaly",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Santiago",
         "last": "Hidalga",
         "pos": "F",
         "nat": "ARG"
        },
        {
         "first": "Abu",
         "last": "Francys",
         "pos": "M",
         "nat": "GHA"
        },
        {
         "first": "Mario",
         "last": "Sauar",
         "pos": "M",
         "nat": "GER"
        },
        {
         "first": "Warren",
         "last": "Kamanzy",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Pape",
         "last": "Demba Dyop",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Kjetil",
         "last": "Haugg",
         "pos": "G",
         "nat": "NOR"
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
         "nat": "FRA"
        },
        {
         "first": "Romain",
         "last": "Del Castilo",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Kamory",
         "last": "Doumbie",
         "pos": "M",
         "nat": "MLI"
        },
        {
         "first": "Hugo",
         "last": "Magnetto",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Brendan",
         "last": "Chardonney",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Kenny",
         "last": "Lalla",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Bradley",
         "last": "Loko",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Mama",
         "last": "Baldey",
         "pos": "F",
         "nat": "GNB"
        },
        {
         "first": "Gregoire",
         "last": "Coudart",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Soumaila",
         "last": "Coulibaley",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Joris",
         "last": "Chotart",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Pathe",
         "last": "Mbup",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Remy",
         "last": "Labeau Lascari",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Eric",
         "last": "Dina Ebimbo",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Daouda",
         "last": "Guinda",
         "pos": "D",
         "nat": "MLI"
        },
        {
         "first": "Lucas",
         "last": "Tousard",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Radoslaw",
         "last": "Majecky",
         "pos": "G",
         "nat": "POL"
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
         "pos": "M",
         "nat": "ALG"
        },
        {
         "first": "Jean-Philippe",
         "last": "Krassu",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Maxime",
         "last": "Lopes",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Moses",
         "last": "Symon",
         "pos": "F",
         "nat": "NGA"
        },
        {
         "first": "Pierre",
         "last": "Lees-Melu",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Kevin",
         "last": "Trap",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Willem",
         "last": "Geubels",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Jonathan",
         "last": "Ikoney",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Otavio",
         "last": "Ataido",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Moustapha",
         "last": "Mbov",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Thibault",
         "last": "De Smit",
         "pos": "D",
         "nat": "BEL"
        },
        {
         "first": "Nhoa",
         "last": "Sangi",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Samir",
         "last": "Chergi",
         "pos": "D",
         "nat": "ALG"
        },
        {
         "first": "Adama",
         "last": "Camarah",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Vincent",
         "last": "Marchetto",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Alimami",
         "last": "Gori",
         "pos": "F",
         "nat": "MLI"
        },
        {
         "first": "Hamari",
         "last": "Traory",
         "pos": "D",
         "nat": "MLI"
        },
        {
         "first": "Obed",
         "last": "Nkambadyo",
         "pos": "G",
         "nat": "FRA"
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
         "nat": "POR"
        },
        {
         "first": "Matthis",
         "last": "Ablin",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Mostafa",
         "last": "Mohamad",
         "pos": "F",
         "nat": "EGY"
        },
        {
         "first": "Kelvin",
         "last": "Amien",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Johann",
         "last": "Lepenent",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Francis",
         "last": "Coquelan",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Chidozie",
         "last": "Awazien",
         "pos": "D",
         "nat": "NGA"
        },
        {
         "first": "Tylel",
         "last": "Taty",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Nicolas",
         "last": "Coza",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Bahereba",
         "last": "Guirassi",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Kwon",
         "last": "Hyeok-kyo",
         "pos": "M",
         "nat": "KOR"
        },
        {
         "first": "Hong",
         "last": "Hyun-seuk",
         "pos": "M",
         "nat": "KOR"
        },
        {
         "first": "Junior",
         "last": "Mwange",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Youssef",
         "last": "El-Araby",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Fabien",
         "last": "Centonzi",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Louis",
         "last": "Lerou",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Patrik",
         "last": "Carlgran",
         "pos": "G",
         "nat": "SWE"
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
         "nat": "FRA"
        },
        {
         "first": "Lassine",
         "last": "Sinayoka",
         "pos": "F",
         "nat": "MLI"
        },
        {
         "first": "Sinaly",
         "last": "Diomandy",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Clement",
         "last": "Akpe",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Gideon",
         "last": "Mensach",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Kevin",
         "last": "Danoy",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Elisha",
         "last": "Owuso",
         "pos": "M",
         "nat": "GHA"
        },
        {
         "first": "Josue",
         "last": "Casimyr",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Danny",
         "last": "Namasso",
         "pos": "F",
         "nat": "ENG"
        },
        {
         "first": "Ibrahim",
         "last": "Osmann",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Sekou",
         "last": "Marra",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Oussama",
         "last": "El Azzouzy",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Fredrik",
         "last": "Oppegart",
         "pos": "D",
         "nat": "NOR"
        },
        {
         "first": "Marvin",
         "last": "Senaye",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Assane",
         "last": "Diousso",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Francisco",
         "last": "Sierralte",
         "pos": "D",
         "nat": "CHI"
        },
        {
         "first": "Romain",
         "last": "Faivra",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "SUI"
        },
        {
         "first": "Laurent",
         "last": "Abergal",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Montassar",
         "last": "Talby",
         "pos": "D",
         "nat": "TUN"
        },
        {
         "first": "Bamba",
         "last": "Dyeng",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Tosin",
         "last": "Aiyegon",
         "pos": "F",
         "nat": "BEN"
        },
        {
         "first": "Pablo",
         "last": "Pagiz",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Mohamed",
         "last": "Bambah",
         "pos": "F",
         "nat": "CIV"
        },
        {
         "first": "Arthur",
         "last": "Avon",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Theo",
         "last": "Le Bri",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Darlin",
         "last": "Yongwe",
         "pos": "D",
         "nat": "CMR"
        },
        {
         "first": "Igor",
         "last": "Silvah",
         "pos": "D",
         "nat": "BRA"
        },
        {
         "first": "Nathaniel",
         "last": "Adjey",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Jean-Victor",
         "last": "Makenga",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Sambou",
         "last": "Soumana",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Joel",
         "last": "Mvuke",
         "pos": "F",
         "nat": "NOR"
        },
        {
         "first": "Dermane",
         "last": "Karym",
         "pos": "M",
         "nat": "TOG"
        },
        {
         "first": "Panos",
         "last": "Katseres",
         "pos": "D",
         "nat": "GRE"
        },
        {
         "first": "Noah",
         "last": "Cadiu",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "SEN"
        },
        {
         "first": "Arouna",
         "last": "Sangantey",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Gautier",
         "last": "Loris",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Abdoulaye",
         "last": "Tourey",
         "pos": "M",
         "nat": "GUI"
        },
        {
         "first": "Issa",
         "last": "Soumary",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Loic",
         "last": "Neggo",
         "pos": "D",
         "nat": "HUN"
        },
        {
         "first": "Etienne",
         "last": "Youte Kinkou",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Rassoul",
         "last": "Ndiayo",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Yassine",
         "last": "Kechte",
         "pos": "M",
         "nat": "MAR"
        },
        {
         "first": "Simon",
         "last": "Ebonok",
         "pos": "M",
         "nat": "CMR"
        },
        {
         "first": "Fode",
         "last": "Doucoury",
         "pos": "D",
         "nat": "MLI"
        },
        {
         "first": "Ayumu",
         "last": "Sekko",
         "pos": "D",
         "nat": "JPN"
        },
        {
         "first": "Sofiane",
         "last": "Boufel",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Mbwana",
         "last": "Samatte",
         "pos": "F",
         "nat": "TAN"
        },
        {
         "first": "Timothee",
         "last": "Pembely",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Godson",
         "last": "Kyeremah",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Lionel",
         "last": "Mpazi",
         "pos": "G",
         "nat": "COD"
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
         "nat": "BFA"
        },
        {
         "first": "Himad",
         "last": "Abdelly",
         "pos": "M",
         "nat": "ALG"
        },
        {
         "first": "Sidiki",
         "last": "Sherif",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Jordan",
         "last": "Lefor",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Haris",
         "last": "Belkeble",
         "pos": "M",
         "nat": "ALG"
        },
        {
         "first": "Emmanuel",
         "last": "Biumle",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Yassin",
         "last": "Belkhdin",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Carlens",
         "last": "Arkus",
         "pos": "D",
         "nat": "HAI"
        },
        {
         "first": "Florent",
         "last": "Hanen",
         "pos": "D",
         "nat": "ALG"
        },
        {
         "first": "Ousmane",
         "last": "Camarra",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Lilian",
         "last": "Raolisoe",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Jacques",
         "last": "Ekomiey",
         "pos": "D",
         "nat": "GAB"
        },
        {
         "first": "Amine",
         "last": "Sbay",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Marius",
         "last": "Courcoult",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Pierrick",
         "last": "Capel",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Louis",
         "last": "Moutton",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jim",
         "last": "Allevinha",
         "pos": "F",
         "nat": "GAB"
        },
        {
         "first": "Melvin",
         "last": "Zinge",
         "pos": "G",
         "nat": "FRA"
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
         "nat": "FRA"
        },
        {
         "first": "Jonathan",
         "last": "Fisher",
         "pos": "G",
         "nat": "GER"
        },
        {
         "first": "Habib",
         "last": "Dialo",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Jean-Philippe",
         "last": "Gbamen",
         "pos": "M",
         "nat": "CIV"
        },
        {
         "first": "Koffi",
         "last": "Kouau",
         "pos": "D",
         "nat": "CIV"
        },
        {
         "first": "Sadibou",
         "last": "Sanne",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Cheikh",
         "last": "Sabali",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Jessy",
         "last": "Deminguey",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Alpha",
         "last": "Tourre",
         "pos": "M",
         "nat": "SEN"
        },
        {
         "first": "Benjamin",
         "last": "Stambouly",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Boubacar",
         "last": "Traorre",
         "pos": "M",
         "nat": "MLI"
        },
        {
         "first": "Giorgi",
         "last": "Tsitaishvile",
         "pos": "F",
         "nat": "GEO"
        },
        {
         "first": "Giorgi",
         "last": "Abuashvile",
         "pos": "F",
         "nat": "GEO"
        },
        {
         "first": "Maxime",
         "last": "Collin",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Fode",
         "last": "Ballo-Tourey",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Terry",
         "last": "Yegbey",
         "pos": "D",
         "nat": "GHA"
        },
        {
         "first": "Ibou",
         "last": "Sanney",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Pape",
         "last": "Sye",
         "pos": "G",
         "nat": "SEN"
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
         "nat": "BEL"
        },
        {
         "first": "Zuriko",
         "last": "Davitashvile",
         "pos": "F",
         "nat": "GEO"
        },
        {
         "first": "Gautier",
         "last": "Larsonneux",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Florian",
         "last": "Tardieux",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Irvin",
         "last": "Cardone",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Augustine",
         "last": "Boakyo",
         "pos": "F",
         "nat": "GHA"
        },
        {
         "first": "Mickael",
         "last": "Nadey",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Dennis",
         "last": "Appia",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Aimen",
         "last": "Mouefek",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Mahmoud",
         "last": "Jabar",
         "pos": "M",
         "nat": "ISR"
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
         "nat": "JPN"
        },
        {
         "first": "Teddy",
         "last": "Teume",
         "pos": "M",
         "nat": "MLT"
        },
        {
         "first": "Sergio",
         "last": "Akiemo",
         "pos": "D",
         "nat": "ESP"
        },
        {
         "first": "Joseph",
         "last": "Okumo",
         "pos": "D",
         "nat": "KEN"
        },
        {
         "first": "Hiroki",
         "last": "Sekino",
         "pos": "D",
         "nat": "JPN"
        },
        {
         "first": "Ewen",
         "last": "Jaouan",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Mory",
         "last": "Gbanne",
         "pos": "M",
         "nat": "MLI"
        },
        {
         "first": "Amine",
         "last": "Salame",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Patrick",
         "last": "Zaby",
         "pos": "M",
         "nat": "CIV"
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
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Becir",
         "last": "Omeragich",
         "pos": "D",
         "nat": "SUI"
        },
        {
         "first": "Khalil",
         "last": "Fayed",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Christopher",
         "last": "Julien",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Alexandre",
         "last": "Mendi",
         "pos": "F",
         "nat": "GNB"
        },
        {
         "first": "Theo",
         "last": "Sainte-Lucie",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Nathanael",
         "last": "Mbuko",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Lucas",
         "last": "Mincarello",
         "pos": "D",
         "nat": "FRA"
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
         "nat": "MAR"
        },
        {
         "first": "Martin",
         "last": "Adelin",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Mathys",
         "last": "Detourbay",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Renaud",
         "last": "Ripard",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Adrien",
         "last": "Monfrey",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Ismael",
         "last": "Bourra",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Merwan",
         "last": "Ifnaui",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Antoine",
         "last": "Milla",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "CAF"
        },
        {
         "first": "Amine",
         "last": "Hemya",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Dylan",
         "last": "Louiser",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Donatien",
         "last": "Gomiz",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Kalidou",
         "last": "Sidibey",
         "pos": "M",
         "nat": "MLI"
        },
        {
         "first": "Enzo",
         "last": "Basilyo",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Jacques",
         "last": "Siwa",
         "pos": "F",
         "nat": "FRA"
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
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Gessime",
         "last": "Yassin",
         "pos": "F",
         "nat": "MAR"
        },
        {
         "first": "Opa",
         "last": "Sangantie",
         "pos": "D",
         "nat": "SEN"
        },
        {
         "first": "Vincent",
         "last": "Sassu",
         "pos": "D",
         "nat": "FRA"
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
         "nat": "HAI"
        },
        {
         "first": "Amine",
         "last": "Boutra",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Anthony",
         "last": "Roncaglio",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Dominique",
         "last": "Guido",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Tom",
         "last": "Ducroc",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Christophe",
         "last": "Vincant",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Felix",
         "last": "Tomy",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Florian",
         "last": "Bohnart",
         "pos": "D",
         "nat": "LUX"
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
         "first": "Regis",
         "last": "Gurtnar",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Kylian",
         "last": "Kaibou",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Antoine",
         "last": "Leautay",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Victor",
         "last": "Lobri",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "FRA"
        },
        {
         "first": "Kyliane",
         "last": "Dongh",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Antonin",
         "last": "Bobichan",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Jean",
         "last": "Ruis",
         "pos": "D",
         "nat": "FRA"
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
         "nat": "FRA"
        },
        {
         "first": "Massamba",
         "last": "Ndiay",
         "pos": "G",
         "nat": "SEN"
        },
        {
         "first": "Maximiliano",
         "last": "Caufries",
         "pos": "D",
         "nat": "BEL"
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
         "nat": "FRA"
        },
        {
         "first": "Josue",
         "last": "Escartan",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Pepe",
         "last": "Bonnet",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Ryad",
         "last": "Hachen",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "GUI"
        },
        {
         "first": "Jessy",
         "last": "Benay",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Theo",
         "last": "Vals",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "FRA"
        },
        {
         "first": "Yohann",
         "last": "Demoncie",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Vincent",
         "last": "Pajod",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Clement",
         "last": "Billemas",
         "pos": "F",
         "nat": "FRA"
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
         "nat": "MLI"
        },
        {
         "first": "Malik",
         "last": "Tchokounty",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Thibaut",
         "last": "Vargaz",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Sam",
         "last": "Sanne",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Yohan",
         "last": "Tavaris",
         "pos": "D",
         "nat": "FRA"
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
         "nat": "FRA"
        },
        {
         "first": "Tairyk",
         "last": "Arcont",
         "pos": "F",
         "nat": "FRA"
        },
        {
         "first": "Ibrahima",
         "last": "Baldie",
         "pos": "F",
         "nat": "SEN"
        },
        {
         "first": "Wilitty",
         "last": "Younousse",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "SEN"
        },
        {
         "first": "Nicolas",
         "last": "Kocyk",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Edwin",
         "last": "Quarshi",
         "pos": "M",
         "nat": "FRA"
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
         "nat": "SEN"
        },
        {
         "first": "Martin",
         "last": "Sourzak",
         "pos": "G",
         "nat": "FRA"
        },
        {
         "first": "Teddy",
         "last": "Bouriau",
         "pos": "M",
         "nat": "FRA"
        },
        {
         "first": "Nicolas",
         "last": "Saint-Ruff",
         "pos": "D",
         "nat": "FRA"
        },
        {
         "first": "Walid",
         "last": "Bouabdelli",
         "pos": "M",
         "nat": "FRA"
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
  }
 ]
};
