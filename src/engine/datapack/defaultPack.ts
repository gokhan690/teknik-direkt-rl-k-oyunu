/**
 * Yerleşik veri paketi. Bütün kulüpler kurgudur; şehir ve ülke adları gerçektir.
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
     "repBottom": 4700
    },
    {
     "name": "Türkiye İkinci Ligi",
     "short": "2. Lig",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 4600,
     "repBottom": 3000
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
     "repBottom": 6500
    },
    {
     "name": "İngiltere İkinci Ligi",
     "short": "ENG 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 6400,
     "repBottom": 4500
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
     "repBottom": 6000
    },
    {
     "name": "Almanya İkinci Ligi",
     "short": "GER 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5900,
     "repBottom": 4000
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
     "repBottom": 6000
    },
    {
     "name": "İspanya İkinci Ligi",
     "short": "ESP 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5900,
     "repBottom": 4000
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
     "repBottom": 6000
    },
    {
     "name": "İtalya İkinci Ligi",
     "short": "ITA 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5900,
     "repBottom": 4000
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
     "repBottom": 5600
    },
    {
     "name": "Fransa İkinci Ligi",
     "short": "FRA 2",
     "clubs": 18,
     "promoted": 3,
     "relegated": 0,
     "weekday": 6,
     "repTop": 5500,
     "repBottom": 3700
    }
   ],
   "wealth": 1.1,
   "foreignLimit": 0
  }
 ]
};
