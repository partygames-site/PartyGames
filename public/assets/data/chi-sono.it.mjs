/* CHI SONO? — contenuti in italiano.
   Categorie di parole da far indovinare. Ogni categoria: id, icona,
   etichetta e parole. "Tutte" mescola tutte le categorie. */

export default {
  ui: {
    packLabel: "Categoria",
    all: "🎲 Tutte",
    durationLabel: "Durata del turno",
    seconds: "{s} s",
    turnOf: "Tocca a",
    setupHint: "Chi indovina non deve guardare lo schermo: si gira di spalle alla TV oppure tiene il telefono in fronte. La sua squadra dà gli indizi.",
    start: "Inizia il turno",
    get: "Pronti…",
    go: "Via!",
    eyebrow: "Fai indovinare",
    correct: "✅ Indovinata",
    pass: "⏭ Passo",
    keysHint: "Tastiera: freccia destra = indovinata · freccia sinistra = passo",
    fullscreen: "⛶ Schermo intero",
    scorePill: "✅ {n}",
    timeUp: "⏰ Tempo scaduto!",
    turnScore: "{name}: +{n} punti",
    guessed: "Indovinate",
    passed: "Passate",
    none: "Nessuna",
    nextTeam: "Tocca alla prossima squadra",
    end: "Termina partita",
    resultTitle: "Classifica finale",
    resultLine: "Avete giocato {n} turni.",
    restart: "Nuova partita"
  },

  durations: [45, 60, 90],
  defaultDuration: 60,

  packs: [
    {
      id: "animali", icon: "🐾", label: "Animali",
      words: ["Leone", "Elefante", "Giraffa", "Pinguino", "Canguro", "Coccodrillo", "Delfino", "Squalo", "Gorilla", "Zebra",
        "Ippopotamo", "Koala", "Panda", "Polpo", "Tartaruga", "Gufo", "Pappagallo", "Fenicottero", "Serpente", "Scoiattolo",
        "Riccio", "Cammello", "Orso polare", "Lupo", "Volpe", "Ape", "Farfalla", "Lumaca", "Cavallo", "Mucca"]
    },
    {
      id: "mestieri", icon: "💼", label: "Mestieri",
      words: ["Medico", "Pompiere", "Cuoco", "Insegnante", "Astronauta", "Pilota d'aereo", "Parrucchiere", "Idraulico", "Dentista", "Poliziotto",
        "Postino", "Fotografo", "Giardiniere", "Meccanico", "Veterinario", "Cameriere", "Pizzaiolo", "Architetto", "Giornalista", "Farmacista",
        "Elettricista", "Pescatore", "Contadino", "Muratore", "Bagnino", "Infermiere", "Sarto", "Panettiere", "Arbitro", "Mago"]
    },
    {
      id: "cibo", icon: "🍕", label: "Cibo",
      words: ["Pizza", "Lasagne", "Gelato", "Sushi", "Hamburger", "Tiramisù", "Spaghetti", "Croissant", "Popcorn", "Panettone",
        "Banana", "Anguria", "Cioccolato", "Patatine fritte", "Uovo", "Formaggio", "Pancake", "Ciambella", "Hot dog", "Carota",
        "Fragola", "Ananas", "Limone", "Risotto", "Tortellini", "Cannolo", "Arancino", "Biscotto", "Insalata", "Torta di compleanno"]
    },
    {
      id: "personaggi", icon: "🦸", label: "Personaggi",
      words: ["Babbo Natale", "Pinocchio", "Cappuccetto Rosso", "Cenerentola", "Biancaneve", "Harry Potter", "Superman", "Batman", "Spider-Man", "Topolino",
        "Paperino", "Peter Pan", "Capitan Uncino", "Dracula", "Sherlock Holmes", "Robin Hood", "Zorro", "Tarzan", "Shrek", "Pikachu",
        "Super Mario", "La Befana", "Il Grinch", "Frankenstein", "Cupido", "Aladino", "Il Genio della lampada", "Pippi Calzelunghe", "Geppetto", "Il Gatto con gli Stivali"]
    },
    {
      id: "oggetti", icon: "🏠", label: "Oggetti",
      words: ["Ombrello", "Forbici", "Spazzolino", "Chitarra", "Specchio", "Lavatrice", "Telecomando", "Occhiali da sole", "Candela", "Bicicletta",
        "Valigia", "Orologio", "Frigorifero", "Martello", "Cuscino", "Lampadina", "Zaino", "Pallone", "Chiave", "Asciugacapelli",
        "Aspirapolvere", "Scopa", "Tostapane", "Cuffie", "Macchina fotografica", "Calzino", "Pentola", "Mappa", "Bussola", "Altalena"]
    },
    {
      id: "luoghi", icon: "🌍", label: "Luoghi",
      words: ["Colosseo", "Torre Eiffel", "Venezia", "Spiaggia", "Ospedale", "Supermercato", "Piramidi d'Egitto", "Polo Nord", "Luna", "Deserto",
        "Aeroporto", "Biblioteca", "Zoo", "Circo", "Castello", "Vulcano", "Giungla", "Stadio", "Cinema", "Scuola",
        "Statua della Libertà", "Torre di Pisa", "Grande Muraglia cinese", "Big Ben", "Luna park", "Montagna", "Isola deserta", "Acquario", "Museo", "Palestra"]
    },
    {
      id: "sport", icon: "⚽", label: "Sport e hobby",
      words: ["Calcio", "Tennis", "Nuoto", "Sci", "Pallavolo", "Basket", "Ciclismo", "Boxe", "Golf", "Yoga",
        "Surf", "Pattinaggio sul ghiaccio", "Scacchi", "Pesca", "Equitazione", "Danza", "Karate", "Arrampicata", "Corsa", "Bowling",
        "Ping pong", "Giardinaggio", "Cucinare", "Fotografia", "Karaoke", "Puzzle", "Campeggio", "Immersioni", "Skateboard", "Paracadutismo"]
    },
    {
      id: "feste", icon: "🎄", label: "Natale e feste",
      words: ["Albero di Natale", "Renna", "Pupazzo di neve", "Slitta", "Presepe", "Fuochi d'artificio", "Calza della Befana", "Regalo", "Vischio", "Stella cometa",
        "Elfo", "Palla di neve", "Calendario dell'Avvento", "Tombola", "Conto alla rovescia", "Coriandoli", "Maschera di Carnevale", "Uovo di Pasqua", "Zucca di Halloween", "Candeline",
        "Palloncino", "Festa a sorpresa", "Pigiama party", "Camino", "Pandoro", "Ghirlanda", "Lettera a Babbo Natale", "Cioccolata calda", "Mercatino di Natale", "Omino di pan di zenzero"]
    }
  ]
};
