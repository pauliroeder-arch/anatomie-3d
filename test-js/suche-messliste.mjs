// Messliste der Suche: Eingaben, wie Lernende sie tippen, mit den Strukturen, die sie finden sollen (rechte Seite bzw. ohne Seite).
// Der erste Treffer muss aus der Liste stammen, und jede genannte Struktur muss in den Vorschlägen stehen.
const ROTATOREN = ["supraspinatus-r", "infraspinatus-r", "teres-minor-r", "subscapularis-r"];
const QUADRIZEPS = ["rectus-femoris-r", "vastus-medialis-r", "vastus-lateralis-r", "vastus-intermedius-r"];
const ISCHIOKRURAL = ["biceps-femoris-caput-longum-r", "biceps-femoris-caput-breve-r", "semitendinosus-r", "semimembranosus-r"];
const BIZEPS_ARM = ["biceps-brachii-caput-longum-r", "biceps-brachii-caput-breve-r"];
const BIZEPS_BEIN = ["biceps-femoris-caput-longum-r", "biceps-femoris-caput-breve-r"];
const TRIZEPS = ["triceps-brachii-caput-longum-r", "triceps-brachii-caput-laterale-r", "triceps-brachii-caput-mediale-r"];
const DELTA = ["deltoideus-clavicularis-r", "deltoideus-acromialis-r", "deltoideus-spinalis-r"];
const TRAPEZ = ["trapezius-descendens-r", "trapezius-transversa-r", "trapezius-ascendens-r"];
const ADDUKTOREN = ["adductor-longus-r", "adductor-brevis-r", "adductor-magnus-r", "gracilis-r", "pectineus-r"];
const AUSSENBAND_FUSS = ["lig-talofibulare-anterius-r", "lig-talofibulare-posterius-r", "lig-calcaneofibulare-r"];
const KREUZBAENDER = ["lig-cruciatum-anterius-r", "lig-cruciatum-posterius-r"];
const MENISKEN = ["meniscus-medialis-r", "meniscus-lateralis-r"];
const ISG = ["ligg-sacroiliaca-anteriora-r", "ligg-sacroiliaca-interossea-r", "ligg-sacroiliaca-posteriora-r"];
const BRUSTBEIN = ["manubrium-sterni", "corpus-sterni", "processus-xiphoideus"];
const ERECTOR = ["iliocostalis-lumborum-r", "iliocostalis-thoracis-r", "iliocostalis-cervicis-r",
  "longissimus-thoracis-r", "longissimus-cervicis-r", "longissimus-capitis-r", "spinalis-thoracis-r", "spinalis-cervicis-r"];
const LWS = ["vertebra-l1", "vertebra-l2", "vertebra-l3", "vertebra-l4", "vertebra-l5"];
const PRAEPATELLAR = ["bursa-subcutanea-praepatellaris-r", "bursa-subfascialis-praepatellaris-r", "bursa-subtendinea-praepatellaris-r"];
const KNIE_BURSEN = [...PRAEPATELLAR, "bursa-infrapatellaris-profunda-r", "bursa-subcutanea-infrapatellaris-r", "bursa-anserina-r", "bursa-m-semimembranosi-r"];
const HUEFT_BURSEN = ["bursa-iliopectinea-r", "bursa-trochanterica-glutei-maximi-r", "bursa-subcutanea-trochanterica-r"];
const SCHULTER_BURSEN = ["bursa-subacromialis-r", "bursa-subdeltoidea-r", "bursa-m-coracobrachialis-r"];
const HANDSCHEIDEN = ["vaginae-digitorum-manus-r", "vaginae-extensorum-manus-r", "vagina-communis-flexorum-r", "vagina-flexoris-pollicis-longi-r"];
const FUSSSCHEIDEN = ["vaginae-extensorum-pedis-r", "vaginae-flexorum-pedis-r", "vagina-communis-fibularium-r"];
const HALTEBAENDER = ["retinaculum-extensorum-superius-pedis-r", "retinaculum-extensorum-inferius-pedis-r", "retinaculum-flexorum-pedis-r",
  "retinaculum-patellae-mediale-r", "retinaculum-patellae-laterale-r", "retinaculum-flexorum-manus-r", "retinaculum-extensorum-manus-r"];
const TROCHANTERICA = ["bursa-trochanterica-glutei-maximi-r", "bursa-trochanterica-glutei-medii-r", "bursa-trochanterica-glutei-minimi-r"];
const GAENSEFUSS = ["sartorius-r", "gracilis-r", "semitendinosus-r", "bursa-anserina-r"];
const KAPSELN = ["capsula-coxae-r", "capsula-genus-r", "capsula-tibiofibularis-r", "capsulae-metatarsophalangeales-r",
  "capsulae-interphalangeales-pedis-r", "capsula-humeri-r", "capsula-acromioclavicularis-r", "capsula-sternoclavicularis-r",
  "capsula-cubiti-r", "capsula-radiocarpalis-r", "capsulae-metacarpophalangeales-r", "capsulae-interphalangeales-manus-r",
  "capsula-temporomandibularis-r"];

export const MESSLISTE = [
  // Knochen und Knochenpunkte
  ["Kniescheibe", ["patella-r"]], ["Schlüsselbein", ["clavicula-r"]], ["Schienbein", ["tibia-r"]], ["Wadenbein", ["fibula-r"]],
  ["Schulterblatt", ["scapula-r"]], ["Oberarmknochen", ["humerus-r"]], ["Elle", ["ulna-r"]], ["Speiche", ["radius-r"]],
  ["Brustbein", BRUSTBEIN], ["Sternum", BRUSTBEIN], ["Fersenbein", ["calcaneus-r"]], ["Ferse", ["calcaneus-r"]],
  ["Sprungbein", ["talus-r"]], ["Kahnbein", ["os-naviculare-r", "os-scaphoideum-r"]], ["Kreuzbein", ["os-sacrum"]],
  ["Sacrum", ["os-sacrum"]], ["Sakrum", ["os-sacrum"]], ["Steißbein", ["os-coccygis"]], ["Steissbein", ["os-coccygis"]],
  ["Hüftbein", ["os-coxae-r"]], ["Beckenknochen", ["os-coxae-r"]], ["Darmbein", ["os-ilium"]], ["Sitzbein", ["os-ischii"]],
  ["Schambein", ["os-pubis"]], ["Außenknöchel", ["malleolus-lateralis"]], ["Innenknöchel", ["malleolus-medialis"]],
  ["Knöchel", ["malleolus-lateralis", "malleolus-medialis"]], ["Sitzbeinhöcker", ["tuber-ischiadicum"]],
  ["Beckenkamm", ["crista-iliaca"]], ["Darmbeinkamm", ["crista-iliaca"]], ["SIAS", ["spina-iliaca-anterior-superior"]],
  ["großer Rollhügel", ["trochanter-major"]], ["Rollhügel", ["trochanter-major", "trochanter-minor"]],
  ["Oberschenkelhals", ["collum-femoris"]], ["Schenkelhals", ["collum-femoris"]], ["Hüftkopf", ["caput-femoris"]],
  ["Femurkopf", ["caput-femoris"]], ["Hüftpfanne", ["acetabulum"]], ["Humeruskopf", ["caput-humeri"]],
  ["Oberarmkopf", ["caput-humeri"]], ["Fibulaköpfchen", ["caput-fibulae"]], ["Wadenbeinköpfchen", ["caput-fibulae"]],
  ["Radiusköpfchen", ["caput-radii"]], ["Schulterhöhe", ["acromion"]], ["Akromion", ["acromion"]],
  ["Rabenschnabelfortsatz", ["processus-coracoideus"]], ["Korakoid", ["processus-coracoideus"]], ["Olekranon", ["olecranon"]],
  ["Epikondylus lateralis", ["epicondylus-lateralis", "epicondylus-lateralis-humeri"]],
  ["Unterkiefer", ["mandibula"]], ["Jochbein", ["os-zygomaticum-r"]], ["Atlas", ["vertebra-c1"]], ["HWK 7", ["vertebra-c7"]],
  ["LWK 5", ["vertebra-l5"]], ["BWK 12", ["vertebra-th12"]], ["Lendenwirbel", ["vertebra-l1", "vertebra-l2", "vertebra-l3", "vertebra-l4", "vertebra-l5"]], ["Mondbein", ["os-lunatum-r"]],
  ["Zungenbein", ["os-hyoideum"]], ["Warzenfortsatz", ["processus-mastoideus"]],
  // Muskeln und Sehnen
  ["Achillessehne", ["tendo-calcaneus-r"]], ["Achilles", ["tendo-calcaneus-r"]], ["Rotatorenmanschette", ROTATOREN],
  ["Bizeps", BIZEPS_ARM], ["Biceps", [...BIZEPS_ARM, ...BIZEPS_BEIN]], ["Trizeps", TRIZEPS], ["Quadrizeps", QUADRIZEPS], ["Quadriceps femoris", QUADRIZEPS],
  ["Oberschenkelstrecker", QUADRIZEPS], ["Wadenmuskel", ["gastrocnemius-r", "soleus-r"]], ["Zwillingswadenmuskel", ["gastrocnemius-r"]],
  ["Triceps surae", ["gastrocnemius-r", "soleus-r"]], ["Schollenmuskel", ["soleus-r"]], ["Ischiokrurale Muskulatur", ISCHIOKRURAL],
  ["Hamstrings", ISCHIOKRURAL], ["Deltamuskel", DELTA], ["Trapezmuskel", TRAPEZ], ["Kapuzenmuskel", TRAPEZ],
  ["großer Gesäßmuskel", ["gluteus-maximus-r"]], ["Gesäßmuskel", ["gluteus-maximus-r", "gluteus-medius-r", "gluteus-minimus-r"]],
  ["Glutaeus medius", ["gluteus-medius-r"]], ["Gluteus", ["gluteus-maximus-r", "gluteus-medius-r", "gluteus-minimus-r"]],
  ["Adduktoren", ADDUKTOREN], ["Schneidermuskel", ["sartorius-r"]], ["Schenkelbindenspanner", ["tensor-fasciae-latae-r"]],
  ["birnenförmiger Muskel", ["piriformis-r"]], ["Iliopsoas", ["psoas-major-r", "iliacus-r"]],
  ["Hüftbeuger", ["psoas-major-r", "iliacus-r"]], ["Lendenmuskel", ["psoas-major-r", "quadratus-lumborum-r"]], ["vorderer Schienbeinmuskel", ["tibialis-anterior-r"]],
  ["Peroneus longus", ["fibularis-longus-r"]], ["Peroneus brevis", ["fibularis-brevis-r"]], ["langer Wadenbeinmuskel", ["fibularis-longus-r"]],
  ["Kniekehlenmuskel", ["popliteus-r"]], ["großer Brustmuskel", ["pectoralis-major-r"]], ["Latissimus", ["latissimus-dorsi-r"]],
  ["Zwerchfell", ["diaphragma"]], ["Kopfwender", ["sternocleidomastoideus-r"]], ["Kopfnicker", ["sternocleidomastoideus-r"]],
  ["Kaumuskel", ["masseter-r"]], ["Erector spinae", ERECTOR], ["Rückenstrecker", ERECTOR],
  ["gerader Bauchmuskel", ["rectus-abdominis-r"]], ["Obergrätenmuskel", ["supraspinatus-r"]], ["Fingerstrecker", ["extensor-digitorum-r"]], ["iliotibiales Band", ["tractus-iliotibialis-r"]],
  // Bänder, Menisken, Bandscheiben
  ["Kreuzband", KREUZBAENDER], ["Kreuzbänder", KREUZBAENDER], ["vorderes Kreuzband", ["lig-cruciatum-anterius-r"]], ["VKB", ["lig-cruciatum-anterius-r"]],
  ["ACL", ["lig-cruciatum-anterius-r"]], ["HKB", ["lig-cruciatum-posterius-r"]], ["LCA", ["lig-cruciatum-anterius-r"]],
  ["Innenmeniskus", ["meniscus-medialis-r"]], ["Außenmeniskus", ["meniscus-lateralis-r"]], ["Meniskus", MENISKEN], ["Menisken", MENISKEN],
  ["Außenband", ["lig-collaterale-fibulare-r", ...AUSSENBAND_FUSS]], ["Innenband", ["lig-collaterale-tibiale-r", "lig-deltoideum-r"]],
  ["Außenband Knie", ["lig-collaterale-fibulare-r"]], ["Innenband Knie", ["lig-collaterale-tibiale-r"]], ["Knie Innenband", ["lig-collaterale-tibiale-r"]],
  ["Außenband Sprunggelenk", AUSSENBAND_FUSS], ["Außenbänder Sprunggelenk", AUSSENBAND_FUSS],
  ["Patellasehne", ["lig-patellae-r"]], ["Patellarsehne", ["lig-patellae-r"]], ["Hoffa", ["corpus-adiposum-infrapatellare-r"]],
  ["Hoffa-Fettkörper", ["corpus-adiposum-infrapatellare-r"]], ["Deltaband", ["lig-deltoideum-r"]], ["Pfannenband", ["lig-calcaneonaviculare-plantare-r"]],
  ["Plantarfaszie", ["aponeurosis-plantaris-r"]], ["Syndesmose", ["syndesmosis-tibiofibularis-r"]], ["Leistenband", ["lig-inguinale-r"]],
  ["Bandscheibe", ["disci-intervertebrales"]], ["Zwischenwirbelscheibe", ["disci-intervertebrales"]], ["Symphyse", ["discus-interpubicus"]],
  ["ISG", ISG], ["Iliosakralgelenk", ISG], ["Karpalband", ["retinaculum-flexorum-manus-r"]], ["Karpaltunnel", ["n-medianus-r", "retinaculum-flexorum-manus-r", "vagina-communis-flexorum-r", "vagina-flexoris-pollicis-longi-r"]],
  ["Hüftkopfband", ["lig-capitis-femoris-r"]], ["Schultereckgelenk", ["capsula-acromioclavicularis-r", "lig-acromioclaviculare-r"]],
  ["AC-Gelenk", ["capsula-acromioclavicularis-r", "lig-acromioclaviculare-r"]], ["TFCC", ["discus-articularis-radioulnaris-distalis-r", "lig-radioulnare-palmare-r", "lig-radioulnare-dorsale-r"]],
  ["Ringband", ["lig-anulare-radii-r"]], ["Nackenband", ["lig-nuchae"]], ["Seitenband Knie", ["lig-collaterale-tibiale-r", "lig-collaterale-fibulare-r"]],
  // Kapseln, Schleimbeutel, Sehnenscheiden, Haltebänder
  ["Kapsel", KAPSELN], ["Kapseln", KAPSELN], ["Gelenkkapsel", KAPSELN], ["Schulterkapsel", ["capsula-humeri-r"]], ["Schultergelenkskapsel", ["capsula-humeri-r"]],
  ["Kapsel Schulter", ["capsula-humeri-r"]], ["Kniekapsel", ["capsula-genus-r"]], ["Kniegelenkkapsel", ["capsula-genus-r"]], ["Hüftkapsel", ["capsula-coxae-r"]],
  ["Hüftgelenkskapsel", ["capsula-coxae-r"]], ["Ellenbogenkapsel", ["capsula-cubiti-r"]], ["Handgelenkkapsel", ["capsula-radiocarpalis-r"]],
  ["Kiefergelenkkapsel", ["capsula-temporomandibularis-r"]], ["Kapsel Zehen", ["capsulae-metatarsophalangeales-r", "capsulae-interphalangeales-pedis-r"]],
  ["Schleimbeutel", [...KNIE_BURSEN, ...HUEFT_BURSEN, ...SCHULTER_BURSEN]], ["Bursa", [...KNIE_BURSEN, ...HUEFT_BURSEN, ...SCHULTER_BURSEN]],
  ["Schleimbeutel Knie", KNIE_BURSEN], ["Knie Schleimbeutel", KNIE_BURSEN], ["Knieschleimbeutel", KNIE_BURSEN],
  ["Schleimbeutel Schulter", SCHULTER_BURSEN], ["Schulterschleimbeutel", SCHULTER_BURSEN], ["Schleimbeutel Hüfte", HUEFT_BURSEN],
  ["Hüftschleimbeutel", HUEFT_BURSEN], ["Schleimbeutel Kniescheibe", PRAEPATELLAR], ["Bursa praepatellaris", PRAEPATELLAR], ["Bursa trochanterica", TROCHANTERICA],
  ["Schleimbeutel Achillessehne", ["bursa-tendinis-calcanei-r"]], ["Schleimbeutel Ferse", ["bursa-tendinis-calcanei-r"]], ["Bursa subacromialis", ["bursa-subacromialis-r"]],
  ["Gänsefuß", GAENSEFUSS], ["Pes anserinus", GAENSEFUSS], ["Sehnenscheide", [...HANDSCHEIDEN, ...FUSSSCHEIDEN, "vagina-intertubercularis-r"]], ["Sehnenscheiden Hand", HANDSCHEIDEN],
  ["Sehnenscheide Finger", ["vaginae-digitorum-manus-r", "vagina-communis-flexorum-r"]], ["Sehnenscheide Bizeps", ["vagina-intertubercularis-r"]], ["Sehnenscheide Fuß", ["vaginae-extensorum-pedis-r"]],
  ["Tarsaltunnel", ["retinaculum-flexorum-pedis-r", "vaginae-flexorum-pedis-r"]], ["Halteband", HALTEBAENDER],
  ["Haltebänder", HALTEBAENDER], ["Halteband Kniescheibe", ["retinaculum-patellae-mediale-r", "retinaculum-patellae-laterale-r"]],
  ["Peroneussehnen", ["vagina-communis-fibularium-r"]], ["Strecksehnenfächer", ["vaginae-extensorum-manus-r"]],
  // Nerven und Organe
  ["Ischiasnerv", ["n-ischiadicus-r"]], ["Ischias", ["n-ischiadicus-r"]], ["Schienbeinnerv", ["n-tibialis-r"]], ["Peroneus", ["fibularis-longus-r", "fibularis-brevis-r", "n-fibularis-communis-r"]],
  ["N. peroneus communis", ["n-fibularis-communis-r"]], ["Oberschenkelnerv", ["n-femoralis-r"]], ["Femoralnerv", ["n-femoralis-r"]], ["Medianus", ["n-medianus-r"]],
  ["Mediannerv", ["n-medianus-r"]], ["Ulnarisnerv", ["n-ulnaris-r"]], ["Speichennerv", ["n-radialis-r"]], ["Musikantenknochen", ["n-ulnaris-r", "sulcus-nervi-ulnaris"]],
  ["Zwerchfellnerv", ["n-phrenicus-r"]], ["Armgeflecht", ["plexus-brachialis-r"]], ["Armplexus", ["plexus-brachialis-r"]], ["Lendenplexus", ["plexus-lumbalis-r"]],
  ["Niere", ["ren-r"]], ["Magen", ["gaster"]], ["Lunge", ["pulmo-dexter", "pulmo-sinister"]], ["Herz", ["cor"]], ["Rückenmark", ["medulla-spinalis"]],
  // Vertippt
  ["Kniescheibr", ["patella-r"]], ["Achilessehne", ["tendo-calcaneus-r"]], ["Inenmeniskus", ["meniscus-medialis-r"]],
  // Vertippt in zusammengesetzten Wörtern
  ["Schulterkapsl", ["capsula-humeri-r"]], ["Schultrkapsel", ["capsula-humeri-r"]], ["Schulterkaspel", ["capsula-humeri-r"]], ["Kniekapsl", ["capsula-genus-r"]],
  ["Hüftkapsell", ["capsula-coxae-r"]], ["Ellenbogenkapsl", ["capsula-cubiti-r"]], ["Schultergelenkkaspel", ["capsula-humeri-r"]],
  ["Knieschleimbeutl", KNIE_BURSEN], ["Schulterschleimbeutl", SCHULTER_BURSEN], ["Hüftschleimbeutle", HUEFT_BURSEN], ["Schulterkapsl links", ["capsula-humeri-l"]],
  // Alltag und Beschwerden
  ["Tennisarm", ["extensor-carpi-radialis-brevis-r", "epicondylus-lateralis-humeri"]], ["Tennisellenbogen", ["extensor-carpi-radialis-brevis-r", "epicondylus-lateralis-humeri"]],
  ["Golferarm", ["epicondylus-medialis-humeri"]], ["Hexenschuss", LWS], ["Hexenschuß", LWS], ["Fersensporn", ["calcaneus-r", "aponeurosis-plantaris-r"]],
  ["Hammerzehe", ["capsulae-interphalangeales-pedis-r"]], ["Sixpack", ["rectus-abdominis-r"]], ["Waschbrettbauch", ["rectus-abdominis-r"]],
  ["Karpaltunnelsyndrom", ["n-medianus-r"]], ["Schleudertrauma", ["vertebra-c1", "vertebra-c2", "vertebra-c3", "vertebra-c4", "vertebra-c5", "vertebra-c6", "vertebra-c7"]],
  ["Adamsapfel", ["larynx"]], ["Leistenbruch", ["lig-inguinale-r"]], ["Kreuzbandriss", KREUZBAENDER], ["Meniskusriss", MENISKEN], ["Tenisarm", ["extensor-carpi-radialis-brevis-r"]],
  ["Bandscheibenvorfall", ["disci-intervertebrales"]], ["Achillessehnenriss", ["tendo-calcaneus-r"]], ["Läuferknie", ["tractus-iliotibialis-r"]], ["Schienbeinkante", ["margo-anterior-tibiae"]],
  // Mit Seite
  ["Femur links", ["femur-l"]], ["Femur l", ["femur-l"]], ["linkes Schulterblatt", ["scapula-l"]], ["Kniescheibe rechts", ["patella-r"]], ["Patella l", ["patella-l"]], ["Lunge links", ["pulmo-sinister"]],
  // Abgleich vom 31.12.: Kürzel, getrennt Geschriebenes, Artikel, Gruppen
  ["TFL", ["tensor-fasciae-latae-r"]], ["FDP", ["flexor-digitorum-profundus-r"]], ["ECRL", ["extensor-carpi-radialis-longus-r"]], ["ASIS", ["spina-iliaca-anterior-superior"]], ["S.I.A.S.", ["spina-iliaca-anterior-superior"]],
  ["Processus coracoideus", ["processus-coracoideus"]], ["Proc. mastoideus", ["processus-mastoideus"]], ["Muskulus Gluteus Maximus", ["gluteus-maximus-r"]], ["Nerv radialis", ["n-radialis-r"]],
  ["Supra Spinatus", ["supraspinatus-r"]], ["Achilles Sehne", ["tendo-calcaneus-r"]], ["Schulter Blatt", ["scapula-r"]], ["Rotatoren Manschette", ROTATOREN], ["Knie Scheibe", ["patella-r"]],
  ["LWK5", ["vertebra-l5"]], ["HWK7", ["vertebra-c7"]], ["MT5", ["os-metatarsi-5-r"]], ["Der große Gesäßmuskel", ["gluteus-maximus-r"]], ["oberer Trapezius", ["trapezius-descendens-r"]], ["langer Kopf vom Bizeps", ["biceps-brachii-caput-longum-r"]],
  ["Supraspinatussehne", ["supraspinatus-r"]], ["Quadrizepssehne", QUADRIZEPS], ["Patela", ["patella-r"]],
  ["LWS", LWS], ["Lendenwirbelsäule", LWS], ["Rippen", ["costa-1-r", "costa-12-r"]], ["Unterschenkel", ["tibia-r", "fibula-r"]], ["Kiefer", ["mandibula", "maxilla-r"]], ["Wade", ["gastrocnemius-r", "soleus-r"]],
  ["Gesäßmuskulatur", ["gluteus-maximus-r", "gluteus-medius-r", "gluteus-minimus-r"]], ["Brustmuskel", ["pectoralis-major-r", "pectoralis-minor-r"]], ["Kniebeuger", ISCHIOKRURAL],
  ["Thenar", ["abductor-pollicis-brevis-r", "opponens-pollicis-r", "flexor-pollicis-brevis-r", "adductor-pollicis-r"]], ["Achselnerv", ["n-axillaris-r"]], ["Pferdeschwanz", ["cauda-equina"]], ["Kahnbein Hand", ["os-scaphoideum-r"]], ["Kahnbein Fuß", ["os-naviculare-r"]],
];

/** Dafür gibt es keine Struktur: Tippfehler-Toleranz darf hier nichts dazuerfinden. */
export const OHNE_TREFFER = ["Handtasche", "Handtuch", "Handschuh", "Kniestrumpf", "Kniebundhose", "Fußball", "Fußballer", "Fußboden", "Schultertasche", "Schulterpolster",
  "Kopfkissen", "Kopfsalat", "Halskette", "Halskrause", "Zehenspitze", "Fingerring", "Zwerchfellboden", "Beckenrand", "Bauchtanz",
  "Rippenshirt", "Bandwurm", "Bandnudel", "Muskelkater", "Nervensäge", "Herzkasper", "Mausarm", "Kaffeetasse", "Regenschirm", "qwertzuiop"];

/** Noch offen: Abkürzungen ohne Beleg in DocCheck oder Wikipedia. */
export const OFFEN = [
  ["IT-Band", ["tractus-iliotibialis-r"]], ["LFTA", ["lig-talofibulare-anterius-r"]],
];

/** Eingaben, die nicht stimmen: [Eingabe, Fund, was fehlt]. `finde(text)` liefert die Zeilen der Vorschlagsliste. Eine
 *  Zeile zählt mit der Seite, die sie vorgibt: ohne Angabe rechts, bei „Femur links“ links. */
export function fehlschlaege(finde, liste = MESSLISTE) {
  return liste.flatMap(([eingabe, soll]) => {
    const ids = finde(eingabe).map((t) => t.id);
    const fehlt = soll.filter((id) => !ids.includes(id));
    return soll.includes(ids[0]) && !fehlt.length ? [] : [{ eingabe, treffer: ids.slice(0, 4), fehlt }];
  });
}
