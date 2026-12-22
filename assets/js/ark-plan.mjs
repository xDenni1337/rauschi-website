// Spielplan für die ARK-Runde: 5 Rollen, 7 Meilensteine und die Aufgaben dazu.
// Wird von der Seite (assets/js/ark.js) und vom Server (netlify/functions/ark.mjs) benutzt.
//
// Abgehakt wird über Schlüssel wie "m1.sammler.holz" oder "m1.alle.stamm@sammler".
// Texte darf man jederzeit ändern. Wer ein Kürzel (erster Wert jeder Aufgabe) ändert,
// verliert den gespeicherten Haken dieser Aufgabe.
//
// Stand der Angaben: ARK: Survival Evolved, The Island, Bosse auf Gamma (ark.wiki.gg, Dezember 2026).

export const ROLES = [
  {
    id: "sammler",
    name: "Sammler",
    motto: "Ohne dich gibt es kein Material.",
    text: "Du holst Holz, Stein, Metall und später Öl, Kristall und Perlen. Du bist viel unterwegs und weißt, wo was liegt.",
    stats: "Gewicht, danach etwas Ausdauer und Leben",
  },
  {
    id: "baumeister",
    name: "Baumeister",
    motto: "Aus Material machst du eine Festung.",
    text: "Du baust die Basis, alle Werkbänke und die Ausrüstung für die Gruppe. Du sagst dem Sammler, was fehlt.",
    stats: "Gewicht, danach Handwerk (Crafting) und Leben",
  },
  {
    id: "zaehmer",
    name: "Zähmer",
    motto: "Du bringst die Dinos nach Hause.",
    text: "Du betäubst und zähmst alles, was ihr braucht: Reittiere, Arbeitstiere, Flieger und am Ende die Boss-Dinos.",
    stats: "Ausdauer und Leben, danach Gewicht",
  },
  {
    id: "zuechter",
    name: "Züchter",
    motto: "Aus zwei guten Dinos machst du zehn sehr gute.",
    text: "Du kümmerst dich um Garten, Essen und Medizin und ziehst später die Armee für die Bosse groß.",
    stats: "Leben und Gewicht, danach Essen",
  },
  {
    id: "jaeger",
    name: "Jäger",
    motto: "Du gehst vor, wenn es gefährlich wird.",
    text: "Du besorgst Fleisch, Fell und Chitin, erkundest die Höhlen und führst die Gruppe in die Kämpfe.",
    stats: "Leben und Nahkampfschaden, danach Ausdauer",
  },
];

const t = (id, title, how) => ({ id, title, how });

export const MILESTONES = [
  {
    id: "m1",
    name: "Angekommen",
    level: "Level 1 bis 20",
    goal: "Ihr findet euch, gründet einen Stamm und baut die erste gemeinsame Basis.",
    finale: {
      title: "Zähmt zusammen euren ersten Raptor",
      where: "In den Wäldern hinter dem Strand. Raptoren greifen von selbst an, geht also nur zusammen.",
      pack: ["je 3 Bolas", "je 1 Holzkeule", "Bögen und Speere", "50 rohes Fleisch"],
      steps: [
        "Sucht einen einzelnen Raptor, kein Rudel. Das Level seht ihr, wenn ihr ihn anschaut.",
        "Einer wirft eine Bola. Der Raptor liegt dann für kurze Zeit fest.",
        "Alle schlagen mit der Holzkeule auf den Kopf, bis er bewusstlos ist. Nicht mit dem Speer, sonst stirbt er.",
        "Legt rohes Fleisch in sein Inventar und passt auf ihn auf, bis er euch gehört.",
      ],
    },
    all: [
      t("stamm", "Dem gemeinsamen Stamm beitreten", "Der Baumeister gründet den Stamm mit der Taste L. Danach schaut er dich an, hält E gedrückt und lädt dich ein. Erst dann gehören Basis und Dinos euch allen."),
      t("werkzeug", "Steinspitzhacke und Steinbeil herstellen", "Schlag mit der Faust auf Bäume und sammle Steine vom Boden. Die Spitzhacke kannst du sofort bauen, das Beil ab Level 2."),
      t("level", "Level 20 erreichen", "Fast alles gibt Erfahrung: sammeln, bauen, jagen. Gib die Engramm-Punkte vor allem für deine Rolle aus, denn einer allein kann nicht alles lernen."),
    ],
    tasks: {
      sammler: [
        t("holz", "2.000 Holz und 1.500 Stroh in die Basis bringen", "Das Beil bringt mehr Holz, die Spitzhacke mehr Stroh (Thatch). Leg alles in die Kisten beim Baumeister."),
        t("stein", "1.500 Stein und 300 Feuerstein abbauen", "Mit dem Beil auf Felsen gibt mehr Stein, mit der Spitzhacke mehr Feuerstein (Flint)."),
        t("faser", "1.000 Fasern sammeln", "Büsche mit E leer pflücken. Faser braucht ihr für Kleidung, Bolas und Schlafsäcke. Die Beeren gibst du dem Züchter."),
        t("fleisch", "20 Dodos oder andere kleine Tiere jagen", "Speer ab Level 2. Du bekommst rohes Fleisch und Haut (Hide). Immer am Lagerfeuer braten, roh kostet es Leben."),
        t("metallort", "Die nächste Metallstelle finden", "Metallfelsen sind glatter und haben goldbraune Flecken. Merk dir die Koordinaten von der Karte (Taste M) und schreib sie unter Extra-Aufgaben für alle auf."),
      ],
      baumeister: [
        t("stamm", "Den Stamm gründen und alle vier einladen", "Taste L öffnet das Stammesmenü. Zum Einladen den Mitspieler anschauen und E gedrückt halten."),
        t("platz", "Einen Bauplatz festlegen", "Gut ist ein flacher Platz am Wasser im Süden. Startet am besten alle in „South Zone 3“: wenige Raubtiere, viel Metall in der Nähe."),
        t("huette", "Erste Hütte mit Tür und Dach bauen", "Stroh geht ab Level 4, Holz ab Level 11. Bau möglichst gleich mit Holz, Stroh hält fast nichts aus."),
        t("betten", "Fünf Schlafplätze aufstellen", "Schlafsack ab Level 4 (nur einmal benutzbar), einfaches Bett ab Level 7. Damit startet ihr nach dem Tod wieder zu Hause."),
        t("kisten", "Vorratskisten aufstellen und beschriften", "Kiste ab Level 4, große Kiste ab Level 16. Sinnvoll: Holz und Stein, Metall, Essen, Haut und Faser, Waffen."),
        t("moerser", "Mörser und Stößel bauen", "Ab Level 6 (Mortar and Pestle). Hier entstehen Narkotika, Sparkpowder und Zementpaste."),
      ],
      zaehmer: [
        t("bola", "10 Bolas herstellen", "Ab Level 9. Eine Bola fesselt kleine Dinos wie Raptoren für kurze Zeit. Zielen, gedrückt halten und loslassen."),
        t("keule", "Holzkeule und Bogen herstellen", "Holzkeule ab Level 8, Bogen ab Level 10. Die Keule betäubt am besten mit Schlägen auf den Kopf."),
        t("parasaurus", "Einen Parasaurus zähmen", "Mit der Keule betäuben und Beeren hineinlegen, am besten Mejobeeren. Sattel ab Level 9. Er ist euer erstes Lasttier."),
        t("triceratops", "Einen Triceratops zähmen", "Er wehrt sich, also von einem Felsen aus betäuben. Sattel ab Level 16. Er sammelt riesige Mengen Beeren."),
        t("befehle", "Die Pfiffe für Dinos ausprobieren", "J: alle folgen. U: alle bleiben stehen. T: einer folgt. Y: einer bleibt. Stell neue Dinos in der Basis auf „passiv“."),
      ],
      zuechter: [
        t("beeren", "300 Mejobeeren und 200 Narkobeeren sammeln", "Büsche mit E pflücken. Narkobeeren sind schwarz und machen müde, also nicht selbst essen. Mejobeeren sind das beste einfache Futter für Pflanzenfresser."),
        t("feuer", "Zwei Lagerfeuer betreiben und 50 Fleisch braten", "Lagerfeuer ab Level 2. Holz oder Stroh als Brennstoff hineinlegen, anzünden und rechtzeitig herausnehmen."),
        t("narkotika", "30 Narkotika herstellen", "Im Mörser aus 5 Narkobeeren und 1 verdorbenem Fleisch. Fleisch verdirbt von selbst. Teil große Stapel auf, dann geht es schneller."),
        t("wasser", "Fünf Wasserschläuche verteilen", "Wasserschlauch (Waterskin) ab Level 3. Zum Füllen ins Wasser stellen und in der Schnellleiste benutzen."),
        t("beet", "Zwei kleine Beete anlegen", "Ab Level 10 (Small Crop Plot). Sie brauchen Samen, Wasser und Dünger. Als Dünger reicht am Anfang Dinokot."),
      ],
      jaeger: [
        t("speere", "Für jeden zwei Speere herstellen", "Ab Level 2. Speere können beim Zustechen kaputtgehen, also immer einen zweiten dabeihaben."),
        t("haut", "500 Haut sammeln", "Von allen erlegten Tieren. Das Beil bringt mehr Haut, die Spitzhacke mehr Fleisch."),
        t("umgebung", "Die Umgebung der Basis erkunden", "Lauf einmal rundherum und merk dir Raubtiere, Wasser und Höhlen. Halt dich von Sumpf und Schnee noch fern."),
        t("kisten", "Drei Versorgungskisten öffnen", "Das sind die bunten Lichtsäulen am Himmel. Weiß geht ab Level 3, grün ab 15, blau ab 25, violett ab 35, gelb ab 45, rot ab 60."),
        t("ruestung", "Für alle Hautrüstung vorbereiten", "Ab Level 15 (Hide). Leg genug Haut und Faser bereit oder stell sie gleich fünfmal her."),
      ],
    },
  },
  {
    id: "m2",
    name: "Metallzeit",
    level: "Level 20 bis 40",
    goal: "Ihr steigt auf Metall um, baut mit Stein und holt euer erstes Artefakt.",
    finale: {
      title: "Erste Höhle: Artefakt des Jägers",
      where: "Untere Südhöhle bei 80,3 Breite und 53,5 Länge. Sie gilt als leichteste Höhle der Insel.",
      pack: ["je 1 Armbrust mit 50 Pfeilen", "je 1 Speer oder Pike", "warme Kleidung (Fell)", "je 20 gebratenes Fleisch und Wasser", "Fackeln", "2 bis 3 Raptoren"],
      steps: [
        "Trefft euch vor dem Eingang und legt dort Schlafsäcke ab. Wer stirbt, ist sofort wieder da.",
        "Geht langsam und zusammen. Der Jäger vorne, der Züchter mit Essen und Heiltränken in der Mitte.",
        "Bleibt aus dem Wasser, dort sind Riesenpiranhas.",
        "Haltet euch links, bis ihr das Artefakt findet, und nehmt es mit. Es kommt zu Hause in eine eigene Kiste.",
      ],
    },
    all: [
      t("metallwerkzeug", "Eigene Metallspitzhacke und eigenes Metallbeil haben", "Ab Level 20 aus der Schmiede. Sie bringen viel mehr Material als Steinwerkzeug."),
      t("waffe", "Armbrust und 50 Pfeile dabeihaben", "Armbrust ab Level 25. Sie funktioniert auch unter Wasser und reicht lange aus."),
      t("level", "Level 38 erreichen", "Lies unterwegs die Notizen der Forscher (leuchtende Kisten in Ruinen und Höhlen). Sie geben viel Erfahrung und für kurze Zeit einen Bonus."),
    ],
    tasks: {
      sammler: [
        t("erz", "1.500 Metallerz abbauen", "Mit der Spitzhacke auf Metallfelsen. Erz ist schwer, also nimm ein Lasttier mit."),
        t("barren", "600 Metallbarren schmelzen", "2 Erz ergeben 1 Barren im Schmelzofen (Refining Forge). Holz geht als Brennstoff. Lass immer etwas laufen."),
        t("steinlager", "10.000 Stein und 5.000 Holz einlagern", "Damit baut der Baumeister die Holzbasis auf Stein um. Hol dir dafür ein Lasttier vom Zähmer."),
        t("kristall", "100 Kristall und 100 Obsidian holen", "Beides liegt weit oben auf den Bergen, Obsidian ist schwarz. Nimm warme Kleidung und den Jäger mit."),
        t("oel", "50 Öl besorgen", "Am Anfang am einfachsten von Trilobiten am Strand, die manchmal auch Perlen geben. Viel Öl gibt es später im Schneegebiet im Nordwesten."),
      ],
      baumeister: [
        t("ofen", "Zwei Schmelzöfen bauen", "Ab Level 20 (Refining Forge). Für die Schmiede brauchst du zuerst ein paar Barren aus dem Ofen."),
        t("schmiede", "Schmiede bauen", "Ab Level 20 (Smithy). Hier entstehen Metallwerkzeuge, Armbrüste, Sättel und Rüstungen."),
        t("steinbasis", "Die Basis auf Stein umbauen", "Stein ab Level 24. Viele Raubtiere machen Holz kaputt, Stein aber nicht. Fang mit Wänden und Türen an."),
        t("gehege", "Ein Dinogehege mit Tor bauen", "Holztor ab Level 18. Lass genug Platz, es kommen noch deutlich größere Tiere."),
        t("zement", "200 Zementpaste herstellen", "Ab Level 13 im Mörser aus Stein und Chitin oder Keratin. Chitin bringt der Jäger."),
      ],
      zaehmer: [
        t("betaeubungspfeile", "100 Betäubungspfeile herstellen", "Ab Level 21 (Tranq Arrow) aus Steinpfeilen und Narkotika vom Züchter. Sie passen in Bogen und Armbrust."),
        t("raptoren", "Zwei weitere Raptoren zähmen und satteln", "Sattel ab Level 18. Sie sind schnell und gut für die erste Höhle. Futter: rohes Fleisch."),
        t("ankylosaurus", "Einen Ankylosaurus zähmen", "Das wichtigste Arbeitstier: Er baut Metall viel schneller ab. Er ist langsam, also Abstand halten und schießen. Futter: Beeren. Sattel ab Level 36."),
        t("pteranodon", "Einen Pteranodon zähmen", "Euer erstes Flugtier. Mit der Bola fesseln, dann betäuben. Futter: rohes Fleisch. Sattel ab Level 38."),
        t("doedicurus", "Einen Doedicurus zähmen", "Er baut Stein in riesigen Mengen ab. Futter: Beeren. Sattel ab Level 34. Danach bekommt ihn der Sammler."),
      ],
      zuechter: [
        t("trog", "Futtertrog aufstellen und füllen", "Ab Level 18 (Feeding Trough). Alle Dinos in der Nähe fressen selbst daraus. Je ein Trog für Fleisch und für Beeren."),
        t("pokelbox", "Pökelbox bauen", "Ab Level 18 (Preserving Bin). Essen hält darin länger. Als Brennstoff dient Sparkpowder."),
        t("bewaesserung", "Wasserleitung zu den Beeten legen", "Ab Level 17: Ansaugrohr ins Wasser, gerade Rohre bis zur Basis und am Ende ein Wasserhahn. Dann sind Beete und Trinkwasser versorgt."),
        t("garten", "Vier mittlere Beete bepflanzen", "Ab Level 26 (Medium Crop Plot). Pflanz Narkobeeren und Mejobeeren, später Gemüse."),
        t("medizin", "20 Heiltränke kochen", "Medical Brew im Kochtopf: 20 Tintobeeren, 2 Narkotika und Wasser. Heilt dich mitten im Kampf."),
        t("narkotika", "150 Narkotika auf Vorrat herstellen", "Der Zähmer braucht sie für Pfeile und damit große Dinos nicht vorzeitig aufwachen."),
      ],
      jaeger: [
        t("chitin", "300 Chitin sammeln", "Von Skorpionen, Spinnen, Ameisen und Trilobiten. Das Beil bringt am meisten. Gib es dem Baumeister für Zement."),
        t("fell", "Warme Kleidung für alle besorgen", "Fellrüstung ab Level 23. Fell (Pelt) gibt es von Säugetieren wie Wölfen, Riesenhirschen und Mammuts im kalten Norden."),
        t("hoehle", "Die untere Südhöhle auskundschaften", "Eingang bei 80,3 / 53,5. Nur bis zum Eingang gehen, Gefahren merken und einen sicheren Treffpunkt suchen."),
        t("waffen", "Fünf Armbrüste und 250 Pfeile vorbereiten", "Zusammen mit dem Baumeister. Armbrust ab Level 25, Steinpfeile ab Level 10."),
        t("raubtiere", "Zehn Raubtiere erlegen", "Am besten vom Raptor aus. Das gibt viel Erfahrung und Fleisch für die Tröge."),
      ],
    },
  },
  {
    id: "m3",
    name: "In die Luft",
    level: "Level 40 bis 62",
    goal: "Ihr bekommt Strom, starke Rüstung und Flieger und legt euren ersten Mini-Boss.",
    finale: {
      title: "Mini-Boss: Jagt einen Alpha",
      where: "Alphas sind größer und leuchten rot. Sie tauchen zufällig auf. Sucht aus der Luft nach einem Alpha-Raptor oder Alpha-Carnotaurus.",
      pack: ["Flak-Rüstung", "Armbrust, Gewehr oder Schrotflinte", "eure stärksten Kampfdinos mit Sattel", "je 5 Heiltränke"],
      steps: [
        "Beginnt mit einem Alpha-Raptor, der ist der schwächste. Ein Alpha-Rex ist noch zu stark.",
        "Räumt zuerst die normalen Tiere um ihn herum weg.",
        "Die Dinos kämpfen vorne, die Schützen stehen erhöht auf einem Felsen.",
        "Nehmt die Beute aus seinem Körper: Dort liegen oft gute Waffen, Sättel und Baupläne.",
      ],
    },
    all: [
      t("flak", "Komplette Flak-Rüstung tragen", "Ab Level 56. Sie ist die beste normale Rüstung, hält aber weder warm noch kühl."),
      t("flieger", "Einen eigenen Flieger haben", "Ein Pteranodon reicht. Damit kommst du schnell und sicher über die Insel. Lande, bevor die Ausdauer leer ist."),
      t("level", "Level 62 erreichen", "Mit einem starken Dino zu jagen bringt jetzt am meisten."),
    ],
    tasks: {
      sammler: [
        t("ankylo", "3.000 Metallbarren herstellen", "Mit dem Ankylosaurus auf einem Berg abbauen und mit einem Argentavis heimtragen. Bei ihm wiegt Erz weniger."),
        t("oel", "300 Öl holen", "Ölfelsen gibt es vor allem im Schneegebiet im Nordwesten und im Meer. Daraus wird mit Haut im Schmelzofen Benzin."),
        t("perlen", "300 Silikatperlen sammeln", "Sie liegen am Meeresboden nahe dem Kartenrand, vor allem im kalten Wasser. Achte auf den Sauerstoff."),
        t("kristall", "500 Kristall und 500 Obsidian sammeln", "Auf den Berggipfeln und im Krater des Vulkans. Daraus macht der Baumeister Polymer und Elektronik."),
        t("holz", "20.000 Holz und 20.000 Stein einlagern", "Für das Zuchthaus und die großen Tore. Mit Doedicurus und einem Biber (Castoroides) geht es am schnellsten."),
      ],
      baumeister: [
        t("fabrikator", "Fabrikator bauen", "Ab Level 48: 35 Metallbarren, 20 Zementpaste, 50 Sparkpowder, 15 Kristall und 10 Öl. Er läuft mit Benzin."),
        t("polymer", "300 Polymer und 150 Elektronik herstellen", "Polymer aus Obsidian und Zementpaste, Elektronik aus Silikatperlen und Metall. Beides im Fabrikator."),
        t("strom", "Generator und Stromleitungen aufbauen", "Ab Level 49. Er braucht Benzin und Kabel mit Steckdosen. Stell ihn etwas abseits, er ist laut."),
        t("flak", "Fünf Flak-Rüstungen herstellen", "Ab Level 56 in der Schmiede. Kostet viel Metall, Haut und Faser, also sag dem Sammler rechtzeitig Bescheid."),
        t("landeplatz", "Landeplatz und großes Tor bauen", "Flieger brauchen eine große freie Fläche, ein Rex ein sehr großes Tor (Behemoth Gateway)."),
      ],
      zaehmer: [
        t("argentavis", "Zwei Argentavis zähmen", "Der große Adler in den Bergen ist euer bester Lastenflieger. Betäub ihn aus der Luft oder in einer kleinen Falle. Futter: rohes Fleisch. Sattel ab Level 62."),
        t("pteras", "Pteranodons für alle zähmen", "Jeder braucht einen. Ein höheres Level bringt mehr Ausdauer und Tempo."),
        t("kampf", "Drei starke Kampfdinos zähmen", "Gut sind Carnotaurus, Allosaurus oder Säbelzahnkatze ab Level 100. Bau vorher eine Falle aus Toren, dann können sie nicht zu dir."),
        t("gewehr", "Betäubungsgewehr vorbereiten", "Longneck Rifle ab Level 35, die Betäubungsgeschosse (Tranquilizer Dart) ab Level 62. Bis dahin reicht die Armbrust."),
        t("megatherium", "Zwei Megatherien zähmen", "Das Riesenfaultier lebt im Schnee und ist besonders stark gegen Spinnen, also genau richtig für die Brutmutter. Sattel ab Level 52."),
      ],
      zuechter: [
        t("gemuese", "Karotten, Kartoffeln, Mais und Zitronen anbauen", "In mittleren oder großen Beeten (groß ab Level 36). Samen findest du beim Beerensammeln. Du brauchst sie für alle guten Rezepte."),
        t("erstezucht", "Erste Zucht: ein Raptorbaby großziehen", "Weibchen und Männchen nebeneinander stellen und die Paarung einschalten. Das Ei muss warm liegen. Das Baby sofort mit E beanspruchen und füttern."),
        t("praegen", "Ein Baby prägen (Imprinting)", "Es will zwischendurch kuscheln, spazieren gehen oder bestimmtes Futter. Dadurch wird es stärker, vor allem wenn du es selbst reitest."),
        t("suppen", "10 Calien-Suppen und 10 Fria-Currys kochen", "Calien Soup hilft gegen Hitze, Fria Curry gegen Kälte. Ihr braucht beides für die nächsten Höhlen."),
        t("vorrat", "Zwei Tröge mit je 500 Fleisch und Beeren füllen", "Ab jetzt fressen viele Dinos mit. Prüf die Tröge immer, bevor du aufhörst zu spielen."),
      ],
      jaeger: [
        t("schrotflinte", "Schrotflinte mit 100 Schuss besorgen", "Pump-Action Shotgun ab Level 55 aus dem Fabrikator. Auf kurze Entfernung eure beste Waffe in Höhlen."),
        t("alpha", "Einen Alpha-Raptor aufspüren", "Flieg die Strände und Wälder ab. Melde den anderen die Koordinaten und greif nicht allein an."),
        t("haut", "3.000 Haut und 500 Keratin sammeln", "Große Tiere jagen, am besten vom Dino aus. Für Rüstungen, Sättel und Benzin."),
        t("hoehlen", "Die Eingänge der nächsten zwei Höhlen anfliegen", "Zentralhöhle bei 41,5 / 46,9 und Lavahöhle bei 70,6 / 86,1. Such dort sichere Landeplätze."),
        t("enterhaken", "Zehn Enterhaken besorgen", "Grappling Hook, wird mit der Armbrust verschossen. Rettet dir das Leben, wenn du in einer Höhle abstürzt."),
      ],
    },
  },
  {
    id: "m4",
    name: "Die Brutmutter",
    level: "Level 62 bis 75",
    goal: "Ihr holt die letzten zwei Artefakte und besiegt den ersten echten Boss.",
    finale: {
      title: "Boss: Brutmutter Lysrix (Gamma)",
      where: "An einem der drei Obelisken. Artefakte in das Terminal legen, „Gamma“ wählen und das Portal öffnen. Jeder muss mindestens Level 30 haben.",
      pack: ["Artefakte des Jägers, des Klugen (Clever) und des Massiven", "8 bis 10 Rexe oder Megatherien mit Sattel", "Stimulanzien gegen die Betäubung", "Calien-Suppe, die Arena ist warm", "Schrotflinten und Heiltränke"],
      steps: [
        "Stellt alle Dinos eng um den Obelisken. Es kommen höchstens 20 mit, Flieger nicht.",
        "Setzt euch vor dem Teleport auf die Dinos. Zu Fuß betäuben euch die kleinen Spinnen schnell.",
        "In der Arena alle Dinos auf „aggressiv“ stellen und gemeinsam auf die Brutmutter hetzen.",
        "Danach alles einsammeln: Trophäe, Element und die Baupläne. Die Trophäe braucht ihr für das Finale.",
      ],
    },
    all: [
      t("hoehlenset", "Höhlen-Ausrüstung in einer eigenen Kiste haben", "Flak-Rüstung, Schrotflinte, Armbrust, Enterhaken, 10 Heiltränke, Essen und Wasser. So bist du nach einem Tod schnell wieder bereit."),
      t("bossdino", "Deinen Boss-Dino reiten und kennenlernen", "Jeder reitet im Boss-Kampf einen eigenen Rex oder ein eigenes Megatherium. Geh vorher damit jagen, dabei steigt auch sein Level."),
      t("level", "Level 74 erreichen", "Boss-Dinos trainieren und Erfahrung sammeln geht wunderbar zusammen."),
    ],
    tasks: {
      sammler: [
        t("barren", "5.000 Metallbarren einlagern", "Rex-Sättel, Klimaanlagen und Munition fressen Metall. Lass alle Öfen durchlaufen."),
        t("sattel", "4.000 Haut und 2.000 Fasern für Rex-Sättel bereitlegen", "Ein Rex-Sattel braucht 380 Haut, 200 Fasern und 50 Metallbarren. Mit dieser Menge schafft ihr zehn."),
        t("schwarzpulver", "2.000 Schwarzpulver herstellen", "Gunpowder ab Level 15 im Mörser aus Sparkpowder und Holzkohle. Holzkohle bleibt im Schmelzofen übrig, wenn Holz brennt."),
        t("lava", "Beim Artefakt des Massiven die Lasten tragen", "Geh mit in die Lavahöhle und trag Ersatzwaffen, Wasser und Suppen. Bleib leicht genug zum Springen, ihr müsst über Lava."),
      ],
      baumeister: [
        t("zuchthaus", "Zuchthaus mit acht Klimaanlagen bauen", "Klimaanlage ab Level 61 (Air Conditioner). Rex-Eier brauchen 32 bis 34 Grad. Fünf bis zehn Geräte reichen meistens."),
        t("saettel", "Acht Rex-Sättel herstellen", "Ab Level 74 für 380 Haut, 200 Fasern und 50 Barren. Bis ihr so weit seid, tun es Megatherien (Sattel ab Level 52)."),
        t("kuehlschrank", "Kühlschrank aufstellen", "Ab Level 60. Darin halten Fleisch, Suppen und Heiltränke viel länger. Braucht Strom."),
        t("munition", "500 Schuss Munition für die Schrotflinten herstellen", "Jeder nimmt 100 Schuss mit in die Höhlen und zum Boss."),
      ],
      zaehmer: [
        t("rexpaar", "Ein Rex-Weibchen und ein Rex-Männchen zähmen", "Such ab Level 120, höchstens 150 gibt es bei euch. Lock ihn zwischen große Tore und schieß von außen. Futter: am besten rohes Primfleisch."),
        t("rexe", "Zwei weitere Rexe zähmen", "Mehr Tiere bedeuten bessere Werte für die Zucht. Notier dem Züchter, wer am meisten Leben und Nahkampfschaden hat."),
        t("hoehlendino", "Drei kleine Kampfdinos für Höhlen bereitstellen", "Rexe passen nicht hinein. Gut sind Säbelzahnkatzen, Schreckenswölfe oder ein Schreckensbär."),
        t("klug", "Artefakt des Klugen holen (mit dem Jäger)", "Zentralhöhle bei 41,5 / 46,9. Geh möglichst geradeaus, die Seitengänge führen zurück. Das Artefakt liegt auf einem Absatz über dem Wasser."),
      ],
      zuechter: [
        t("rexzucht", "Acht Rexe züchten", "Nimm das Paar mit dem meisten Leben und Schaden. Ein Ei braucht auf eurem Server etwa 10 Minuten und 32 bis 34 Grad."),
        t("babyfutter", "2.000 rohes Fleisch für die Babys bereithalten", "Ganz junge Babys fressen nur aus dem eigenen Inventar, also anfangs dabeibleiben. Später reicht der Trog."),
        t("stimulanzien", "50 Stimulanzien und 50 Heiltränke herstellen", "Stimulant ab Level 11 im Mörser aus Stimbeeren und Sparkpowder. Hilft gegen die Betäubung durch Spinnen."),
        t("suppe", "15 Calien-Suppen für Lavahöhle und Boss kochen", "Ohne Hitzeschutz verliert ihr in der Lavahöhle ständig Leben."),
      ],
      jaeger: [
        t("massiv", "Artefakt des Massiven holen (alle gehen mit)", "Lavahöhle bei 70,6 / 86,1. Es ist sehr heiß. Spring vorsichtig über die Lava, erst links, dann rechts halten."),
        t("training", "Alle Boss-Dinos auf Raubtierjagd trainieren", "Punkte in Leben und Nahkampfschaden stecken. Ziel sind mindestens 10.000 Leben pro Rex."),
        t("obelisk", "Einen sicheren Weg zum Obelisken festlegen", "Rexe können nicht fliegen. Such einen Weg ohne steile Hänge und räum ihn vorher frei."),
        t("primfleisch", "100 rohes Primfleisch liefern", "Von großen Tieren wie Sauropoden oder Rexen. Es verdirbt schnell, also direkt zum Zähmer bringen."),
      ],
    },
  },
  {
    id: "m5",
    name: "Der Megapithecus",
    level: "Level 75 bis 82",
    goal: "Drei neue Artefakte, eine Höhle unter Wasser und ein riesiger Affe im Schnee.",
    finale: {
      title: "Boss: Megapithecus (Gamma)",
      where: "Wieder an einem Obelisken. Jeder muss mindestens Level 45 haben.",
      pack: ["Artefakte des Rudels (Pack), des Verschlingers (Devourer) und des Rohlings (Brute)", "10 bis 15 Rexe mit gutem Sattel", "1 Yutyrannus", "Fellrüstung und Fria-Curry, die Arena ist kalt"],
      steps: [
        "Einer reitet den Yutyrannus. Sein Mutschrei macht alle eure Dinos stärker.",
        "Achtet auf den Abgrund neben der Brücke am Anfang. Wer hineinfällt, ist tot, auch Dinos.",
        "Lasst den Affen zu euch kommen und haltet die Rexe zusammen.",
        "Trophäe und Beute einsammeln, dann bringt euch das Portal zurück.",
      ],
    },
    all: [
      t("taucher", "Komplette Taucherausrüstung haben", "SCUBA ab Level 81: Flossen, Anzug, Flasche und Maske. Ohne sie ist die Unterwasserhöhle kaum zu schaffen."),
      t("kaelte", "Fellrüstung für die Boss-Arena bereitlegen", "Schützt vor der Kälte. Dazu zwei Fria-Currys pro Person."),
      t("level", "Level 82 erreichen", "Mit dem Rex auf Jagd oder über die Forschernotizen. Punkte jetzt vor allem in Leben."),
    ],
    tasks: {
      sammler: [
        t("polymer", "Material für 500 Polymer liefern", "1.000 Obsidian und 1.000 Zementpaste. Zementpaste gibt es fertig in Biberdämmen, das spart viel Arbeit."),
        t("oel", "1.000 Öl und 500 Silikatperlen holen", "Am besten am Meeresboden im Norden oder in den kleinen Unterwasserhöhlen. Nimm ein Wassertier mit."),
        t("industrieofen", "Material für den Industrieofen zusammentragen", "Er braucht sehr viel Metall, Zementpaste, Polymer und Öl. Frag den Baumeister nach der genauen Menge im Spiel."),
        t("pack", "Bei der oberen Südhöhle mitgehen", "Eingang bei 68,3 / 56,1. Nimm Fackeln, Essen und Seile mit. Die Höhle ist lang, aber nicht besonders schwer."),
      ],
      baumeister: [
        t("taucher", "Fünf Taucherausrüstungen herstellen", "SCUBA ab Level 81 aus dem Fabrikator. Fang mit den Flaschen und Anzügen an."),
        t("industrieofen", "Industrieofen bauen", "Ab Level 80 (Industrial Forge). Er schmilzt riesige Mengen auf einmal. Plan den Platz vorher ein."),
        t("saettel", "Bessere Rex-Sättel aus Bauplänen herstellen", "Baupläne findet ihr in Höhlenkisten und roten Versorgungskisten. Mehr Rüstung am Sattel ist im Boss-Kampf enorm viel wert."),
        t("wasserbasis", "Kleine Basis an der Westküste bauen", "In der Nähe von 53,7 / 10,4 mit Betten, Kiste und Platz für Wassertiere. Das ist euer Startpunkt für die Unterwasserhöhle."),
      ],
      zaehmer: [
        t("basilosaurus", "Zwei Basilosaurier zähmen", "Sie sind immun gegen Quallen und Zitteraale. Nicht betäuben: von hinten anschwimmen und mit E füttern, am besten Primfleisch."),
        t("yuty", "Einen Yutyrannus zähmen", "Der weiße Räuber im Schnee, meist mit Carnotaurus-Begleitern. Bau eine Falle. Sattel ab Level 80."),
        t("nachschub", "Zwei Rexe mit besseren Werten suchen", "Nur ab Level 140. Schon ein Tier mit viel mehr Leben verbessert die ganze Zucht."),
        t("brute", "Artefakt des Rohlings holen (mit dem Jäger)", "Höhle Lost Faith bei 53,7 / 10,4, großteils unter Wasser. Vorsicht vor Quallen und Zitteraalen gleich am Eingang."),
      ],
      zuechter: [
        t("rexarmee", "Die Rex-Armee auf 15 Tiere ausbauen", "Immer die besten Babys behalten. Am stärksten wird ein geprägtes Tier unter dem, der es geprägt hat."),
        t("curry", "20 Fria-Currys kochen", "Mejobeeren, Azulbeeren, Longrass, Karotten, Narkotika und Wasser. Gegen die Kälte in Höhle und Arena."),
        t("lazarus", "10 Lazarus-Eintöpfe kochen", "Lazarus Chowder senkt den Sauerstoffverbrauch unter Wasser stark. Gut als Reserve für die Taucher."),
        t("grossfutter", "Futter für 15 Rexe sicherstellen", "Rechne mit mehreren Tausend rohem Fleisch. Der Jäger geht mit einem Rex auf Tour und füllt die Tröge."),
      ],
      jaeger: [
        t("pack", "Artefakt des Rudels holen (alle gehen mit)", "Obere Südhöhle bei 68,3 / 56,1. Am Ende müsst ihr tauchen. Warme Kleidung und Enterhaken mitnehmen."),
        t("devourer", "Artefakt des Verschlingers holen", "Nordosthöhle bei 14,7 / 85,4 auf der Raubtierinsel. Es geht einen tiefen Schacht hinunter, mit Fallschirm und Enterhaken."),
        t("gewehre", "Fünf Sturmgewehre mit je 200 Schuss besorgen", "Assault Rifle ab Level 58. Zusammen mit dem Baumeister. Besser aus Bauplänen, falls ihr welche habt."),
        t("abwehr", "Alle Boss-Dinos auf mindestens 15.000 Leben bringen", "Jagt zusammen mit den Rexen. Das ist ein Richtwert, mehr ist immer besser."),
      ],
    },
  },
  {
    id: "m6",
    name: "Der Drache",
    level: "Level 82 bis 95",
    goal: "Die vier schwersten Artefakte der Insel und danach der Drache.",
    finale: {
      title: "Boss: Der Drache (Gamma)",
      where: "Am Obelisken. Jeder muss mindestens Level 55 haben.",
      pack: ["Artefakte des Himmelsfürsten (Skylord), Immunen, Starken (Strong) und Schlauen (Cunning)", "10 Therizinosaurier und einige Rexe", "1 Yutyrannus", "süße Gemüsekuchen für die Therizinosaurier", "Flak-Rüstung, Calien-Suppe und viele Heiltränke"],
      steps: [
        "Sein Feuer nimmt jedem Dino einen festen Anteil des Lebens. Mehr Leben allein hilft also nicht.",
        "Schickt nach jeder Landung zuerst nur einen Dino hin. Er fängt den Feuerstoß ab, dann greifen alle an.",
        "Wer gut schießt, trifft den Drachen, wenn er fliegt. Die kleinen Dimorphodons greifen euch direkt an.",
        "Gebt den Therizinosauriern Gemüsekuchen ins Inventar, damit sie sich heilen.",
      ],
    },
    all: [
      t("reserve", "Komplette zweite Ausrüstung bereitlegen", "Diese Höhlen verzeihen wenig. Rechnet damit, zu sterben, und nehmt nichts Unersetzliches mit."),
      t("wetter", "Je fünf Calien-Suppen und Fria-Currys dabeihaben", "Die Schneehöhle ist eiskalt, die Drachenarena heiß."),
      t("level", "Level 90 erreichen", "Für die Unterwasserhöhle Lost Hope wird sogar Level 100 empfohlen. Geht dort also zuletzt hin."),
    ],
    tasks: {
      sammler: [
        t("gasmaske", "Material für fünf Gasmasken holen", "Pro Maske 20 Polymer, 10 Kristall, 3 schwarze Perlen, 3 Baumsaft, 3 Öl und 2 Absorbent Substrate."),
        t("perlen", "50 schwarze Perlen sammeln", "Von Ammoniten, Eurypteriden oder Tusoteuthis in der Tiefsee. Ein Otter findet auch welche."),
        t("holz", "100.000 Holz einlagern", "Der große Rekord für den Sammler. Mit einem Biber oder Therizinosaurus geht es schnell. Ihr braucht es für Sättel und die letzten Ausbauten."),
        t("metall", "10.000 Metallbarren im Industrieofen schmelzen", "Für Munition, Sättel und Ersatzrüstungen. Flieg dafür mit Ankylosaurus und Argentavis auf den Vulkan."),
      ],
      baumeister: [
        t("labor", "Chemietisch bauen", "Ab Level 82 (Chemistry Bench). Du brauchst ihn als Voraussetzung für die Gasmaske."),
        t("gasmaske", "Fünf Gasmasken herstellen", "Ab Level 85 im Fabrikator. In der Sumpfhöhle ist giftiges Gas, die Maske nutzt sich dabei ab."),
        t("therisattel", "Zehn Therizinosaurus-Sättel herstellen", "Ab Level 69: 285 Haut, 160 Fasern, 120 Holz und 55 Metallbarren pro Stück."),
        t("fell", "Fünf besonders gute Fellrüstungen herstellen", "Am besten aus einem Bauplan. In der Schneehöhle erfriert ihr sonst schneller, als ihr essen könnt."),
      ],
      zaehmer: [
        t("theris", "Ein Therizinosaurus-Paar zähmen", "Sehr gefährlich, also nur mit Falle. Er frisst Pflanzen, am besten Gemüse. Such ab Level 130."),
        t("skylord", "Artefakt des Himmelsfürsten holen (mit dem Jäger)", "Nordwesthöhle bei 19,2 / 19,0. Eng und kalt, ohne Reittiere. Enterhaken mitnehmen und nicht in die Stacheln fallen."),
        t("daeodon", "Einen Daeodon zähmen", "Das Schwein heilt eure Dinos im Kampf, frisst dabei aber sehr viel. Sein Inventar muss voller Fleisch sein."),
        t("wasser", "Vier Basilosaurier für die Tiefsee bereitstellen", "Für die Höhle Lost Hope. Dort warten Mosasaurier und Tusoteuthis, geht also als Rudel."),
      ],
      zuechter: [
        t("therizucht", "Zehn Therizinosaurier züchten", "Die Eier brauchen 26 bis 32 Grad. Werte wie immer: viel Leben und viel Nahkampfschaden."),
        t("kuchen", "100 süße Gemüsekuchen kochen", "Sweet Vegetable Cake: Heilt Pflanzenfresser im Kampf. Du brauchst unter anderem Bienenhonig und Baumsaft. Das genaue Rezept steht im Spickzettel."),
        t("gegengift", "20 Lesser Antidote herstellen", "Ab Level 18. Heilt Krankheiten wie das Sumpffieber und Mega-Tollwut aus den Höhlen."),
        t("medizin", "100 Heiltränke auf Vorrat kochen", "Jeder nimmt 20 mit. Der Rest bleibt im Kühlschrank für den nächsten Versuch."),
      ],
      jaeger: [
        t("immun", "Artefakt des Immunen holen (alle gehen mit)", "Sumpfhöhle bei 62,7 / 37,3. Giftgas und Gegner bis Level 240, dazu viel Wasser. Nur mit Gasmaske."),
        t("strong", "Artefakt des Starken holen (alle gehen mit)", "Schneehöhle bei 29,1 / 31,8. Sie gilt als schwerste Höhle. Beste Fellrüstung an, dicht zusammenbleiben."),
        t("cunning", "Artefakt des Schlauen holen (alle gehen mit)", "Höhle Lost Hope bei 45,9 / 88,9, komplett unter Wasser. Mit Basilosauriern und Taucherausrüstung."),
        t("waffen", "Gute Schusswaffen für alle besorgen", "Aus Bauplänen, möglichst „Mastercraft“ oder „Ascendant“. Einfache Waffen kratzen den Drachen kaum."),
      ],
    },
  },
  {
    id: "m7",
    name: "Das Finale",
    level: "ab Level 95",
    goal: "Ihr öffnet die Tek-Höhle im Vulkan und besiegt den Overseer. Damit habt ihr das Spiel durch.",
    finale: {
      title: "Endboss: Der Overseer",
      where: "Tek-Höhle oben im Vulkan bei etwa 42,8 / 39,2. Ihr braucht die drei Gamma-Trophäen und jeder mindestens Level 60.",
      pack: ["Trophäen von Brutmutter, Megapithecus und Drache", "20 eurer besten Rexe und Therizinosaurier", "Ghillie-Anzug und Fellrüstung", "Calien-Suppen, Fria-Currys und Heiltränke", "Enterhaken und viel Munition"],
      steps: [
        "Der Eingang bleibt nur 5 Minuten offen. Alle Dinos müssen vorher in einer Reihe davorstehen.",
        "Danach habt ihr knapp eine Stunde für die Höhle. Führt die Dinos langsam über die Brücken, daneben ist Lava.",
        "Vor dem letzten Tor wartet ein Giganotosaurus. Greift ihn mit allen Rexen gleichzeitig an.",
        "Hinter dem Teleporter ist es eiskalt: sofort Fellrüstung an.",
        "Der Overseer verwandelt sich in die drei Bosse, die ihr schon kennt. Greift an, sobald sein Schild weg ist.",
        "Legt nach dem Sieg wertvolle Sachen in einen Dino. Beim Aufstieg geht oft Ausrüstung verloren.",
      ],
    },
    all: [
      t("anzug", "Ghillie-Anzug und Fellrüstung einpacken", "Ghillie ab Level 33. In der Höhle sind es etwa 60 Grad, beim Endboss etwa minus 28."),
      t("dino", "Deinen eigenen geprägten Boss-Dino reiten", "Geprägte Dinos sind mit ihrem Besitzer deutlich stärker. Nimm den, den du am besten kennst."),
      t("level", "Level 95 erreichen", "Jeder Punkt in Leben hilft jetzt. Für Gamma reicht zwar Level 60, die Höhle ist damit aber sehr hart."),
    ],
    tasks: {
      sammler: [
        t("munition", "Material für 5.000 Schuss Munition liefern", "Metall, Schwarzpulver und Polymer. Stimm dich mit dem Baumeister ab, welche Waffen ihr benutzt."),
        t("element", "Das Element aus allen Boss-Kämpfen einsammeln", "Zusammen in eine Kiste legen. Damit kann der Baumeister Tek-Ausrüstung herstellen, die ihr freigeschaltet habt."),
        t("vorrat", "Eine Notfallkiste am Vulkan füllen", "Ersatzrüstung, Waffen, Essen und Schlafsäcke für den Fall, dass der erste Versuch schiefgeht."),
      ],
      baumeister: [
        t("vulkanbasis", "Basis neben dem Vulkaneingang bauen", "Mit Betten, Trog und Kisten. Rexe müssen hier warten können, ohne in die Lava zu laufen."),
        t("saettel", "20 gute Sättel fertigstellen", "Jeder Dino in der Höhle braucht den besten Sattel, den ihr habt. Repariert auch die alten."),
        t("tek", "Tek-Ausrüstung prüfen", "Schaut nach, welche Tek-Pläne ihr durch die Bosse gelernt habt. Eine aufgeladene Tek-Rüstung schützt vor Hitze und Kälte."),
      ],
      zaehmer: [
        t("weg", "Alle Dinos sicher zum Vulkan bringen", "Große Dinos laufen zu Fuß. Fliegt den Weg vorher ab und räumt ihn frei."),
        t("test", "Prüfen, dass jeder Dino durch den Eingang passt", "Giganotosaurier und Spinosaurier dürfen nicht hinein. Rexe, Therizinosaurier und Yutyrannus sind erlaubt."),
        t("reserve", "Fünf Ersatz-Dinos trainieren", "In der Höhle sterben fast sicher welche. Sie müssen nicht perfekt sein."),
      ],
      zuechter: [
        t("armee", "20 starke Boss-Dinos fertig züchten", "Mischung aus Rexen und Therizinosauriern, dazu ein Yutyrannus. Mehr als 20 kommen nicht mit zum Endboss."),
        t("kuchen", "100 Gemüsekuchen und 200 Fleisch pro Dino einpacken", "Kuchen für die Therizinosaurier, Fleisch für die Rexe. Legt alles vorher direkt in die Dinos."),
        t("kueche", "30 Calien-Suppen und 30 Fria-Currys kochen", "Erst Hitze, dann Kälte. Jeder nimmt von beidem sechs mit."),
      ],
      jaeger: [
        t("ueben", "Die Bosse einmal wiederholen", "Übung für das Finale und noch einmal Element und Baupläne. Die drei Trophäen werden beim Öffnen der Höhle nicht verbraucht."),
        t("plan", "Die Aufstellung für die Höhle festlegen", "Wer führt, wer zieht die Dinos nach, wer hält den Rücken frei? Immer nur wenige Dinos gleichzeitig über eine Brücke."),
        t("krater", "Den Krater freiräumen", "Kurz vor dem Start alle Raubtiere rund um den Eingang erledigen."),
      ],
    },
  },
];

// ---------- Fortschritt ----------

// Alle Aufgaben einer Rolle in einem Meilenstein, mit dem Schlüssel zum Abhaken
export function roleTasks(milestone, roleId) {
  return [
    ...milestone.tasks[roleId].map((task) => ({ ...task, key: `${milestone.id}.${roleId}.${task.id}` })),
    ...milestone.all.map((task) => ({ ...task, key: `${milestone.id}.alle.${task.id}@${roleId}`, shared: true })),
  ];
}

const index = new Map();
for (const milestone of MILESTONES) {
  for (const role of ROLES) {
    for (const task of roleTasks(milestone, role.id)) index.set(task.key, { milestone, role });
  }
}

// Zu welchem Meilenstein und welcher Rolle ein Schlüssel gehört, undefined = unbekannt
export const lookup = (key) => index.get(key);

export function openCount(milestone, checks) {
  return ROLES.flatMap((r) => roleTasks(milestone, r.id)).filter((task) => !checks[task.key]).length;
}

// Index des ersten noch nicht geschafften Meilensteins (= Anzahl der geschafften)
export function currentIndex(done) {
  const i = MILESTONES.findIndex((m) => !done[m.id]);
  return i < 0 ? MILESTONES.length : i;
}
