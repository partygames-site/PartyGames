/* WHO AM I? — English content.
   Word categories to guess. Each category: id, icon, label and
   words. "All" shuffles every category together. */

export default {
  ui: {
    packLabel: "Category",
    all: "🎲 All",
    durationLabel: "Turn length",
    seconds: "{s} s",
    turnOf: "Up next",
    setupHint: "The guesser must not look at the screen: they turn their back to the TV or hold the phone on their forehead. Their team gives the clues.",
    start: "Start the turn",
    get: "Get ready…",
    go: "Go!",
    eyebrow: "Get them to guess",
    correct: "✅ Got it",
    pass: "⏭ Pass",
    keysHint: "Keyboard: right arrow = got it · left arrow = pass",
    fullscreen: "⛶ Full screen",
    scorePill: "✅ {n}",
    timeUp: "⏰ Time's up!",
    turnScore: "{name}: +{n} points",
    guessed: "Guessed",
    passed: "Passed",
    none: "None",
    nextTeam: "Next team's turn",
    end: "End game",
    resultTitle: "Final scores",
    resultLine: "You played {n} turns.",
    restart: "New game"
  },

  durations: [45, 60, 90],
  defaultDuration: 60,

  packs: [
    {
      id: "animals", icon: "🐾", label: "Animals",
      words: ["Lion", "Elephant", "Giraffe", "Penguin", "Kangaroo", "Crocodile", "Dolphin", "Shark", "Gorilla", "Zebra",
        "Hippo", "Koala", "Panda", "Octopus", "Turtle", "Owl", "Parrot", "Flamingo", "Snake", "Squirrel",
        "Hedgehog", "Camel", "Polar bear", "Wolf", "Fox", "Bee", "Butterfly", "Snail", "Horse", "Cow"]
    },
    {
      id: "jobs", icon: "💼", label: "Jobs",
      words: ["Doctor", "Firefighter", "Chef", "Teacher", "Astronaut", "Pilot", "Hairdresser", "Plumber", "Dentist", "Police officer",
        "Mail carrier", "Photographer", "Gardener", "Mechanic", "Vet", "Waiter", "Pizza maker", "Architect", "Journalist", "Pharmacist",
        "Electrician", "Fisherman", "Farmer", "Builder", "Lifeguard", "Nurse", "Tailor", "Baker", "Referee", "Magician"]
    },
    {
      id: "food", icon: "🍕", label: "Food",
      words: ["Pizza", "Lasagna", "Ice cream", "Sushi", "Hamburger", "Tiramisu", "Spaghetti", "Croissant", "Popcorn", "Pancakes",
        "Banana", "Watermelon", "Chocolate", "French fries", "Egg", "Cheese", "Doughnut", "Hot dog", "Carrot", "Strawberry",
        "Pineapple", "Lemon", "Taco", "Burrito", "Cupcake", "Cookie", "Salad", "Birthday cake", "Peanut butter", "Apple pie"]
    },
    {
      id: "characters", icon: "🦸", label: "Characters",
      words: ["Santa Claus", "Pinocchio", "Little Red Riding Hood", "Cinderella", "Snow White", "Harry Potter", "Superman", "Batman", "Spider-Man", "Mickey Mouse",
        "Donald Duck", "Peter Pan", "Captain Hook", "Dracula", "Sherlock Holmes", "Robin Hood", "Zorro", "Tarzan", "Shrek", "Pikachu",
        "Super Mario", "The Tooth Fairy", "The Grinch", "Frankenstein's monster", "Cupid", "Aladdin", "The Genie", "Puss in Boots", "Willy Wonka", "The Easter Bunny"]
    },
    {
      id: "objects", icon: "🏠", label: "Objects",
      words: ["Umbrella", "Scissors", "Toothbrush", "Guitar", "Mirror", "Washing machine", "Remote control", "Sunglasses", "Candle", "Bicycle",
        "Suitcase", "Watch", "Fridge", "Hammer", "Pillow", "Light bulb", "Backpack", "Ball", "Key", "Hair dryer",
        "Vacuum cleaner", "Broom", "Toaster", "Headphones", "Camera", "Sock", "Saucepan", "Map", "Compass", "Swing"]
    },
    {
      id: "places", icon: "🌍", label: "Places",
      words: ["Colosseum", "Eiffel Tower", "Venice", "Beach", "Hospital", "Supermarket", "Pyramids of Egypt", "North Pole", "The Moon", "Desert",
        "Airport", "Library", "Zoo", "Circus", "Castle", "Volcano", "Jungle", "Stadium", "Cinema", "School",
        "Statue of Liberty", "Leaning Tower of Pisa", "Great Wall of China", "Big Ben", "Theme park", "Mountain", "Desert island", "Aquarium", "Museum", "Gym"]
    },
    {
      id: "sports", icon: "⚽", label: "Sports & hobbies",
      words: ["Soccer", "Tennis", "Swimming", "Skiing", "Volleyball", "Basketball", "Cycling", "Boxing", "Golf", "Yoga",
        "Surfing", "Ice skating", "Chess", "Fishing", "Horse riding", "Dancing", "Karate", "Rock climbing", "Running", "Bowling",
        "Table tennis", "Gardening", "Cooking", "Photography", "Karaoke", "Jigsaw puzzle", "Camping", "Scuba diving", "Skateboarding", "Skydiving"]
    },
    {
      id: "holidays", icon: "🎄", label: "Christmas & holidays",
      words: ["Christmas tree", "Reindeer", "Snowman", "Sleigh", "Nativity scene", "Fireworks", "Christmas stocking", "Present", "Mistletoe", "Candy cane",
        "Elf", "Snowball", "Advent calendar", "Bingo", "Countdown", "Confetti", "Carnival mask", "Easter egg", "Halloween pumpkin", "Birthday candles",
        "Balloon", "Surprise party", "Sleepover", "Fireplace", "Gingerbread man", "Wreath", "Letter to Santa", "Hot chocolate", "Christmas market", "Ugly Christmas sweater"]
    }
  ]
};
