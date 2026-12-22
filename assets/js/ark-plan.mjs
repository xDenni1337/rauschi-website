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
    topic: "sammeln",
    name: "Sammler",
    motto: "Ohne dich gibt es kein Material.",
    text: "Du holst Holz, Stein, Metall und später Öl, Kristall und Perlen. Du bist viel unterwegs und weißt, wo was liegt.",
    stats: "Gewicht, danach etwas Ausdauer und Leben",
  },
  {
    id: "baumeister",
    topic: "bauen",
    name: "Baumeister",
    motto: "Aus Material machst du eine Festung.",
    text: "Du baust die Basis, alle Werkbänke und die Ausrüstung für die Gruppe. Du sagst dem Sammler, was fehlt.",
    stats: "Gewicht, danach Handwerk (Crafting) und Leben",
  },
  {
    id: "zaehmer",
    topic: "zaehmen",
    name: "Zähmer",
    motto: "Du bringst die Dinos nach Hause.",
    text: "Du betäubst und zähmst alles, was ihr braucht: Reittiere, Arbeitstiere, Flieger und am Ende die Boss-Dinos.",
    stats: "Ausdauer und Leben, danach Gewicht",
  },
  {
    id: "zuechter",
    topic: "zuechten",
    name: "Züchter",
    motto: "Aus zwei guten Dinos machst du zehn sehr gute.",
    text: "Du kümmerst dich um Garten, Essen und Medizin und ziehst später die Armee für die Bosse groß.",
    stats: "Leben und Gewicht, danach Essen",
  },
  {
    id: "jaeger",
    topic: "kaempfen",
    name: "Jäger",
    motto: "Du gehst vor, wenn es gefährlich wird.",
    text: "Du besorgst Fleisch, Fell und Chitin, erkundest die Höhlen und führst die Gruppe in die Kämpfe.",
    stats: "Leben und Nahkampfschaden, danach Ausdauer",
  },
];

// topic: worum es geht, wenn es nicht das Thema der Rolle ist (für die Helfersuche)
const t = (id, title, how, topic) => ({ id, title, how, topic });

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
      t("stamm", "Dem gemeinsamen Stamm beitreten", "Der Baumeister gründet den Stamm mit der Taste L. Danach schaut er dich an, hält E gedrückt und lädt dich ein. Erst dann gehören Basis und Dinos euch allen.", "bauen"),
      t("werkzeug", "Steinspitzhacke und Steinbeil herstellen", "Schlag mit der Faust auf Bäume und sammle Steine vom Boden. Die Spitzhacke kannst du sofort bauen, das Beil ab Level 2.", "sammeln"),
      t("level", "Level 20 erreichen", "Fast alles gibt Erfahrung: sammeln, bauen, jagen. Gib die Engramm-Punkte vor allem für deine Rolle aus, denn einer allein kann nicht alles lernen.", "kaempfen"),
    ],
    // Schwerpunkt der Rolle und die Engramme, die sie jetzt lernen sollte
    focus: {
      sammler: { text: "Erst Faser und Holz, dann Stein, zuletzt Metall suchen. Alles geht zum Baumeister, Beeren zum Züchter.", learn: "Steinbeil, Vorratskiste, Kleidung, Speer" },
      baumeister: { text: "Stamm gründen, Bauplatz festlegen, Betten aufstellen. Erst danach wird die Hütte schön.", learn: "Stroh- und Holzbau, Betten, Kisten, Mörser" },
      zaehmer: { text: "Übe am Dodo, dann Parasaurus, dann Triceratops. Den Raptor macht ihr alle zusammen.", learn: "Holzkeule, Bola, Bogen, Sättel für Parasaurus und Triceratops" },
      zuechter: { text: "Essen und Wasser zuerst, dann Narkotika. Ohne deine Narkotika kann der Zähmer später nichts betäuben.", learn: "Lagerfeuer, Wasserschlauch, Narkotika, kleines Beet, Kochtopf" },
      jaeger: { text: "Waffen für alle, dann Haut für Rüstung und Betten. Danach erkundest du die Gegend.", learn: "Speer, Bogen, Steinpfeile, Hautrüstung" },
    },
    tasks: {
      sammler: [
        t("holz", "1.000 Holz und 800 Stroh in die Basis bringen", "Das Beil bringt mehr Holz, die Spitzhacke mehr Stroh (Thatch). Leg alles in die Kisten beim Baumeister."),
        t("stein", "600 Stein und 200 Feuerstein abbauen", "Mit dem Beil auf Felsen gibt mehr Stein, mit der Spitzhacke mehr Feuerstein (Flint)."),
        t("faser", "600 Fasern sammeln", "Büsche mit E leer pflücken. Faser braucht ihr für Kleidung, Bolas und Schlafsäcke. Die Beeren gibst du dem Züchter."),
        t("fleisch", "20 Dodos oder andere kleine Tiere jagen", "Speer ab Level 2. Du bekommst rohes Fleisch und Haut (Hide). Immer am Lagerfeuer braten, roh kostet es Leben.", "kaempfen"),
        t("metallort", "Die nächste Metallstelle finden", "Metallfelsen sind glatter und haben goldbraune Flecken. Merk dir die Koordinaten von der Karte (Taste M) und schreib sie unter Extra-Aufgaben für alle auf."),
        t("transport", "Den kürzesten Weg zu Holz, Stein und Wasser festlegen", "Lauf ihn einmal ab und räum Büsche weg. Du gehst ihn noch hundertmal, und je Ausflug kannst du nur wenig tragen."),
        t("vorrat", "Eine Kiste mit Ersatzwerkzeug füllen", "Fünf Steinspitzhacken und fünf Steinbeile. Werkzeug geht ständig kaputt, und nach einem Tod braucht jeder schnell neues."),
      ],
      baumeister: [
        t("stamm", "Den Stamm gründen und alle vier einladen", "Taste L öffnet das Stammesmenü. Zum Einladen den Mitspieler anschauen und E gedrückt halten.", "bauen"),
        t("platz", "Einen Bauplatz festlegen", "Gut ist ein flacher Platz am Wasser im Süden. Startet am besten alle in „South Zone 3“: wenige Raubtiere, viel Metall in der Nähe."),
        t("huette", "Erste Hütte mit Tür und Dach bauen", "Stroh geht ab Level 4, Holz ab Level 11. Bau möglichst gleich mit Holz, Stroh hält fast nichts aus."),
        t("betten", "Fünf Schlafplätze aufstellen", "Schlafsack ab Level 4 (nur einmal benutzbar), einfaches Bett ab Level 7. Damit startet ihr nach dem Tod wieder zu Hause."),
        t("kisten", "Vorratskisten aufstellen und beschriften", "Kiste ab Level 4, große Kiste ab Level 16. Sinnvoll: Holz und Stein, Metall, Essen, Haut und Faser, Waffen."),
        t("moerser", "Mörser und Stößel bauen", "Ab Level 6 (Mortar and Pestle). Hier entstehen Narkotika, Sparkpowder und Zementpaste."),
        t("feuerstelle", "Eine Kochstelle vor der Hütte einrichten", "Zwei Lagerfeuer und eine Kiste für Essen direkt daneben. Der Züchter übernimmt sie danach."),
        t("zaun", "Einen Zaun um die Basis ziehen", "Ein Holzzaun mit Tor hält Dilophosaurier und Raptoren auf. Wände auf Fundamenten gehen auch."),
      ],
      zaehmer: [
        t("bola", "10 Bolas herstellen", "Ab Level 9. Eine Bola fesselt kleine Dinos wie Raptoren für kurze Zeit. Zielen, gedrückt halten und loslassen.", "bauen"),
        t("keule", "Holzkeule und Bogen herstellen", "Holzkeule ab Level 8, Bogen ab Level 10. Die Keule betäubt am besten mit Schlägen auf den Kopf.", "bauen"),
        t("parasaurus", "Einen Parasaurus zähmen", "Mit der Keule betäuben und Beeren hineinlegen, am besten Mejobeeren. Sattel ab Level 9. Er ist euer erstes Lasttier."),
        t("triceratops", "Einen Triceratops zähmen", "Er wehrt sich, also von einem Felsen aus betäuben. Sattel ab Level 16. Er sammelt riesige Mengen Beeren."),
        t("befehle", "Die Pfiffe für Dinos ausprobieren", "J: alle folgen. U: alle bleiben stehen. T: einer folgt. Y: einer bleibt. Stell neue Dinos in der Basis auf „passiv“."),
        t("dodo", "Einen Dodo zum Üben zähmen", "Ein bis zwei Schläge mit der Faust oder Keule, Beeren hinein, fertig. So lernst du das Zähmen ohne Gefahr."),
        t("gehege", "Einen Sammelplatz für Dinos festlegen", "Nah am Futter und weg von den Türen. Dort bleiben alle Dinos stehen, die gerade niemand braucht.", "bauen"),
      ],
      zuechter: [
        t("beeren", "300 Mejobeeren und 200 Narkobeeren sammeln", "Büsche mit E pflücken. Narkobeeren sind schwarz und machen müde, also nicht selbst essen. Mejobeeren sind das beste einfache Futter für Pflanzenfresser.", "sammeln"),
        t("feuer", "Zwei Lagerfeuer betreiben und 50 Fleisch braten", "Lagerfeuer ab Level 2. Holz oder Stroh als Brennstoff hineinlegen, anzünden und rechtzeitig herausnehmen."),
        t("narkotika", "30 Narkotika herstellen", "Im Mörser aus 5 Narkobeeren und 1 verdorbenem Fleisch. Fleisch verdirbt von selbst. Teil große Stapel auf, dann geht es schneller."),
        t("wasser", "Fünf Wasserschläuche verteilen", "Wasserschlauch (Waterskin) ab Level 3. Zum Füllen ins Wasser stellen und in der Schnellleiste benutzen.", "bauen"),
        t("beet", "Zwei kleine Beete anlegen", "Ab Level 10 (Small Crop Plot). Sie brauchen Samen, Wasser und Dünger. Als Dünger reicht am Anfang Dinokot.", "bauen"),
        t("samen", "20 Samen zurücklegen", "Beim Beerenpflücken fallen Samen ab. Heb vor allem Narkobeeren und alle Gemüsesamen auf.", "sammeln"),
        t("notfall", "Für jeden ein Startpaket packen", "Je 10 gebratenes Fleisch, 1 Wasserschlauch und 20 Beeren in eine Kiste neben den Betten."),
      ],
      jaeger: [
        t("speere", "Für jeden zwei Speere herstellen", "Ab Level 2. Speere können beim Zustechen kaputtgehen, also immer einen zweiten dabeihaben.", "bauen"),
        t("haut", "500 Haut sammeln", "Von allen erlegten Tieren. Das Beil bringt mehr Haut, die Spitzhacke mehr Fleisch."),
        t("umgebung", "Die Umgebung der Basis erkunden", "Lauf einmal rundherum und merk dir Raubtiere, Wasser und Höhlen. Halt dich von Sumpf und Schnee noch fern."),
        t("kisten", "Drei Versorgungskisten öffnen", "Das sind die bunten Lichtsäulen am Himmel. Weiß geht ab Level 3, grün ab 15, blau ab 25, violett ab 35, gelb ab 45, rot ab 60."),
        t("ruestung", "Für alle Hautrüstung vorbereiten", "Ab Level 15 (Hide). Leg genug Haut und Faser bereit oder stell sie gleich fünfmal her.", "bauen"),
        t("bogen", "Bogen und 50 Steinpfeile herstellen", "Beides ab Level 10. Mit Abstand jagen ist am Anfang viel sicherer als mit dem Speer.", "bauen"),
        t("dilo", "Fünf Dilophosaurier erlegen", "Sie spucken Gift, das dir kurz die Sicht nimmt. Seitlich ausweichen und dann zustechen."),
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
      t("metallwerkzeug", "Eigene Metallspitzhacke und eigenes Metallbeil haben", "Ab Level 20 aus der Schmiede. Sie bringen viel mehr Material als Steinwerkzeug.", "bauen"),
      t("waffe", "Armbrust und 50 Pfeile dabeihaben", "Armbrust ab Level 25. Sie funktioniert auch unter Wasser und reicht lange aus.", "bauen"),
      t("level", "Level 38 erreichen", "Lies unterwegs die Notizen der Forscher (leuchtende Kisten in Ruinen und Höhlen). Sie geben viel Erfahrung und für kurze Zeit einen Bonus.", "kaempfen"),
    ],
    // Schwerpunkt der Rolle und die Engramme, die sie jetzt lernen sollte
    focus: {
      sammler: { text: "Metall ist jetzt alles. Stell dich gut mit dem Zähmer, sein Ankylosaurus verdoppelt dein Tempo.", learn: "Metallwerkzeug, Schmelzofen, Sparkpowder" },
      baumeister: { text: "Ofen, Schmiede, Stein. Bau die Werkbänke, bevor du die Basis umbaust.", learn: "Schmelzofen, Schmiede, Steinbau, Zementpaste, große Kiste" },
      zaehmer: { text: "Erst Betäubungspfeile, dann Ankylosaurus für den Sammler, dann der Pteranodon.", learn: "Betäubungspfeile, Armbrust, Sättel für Raptor, Doedicurus, Ankylosaurus und Pteranodon" },
      zuechter: { text: "Futtertrog und Wasserleitung nehmen dir viel Handarbeit ab. Danach Heiltränke für die Höhle.", learn: "Futtertrog, Pökelbox, Bewässerung, mittleres Beet" },
      jaeger: { text: "Chitin für den Zement, dann warme Kleidung. Am Ende führst du alle durch die erste Höhle.", learn: "Armbrust, Fellrüstung, Fallschirm, Pike" },
    },
    tasks: {
      sammler: [
        t("erz", "800 Metallerz abbauen", "Mit der Spitzhacke auf Metallfelsen. Erz ist schwer, also nimm ein Lasttier mit."),
        t("barren", "300 Metallbarren schmelzen", "2 Erz ergeben 1 Barren im Schmelzofen (Refining Forge). Holz geht als Brennstoff. Lass immer etwas laufen."),
        t("steinlager", "5.000 Stein und 2.000 Holz einlagern", "Damit baut der Baumeister die Holzbasis auf Stein um. Hol dir dafür ein Lasttier vom Zähmer."),
        t("kristall", "100 Kristall und 100 Obsidian holen", "Beides liegt weit oben auf den Bergen, Obsidian ist schwarz. Nimm warme Kleidung und den Jäger mit.", "sammeln"),
        t("oel", "50 Öl besorgen", "Am Anfang am einfachsten von Trilobiten am Strand, die manchmal auch Perlen geben. Viel Öl gibt es später im Schneegebiet im Nordwesten.", "kaempfen"),
        t("feuerstein", "500 Feuerstein und 300 Sparkpowder bereitlegen", "Sparkpowder entsteht im Mörser aus Feuerstein und Stein. Der Züchter braucht es für die Pökelbox, der Baumeister später für den Fabrikator."),
        t("route", "Eine feste Metallroute mit drei Stellen planen", "Metallfelsen wachsen nach. Wenn du drei Stellen abwechselst, ist immer eine voll."),
      ],
      baumeister: [
        t("ofen", "Zwei Schmelzöfen bauen", "Ab Level 20 (Refining Forge). Für die Schmiede brauchst du zuerst ein paar Barren aus dem Ofen."),
        t("schmiede", "Schmiede bauen", "Ab Level 20 (Smithy). Hier entstehen Metallwerkzeuge, Armbrüste, Sättel und Rüstungen."),
        t("steinbasis", "Die Basis auf Stein umbauen", "Stein ab Level 24. Viele Raubtiere machen Holz kaputt, Stein aber nicht. Fang mit Wänden und Türen an."),
        t("gehege", "Ein Dinogehege mit Tor bauen", "Holztor ab Level 18. Lass genug Platz, es kommen noch deutlich größere Tiere."),
        t("zement", "200 Zementpaste herstellen", "Ab Level 13 im Mörser aus Stein und Chitin oder Keratin. Chitin bringt der Jäger."),
        t("lager", "Ein großes Lager mit sechs großen Kisten bauen", "Große Kiste ab Level 16. Sortier alles neu, bevor es zu viel wird."),
        t("saettel", "Sättel für Raptor, Ankylosaurus und Pteranodon herstellen", "Raptor ab Level 18, Ankylosaurus ab 36, Pteranodon ab 38. Der Pteranodon-Sattel braucht 230 Haut, 125 Fasern und 75 Chitin."),
      ],
      zaehmer: [
        t("betaeubungspfeile", "100 Betäubungspfeile herstellen", "Ab Level 21 (Tranq Arrow) aus Steinpfeilen und Narkotika vom Züchter. Sie passen in Bogen und Armbrust.", "bauen"),
        t("raptoren", "Zwei weitere Raptoren zähmen und satteln", "Sattel ab Level 18. Sie sind schnell und gut für die erste Höhle. Futter: rohes Fleisch."),
        t("ankylosaurus", "Einen Ankylosaurus zähmen", "Das wichtigste Arbeitstier: Er baut Metall viel schneller ab. Er ist langsam, also Abstand halten und schießen. Futter: Beeren. Sattel ab Level 36."),
        t("pteranodon", "Einen Pteranodon zähmen", "Euer erstes Flugtier. Mit der Bola fesseln, dann betäuben. Futter: rohes Fleisch. Sattel ab Level 38."),
        t("doedicurus", "Einen Doedicurus zähmen", "Er baut Stein in riesigen Mengen ab. Futter: Beeren. Sattel ab Level 34. Danach bekommt ihn der Sammler."),
        t("falle", "Eine einfache Falle aus Toren bauen", "Drei bis vier Dinotore (Gateway) hintereinander, Rampe davor. Der Dino läuft dir nach, du rennst durch, er bleibt stecken.", "bauen"),
        t("traeger", "Ein starkes Lasttier für den Sammler abstellen", "Triceratops oder Parasaurus mit vielen Punkten in Gewicht. Gib ihm einen Namen, damit ihn alle erkennen."),
      ],
      zuechter: [
        t("trog", "Futtertrog aufstellen und füllen", "Ab Level 18 (Feeding Trough). Alle Dinos in der Nähe fressen selbst daraus. Je ein Trog für Fleisch und für Beeren.", "bauen"),
        t("pokelbox", "Pökelbox bauen", "Ab Level 18 (Preserving Bin). Essen hält darin länger. Als Brennstoff dient Sparkpowder.", "bauen"),
        t("bewaesserung", "Wasserleitung zu den Beeten legen", "Ab Level 17: Ansaugrohr ins Wasser, gerade Rohre bis zur Basis und am Ende ein Wasserhahn. Dann sind Beete und Trinkwasser versorgt.", "bauen"),
        t("garten", "Vier mittlere Beete bepflanzen", "Ab Level 26 (Medium Crop Plot). Pflanz Narkobeeren und Mejobeeren, später Gemüse."),
        t("medizin", "20 Heiltränke kochen", "Medical Brew im Kochtopf: 20 Tintobeeren, 2 Narkotika und Wasser. Heilt dich mitten im Kampf."),
        t("narkotika", "150 Narkotika auf Vorrat herstellen", "Der Zähmer braucht sie für Pfeile und damit große Dinos nicht vorzeitig aufwachen."),
        t("eier", "10 Eier sammeln", "Weibliche Dinos legen in der Basis ab und zu Eier. Später brauchst du sie für gutes Zähmfutter (Kibble)."),
        t("jerky", "20 Trockenfleisch herstellen", "Gebratenes Fleisch und Öl in die Pökelbox legen und warten. Trockenfleisch hält sehr lange und kommt mit in die Höhle."),
      ],
      jaeger: [
        t("chitin", "300 Chitin sammeln", "Von Skorpionen, Spinnen, Ameisen und Trilobiten. Das Beil bringt am meisten. Gib es dem Baumeister für Zement."),
        t("fell", "Warme Kleidung für alle besorgen", "Fellrüstung ab Level 23. Fell (Pelt) gibt es von Säugetieren wie Wölfen, Riesenhirschen und Mammuts im kalten Norden."),
        t("hoehle", "Die untere Südhöhle auskundschaften", "Eingang bei 80,3 / 53,5. Nur bis zum Eingang gehen, Gefahren merken und einen sicheren Treffpunkt suchen."),
        t("waffen", "Fünf Armbrüste und 250 Pfeile vorbereiten", "Zusammen mit dem Baumeister. Armbrust ab Level 25, Steinpfeile ab Level 10.", "bauen"),
        t("raubtiere", "Zehn Raubtiere erlegen", "Am besten vom Raptor aus. Das gibt viel Erfahrung und Fleisch für die Tröge."),
        t("notizen", "Drei Forschernotizen finden", "Sie geben viel Erfahrung. Flieg oder reite Ruinen und Höhleneingänge ab und nimm die anderen gleich mit."),
        t("training", "Beide Kampf-Raptoren auf Jagd trainieren", "Mit jedem Level Punkte in Leben und Nahkampfschaden. So überleben sie die erste Höhle.", "zaehmen"),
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
      t("flak", "Komplette Flak-Rüstung tragen", "Ab Level 56. Sie ist die beste normale Rüstung, hält aber weder warm noch kühl.", "bauen"),
      t("flieger", "Einen eigenen Flieger haben", "Ein Pteranodon reicht. Damit kommst du schnell und sicher über die Insel. Lande, bevor die Ausdauer leer ist.", "zaehmen"),
      t("level", "Level 62 erreichen", "Mit einem starken Dino zu jagen bringt jetzt am meisten.", "kaempfen"),
    ],
    // Schwerpunkt der Rolle und die Engramme, die sie jetzt lernen sollte
    focus: {
      sammler: { text: "Öl, Kristall und Perlen sind neu und liegen weit weg. Geh nie ohne Flieger und Begleitung los.", learn: "Enterhaken, bessere Rüstung, sonst Punkte sparen" },
      baumeister: { text: "Fabrikator zuerst, dann Strom, dann Rüstungen. Sag dem Sammler jeden Tag, was fehlt.", learn: "Fabrikator, Polymer, Elektronik, Generator, Flak-Rüstung" },
      zaehmer: { text: "Flieger für alle, dann Argentavis für Lasten. Megatherien sind schon für die Brutmutter.", learn: "Longneck-Gewehr, Sättel für Argentavis und Megatherium" },
      zuechter: { text: "Üb die Zucht mit einem Raptor. Bei den Rexen später muss jeder Handgriff sitzen.", learn: "Großes Beet, Gewächshaus, Industriegrill nur falls Punkte übrig sind" },
      jaeger: { text: "Beschütz den Sammler, sammle Baupläne und such einen Alpha.", learn: "Schrotflinte, Enterhaken, Flak-Rüstung" },
    },
    tasks: {
      sammler: [
        t("ankylo", "1.500 Metallbarren herstellen", "Mit dem Ankylosaurus auf einem Berg abbauen und mit einem Argentavis heimtragen. Bei ihm wiegt Erz weniger."),
        t("oel", "300 Öl holen", "Ölfelsen gibt es vor allem im Schneegebiet im Nordwesten und im Meer. Daraus wird mit Haut im Schmelzofen Benzin."),
        t("perlen", "300 Silikatperlen sammeln", "Sie liegen am Meeresboden nahe dem Kartenrand, vor allem im kalten Wasser. Achte auf den Sauerstoff.", "sammeln"),
        t("kristall", "500 Kristall und 500 Obsidian sammeln", "Auf den Berggipfeln und im Krater des Vulkans. Daraus macht der Baumeister Polymer und Elektronik."),
        t("holz", "5.000 Holz und 10.000 Stein einlagern", "Für das Zuchthaus und die großen Tore. Mit Doedicurus und einem Biber (Castoroides) geht es am schnellsten."),
        t("benzin", "200 Benzin herstellen", "6 Öl und 5 Haut im Schmelzofen. Damit laufen Fabrikator und Generator."),
        t("perlenroute", "Eine sichere Tauchstelle für Perlen finden", "Flach und ohne Haie. Merk dir die Koordinaten, du kommst wieder."),
      ],
      baumeister: [
        t("fabrikator", "Fabrikator bauen", "Ab Level 48: 35 Metallbarren, 20 Zementpaste, 50 Sparkpowder, 15 Kristall und 10 Öl. Er läuft mit Benzin."),
        t("polymer", "200 Polymer und 100 Elektronik herstellen", "Polymer aus Obsidian und Zementpaste, Elektronik aus Silikatperlen und Metall. Beides im Fabrikator."),
        t("strom", "Generator und Stromleitungen aufbauen", "Ab Level 49. Er braucht Benzin und Kabel mit Steckdosen. Stell ihn etwas abseits, er ist laut."),
        t("flak", "Fünf Flak-Rüstungen herstellen", "Ab Level 56 in der Schmiede. Kostet viel Metall, Haut und Faser, also sag dem Sammler rechtzeitig Bescheid."),
        t("landeplatz", "Landeplatz und großes Tor bauen", "Flieger brauchen eine große freie Fläche, ein Rex ein sehr großes Tor (Behemoth Gateway)."),
        t("werkstatt", "Eine eigene Werkstatt aus Stein bauen", "Schmiede, Fabrikator und Öfen unter einem Dach, dazu die Materialkisten direkt daneben. Das spart enorm viele Wege."),
        t("munition", "200 Schuss Munition für die Schrotflinten herstellen", "Jeder bekommt 40 Schuss für die Alpha-Jagd. Munition entsteht in der Schmiede und im Fabrikator."),
      ],
      zaehmer: [
        t("argentavis", "Zwei Argentavis zähmen", "Der große Adler in den Bergen ist euer bester Lastenflieger. Betäub ihn aus der Luft oder in einer kleinen Falle. Futter: rohes Fleisch. Sattel ab Level 62."),
        t("pteras", "Pteranodons für alle zähmen", "Jeder braucht einen. Ein höheres Level bringt mehr Ausdauer und Tempo."),
        t("kampf", "Drei starke Kampfdinos zähmen", "Gut sind Carnotaurus, Allosaurus oder Säbelzahnkatze ab Level 100. Bau vorher eine Falle aus Toren, dann können sie nicht zu dir."),
        t("gewehr", "Betäubungsgewehr vorbereiten", "Longneck Rifle ab Level 35, die Betäubungsgeschosse (Tranquilizer Dart) ab Level 62. Bis dahin reicht die Armbrust.", "bauen"),
        t("megatherium", "Zwei Megatherien zähmen", "Das Riesenfaultier lebt im Schnee und ist besonders stark gegen Spinnen, also genau richtig für die Brutmutter. Sattel ab Level 52."),
        t("biber", "Einen Biber für den Sammler zähmen", "Castoroides leben an Seen. Bei ihnen wiegt Holz weniger, und sie arbeiten als Schmiede unterwegs. Sattel ab Level 61."),
        t("rexfalle", "Eine große Falle für Rexe vorbereiten", "Aus sehr großen Steintoren (Behemoth). Du brauchst sie im nächsten Meilenstein.", "bauen"),
      ],
      zuechter: [
        t("gemuese", "Karotten, Kartoffeln, Mais und Zitronen anbauen", "In mittleren oder großen Beeten (groß ab Level 36). Samen findest du beim Beerensammeln. Du brauchst sie für alle guten Rezepte."),
        t("erstezucht", "Erste Zucht: ein Raptorbaby großziehen", "Weibchen und Männchen nebeneinander stellen und die Paarung einschalten. Das Ei muss warm liegen. Das Baby sofort mit E beanspruchen und füttern."),
        t("praegen", "Ein Baby prägen (Imprinting)", "Es will zwischendurch kuscheln, spazieren gehen oder bestimmtes Futter. Dadurch wird es stärker, vor allem wenn du es selbst reitest."),
        t("suppen", "10 Calien-Suppen und 10 Fria-Currys kochen", "Calien Soup hilft gegen Hitze, Fria Curry gegen Kälte. Ihr braucht beides für die nächsten Höhlen."),
        t("vorrat", "Zwei Tröge mit je 500 Fleisch und Beeren füllen", "Ab jetzt fressen viele Dinos mit. Prüf die Tröge immer, bevor du aufhörst zu spielen."),
        t("kibble", "5 Kibble kochen", "Zum Beispiel Regular Kibble: mittleres Ei, 2 Longrass, 2 Savoroot, 1 Trockenfleisch, dazu Fasern und Wasser. Damit zähmt ihr viel besser."),
        t("stammbuch", "Ein Stammbuch anlegen", "Schreib die Werte eurer besten Dinos als Extra-Aufgabe auf: Leben, Nahkampfschaden, Level. Danach entscheidest du, wer mit wem."),
      ],
      jaeger: [
        t("schrotflinte", "Schrotflinte mit 100 Schuss besorgen", "Pump-Action Shotgun ab Level 55 aus dem Fabrikator. Auf kurze Entfernung eure beste Waffe in Höhlen.", "bauen"),
        t("alpha", "Einen Alpha-Raptor aufspüren", "Flieg die Strände und Wälder ab. Melde den anderen die Koordinaten und greif nicht allein an."),
        t("haut", "2.000 Haut und 300 Keratin sammeln", "Große Tiere jagen, am besten vom Dino aus. Für Rüstungen, Sättel und Benzin."),
        t("hoehlen", "Die Eingänge der nächsten zwei Höhlen anfliegen", "Zentralhöhle bei 41,5 / 46,9 und Lavahöhle bei 70,6 / 86,1. Such dort sichere Landeplätze."),
        t("enterhaken", "Zehn Enterhaken besorgen", "Grappling Hook, wird mit der Armbrust verschossen. Rettet dir das Leben, wenn du in einer Höhle abstürzt.", "bauen"),
        t("sicherung", "Den Sammler auf zwei Metallflügen begleiten", "Auf den Bergen lauern Argentavis, Säbelzahnkatzen und Wölfe. Halt ihm den Rücken frei, während er abbaut."),
        t("drops", "Fünf blaue oder bessere Versorgungskisten holen", "Blau ab Level 25, violett ab 35, gelb ab 45, rot ab 60. Darin liegen oft Baupläne für den Baumeister."),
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
      t("hoehlenset", "Höhlen-Ausrüstung in einer eigenen Kiste haben", "Flak-Rüstung, Schrotflinte, Armbrust, Enterhaken, 10 Heiltränke, Essen und Wasser. So bist du nach einem Tod schnell wieder bereit.", "bauen"),
      t("bossdino", "Deinen Boss-Dino reiten und kennenlernen", "Jeder reitet im Boss-Kampf einen eigenen Rex oder ein eigenes Megatherium. Geh vorher damit jagen, dabei steigt auch sein Level.", "zuechten"),
      t("level", "Level 74 erreichen", "Boss-Dinos trainieren und Erfahrung sammeln geht wunderbar zusammen.", "kaempfen"),
    ],
    // Schwerpunkt der Rolle und die Engramme, die sie jetzt lernen sollte
    focus: {
      sammler: { text: "Metall und Haut für Sättel und Klimaanlagen. Danach hilfst du beim Füttern der Rexe.", learn: "Schwarzpulver, einfache Munition" },
      baumeister: { text: "Das Zuchthaus ist am dringendsten, denn ohne Wärme schlüpft kein Rex.", learn: "Klimaanlage, Kühlschrank, Rex-Sattel, Schrotmunition" },
      zaehmer: { text: "Alles dreht sich um das erste Rex-Paar. Je höher das Level, desto besser die Zucht.", learn: "Betäubungsgeschosse, Rex-Sattel" },
      zuechter: { text: "Brüten, füttern, prägen, auswählen. Zieh immer zwei bis drei Babys gleichzeitig auf, nicht zehn.", learn: "Stimulanzien, Klimaanlage, falls der Baumeister sie nicht hat" },
      jaeger: { text: "Zwei Artefakte, dann alle Boss-Dinos trainieren.", learn: "Schrotflinte, Ghillie-Anzug gegen Hitze" },
    },
    tasks: {
      sammler: [
        t("barren", "3.000 Metallbarren einlagern", "Rex-Sättel, Klimaanlagen und Munition fressen Metall. Lass alle Öfen durchlaufen."),
        t("sattel", "4.000 Haut und 2.000 Fasern für Rex-Sättel bereitlegen", "Ein Rex-Sattel braucht 380 Haut, 200 Fasern und 50 Metallbarren. Mit dieser Menge schafft ihr zehn.", "kaempfen"),
        t("schwarzpulver", "1.000 Schwarzpulver herstellen", "Gunpowder ab Level 15 im Mörser aus Sparkpowder und Holzkohle. Holzkohle bleibt im Schmelzofen übrig, wenn Holz brennt."),
        t("lava", "Beim Artefakt des Massiven die Lasten tragen", "Geh mit in die Lavahöhle und trag Ersatzwaffen, Wasser und Suppen. Bleib leicht genug zum Springen, ihr müsst über Lava.", "kaempfen"),
        t("elektronik", "200 Silikatperlen und 200 Metallbarren für Elektronik liefern", "Die Klimaanlagen brauchen viel Elektronik. Bring alles direkt in die Werkstatt."),
        t("fleischtour", "Eine große Fleischtour mit einem Rex machen", "Mit einem Rex sammelst du sehr schnell Fleisch und Haut. Der Züchter braucht beides für die Babys.", "kaempfen"),
      ],
      baumeister: [
        t("zuchthaus", "Zuchthaus mit acht Klimaanlagen bauen", "Klimaanlage ab Level 61 (Air Conditioner). Rex-Eier brauchen 32 bis 34 Grad. Fünf bis zehn Geräte reichen meistens."),
        t("saettel", "Acht Rex-Sättel herstellen", "Ab Level 74 für 380 Haut, 200 Fasern und 50 Barren. Bis ihr so weit seid, tun es Megatherien (Sattel ab Level 52)."),
        t("kuehlschrank", "Kühlschrank aufstellen", "Ab Level 60. Darin halten Fleisch, Suppen und Heiltränke viel länger. Braucht Strom."),
        t("munition", "500 Schuss Munition für die Schrotflinten herstellen", "Jeder nimmt 100 Schuss mit in die Höhlen und zum Boss."),
        t("bosslager", "Ein Boss-Lager neben dem Obelisken bauen", "Betten, Futtertrog und eine Kiste mit Ersatzrüstung. So seid ihr nach einem Fehlversuch schnell wieder bereit."),
        t("trophaeen", "Einen Platz für Artefakte und Trophäen bauen", "Sockel ab Level 25 (Artifact Pedestal). Sieht gut aus, und niemand verlegt ein Artefakt."),
      ],
      zaehmer: [
        t("rexpaar", "Ein Rex-Weibchen und ein Rex-Männchen zähmen", "Such ab Level 120, höchstens 150 gibt es bei euch. Lock ihn zwischen große Tore und schieß von außen. Futter: am besten rohes Primfleisch."),
        t("rexe", "Zwei weitere Rexe zähmen", "Mehr Tiere bedeuten bessere Werte für die Zucht. Notier dem Züchter, wer am meisten Leben und Nahkampfschaden hat."),
        t("hoehlendino", "Drei kleine Kampfdinos für Höhlen bereitstellen", "Rexe passen nicht hinein. Gut sind Säbelzahnkatzen, Schreckenswölfe oder ein Schreckensbär."),
        t("klug", "Artefakt des Klugen holen (mit dem Jäger)", "Zentralhöhle bei 41,5 / 46,9. Geh möglichst geradeaus, die Seitengänge führen zurück. Das Artefakt liegt auf einem Absatz über dem Wasser.", "kaempfen"),
        t("yutysuche", "Einen Yutyrannus aufspüren", "Er lebt im Schnee. Nur Ort und Level notieren, gezähmt wird er im nächsten Meilenstein."),
        t("rexreiter", "Jedem Spieler einen festen Rex zuteilen", "Wer seinen Dino immer selbst reitet und prägt, holt im Boss-Kampf am meisten heraus."),
      ],
      zuechter: [
        t("rexzucht", "Acht Rexe züchten", "Nimm das Paar mit dem meisten Leben und Schaden. Ein Ei braucht auf eurem Server etwa 10 Minuten und 32 bis 34 Grad."),
        t("babyfutter", "2.000 rohes Fleisch für die Babys bereithalten", "Ganz junge Babys fressen nur aus dem eigenen Inventar, also anfangs dabeibleiben. Später reicht der Trog.", "kaempfen"),
        t("stimulanzien", "50 Stimulanzien und 50 Heiltränke herstellen", "Stimulant ab Level 11 im Mörser aus Stimbeeren und Sparkpowder. Hilft gegen die Betäubung durch Spinnen."),
        t("suppe", "15 Calien-Suppen für Lavahöhle und Boss kochen", "Ohne Hitzeschutz verliert ihr in der Lavahöhle ständig Leben."),
        t("auswahl", "Aus jeder Brut die zwei besten Rexe auswählen", "Vergleich Leben und Nahkampfschaden direkt nach dem Schlüpfen. Die besten werden die nächsten Eltern."),
        t("praegen", "Vier Rexe voll prägen", "Lass immer den prägen, der den Rex später reitet. Dann ist der Bonus im Kampf am größten."),
      ],
      jaeger: [
        t("massiv", "Artefakt des Massiven holen (alle gehen mit)", "Lavahöhle bei 70,6 / 86,1. Es ist sehr heiß. Spring vorsichtig über die Lava, erst links, dann rechts halten."),
        t("training", "Alle Boss-Dinos auf Raubtierjagd trainieren", "Punkte in Leben und Nahkampfschaden stecken. Ziel sind mindestens 10.000 Leben pro Rex.", "zaehmen"),
        t("obelisk", "Einen sicheren Weg zum Obelisken festlegen", "Rexe können nicht fliegen. Such einen Weg ohne steile Hänge und räum ihn vorher frei."),
        t("primfleisch", "100 rohes Primfleisch liefern", "Von großen Tieren wie Sauropoden oder Rexen. Es verdirbt schnell, also direkt zum Zähmer bringen."),
        t("probelauf", "Einen Probekampf mit allen Boss-Dinos machen", "Sucht zusammen einen Alpha. Übt dabei die Pfiffe: alle folgen, alle angreifen, alle stopp."),
        t("spinnen", "50 Spinnen und Skorpione in Höhlen erlegen", "Gute Übung für die Brutmutter, und das Chitin geht an den Baumeister."),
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
      t("taucher", "Komplette Taucherausrüstung haben", "SCUBA ab Level 81: Flossen, Anzug, Flasche und Maske. Ohne sie ist die Unterwasserhöhle kaum zu schaffen.", "bauen"),
      t("kaelte", "Fellrüstung für die Boss-Arena bereitlegen", "Schützt vor der Kälte. Dazu zwei Fria-Currys pro Person.", "bauen"),
      t("level", "Level 82 erreichen", "Mit dem Rex auf Jagd oder über die Forschernotizen. Punkte jetzt vor allem in Leben.", "kaempfen"),
    ],
    // Schwerpunkt der Rolle und die Engramme, die sie jetzt lernen sollte
    focus: {
      sammler: { text: "Du füllst die Lager für Taucheranzüge und Industrieofen. Der Biberdamm ist dein bester Freund.", learn: "Taucherausrüstung, Baumsaft-Zapfhahn" },
      baumeister: { text: "Fünf Taucherausrüstungen haben Vorrang vor allem anderen.", learn: "Taucherausrüstung, Industrieofen, Tresor, Yutyrannus-Sattel" },
      zaehmer: { text: "Erst Wassertiere, dann der Yutyrannus.", learn: "Sättel für Basilosaurus und Yutyrannus" },
      zuechter: { text: "Mehr und bessere Rexe, dazu Essen gegen die Kälte.", learn: "Gewächshaus, große Beete" },
      jaeger: { text: "Drei Höhlen in dieser Reihenfolge: Pack, Devourer, dann Brute unter Wasser.", learn: "Sturmgewehr, Taucherausrüstung" },
    },
    tasks: {
      sammler: [
        t("polymer", "Material für 300 Polymer liefern", "600 Obsidian und 600 Zementpaste. Zementpaste gibt es fertig in Biberdämmen, das spart viel Arbeit."),
        t("oel", "500 Öl und 300 Silikatperlen holen", "Am besten am Meeresboden im Norden oder in den kleinen Unterwasserhöhlen. Nimm ein Wassertier mit."),
        t("industrieofen", "Material für den Industrieofen zusammentragen", "Er braucht sehr viel Metall, Zementpaste, Polymer und Öl. Frag den Baumeister nach der genauen Menge im Spiel."),
        t("pack", "Bei der oberen Südhöhle mitgehen", "Eingang bei 68,3 / 56,1. Nimm Fackeln, Essen und Seile mit. Die Höhle ist lang, aber nicht besonders schwer.", "kaempfen"),
        t("fell", "500 Fell für neue Rüstungen sammeln", "Fell (Pelt) gibt es im Norden von Mammuts, Wölfen und Riesenhirschen. Mit einem Raubtier als Helfer geht es schneller.", "kaempfen"),
        t("saft", "100 Baumsaft zapfen", "Tree Sap Tap an einem großen Mammutbaum anbringen und immer wieder leeren. Den Saft braucht ihr für Gemüsekuchen und Gasmasken."),
      ],
      baumeister: [
        t("taucher", "Fünf Taucherausrüstungen herstellen", "SCUBA ab Level 81 aus dem Fabrikator. Fang mit den Flaschen und Anzügen an."),
        t("industrieofen", "Industrieofen bauen", "Ab Level 80 (Industrial Forge). Er schmilzt riesige Mengen auf einmal. Plan den Platz vorher ein."),
        t("saettel", "Bessere Rex-Sättel aus Bauplänen herstellen", "Baupläne findet ihr in Höhlenkisten und roten Versorgungskisten. Mehr Rüstung am Sattel ist im Boss-Kampf enorm viel wert."),
        t("wasserbasis", "Kleine Basis an der Westküste bauen", "In der Nähe von 53,7 / 10,4 mit Betten, Kiste und Platz für Wassertiere. Das ist euer Startpunkt für die Unterwasserhöhle."),
        t("tresor", "Einen Tresor aufstellen", "Vault. Er hat viel mehr Platz als eine Kiste. Hier gehören Artefakte, Baupläne und die besten Sättel hinein."),
        t("yutysattel", "Den Yutyrannus-Sattel herstellen", "Ab Level 80. Der Reiter des Yutyrannus entscheidet mit seinem Mutschrei oft den Kampf."),
      ],
      zaehmer: [
        t("basilosaurus", "Zwei Basilosaurier zähmen", "Sie sind immun gegen Quallen und Zitteraale. Nicht betäuben: von hinten anschwimmen und mit E füttern, am besten Primfleisch."),
        t("yuty", "Einen Yutyrannus zähmen", "Der weiße Räuber im Schnee, meist mit Carnotaurus-Begleitern. Bau eine Falle. Sattel ab Level 80."),
        t("nachschub", "Zwei Rexe mit besseren Werten suchen", "Nur ab Level 140. Schon ein Tier mit viel mehr Leben verbessert die ganze Zucht."),
        t("brute", "Artefakt des Rohlings holen (mit dem Jäger)", "Höhle Lost Faith bei 53,7 / 10,4, großteils unter Wasser. Vorsicht vor Quallen und Zitteraalen gleich am Eingang.", "kaempfen"),
        t("ichthy", "Einen schnellen Ichthyosaurus zähmen", "Er wird wie der Basilosaurus gefüttert statt betäubt. Gut zum Erkunden unter Wasser. Sattel ab Level 13."),
        t("wassertraining", "Beide Basilosaurier im Meer trainieren", "Mindestens 20 Level pro Tier, Punkte in Leben und Nahkampfschaden."),
      ],
      zuechter: [
        t("rexarmee", "Die Rex-Armee auf 15 Tiere ausbauen", "Immer die besten Babys behalten. Am stärksten wird ein geprägtes Tier unter dem, der es geprägt hat."),
        t("curry", "20 Fria-Currys kochen", "Mejobeeren, Azulbeeren, Longrass, Karotten, Narkotika und Wasser. Gegen die Kälte in Höhle und Arena."),
        t("lazarus", "10 Lazarus-Eintöpfe kochen", "Lazarus Chowder senkt den Sauerstoffverbrauch unter Wasser stark. Gut als Reserve für die Taucher."),
        t("grossfutter", "Futter für 15 Rexe sicherstellen", "Rechne mit mehreren Tausend rohem Fleisch. Der Jäger geht mit einem Rex auf Tour und füllt die Tröge.", "kaempfen"),
        t("mutation", "Die Rex-Linie mit den neuen Tieren kreuzen", "Der Zähmer bringt frische Rexe mit besseren Werten. Kreuz sie mit euren besten und behalt nur die Verbesserungen."),
        t("gewaechshaus", "Vier große Beete im Gewächshaus betreiben", "Große Beete gehen ab Level 36. Unter Glas wächst alles schneller, und ihr braucht bald viel Gemüse.", "bauen"),
      ],
      jaeger: [
        t("pack", "Artefakt des Rudels holen (alle gehen mit)", "Obere Südhöhle bei 68,3 / 56,1. Am Ende müsst ihr tauchen. Warme Kleidung und Enterhaken mitnehmen."),
        t("devourer", "Artefakt des Verschlingers holen", "Nordosthöhle bei 14,7 / 85,4 auf der Raubtierinsel. Es geht einen tiefen Schacht hinunter, mit Fallschirm und Enterhaken."),
        t("gewehre", "Fünf Sturmgewehre mit je 200 Schuss besorgen", "Assault Rifle ab Level 58. Zusammen mit dem Baumeister. Besser aus Bauplänen, falls ihr welche habt.", "bauen"),
        t("abwehr", "Alle Boss-Dinos auf mindestens 15.000 Leben bringen", "Jagt zusammen mit den Rexen. Das ist ein Richtwert, mehr ist immer besser.", "zaehmen"),
        t("lostfaith", "Die Unterwasserhöhle Lost Faith auskundschaften", "Bei 53,7 / 10,4. Schau dir nur den Eingang an und zähl Quallen und Zitteraale."),
        t("sammelruf", "Den Boss-Ablauf einmal laut durchsprechen", "Wer reitet den Yutyrannus, wer schießt, wer pfeift die Dinos? Schreibt es als Extra-Aufgabe auf."),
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
      t("reserve", "Komplette zweite Ausrüstung bereitlegen", "Diese Höhlen verzeihen wenig. Rechnet damit, zu sterben, und nehmt nichts Unersetzliches mit.", "bauen"),
      t("wetter", "Je fünf Calien-Suppen und Fria-Currys dabeihaben", "Die Schneehöhle ist eiskalt, die Drachenarena heiß.", "zuechten"),
      t("level", "Level 90 erreichen", "Für die Unterwasserhöhle Lost Hope wird sogar Level 100 empfohlen. Geht dort also zuletzt hin.", "kaempfen"),
    ],
    // Schwerpunkt der Rolle und die Engramme, die sie jetzt lernen sollte
    focus: {
      sammler: { text: "Seltene Dinge: schwarze Perlen, Honig und Baumsaft. Fang früh damit an.", learn: "Alles, was der Baumeister gerade nicht selbst lernen kann" },
      baumeister: { text: "Chemietisch, Gasmasken, dann Therizinosaurus-Sättel.", learn: "Chemietisch, Gasmaske, Therizinosaurus-Sattel" },
      zaehmer: { text: "Das Therizinosaurus-Paar muss früh kommen, damit der Züchter Zeit hat.", learn: "Therizinosaurus-Sattel, Daeodon-Sattel" },
      zuechter: { text: "Zehn Therizinosaurier und ihre Kuchen. Das ist deine größte Aufgabe im ganzen Spiel.", learn: "Lesser Antidote, alles für den Garten" },
      jaeger: { text: "Vier schwere Höhlen. Geht erst los, wenn alle ihre Ausrüstung zusammenhaben.", learn: "Beste Waffen, beste Rüstung" },
    },
    tasks: {
      sammler: [
        t("gasmaske", "Material für fünf Gasmasken holen", "Pro Maske 20 Polymer, 10 Kristall, 3 schwarze Perlen, 3 Baumsaft, 3 Öl und 2 Absorbent Substrate."),
        t("perlen", "50 schwarze Perlen sammeln", "Von Ammoniten, Eurypteriden oder Tusoteuthis in der Tiefsee. Ein Otter findet auch welche.", "sammeln"),
        t("holz", "10.000 Holz einlagern", "Mit einem Biber geht es am schnellsten, bei ihm wiegt Holz weniger. Ihr braucht es für die Sättel und die letzten Ausbauten."),
        t("metall", "5.000 Metallbarren im Industrieofen schmelzen", "Für Munition, Sättel und Ersatzrüstungen. Flieg dafür mit Ankylosaurus und Argentavis auf den Vulkan."),
        t("honig", "20 Bienenhonig holen", "Aus wilden Bienenstöcken im Mammutbaumwald. Mit einem Schreckensbär tun dir die Bienen nichts."),
        t("ersatz", "Material für fünf Ersatzrüstungen bereitlegen", "Metall, Haut, Fasern und Fell. In diesen Höhlen geht viel verloren."),
      ],
      baumeister: [
        t("labor", "Chemietisch bauen", "Ab Level 82 (Chemistry Bench). Du brauchst ihn als Voraussetzung für die Gasmaske."),
        t("gasmaske", "Fünf Gasmasken herstellen", "Ab Level 85 im Fabrikator. In der Sumpfhöhle ist giftiges Gas, die Maske nutzt sich dabei ab."),
        t("therisattel", "Zehn Therizinosaurus-Sättel herstellen", "Ab Level 69: 285 Haut, 160 Fasern, 120 Holz und 55 Metallbarren pro Stück."),
        t("fell", "Fünf besonders gute Fellrüstungen herstellen", "Am besten aus einem Bauplan. In der Schneehöhle erfriert ihr sonst schneller, als ihr essen könnt."),
        t("hoehlenlager", "Kleine Lager vor Sumpf- und Schneehöhle bauen", "Zwei Betten, eine Kiste und ein kleines Dach. Vor der Schneehöhle zusätzlich ein Lagerfeuer gegen die Kälte."),
        t("reparatur", "Alle Waffen und Sättel reparieren", "Reparieren braucht dasselbe Material wie der Bau, nur weniger. Mach es vor jeder der vier Höhlen."),
      ],
      zaehmer: [
        t("theris", "Ein Therizinosaurus-Paar zähmen", "Sehr gefährlich, also nur mit Falle. Er frisst Pflanzen, am besten Gemüse. Such ab Level 130."),
        t("skylord", "Artefakt des Himmelsfürsten holen (mit dem Jäger)", "Nordwesthöhle bei 19,2 / 19,0. Eng und kalt, ohne Reittiere. Enterhaken mitnehmen und nicht in die Stacheln fallen.", "kaempfen"),
        t("daeodon", "Einen Daeodon zähmen", "Das Schwein heilt eure Dinos im Kampf, frisst dabei aber sehr viel. Sein Inventar muss voller Fleisch sein."),
        t("wasser", "Vier Basilosaurier für die Tiefsee bereitstellen", "Für die Höhle Lost Hope. Dort warten Mosasaurier und Tusoteuthis, geht also als Rudel."),
        t("hoehlenteam", "Ein Höhlenteam aus vier geprägten Raubtieren stellen", "Säbelzahnkatzen oder Schreckenswölfe für die Schneehöhle. Nimm die mit dem meisten Leben."),
        t("otter", "Einen Otter zähmen", "Füttere ihn mit Fisch. Auf der Schulter hält er dich warm, und er findet manchmal schwarze Perlen."),
      ],
      zuechter: [
        t("therizucht", "Zehn Therizinosaurier züchten", "Die Eier brauchen 26 bis 32 Grad. Werte wie immer: viel Leben und viel Nahkampfschaden."),
        t("kuchen", "50 süße Gemüsekuchen kochen", "Sweet Vegetable Cake: Heilt Pflanzenfresser im Kampf. Du brauchst unter anderem Bienenhonig und Baumsaft. Das genaue Rezept steht im Spickzettel."),
        t("gegengift", "20 Lesser Antidote herstellen", "Ab Level 18. Heilt Krankheiten wie das Sumpffieber und Mega-Tollwut aus den Höhlen."),
        t("medizin", "100 Heiltränke auf Vorrat kochen", "Jeder nimmt 20 mit. Der Rest bleibt im Kühlschrank für den nächsten Versuch."),
        t("fleischvorrat", "3.000 Fleisch und 1.000 Gemüse einlagern", "Therizinosaurier fressen Gemüse, Rexe Fleisch. Der Daeodon verbraucht im Kampf besonders viel.", "kaempfen"),
        t("reihenfolge", "Die 20 Boss-Dinos auswählen", "10 Therizinosaurier, 7 Rexe, 2 Daeodons und 1 Yutyrannus sind eine bewährte Mischung."),
      ],
      jaeger: [
        t("immun", "Artefakt des Immunen holen (alle gehen mit)", "Sumpfhöhle bei 62,7 / 37,3. Giftgas und Gegner bis Level 240, dazu viel Wasser. Nur mit Gasmaske."),
        t("strong", "Artefakt des Starken holen (alle gehen mit)", "Schneehöhle bei 29,1 / 31,8. Sie gilt als schwerste Höhle. Beste Fellrüstung an, dicht zusammenbleiben."),
        t("cunning", "Artefakt des Schlauen holen (alle gehen mit)", "Höhle Lost Hope bei 45,9 / 88,9, komplett unter Wasser. Mit Basilosauriern und Taucherausrüstung."),
        t("waffen", "Gute Schusswaffen für alle besorgen", "Aus Bauplänen, möglichst „Mastercraft“ oder „Ascendant“. Einfache Waffen kratzen den Drachen kaum.", "bauen"),
        t("reihenfolge", "Eine Reihenfolge für die vier Höhlen festlegen", "Vorschlag: erst Skylord, dann Immune, dann Strong und zuletzt Cunning unter Wasser."),
        t("drachenprobe", "Zielen auf Flugziele üben", "Schieß auf wilde Pteranodons. Der Drache ist oft in der Luft, und dann zählen nur die Schützen."),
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
      t("anzug", "Ghillie-Anzug und Fellrüstung einpacken", "Ghillie ab Level 33. In der Höhle sind es etwa 60 Grad, beim Endboss etwa minus 28.", "bauen"),
      t("dino", "Deinen eigenen geprägten Boss-Dino reiten", "Geprägte Dinos sind mit ihrem Besitzer deutlich stärker. Nimm den, den du am besten kennst.", "zuechten"),
      t("level", "Level 95 erreichen", "Jeder Punkt in Leben hilft jetzt. Für Gamma reicht zwar Level 60, die Höhle ist damit aber sehr hart.", "kaempfen"),
    ],
    // Schwerpunkt der Rolle und die Engramme, die sie jetzt lernen sollte
    focus: {
      sammler: { text: "Bring alles zum Vulkan, was ihr für zwei Versuche braucht.", learn: "Nichts Neues nötig" },
      baumeister: { text: "Vulkanbasis, dann Sättel. Danach nur noch reparieren.", learn: "Tek-Ausrüstung, falls ihr sie freigeschaltet habt" },
      zaehmer: { text: "Alle Dinos lebend zum Krater bringen und das Einlaufen üben.", learn: "Nichts Neues nötig" },
      zuechter: { text: "Letzte Tiere fertig aufziehen, dann packen.", learn: "Nichts Neues nötig" },
      jaeger: { text: "Du führst die Gruppe durch die Höhle. Alle hören auf dich.", learn: "Nichts Neues nötig" },
    },
    tasks: {
      sammler: [
        t("munition", "Material für 2.000 Schuss Munition liefern", "Metall, Schwarzpulver und Polymer. Stimm dich mit dem Baumeister ab, welche Waffen ihr benutzt."),
        t("element", "Das Element aus allen Boss-Kämpfen einsammeln", "Zusammen in eine Kiste legen. Damit kann der Baumeister Tek-Ausrüstung herstellen, die ihr freigeschaltet habt."),
        t("vorrat", "Eine Notfallkiste am Vulkan füllen", "Ersatzrüstung, Waffen, Essen und Schlafsäcke für den Fall, dass der erste Versuch schiefgeht."),
        t("transport", "Alles Material zur Vulkanbasis fliegen", "Argentavis mit viel Gewicht nehmen. Plane mehrere Flüge ein und flieg nie allein."),
      ],
      baumeister: [
        t("vulkanbasis", "Basis neben dem Vulkaneingang bauen", "Mit Betten, Trog und Kisten. Rexe müssen hier warten können, ohne in die Lava zu laufen."),
        t("saettel", "20 gute Sättel fertigstellen", "Jeder Dino in der Höhle braucht den besten Sattel, den ihr habt. Repariert auch die alten."),
        t("tek", "Tek-Ausrüstung prüfen", "Schaut nach, welche Tek-Pläne ihr durch die Bosse gelernt habt. Eine aufgeladene Tek-Rüstung schützt vor Hitze und Kälte.", "bauen"),
        t("tor", "Den Sammelplatz vor dem Eingang absichern", "Zäune zur Lava hin und ein breites Tor. Es sind nur 5 Minuten Zeit, also muss der Weg frei sein."),
      ],
      zaehmer: [
        t("weg", "Alle Dinos sicher zum Vulkan bringen", "Große Dinos laufen zu Fuß. Fliegt den Weg vorher ab und räumt ihn frei.", "kaempfen"),
        t("test", "Prüfen, dass jeder Dino durch den Eingang passt", "Giganotosaurier und Spinosaurier dürfen nicht hinein. Rexe, Therizinosaurier und Yutyrannus sind erlaubt."),
        t("reserve", "Fünf Ersatz-Dinos trainieren", "In der Höhle sterben fast sicher welche. Sie müssen nicht perfekt sein."),
        t("reihe", "Das Einlaufen mit allen 20 Dinos üben", "Alle folgen, durch das Tor, alle stopp. Stoppt die Zeit, ihr habt später nur 5 Minuten."),
      ],
      zuechter: [
        t("armee", "20 starke Boss-Dinos fertig züchten", "Mischung aus Rexen und Therizinosauriern, dazu ein Yutyrannus. Mehr als 20 kommen nicht mit zum Endboss."),
        t("kuchen", "5 Gemüsekuchen oder 200 Fleisch pro Dino einpacken", "Kuchen für die Therizinosaurier, Fleisch für die Rexe. Legt alles vorher direkt in die Dinos."),
        t("kueche", "30 Calien-Suppen und 30 Fria-Currys kochen", "Erst Hitze, dann Kälte. Jeder nimmt von beidem sechs mit."),
        t("check", "Alle 20 Dinos prüfen", "Volles Leben, richtiger Sattel, Futter im Inventar, richtiger Reiter. Hak erst ab, wenn wirklich alles stimmt."),
      ],
      jaeger: [
        t("ueben", "Die Bosse einmal wiederholen", "Übung für das Finale und noch einmal Element und Baupläne. Die drei Trophäen werden beim Öffnen der Höhle nicht verbraucht."),
        t("plan", "Die Aufstellung für die Höhle festlegen", "Wer führt, wer zieht die Dinos nach, wer hält den Rücken frei? Immer nur wenige Dinos gleichzeitig über eine Brücke."),
        t("krater", "Den Krater freiräumen", "Kurz vor dem Start alle Raubtiere rund um den Eingang erledigen."),
        t("giga", "Den Kampf gegen den Giganotosaurus planen", "Er wartet vor dem Teleporter. Alle Rexe greifen gleichzeitig an, niemand geht allein vor.", "kaempfen"),
      ],
    },
  },
];

// Nebenquests: freiwillig, zählen nicht für Meilensteine. Jeder kann sie abhaken.
const n = (id, level, title, how) => ({ id, level, title, how });
export const QUEST_LEVELS = [
  { id: "leicht", name: "Zwischendurch", text: "Geht fast von Anfang an." },
  { id: "mittel", name: "Abenteuer", text: "Ab ungefähr Meilenstein 3." },
  { id: "schwer", name: "Für Verrückte", text: "Braucht ihr nicht, wollt ihr aber." },
];
export const QUESTS = [
  n("maskottchen", "leicht", "Ein Maskottchen zähmen", "Ein Dodo mit albernem Namen, der die Basis nie verlassen darf."),
  n("gruppenfoto", "leicht", "Gruppenfoto am Strand", "Alle fünf mit Dino vor dem Sonnenuntergang, Screenshot machen."),
  n("floss", "leicht", "Mit dem Floß die Südküste entlangfahren", "Wooden Raft ab Level 16. Bau euch gleich eine kleine Hütte darauf."),
  n("herbivore", "leicht", "Herbivore Island besuchen", "Eine kleine Insel im Südosten ohne Raubtiere an Land, dafür mit viel Metall."),
  n("angeln", "leicht", "Etwas Gutes mit der Angel fangen", "Angel ab Level 18. Setz dich auf einen Stuhl am Wasser. Große Fische bringen manchmal Baupläne."),
  n("malen", "leicht", "Einen Dino bemalen", "Pinsel ab Level 9, Farben aus Beeren im Kochtopf. Je hässlicher, desto besser."),
  n("rennen", "leicht", "Raptor-Rennen am Strand", "Start am Bett, Ziel am nächsten Fluss. Der Letzte räumt die Kisten auf."),
  n("schilder", "leicht", "Der Basis einen Namen geben", "Großes Holzschild über dem Tor, dazu Flaggen in euren Farben."),
  n("obelisken", "mittel", "Alle drei Obelisken anfliegen", "Grün, Blau und Rot. Dort ruft ihr später die Bosse."),
  n("notizen", "mittel", "Zehn Forschernotizen finden", "Sie erzählen die Geschichte der Insel und geben viel Erfahrung."),
  n("biberdamm", "mittel", "Einen Biberdamm plündern", "Voller Zementpaste und Holz. Die Biber finden das nicht lustig, also schnell sein."),
  n("alphacarno", "mittel", "Einen Alpha-Carnotaurus erlegen", "Eine Nummer größer als der Alpha-Raptor. Nehmt mehrere Kampfdinos mit."),
  n("mutation", "mittel", "Einen Dino mit Mutation züchten", "Selten bekommt ein Baby einen besseren Wert und dazu eine ungewöhnliche Farbe."),
  n("zoo", "mittel", "Einen Zoo mit zehn Arten eröffnen", "Zehn verschiedene Tiere in Gehegen, jedes mit Namensschild."),
  n("tiefsee", "mittel", "Eine Unterwasserhöhle erkunden", "Es gibt zwölf kleine mit viel Beute, zum Beispiel bei 83,3 / 10,0."),
  n("hoehlenprofi", "mittel", "Eine ganze Höhle ohne Tod schaffen", "Es zählt nur, wenn alle, die hineingehen, auch lebend herauskommen."),
  n("titan", "mittel", "Einen Titanosaurus aus der Nähe ansehen", "Das größte Tier der Insel und sehr selten. Nur gucken, nicht ärgern."),
  n("strandhaus", "mittel", "Ein Ferienhaus bauen", "An der schönsten Stelle, die ihr findet. Muss zu nichts nütze sein."),
  n("holzrekord", "schwer", "Rekord: 100.000 Holz zusammen", "Alle zusammen mit Bibern. Sammeln geht bei euch schnell, das Tragen ist die eigentliche Arbeit."),
  n("quetzal", "schwer", "Einen Quetzal mit Haus auf dem Rücken", "Der größte Flieger. Mit dem Plattformsattel wird er zur fliegenden Basis."),
  n("mosasaurus", "schwer", "Einen Mosasaurus zähmen", "Der König der Tiefsee. Nur mit Taucherausrüstung und Basilosauriern versuchen."),
  n("giga", "schwer", "Einen Giganotosaurus zähmen", "Stärker als jeder Rex. Vorsicht, er kann im Kampf wütend werden und dann auch euch angreifen."),
  n("perfekt", "schwer", "Einen Rex mit 100 Prozent Prägung großziehen", "Keine Prägung verpassen. Bei euch geht das Aufziehen schnell, also dranbleiben."),
  n("beta", "schwer", "Die Brutmutter auf Beta besiegen", "Ab Level 50. Zusätzlich je 5 Argentavis-Krallen, Sarcosuchus-Häute, Sauropoden-Wirbel und Titanoboa-Gifte."),
];

// ---------- Fortschritt ----------

// Alle Aufgaben einer Rolle in einem Meilenstein, mit dem Schlüssel zum Abhaken
export function roleTasks(milestone, roleId) {
  return [
    ...milestone.tasks[roleId].map((task) => ({
      ...task,
      topic: task.topic ?? ROLES.find((r) => r.id === roleId).topic,
      key: `${milestone.id}.${roleId}.${task.id}`,
    })),
    ...milestone.all.map((task) => ({ ...task, key: `${milestone.id}.alle.${task.id}@${roleId}`, shared: true })),
  ];
}

const index = new Map();
for (const milestone of MILESTONES) {
  for (const role of ROLES) {
    for (const task of roleTasks(milestone, role.id)) index.set(task.key, { milestone, role, task });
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

// Fortschritt einer Rolle in einem Meilenstein. Geschaffte Meilensteine zählen immer voll,
// auch wenn später noch Aufgaben dazugekommen sind.
export function roleProgress(milestone, roleId, state) {
  const tasks = roleTasks(milestone, roleId);
  const done = state.milestones[milestone.id] ? tasks.length : tasks.filter((task) => state.checks[task.key]).length;
  return { done, total: tasks.length };
}

function share(parts) {
  const sum = (field) => parts.reduce((total, part) => total + part[field], 0);
  return sum("done") / sum("total");
}

export const roleShare = (roleId, state) => share(MILESTONES.map((m) => roleProgress(m, roleId, state)));
export const milestoneShare = (milestone, state) => share(ROLES.map((r) => roleProgress(milestone, r.id, state)));
export const totalShare = (state) =>
  share(MILESTONES.flatMap((m) => ROLES.map((r) => roleProgress(m, r.id, state))));

// ---------- Hilfe ----------

// Welche Rolle bei welchem Thema am besten hilft, die passendste zuerst
const TOPICS = {
  sammeln: { name: "Sammeln", roles: ["sammler", "jaeger", "zaehmer", "baumeister", "zuechter"] },
  bauen: { name: "Bauen", roles: ["baumeister", "sammler", "zuechter", "jaeger", "zaehmer"] },
  zaehmen: { name: "Zähmen", roles: ["zaehmer", "jaeger", "zuechter", "sammler", "baumeister"] },
  zuechten: { name: "Zucht und Küche", roles: ["zuechter", "zaehmer", "sammler", "baumeister", "jaeger"] },
  kaempfen: { name: "Kämpfen", roles: ["jaeger", "zaehmer", "sammler", "zuechter", "baumeister"] },
};

// Wer hilft am besten? Es zählt zuerst, wie gut die Rolle passt, dann wie viel die Person im
// aktuellen Meilenstein schon geschafft hat (wer weiter ist, hat eher Zeit). Wer gerade selbst
// Hilfe braucht oder schon jemandem hilft, rutscht nach hinten. Ergebnis: beste Person zuerst.
export function rankHelpers(key, state) {
  const entry = lookup(key);
  const request = state.help[key];
  if (!entry || !request) return [];
  const topic = TOPICS[entry.task.topic];
  const now = MILESTONES[Math.min(currentIndex(state.milestones), MILESTONES.length - 1)];
  const others = Object.entries(state.help).filter(([other]) => other !== key);

  return Object.entries(state.roles)
    .filter(([, player]) => player !== request.by)
    .map(([roleId, player]) => {
      const { done, total } = roleProgress(now, roleId, state);
      const busy = others.some(([, h]) => h.helper === player);
      const stuck = others.some(([, h]) => h.by === player);
      const fit = topic.roles.length - topic.roles.indexOf(roleId); // 5 = passt am besten
      const score = fit * 10 + (done / total) * 30 - (busy ? 40 : 0) - (stuck ? 15 : 0);
      return { player, roleId, score, done, total, busy, topic: topic.name };
    })
    .sort((a, b) => b.score - a.score);
}
