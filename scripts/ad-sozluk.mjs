/**
 * Kurgusal kulüp adı sözcük bankaları (V4.1 AD). Ülke başına: kalıplar ({c} şehir, {w} sözcük, {p} önek, {a} bölge),
 * sözcükler (o dilde sıradan, kulüp kimliği taşımayan sözcükler: doğa, meslek, mekân, erdem), önekler (kulüp türü
 * kısaltmaları), bölgeler (aynı şehirde birden çok kulüp varsa ayırıcı; coğrafi adlar). Hiçbir gerçek kulüp adı yazılmaz;
 * çıkan adların gerçek listeyle çakışmadığı `ad-oneri-uret.mjs` içinde denetlenir.
 * Yazım, paketin geri kalanı gibi Latin harfleriyle ve Türkçe okunuşa yakındır (Yunan, İbrani, Kiril, Ermeni yazılar
 * Latin harfine çevrilmiştir).
 */

export const BANKS = {
  TUR: {
    patterns: ['{c} {w}', '{c} {w} SK', '{c} {w} FK', '{w} {c}', '{a} {w}', '{a} {w} SK', '{c} {w}spor'],
    prefixes: [],
    words: ['Doruk', 'Kervan', 'Meşale', 'Zirve', 'Pusula', 'Ufuk', 'Çınar', 'Kıvılcım', 'Şafak', 'Liman', 'Bozkır', 'Akıncı', 'Dalga', 'Fırtına', 'Yelken', 'Ova', 'Bahar', 'Gençlik', 'Emek', 'Barış', 'Atak', 'Uğur', 'Yıldız', 'Güneş', 'Fidan', 'Anka', 'Çağlayan', 'Bora', 'Tufan', 'Evren', 'Umut', 'Kıyı', 'Sancak', 'Kalkan', 'Hamle', 'Sedef', 'Ayaz', 'Vadi'],
    areas: {
      İstanbul: ['Boğaz', 'Kadıköy', 'Üsküdar', 'Pendik', 'Sarıyer', 'Bakırköy', 'Esenyurt', 'Beykoz', 'Zeytinburnu', 'Maltepe', 'Avcılar', 'Ataşehir', 'Sultanbeyli', 'Silivri', 'Tuzla', 'Çatalca'],
      Ankara: ['Çankaya', 'Keçiören', 'Mamak', 'Yenimahalle', 'Etimesgut', 'Polatlı'],
      Antalya: ['Kemer', 'Alanya', 'Manavgat', 'Konyaaltı'],
    },
  },
  ENG: {
    patterns: ['{c} {w}', '{a} {w}', '{c} {w}'],
    prefixes: [],
    words: ['Town', 'City', 'Rovers', 'Athletic', 'Wanderers', 'Albion', 'Harriers', 'Borough', 'County', 'Vale', 'Rangers', 'Orient', 'Argyle', 'Victoria', 'Stanley', 'Olympic', 'Rovers', 'Swifts'],
    areas: {
      London: ['Hackney', 'Brixton', 'Camden', 'Islington', 'Lewisham', 'Greenwich', 'Hendon', 'Croydon', 'Wapping', 'Peckham', 'Ealing', 'Barnet'],
      Manchester: ['Salford', 'Ancoats', 'Didsbury', 'Moston'],
      Liverpool: ['Anfield Road', 'Walton', 'Toxteth', 'Everton Vale'],
      Birmingham: ['Edgbaston', 'Digbeth', 'Aston Park', 'Handsworth'],
    },
  },
  GER: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{a} {w}'],
    prefixes: ['SV', 'TSV', 'FC', 'VfB', 'SpVgg', 'SC', 'FSV', 'VfL', 'SG', 'FV'],
    words: ['Eiche', 'Falke', 'Rotweiß', 'Blauweiß', 'Grünweiß', 'Germania', 'Teutonia', 'Concordia', 'Weißenfels', 'Sachsenring', 'Lindenhof', 'Adler', 'Greif', 'Bergland', 'Westfalia', 'Frisia', 'Rheinland', 'Harz', 'Tannenberg', 'Silberstern', 'Elbe', 'Havel', 'Hafen', 'Kaiserstuhl', 'Schwarzwald'],
    areas: { Berlin: ['Köpenick', 'Spandau', 'Lichtenberg', 'Kreuzberg'], Hamburg: ['Altona', 'Harburg', 'Wandsbek', 'Eimsbüttel'] },
  },
  ESP: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{a} {w}'],
    prefixes: ['CD', 'UD', 'CF', 'SD', 'RCD', 'AD', 'CA', 'UE'],
    words: ['Unión', 'Estrella', 'Juventud', 'Esperanza', 'Victoria', 'Sierra', 'Costa', 'Leones', 'Halcones', 'Aurora', 'Ribera', 'Pinar', 'Olivar', 'Vega', 'Atalaya', 'Mirador', 'Cierzo', 'Tramontana', 'Alborada', 'Triunfo', 'Cruz Roja', 'Mediterráneo', 'Puerto'],
    areas: { Madrid: ['Vallecas', 'Chamartín', 'Carabanchel', 'Usera', 'Hortaleza'], Barcelona: ['Sants', 'Gràcia', 'Poblenou', 'Horta'], Sevilla: ['Triana', 'Nervión', 'Macarena'] },
  },
  ITA: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{a} {w}'],
    prefixes: ['AC', 'US', 'SSD', 'ASD', 'Polisportiva', 'Virtus', 'Libertas', 'Audace'],
    words: ['Aurora', 'Stella', 'Fortitudo', 'Vittoria', 'Gioventù', 'Lupi', 'Leoni', 'Aquile', 'Falchi', 'Torri', 'Colli', 'Riviera', 'Tirreno', 'Adriatica', 'Sannita', 'Etrusca', 'Veloce', 'Pro Sport', 'Ardita', 'Ausonia', 'Italica', 'Fenice', 'Delfino', 'Carroccio', 'Alba', 'Tricolore', 'Sirena', 'Vulcano'],
    areas: { Milano: ['Navigli', 'Lambrate', 'Bovisa', 'Sesto'], Torino: ['Mirafiori', 'Vanchiglia', 'Lingotto'], Roma: ['Testaccio', 'Garbatella', 'Trastevere', 'Prati'], Genova: ['Sampierdarena', 'Nervi', 'Foce'] },
  },
  FRA: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{a} {w}'],
    prefixes: ['FC', 'AS', 'US', 'SC', 'AJ', 'ES', 'CS'],
    words: ['Étoile', 'Phénix', 'Alliance', 'Vaillante', 'Tricolore', 'Gaulois', 'Sentinelle', 'Océane', 'Provence', 'Rivière', 'Vignoble', 'Falaise', 'Citadelle', 'Marine', 'Albatros', 'Mistral', 'Cévennes', 'Argonne', 'Horizon', 'Avenir', 'Espoir', 'Rempart', 'Corsaires', 'Bastion'],
    areas: { Paris: ['Belleville', 'Montreuil', 'Vincennes', 'Auteuil', 'Batignolles'] },
  },
  NED: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FC', 'SV', 'VV', 'SC'],
    words: ['Vooruit', 'Eendracht', 'Unitas', 'Combinatie', 'Zwaluwen', 'Wilhelmina', 'Hollandia', 'Zeemacht', 'Oranjeleeuw', 'Haven', 'Polder', 'Dijk', 'Molen', 'Windmolen', 'Tulp', 'Kanaal', 'Duinen', 'Kracht', 'Zeeuwse', 'Noordster', 'Stormvogels'],
  },
  POR: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['SC', 'CD', 'GD', 'FC', 'UD', 'AD', 'CF'],
    words: ['Operário', 'União', 'Leões', 'Falcões', 'Aliança', 'Ribeirense', 'Serrano', 'Atlântico', 'Lusitano', 'Tágides', 'Vencedores', 'Lusa', 'Vilarinho', 'Montanhês', 'Alvorada', 'Fénix'],
  },
  BEL: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['KFC', 'KVC', 'RFC', 'SK', 'FC', 'Racing'],
    words: ['Eendracht', 'Verbroedering', 'Vlaamse Leeuw', 'Zonnestraal', 'Hainaut', 'Condroz', 'Ardennen', 'Schelde', 'Haven', 'Sterre', 'Wallonia', 'Fraternité', 'Avenir', 'Zuidstad', 'Noordkust'],
  },
  DEN: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FC', 'BK', 'IF', 'Boldklub', 'SK'],
    words: ['Fremad', 'Vestkyst', 'Jyden', 'Nordlys', 'Kronborg', 'Havn', 'Ravne', 'Skagen', 'Fjord', 'Hede', 'Ørnen', 'Sønderjyden', 'Midtvest', 'Odden'],
  },
  CRO: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['NK', 'HNK', 'GNK', 'ONK'],
    words: ['Jadran', 'Sokol', 'Orjen', 'Slavonija', 'Dalmacija', 'Gorica', 'Zagorac', 'Kvarner', 'Istra', 'Bura', 'Maestral', 'Lav', 'Sloga', 'Naprijed', 'Podravina'],
  },
  SUI: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FC', 'SC', 'FC Sport'],
    words: ['Alpina', 'Gletscher', 'Seeland', 'Bergfalke', 'Zähringer', 'Rhône', 'Léman', 'Jura', 'Tessin', 'Edelweiss', 'Aare', 'Föhn'],
  },
  SWE: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['IF', 'BK', 'FF', 'IFK', 'GIF', 'IK'],
    words: ['Nordstjärnan', 'Skärgård', 'Björnen', 'Örnen', 'Älgen', 'Hamnen', 'Kungsholm', 'Vinterstorm', 'Midnattssol', 'Ekens', 'Skogen', 'Framåt', 'Kamraterna'],
  },
  NOR: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['IL', 'FK', 'SK', 'BK', 'IF', 'Idrettslag'],
    words: ['Fjellørn', 'Nordlys', 'Havørn', 'Storm', 'Isbjørn', 'Fossen', 'Vidda', 'Kysten', 'Ulv', 'Skarv', 'Fyrtårn', 'Rein', 'Lofoten', 'Vikingskip'],
  },
  SCO: {
    patterns: ['{c} {w}', '{a} {w}', '{c} {w}'],
    prefixes: [],
    words: ['Thistle', 'Rovers', 'Athletic', 'Wanderers', 'Burgh', 'Albion', 'Caledonian', 'Highlanders', 'Harp', 'Saltire', 'Stags', 'Borderers', 'Pipers', 'Lochside'],
    areas: { Glasgow: ['Govan', 'Partick', 'Maryhill', 'Gorbals', 'Shettleston'], Edinburgh: ['Leith', 'Gorgie', 'Portobello', 'Morningside'] },
  },
  AUT: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['SK', 'FC', 'SV', 'ASK', 'USK', 'ATSV'],
    words: ['Donau', 'Alpenrose', 'Edelweiß', 'Bergkristall', 'Tauern', 'Arlberg', 'Wörthersee', 'Gams', 'Steinbock', 'Murtal', 'Innviertel', 'Kaiserjäger', 'Walzer'],
  },
  POL: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['KS', 'MKS', 'GKS', 'WKS', 'TS', 'LKS'],
    words: ['Orzel', 'Sokol', 'Jantar', 'Mazowsze', 'Podhale', 'Kujawiak', 'Pomorzanin', 'Huragan'],
  },
  SRB: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'OFK', 'SK'],
    words: ['Sloboda', 'Bratstvo', 'Jedinstvo', 'Sumadija', 'Podunavlje', 'Morava', 'Zlatibor', 'Vihor', 'Orlovi', 'Vucjak', 'Granicar', 'Tamis', 'Kosava'],
  },
  BIH: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'NK', 'HNK', 'OFK'],
    words: ['Una', 'Neretva', 'Krajina', 'Vrbas', 'Drina', 'Zmaj', 'Orlovi', 'Romanija', 'Hercegovac', 'Sana', 'Ljubusak'],
  },
  GRE: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['AO', 'GS', 'PAE', 'AE', 'APS'],
    words: ['Nikifora', 'Poseidonas', 'Efivoi', 'Akritas', 'Aetos', 'Delfinia', 'Kentavros', 'Armonia', 'Elpida', 'Thyella', 'Triton', 'Meteora', 'Argonaftis', 'Ilios'],
  },
  HUN: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FC', 'SE', 'TE', 'SC'],
    words: ['Turul', 'Szarvas', 'Tisza', 'Balaton', 'Duna', 'Kékes', 'Sólyom', 'Puszta', 'Kiskun', 'Huszar', 'Aranyhid', 'Mecsek'],
  },
  CZE: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'SK', 'TJ', 'FC', '1. SK'],
    words: ['Sokol', 'Vltava', 'Haná', 'Zlatá', 'Orel', 'Lev', 'Hvezda', 'Stráž', 'Jiskra', 'Beskydy', 'Krkonose', 'Sever'],
  },
  SVK: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'MFK', 'MSK', 'FC', 'TJ'],
    words: ['Váh', 'Orava', 'Sokol', 'Zemplín', 'Dunaj', 'Poľana', 'Šariš', 'Kriváň', 'Lev', 'Jednota'],
  },
  UKR: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'SK', 'PFK'],
    words: ['Sokil', 'Prapor', 'Zirka', 'Slavuta', 'Prykarpattia'],
  },
  ROU: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FC', 'CS', 'ACS', 'AFC', 'SC', 'CSM'],
    words: ['Carpați', 'Voința', 'Oltul', 'Mureșul', 'Ardealul', 'Bucegi', 'Fulgerul', 'Delta', 'Șoimii'],
  },
  SVN: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['NK', 'ND', 'FC', 'ŠD'],
    words: ['Soča', 'Savinja', 'Drava', 'Kras', 'Gorenjska', 'Bela Krajina', 'Pohorje', 'Mura', 'Ljubljanica'],
  },
  FIN: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FC', 'AC', 'IFK'],
    words: ['Karhu', 'Kotka', 'Järvi', 'Revontulet', 'Susi', 'Metsä', 'Kuohu', 'Salama', 'Jää', 'Pohjantähti', 'Tuuli', 'Lappi'],
  },
  ISR: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['Bnei', 'Ironi'],
    words: ['Negev', 'Galil', 'Emek', 'Sharon', 'Arava', 'Kinneret', 'Oranim', 'Lev', 'Nitzahon'],
  },
  AZE: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'PFK', 'SK'],
    words: ['Alov', 'Qala', 'Şimal', 'Günəş', 'Təzə', 'Dalğa', 'Qartal', 'Ulduz', 'Zirvə'],
  },
  BUL: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'PFK', 'SK'],
    words: ['Balkan', 'Rodopi', 'Orel', 'Iskar', 'Maritsa', 'Strandzha', 'Rila', 'Sever', 'Zora', 'Plamak'],
  },
  CYP: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['AO', 'FC'],
    words: ['Aphrodite', 'Troodos', 'Akamas'],
  },
  ARM: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FC', 'FK'],
    words: ['Masis', 'Aragats', 'Sevan', 'Gandzasar', 'Lori', 'Syunik', 'Ayrarat', 'Vaspurakan'],
  },
  LVA: {
    patterns: ['{p} {c}', '{c} {w}', '{w} {c}', '{p} {w}'],
    prefixes: ['FK', 'SK', 'BFC', 'JDFS'],
    words: ['Gauja', 'Vidzeme', 'Kurzeme', 'Latgale', 'Zemgale', 'Jūra', 'Mežs', 'Auseklis', 'Saule', 'Vanags'],
  },
};

/** Az kulüplü ülkelerde aday havuzunu genişleten ek sözcükler. */
const EXTRA = {
  GER: ['Reiher', 'Kranich', 'Biber', 'Anker', 'Leuchtturm', 'Brücke', 'Zeche', 'Stahlwerk', 'Bernstein', 'Nordwind', 'Südstern', 'Fels', 'Wacht', 'Meteor', 'Lerche', 'Waldeck'],
  ESP: ['Gaviota', 'Delfín', 'Faro', 'Muralla', 'Atlántico', 'Cantábrico', 'Aljibe', 'Cumbre', 'Torreón', 'Albatros', 'Cóndor', 'Lince', 'Zorro', 'Alcázar', 'Marea', 'Arrecife', 'Saeta', 'Fénix'],
  ITA: ['Gabbiano', 'Scirocco', 'Maestrale', 'Faro', 'Bersaglieri', 'Ulivo', 'Quercia', 'Cipresso', 'Cavalieri', 'Pinete', 'Lucciola', 'Scalo', 'Navigatori', 'Borgo', 'Rondine'],
  FRA: ['Dauphin', 'Lagune', 'Phare', 'Écume', 'Tempête', 'Sablier', 'Cormoran', 'Hirondelle', 'Citadins', 'Moulin', 'Atlantique', 'Bruyère', 'Garrigue', 'Lavande', 'Tilleul', 'Cigale'],
  UKR: ['Berehynia', 'Chaika', 'Step', 'Kobzar', 'Lisovyk', 'Vitrylo', 'Zhaivoronok', 'Kalyna', 'Soniashnyk', 'Hroza'],
  CYP: ['Mouflon', 'Kourion', 'Petra', 'Tamassos', 'Lysi', 'Idalion', 'Marion', 'Soli', 'Paphian', 'Kition'],
  POL: ['Zuraw', 'Zubr', 'Jelen', 'Tatry', 'Mazury', 'Wicher', 'Burza', 'Pomorze', 'Kaszuby', 'Odra', 'Warmia', 'Orlik', 'Huta', 'Kopalnia'],
  ROU: ['Zimbrul', 'Tisa', 'Vulturii', 'Brazii', 'Sirius', 'Lupii', 'Bistrița', 'Făgăraș', 'Cetatea', 'Brădet'],
  ISR: ['Hadar', 'Or', 'Tzafon', 'Dror', 'Shachar', 'Kochav', 'Lahav', 'Eitan', 'Zohar', 'Arbel'],
  SVK: ['Bystrina', 'Hron', 'Orlík', 'Kysuce', 'Gerlach', 'Hornád', 'Vtáčnik', 'Magura'],
  AZE: ['Qobustan', 'Lənkəran', 'Muğan', 'Xınalıq', 'Abşeron', 'Göyçay', 'Bayraq'],
  BUL: ['Pirin', 'Shipka', 'Danubius', 'Trakiya', 'Osam', 'Yantra', 'Vihren', 'Chaika'],
  ARM: ['Hrazdan', 'Garni', 'Dvin', 'Vayots', 'Tavush', 'Kotayk'],
  SVN: ['Pohorec', 'Krim', 'Primorec', 'Kozjak', 'Bohinj'],
  SUI: ['Säntis', 'Engadin', 'Gotthard', 'Rigi', 'Emmental', 'Pilatus', 'Bergsturm', 'Thur'],
  LVA: ['Rīgas Vilki', 'Kuldīga', 'Baltija', 'Dzintars', 'Ziemeļi', 'Vējš'],
  FIN: ['Pyry', 'Aalto', 'Kalevala', 'Saimaa', 'Pohjola', 'Ukko', 'Myrsky', 'Taisto'],
  BIH: ['Bjelašnica', 'Kozara', 'Sutjeska', 'Prenj', 'Zelengora'],
  DEN: ['Limfjord', 'Bornholm', 'Als', 'Thy', 'Himmerland', 'Skovbo'],
};
for (const [k, w] of Object.entries(EXTRA)) BANKS[k].words.push(...w);
