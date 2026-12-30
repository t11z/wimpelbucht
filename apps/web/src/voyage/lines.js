/*
 * Every text of the second draft. A bubble holds 110 characters at most. No line makes fun of a
 * body, and none takes for granted what the player looks like. {name} is the player's name.
 */

/* ------------------------------------------------------------------ in the sewing room */

export const WELCOME = {
  begin: {
    who: 'fluffi',
    text: 'Ach du liebe Kieme. Dich hat die See ja komplett durcheinandergewaschen.',
    mood: 'amazed',
    ask: [
      ['Ist es schlimm?', 'bad'],
      ['Ich mag das so.', 'fine'],
      ['Da zappelt was in meiner Kapuze.', 'fish'],
    ],
  },
  bad: {
    who: 'fluffi',
    text: 'Grüne Haare, zwei Socken, ein Fisch. Ich hatte schon Schlimmeres. Der Fisch auch.',
    go: 'offer',
  },
  fine: {
    who: 'fluffi',
    text: 'Dann lassen wir es. Nur der Fisch möchte gern nach Hause.',
    mood: 'happy',
    go: 'offer',
  },
  fish: { who: 'fluffi', text: 'Das ist ein Hering. Er fragt, ob er hier aussteigen darf.', go: 'offer' },
  offer: {
    who: 'fluffi',
    text: 'So. Such dir aus, wie du aussiehst. Ich nähe, du guckst in den Spiegel.',
    do: 'open',
    go: null,
  },
};

/** What Fluffi says about a choice. The key is the group and the option, a star stands for all others. */
export const REMARKS = {
  'build *': ['Maß genommen. Der Stoff reicht.', 'Einmal Maß nehmen. Arme hoch, Arme runter, danke.'],
  'skull *': ['Notiert. Jetzt weiß ich, wie die Hüte werden.', 'In Zentimetern und in Fingerbreit aufgeschrieben.'],
  'fur *': ['Dazu passt jeder Stoff in meinem Regal.', 'Gemerkt. Das passende Garn liegt schon da.'],
  'size *': ['Ich nähe einfach Säume, die mitwachsen.'],

  'hair kurz': 'Kurz und bündig. Da fällt nichts in die Suppe.',
  'hair struppig': 'Sieht aus wie gerade aufgewacht und hält den ganzen Tag.',
  'hair scheitel': 'Mit Scheitel. Jetzt siehst du aus, als hättest du einen Termin.',
  'hair locken': 'Locken. Darin habe ich mal eine Nadel verloren. Und eine Schere.',
  'hair afro': 'Rund und prächtig. Da traut sich kein Wind heran.',
  'hair pony': 'Ein Pony. Also die Frisur. Das Tier ist ausverkauft.',
  'hair lang': 'Lange Haare. Nicht an die Nähmaschine, bitte.',
  'hair wellen': 'Wellen. Die hast du vom Meer abgeguckt.',
  'hair zoepfe': 'Zöpfe. Das kann ich. Ich habe sechs Kiemen zum Üben.',
  'hair zopf': 'Ein Pferdeschwanz. Das Pferd hat nichts gemerkt.',
  'hair rasta': 'Neunzehn Zöpfe, jeder mit Perle. Das war ein guter Vormittag.',
  'hair bueschel': 'Zwei Puschel. Einer links, einer rechts, keiner wird bevorzugt.',
  'hair knoten': 'Zwei Knoten. Meine gehen immer auf. Die hier halten.',
  'hair dutt': 'Ein Dutt. Da kann man Nadeln drin aufbewahren. Habe ich gehört.',
  'hair irokese': 'Der biegt schon um die Ecke, wenn du noch davorstehst.',
  'hair stoppel': 'Fühlt sich an wie Samt. Und mit Samt kenne ich mich aus.',
  'hair keine': 'Ohne Haare. Das spart morgens eine halbe Stunde.',

  'eyes rund': 'Die sehen aus, als hätten sie gute Laune.',
  'eyes gross': 'Damit siehst du auch das, was du nicht sollst.',
  'eyes mandel': 'Die gucken, als wüssten sie die Antwort schon.',
  'eyes muede': 'Der Leuchtturm hätte dich gern zum Freund.',
  'eyes knopf': 'Knöpfe! Davon habe ich achthundert. Bedien dich.',
  'pupils stern': 'Sterne in den Augen. Das mache ich sonst nur an Festtagen.',
  'pupils herz': 'Guck mich nicht so an, sonst gebe ich dir Rabatt.',
  'lashes true': 'Beim Blinzeln zieht es jetzt ein bisschen.',
  'brows normal': 'Augenbrauen. Ohne die glaubt einem keiner.',
  'brows dick': 'Du siehst aus, als würdest du Briefe an die Zeitung schreiben.',
  'brows keine': 'Jetzt siehst du aus, als käme gleich eine Überraschung.',
  'snout flach': 'Eine Knopfnase. Knöpfe nähe ich übrigens doppelt an.',
  'snout himmel': 'Eine Stupsnase. Bitte nicht stupsen, die ist frisch.',
  'snout knubbel': 'Damit riechst du den Regen, bevor er da ist.',
  'snout breit': 'Die riecht Zimt auf drei Inseln Entfernung.',
  'snout spitz': 'Die zeigt immer, wo es langgeht.',
  'snout hoecker': 'Da rutscht keine Brille. Sehr praktisch gebaut.',
  'cheeks rot': 'Rote Backen. Frische Luft macht das kostenlos.',
  'cheeks punkte': 'Sommersprossen. Die zähle ich nachher.',
  'cheeks kreise': 'Zwei Kreise. Um die Garnrolle herumgezeichnet, ganz sauber.',
  'cheeks pflaster': 'Ein Pflaster. Die Geschichte dazu erfinden wir später.',
  'cheeks keine': 'Backen ohne alles. Da ist Platz für Marmelade.',
  'teeth luecke': 'Eine Zahnlücke. Da pfeift der Wind ein Lied.',
  'teeth hase': 'Jetzt ist jede Möhre in Gefahr.',
  'teeth zahn': 'Ein Eckzahn. Die Möwen werden sofort höflicher.',
  'teeth spange': 'Noch jemand mit Metall im Mund! Bei mir sind es Stecknadeln.',

  'top shirt': 'Ein Shirt. Zwei Ärmel, ein Kopfloch, keine Fragen.',
  'top pulli': 'Ein Pulli. Ein ganzer Kilometer Wolle, alles durch meine Finger.',
  'top kapuze': 'Ein Kapuzenpulli. Frisch ausgeschüttelt, garantiert ohne Hering.',
  'top weste': 'Eine Weste. Taschen für alles, was du aufhebst.',
  'top mantel': 'Ein Regenmantel. Ich gehe ohne, aber ich bin auch ein Axolotl.',
  'top matrose': 'Ein Matrosenhemd. Käpt’n Knurr wird salutieren. Oder knurren.',
  'top latz': 'Eine Latzhose. Damit nimmt dich jede Baustelle ernst.',
  'top kleid': 'Ein Kleid. Dreh dich mal. Na los, dafür ist es da.',
  'bottom kurz': 'Kurze Hose. Die Knie wollen auch mal raus.',
  'bottom lang': 'Lange Hose. Bis zum Watt sauber, danach reden wir.',
  'bottom rock': 'Ein Rock. Elf Falten, ich habe mitgezählt.',
  'bottom tutu': 'Ein Tutu. Drei Lagen Tüll und kein bisschen vernünftig.',
  'shoes turnschuh': 'Turnschuhe. Mit denen bist du schneller als die Flut.',
  'shoes stiefel': 'Gummistiefel. Die Pfützen können sich warm anziehen.',
  'shoes sandale': 'Sandalen. Dein großer Zeh möchte sich bedanken.',
  'shoes socken': 'Zwei Socken. Sie haben sich in der Trommel kennengelernt.',
  'shoes nichts': 'Barfuß. Sand zwischen den Zehen ist kostenlos.',
  'shoes hasen': 'Hasenpantoffeln. Sie heißen Links und Rechts.',
  'hat nichts': 'Kein Hut. Möwen zielen übrigens gut.',
  'hat kappe': 'Eine Kappe. Schirm nach vorn, sonst blendet der Leuchtturm.',
  'hat pudel': 'Eine Pudelmütze. Der Bommel war mal ein Versehen.',
  'hat stroh': 'Ein Strohhut. Gigi sucht ihren seit Dienstag. Du hast nichts gesehen.',
  'hat suedwester': 'Der heißt Südwester, weil von da der Regen kommt.',
  'hat kopftuch': 'Ein Kopftuch. Der Stoff ist der beste im ganzen Regal.',
  'hat schleife': 'Eine Schleife! Ich sage nichts. Ich freue mich nur.',
  'hat blumen': 'Wenn Bienen kommen: ruhig bleiben, nett gucken.',
  'hat papier': 'Aus Zeitung gefaltet. Die Nachrichten darauf sind von gestern.',
  'hat topf': 'Das ist mein Kochtopf. Aber bitte, behalte ihn auf.',
  'hat krone': 'Eine Krone. Mein Bügeleisen bleibt trotzdem meins.',
  'eyewear nichts': 'Ohne Brille. Siehst du mich? Ich bin die Rosafarbene.',
  'eyewear rund': 'Eine Brille. Damit wird jeder Brief spannender.',
  'eyewear eckig': 'Eckige Gläser. Jetzt siehst du auch die Ecken.',
  'eyewear klappe': 'Darunter ist alles in Ordnung, ich habe nachgesehen.',
  'eyewear taucher': 'Eine Taucherbrille. Komm doch mal auf einen Tee runter.',
  'eyewear stern': 'Eine Sternbrille. Du bist auf Tournee, nehme ich an.',
  'ear hoergeraet': 'Das Hörgerät sitzt. Die Farbe passt zu allem, auch zu Montagen.',
  'ear implantat': 'Klickt fest. Damit hörst du sogar, was Pixel denkt. Er denkt laut.',
  'ear ringe': 'Ohrringe. Ein Kreis links, ein Kreis rechts. Geometrie fertig.',
  'ear muscheln': 'Ohrmuscheln. Auf diesen Witz habe ich sehr lange gewartet.',
  'neck nichts': 'Hals frei. Da kommt Luft heran.',
  'neck schal': 'Ein Schal. Zwei Meter, selbst gestrickt, nur einmal verzählt.',
  'neck tuch': 'Ein Halstuch. Zur Not auch Segel, Verband oder Tischdecke.',
  'neck fliege': 'Eine Fliege. Die einzige, die ich am Kuchen dulde.',
  'neck muschel': 'Eine Muschelkette. Wenn du lauschst, hört sie zurück.',
  'neck umhang': 'Ein Umhang. Heldentaten sind nicht im Preis enthalten.',
  'mask hase': 'Hasenohren. Bei Wind bitte festhalten.',
  'mask spitz': 'Fuchsohren. Flora wird fragen, ob ihr verwandt seid.',
  'mask fuehler': 'Und, was melden sie? … Aha. Morgen Regen.',
  'mask kiemen': 'Du hast Geschmack. Willkommen in der Familie.',
  'mask einhorn': 'Ein Horn. Eins reicht, hat mir mal ein Pferd gesagt.',
  'mask geweih': 'Ein Geweih. Durch Türen gehst du ab jetzt bitte seitlich.',
  'back falter': 'Nicht an die Lampe fliegen. Der Leuchtturm ist da empfindlich.',
  'back federn': 'Fliegen kannst du damit nicht. Aber ankommen.',
  'back drache': 'Zum Fliegen zu klein, als Regenschirm genau richtig.',
  'back panzer': 'Ein Haus auf dem Rücken. Und trotzdem willst du hier bauen?',
  'tail busch': 'Vorsicht beim Umdrehen. Auf dem Tisch stehen Gläser.',
  'tail stummel': 'Der Puschel ist der Rest von einer Mütze.',
  'tail drache': 'Mit dem machst du Türen zu, ohne hinzusehen.',
  'tail flosse': 'Familie? Nein? Schade. Steht dir trotzdem.',

  'print uni': 'Ganz schlicht. Da sieht man, wie gerade ich nähe.',
  'print ringel': 'Ringel. Falls dich mal jemand mit einer Boje verwechselt.',
  'print punkte': 'Punkte. Jeder einzeln aufgemalt. Fast jeder.',
  'print karo': 'Karo. Falls du unterwegs Schach spielen willst.',
  'print sterne': 'Diese Sterne gelten beim Bezahlen leider nicht.',
  'print herzen': 'Herzen. Der Stoff war sofort einverstanden.',
  'print wellen': 'Wellen. Die bleiben wenigstens, wo sie sind.',

  'dye Lila': 'Lila ist meine Farbe. Du darfst mitmachen.',
  'dye Rosa': 'Rosa. Endlich jemand mit Verstand.',
  'dye Tinte': 'Tinte. Auf der sieht man keinen Fleck. Nicht mal Tinte.',
  'dye Weiß': 'Weiß. Mutig, mit so viel Marmelade auf der Welt.',
  'dye Sonne': 'Sonne. Da verlaufen sich höchstens Bienen hin.',
};

export const SAYS = {
  dice: [
    'Aus der Restekiste. Da entstehen die Besten.',
    'Augen zu, Griff in den Korb.',
    'Hm. Das hätte ich so nie genäht. Steht dir.',
    'Noch mal? Ich habe Zeit. Und Garn.',
  ],
  undo: ['Auftrennen kann ich genauso gut wie nähen.', 'Kein Problem. Faden raus, Faden rein.'],
  poke: [
    'Ich werde nie erwachsen. Das ist bei uns erblich.',
    'Mir wächst alles nach. Arme, Beine, Geduld. Nur Stecknadeln nicht.',
    'Der Zuber muss sein. Ich vertrockne sonst beim Reden.',
    'Ich nähe mit links. Mit rechts auch.',
    'Hast du was Rotes gesehen? Das ist das Nadelkissen. Nicht drücken.',
    'Ich habe noch Farbe. Morgen auch.',
  ],
  shop: 'Anprobieren kostet nichts. Mitnehmen kostet Sterne.',
  bought: ['Gekauft ist gekauft. Ich schneide das Schild ab.', 'Verkauft! Ich packe es gar nicht erst ein.'],
  poor: ['Dafür reichen deine Sterne noch nicht. Auf dem Meer treiben welche.'],
  back: 'Das hier hänge ich wieder auf. Es läuft dir nicht weg.',
  pattern: ['Ich habe dich abgepaust. Hast du was gemerkt?', 'Papier ist geduldig. Nähnadeln nicht.'],
  copied: ['Bitte sehr. Jetzt passt du in einen Brief.', 'Kopiert. Das Original bleibt hier stehen.'],
  sewn: ['Genau nach Schnitt. Kein Stich daneben.', 'Fertig. Das war fast zu einfach.'],
  name: 'Und wie ruft man dich?',
  named: ['{name}. Das passt auf jeden Wimpel.', 'Da brauche ich mehr Garn. Aber bitte.'],
  pennant: 'Das ist dein Wimpel. Den hisst du überall da, wo du etwas erlebt hast.',
  done: 'So. Jetzt kennt dich jeder Mast. Fehlt nur noch ein Boot darunter.',
};

/** What the child says to try out a voice, and what Fluffi thinks of it. */
export const VOICED = {
  bright: ['Hallo! Hört ihr mich da hinten?', 'Hell. Die Gläser wackeln ein bisschen.'],
  warm: ['Guten Morgen. Gibt es noch Brötchen?', 'Warm wie frisches Brot.'],
  soft: ['Pst. Ich glaube, da schläft jemand.', 'Weich. Da schläft sogar der Leuchtturm wieder ein.'],
  round: ['Oho. So klinge ich also.', 'Rund. Das Wort rollt noch durchs Zimmer.'],
  gruff: ['Wer hat meinen Pudding gegessen?', 'Rau. Hast du Sand gefrühstückt?'],
  reedy: ['Das ist eine Unverschämtheit!', 'Quäkig. Wie eine Klarinette, die sich ärgert.'],
  bubble: ['Pantoffel. Pan-tof-fel. Hihi.', 'Blubbernd! So rede ich auch.'],
  beep: ['Guten Tag. Ich bin kein Roboter.', 'Piep. Pixel wird dich mögen.'],
};
export const NAMES = [
  'Toni',
  'Mika',
  'Juno',
  'Kim',
  'Luca',
  'Noa',
  'Robin',
  'Yuma',
  'Sascha',
  'Jona',
  'Ilay',
  'Charlie',
  'Deniz',
  'Fanta',
  'Momo',
  'Pauli',
  'Ariel',
  'Kaya',
  'Bente',
  'Elia',
];

/* ------------------------------------------------------------------ at the jetty */

export const BOAT_LINES = {
  first: 'Piep. Ich bin die Prüfstelle für alles, was schwimmt. Bitte ein Boot vorführen.',
  'hull deckel': 'Der Deckel deiner Kiste. Er schwimmt zu 100 Prozent und passt danach wieder drauf.',
  'hull nuss': 'Eine halbe Walnuss. Die andere Hälfte wird vermisst.',
  'hull wanne': 'Eine Badewanne. Wasser gehört hinein. Heute ausnahmsweise darunter.',
  'hull papier': 'Zeitungspapier, zweimal gefaltet. Haltbar bis zum Wetterbericht.',
  'hull schuh': 'Schuhgröße 412, links. Nach dem rechten suche ich noch.',
  'hull schirm': 'Ein Regenschirm, falsch herum. Das Wasser ist jetzt verwirrt.',
  'sail dreieck': 'Dreieckig. 3 Ecken. Nachgezählt.',
  'sail viereck': 'Viereckig. Eine Ecke mehr, falls eine ausfällt.',
  'sail hemd': 'Ein Hemd in Größe Wind. Bitte nicht zuknöpfen.',
  'sail blatt': 'Ein Blatt. Im Herbst dann bitte nicht segeln.',
  'bow keine': 'Vorn ist nichts. Dann musst du selbst nach vorn gucken.',
  'bow ente': 'Eine Ente. Sie führt. Keiner weiß, wohin.',
  'bow stern': 'Ein Stern. Navigation nach den Sternen: erledigt.',
  'bow moewe': 'Eine Möwe aus Holz. Sie klaut 100 Prozent weniger Brötchen.',
  'paint *': [
    'Farbe erfasst. Die Fische sehen davon nur die Unterseite.',
    'Schön. Schneller wird es davon nicht. Ich habe das gemessen.',
  ],
  'cloth *': ['Neuer Stoff. Der Wind ist informiert.'],
  poke: [
    'Ich habe 212 Schrauben. Nummer 40 kitzelt.',
    'Schwimmen kann ich nicht. Sinken dagegen sehr genau.',
    'Das Wasser ist hier 1 Pixel tief. Das ist ein Witz. Ich habe ihn geübt.',
  ],
  bought: [
    'Bezahlt. Die Quittung ist wasserfest. Das ist der einzige Unterschied zum Boot.',
    'Gekauft. Ich habe es 1 mal abgestempelt. Vielleicht 2 mal.',
  ],
  poor: ['Dafür fehlen Sterne. Im Meer treiben welche. Ich habe von hier aus 4 gezählt.'],
  back: 'Das Unbezahlte bleibt am Steg. Es winkt dir nach.',
  dice: [
    'Zufall ist auch ein Bauplan.',
    'Ich habe 3 Regeln dagegen gesucht. Es gibt keine.',
    'Das Boot sagt nichts dazu. Das werte ich als Ja.',
  ],
  alone: 'Der Platz vorn ist leer. Ich will mich nicht aufdrängen. Piep.',
  crew: 'Prüfung bestanden. Es sind 2 Plätze. Auf einem sitzt du. Wer sitzt auf dem anderen?',
};

/** Who may come along, and why. */
export const CREW = [
  { id: 'bolle', name: 'Bolle', why: 'Hat etwas auf dem Herzen. Und Brötchen dabei.' },
  { id: 'pixel', name: 'Pixel', why: 'Will unterwegs die Wellen zählen. Alle.' },
  { id: 'flora', name: 'Flora', why: 'Sucht eine Insel, die sie schon entdeckt hat.' },
  { id: 'fluffi', name: 'Fluffi', why: 'Kommt mit, aber nur im Zuber.' },
];

/* ------------------------------------------------------------------ on the way */

/**
 * The talks. "ask" holds the answers and what follows each of them, "go" the next line. Whatever
 * the child answers is said aloud, in the voice that was picked.
 */
export const TALKS = {
  bolle: {
    off: 'Leinen los! Ich habe Brötchen dabei. Für unterwegs und für danach.',
    see: 'Hörst du das? Da spielt jemand Klavier. Also, jemand versucht es.',
    after: 'Ich hätte ihr ein Brötchen dalassen sollen. Eins ohne Rosinen.',
    passed: 'Macht nichts. Üben muss man allein. Backen übrigens auch.',
    find: [
      'Das nehme ich als Türstopper.',
      'Riecht nach Salz. Und ein bisschen nach Abenteuer.',
      'Meine Oma hatte genau so eins. Nur trocken.',
    ],
  },
  pixel: {
    off: 'Piep. Abfahrt pünktlich. Schade, ich hatte eine Durchsage für Verspätungen vorbereitet.',
    see: 'Piep. Geräusch voraus. Es ist ein Klavier. Auf dem Meer. Das prüfe ich zweimal.',
    after: 'Das Klavier kommt in den Ordner. Ganz nach vorn, vor die Pfützen.',
    passed: 'Vorbeifahren ist auch eine Entscheidung. Ich habe sie notiert.',
    find: [
      'Fund registriert. Besitzer unbekannt. Das Meer behauptet, es war immer schon da.',
      'Piep! Es ist nass. Das überrascht mich weniger, als ich dachte.',
      'Gewicht: 1. Einheit: Ding.',
    ],
  },
  flora: {
    off: 'Los geht’s! Immer der Nase nach. Wir nehmen meine, die zeigt weiter nach vorn.',
    see: 'Aha! Da vorn schwimmt ein Klavier. Das hatte ich noch nie. Fahren wir hin?',
    after: 'Ich notiere: Klaviere schwimmen. Und die Flügel gehören hier der Möwe.',
    passed: 'Ich schreibe auf: „Klavier, von hinten.“ Den Rest entdecken wir beim nächsten Mal.',
    find: [
      'Aha! Das ist hier nicht heimisch. Das Meer sammelt offenbar auch.',
      'Moment, das zeichne ich ab. Bitte einmal drehen.',
      'Wusstest du, dass Strandgut nur so heißt, wenn es ankommt? Das hier ist noch unterwegs.',
    ],
  },
  fluffi: {
    off: 'Vorsicht mit dem Zuber. In Kurven schwappt er.',
    see: 'Da vorn klimpert etwas. Und meine Nadeldose ist es nicht.',
    after: 'Schwarzes Kleid, weiße Knöpfe. So ein Klavier hat Geschmack.',
    passed: 'Auch gut. Der Zuber mag keine Umwege.',
    find: [
      'Das ist noch gut. Das ist sogar noch sehr gut.',
      'Ein paar Stiche, dann ist das wie neu. Was ist es denn?',
      'Kommt in den Korb. Alles kommt in den Korb.',
    ],
  },
};

/**
 * Small remarks for whatever somebody does with a free sea. Nobody has to hear them all.
 * around: once around the world. stop: the sails are down. shore: something was in the way. round: once around the own
 * island. there: at the pennant, with nothing around. lost: a long time without a goal. whale: it came up.
 * haven: the bay comes in sight again. home: made fast at the jetty.
 */
export const ASIDES = {
  bolle: {
    around: 'Immer geradeaus und trotzdem wieder zu Hause. So einen Arbeitsweg wünsche ich mir.',
    stop: 'Pause? Gut. Brötchen schmecken sowieso besser, wenn man nirgends hinmuss.',
    shore: 'Hoppla. Ich glaube, der war zuerst da.',
    round: 'Einmal ganz herum! Von hinten sieht unser Zuhause aus, als wollte es gleich aufstehen.',
    there: 'Da steckt unser Wimpel, und sonst ist nichts. Genau so habe ich mir Urlaub vorgestellt.',
    lost: 'Fahren wir eigentlich irgendwohin? Ich frage nur. Irgendwo ist auch schön.',
    whale: 'Der Wal hat gepustet! So klingt mein Ofen, wenn er fertig ist.',
    haven: 'Da ist die Bucht. Ich rieche bis hierher, dass jemand den Ofen angelassen hat.',
    home: 'Festmachen, reingehen, Teig wecken. Das Meer läuft uns ja nicht weg.',
  },
  pixel: {
    around: 'Kurs: geradeaus. Ergebnis: Ausgangspunkt. Ich prüfe das lieber noch 99-mal.',
    stop: 'Geschwindigkeit: 0. Die Wellen kommen jetzt zu uns. Sehr praktisch.',
    shore: 'Kontakt mit 1 Hindernis. Es hat nicht nachgegeben. Respekt.',
    round: 'Umrundung vollständig. Ergebnis: Unser Zuhause hat eine Rückseite.',
    there: 'Wegpunkt erreicht. Hier gibt es: Wasser, 1 Stück.',
    lost: 'Ziel: keins. Stimmung: gut. Das hätte ich andersherum erwartet.',
    whale: 'Piep! 1 Wal. Er hat 1 Fontäne gemacht und 0 Erklärungen abgegeben.',
    haven: 'Zuhause voraus. Es sieht noch genauso aus. Das ist die beste Meldung des Tages.',
    home: 'Angelegt. Abstand zum Steg: genau richtig. Ich würde das gern noch einmal sehen.',
  },
  flora: {
    around: 'Moment. Das ist ja unsere Insel! Wer hat die hinter uns hergetragen?',
    stop: 'Psst. Wenn man anhält, hört man erst, wie groß das hier ist.',
    shore: 'Entdeckt! Mit der Bordwand zwar, aber entdeckt ist entdeckt.',
    round: 'Aha! Wir wohnen auf einer Insel! Das steht nirgends. Also, ab jetzt schon.',
    there: 'Angekommen! Wo auch immer. Ich schreibe es auf, bevor es jemand anders tut.',
    lost: 'Falls du dich verfahren hast: So fangen die besten Karten an.',
    whale: 'Ein Wal! Er taucht auf, guckt und geht wieder. Genau wie Theo im Backhaus.',
    haven: 'Aha, unbekanntes Land! … Ach nein. Das sind wir.',
    home: 'Zu Hause! Das entdecke ich jedes Mal wieder, und es wird nie langweilig.',
  },
  fluffi: {
    around: 'Einmal um die ganze Welt, und wir passen wieder genau an den Anfang. Das nenne ich Maßarbeit.',
    stop: 'Endlich schwappt nichts mehr. Können wir hier wohnen bleiben?',
    shore: 'Vorsicht! Löcher in Hosen flicke ich. Löcher in Booten sind mir zu nass.',
    round: 'Einmal Umfang gemessen. Für einen Gürtel brauche ich viel mehr Stoff.',
    there: 'Hübsches Fleckchen. Ein bisschen feucht vielleicht.',
    lost: 'Wir fahren Schlangenlinien. Beim Nähen wäre das schlecht, für heute ist es schön.',
    whale: 'So ein großes Tier, und kein einziger Knopf dran.',
    haven: 'Da hinten ist unsere Bucht. Von hier aus passt sie in eine Hosentasche.',
    home: 'Fester Boden! Na ja. Fester Zuber.',
  },
};
