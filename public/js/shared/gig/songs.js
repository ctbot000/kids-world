// The songs of Melody Isle (the isle's ninth episode, isle-story.js): four
// for each of its five chapters, the last of them its boss's, played the
// way the tunes are written down in notes.js. Most are tunes everyone knows,
// as old as the hills and free for anyone to play; the bosses' are their
// own, and so are a few more.
//
// Each song: its name, who it is by, the band that plays it (band.js
// STYLES), how quick (beats a minute) and how many beats a bar, how far it is
// moved up or down (key, in semitones; every tune is written in C major or A
// minor), its parts — each a tune and its chords, the tune starting nearest
// the note `from` (MIDI) — and the order the parts are played in (form; a
// part@bpm plays it at another speed). A boss's song is told in calls and
// answers: it plays a part (call: true) and everyone plays it back (a part
// like it: { like: 'C1' }) — and only the answers are for playing. end: the
// chord it ends on, when that is not its last part's last.

export const SONGS = {
  // ------------------------------------------------ Bongo Beach

  twinkle: {
    name: 'Twinkle, Twinkle, Little Star',
    by: 'an old nursery rhyme',
    style: 'calypso',
    bpm: 96,
    meter: 4,
    key: 0,
    parts: {
      A: { from: 60, tune: "c4 c g' g | a a g2 | f4 f e e | d d c2 |", chords: 'C | F C | F C | G C |' },
      B: { from: 67, tune: 'g4 g f f | e e d2 | g4 g f f | e e d2 |', chords: 'C F | C G | C F | C G |' },
    },
    form: 'ABAABA',
  },
  bridge: {
    name: 'London Bridge',
    by: 'an old nursery rhyme',
    style: 'calypso',
    bpm: 104,
    meter: 4,
    key: 2,
    parts: {
      A: { from: 67, tune: 'g4. a8 g4 f | e f g2 | d4 e f2 | e4 f g2 | g4. a8 g4 f | e f g2 | d2 g | e4 c2. |', chords: 'C | C | G7 | C | C | C | G7 | C |' },
    },
    form: 'AAA',
  },
  macdonald: {
    name: 'Old MacDonald',
    by: 'an old farm song',
    style: 'calypso',
    bpm: 112,
    meter: 4,
    key: 5,
    parts: {
      A: {
        from: 60,
        tune: 'c4 c c g | a a g2 | e\'4 e d d | c2. g4 | c c c g | a a g2 | e\'4 e d d | c2. g8 g | c4 c c g8 g | c4 c c2 | c8 c c4 c8 c c4 | c8 c c c c4 c | c c c g | a a g2 | e\'4 e d d | c1 |',
        chords: 'C | F C | C G7 | C | C | F C | C G7 | C | C | C | C | C | C | F C | C G7 | C |',
      },
    },
    form: 'AA',
  },
  bongo: {
    name: 'Bongo Battle',
    by: 'Big Bongo',
    style: 'calypso',
    boss: 'bongo',
    bpm: 108,
    meter: 4,
    key: 0,
    parts: {
      C1: { from: 60, call: true, tune: 'c4 r g r | c c g2 |', chords: 'C | G C |' },
      R1: { like: 'C1' },
      C2: { from: 60, call: true, tune: 'c8 c g4 c8 c g4 | c4 g c2 |', chords: 'C | G C |' },
      R2: { like: 'C2' },
      C3: { from: 64, call: true, tune: 'e8 g e g c,4 c | e8 g e g c,2 |', chords: 'C | C |' },
      R3: { like: 'C3' },
      C4: { from: 67, call: true, tune: 'g8 g e e c c e g | a a g e c2 |', chords: 'C | F C |' },
      R4: { like: 'C4' },
      C5: { from: 60, call: true, tune: 'c8 e g e c e g4 | a8 g e c g\'2 |', chords: 'C | F G |' },
      R5: { like: 'C5' },
      C6: { from: 60, call: true, tune: 'c8 d e g a g e d | c4 g c2 |', chords: 'C G | C |' },
      R6: { like: 'C6' },
      C7: { from: 72, call: true, tune: 'c8 c a a g g e e | g4 e c2 |', chords: 'F C | G C |' },
      R7: { like: 'C7' },
      C8: { from: 60, call: true, tune: 'c8 e g c e c g e | c4 g\' c2 |', chords: 'C | G C |' },
      R8: { like: 'C8' },
    },
    form: ['C1', 'R1', 'C2', 'R2', 'C3', 'R3', 'C4', 'R4', 'C5', 'R5', 'C6', 'R6', 'C7', 'R7', 'C8', 'R8'],
  },

  // ------------------------------------------------ Whistling Woods

  jacques: {
    name: 'Frère Jacques',
    by: 'an old French round',
    style: 'folk',
    bpm: 108,
    meter: 4,
    key: 7,
    // (The band sings it as a round: a second voice two bars behind.)
    round: 2,
    parts: {
      A: { from: 60, tune: 'c4 d e c | c d e c | e f g2 | e4 f g2 | g8 a g f e4 c | g\'8 a g f e4 c | c g c2 | c4 g c2 |', chords: 'C | C | C | C | C | C | C G C C | C G C C |' },
    },
    form: 'AAAA',
  },
  joy: {
    name: 'Ode to Joy',
    by: 'Ludwig van Beethoven',
    style: 'folk',
    bpm: 112,
    meter: 4,
    key: 2,
    parts: {
      A: { from: 64, tune: 'e4 e f g | g f e d | c c d e | e4. d8 d2 |', chords: 'C | G | C | G |' },
      B: { from: 64, tune: 'e4 e f g | g f e d | c c d e | d4. c8 c2 |', chords: 'C | G | C | G C |' },
      C: { from: 62, tune: 'd4 d e c | d e8 f e4 c | d e8 f e4 d | c d g,2 |', chords: 'G C | G C | G C | C G |' },
      D: { from: 55, tune: 'e\'4 e f g | g f e d | c c d e | d4. c8 c2 |', chords: 'C | G | C | G C |' },
    },
    form: 'ABCDABCD',
  },
  doodle: {
    name: 'Yankee Doodle',
    by: 'an old American tune',
    style: 'folk',
    bpm: 120,
    meter: 4,
    key: 5,
    parts: {
      A: { from: 60, tune: 'c8 c d e c e d g, | c c d e c4 b | c8 c d e f e d c | b g a b c4 c |', chords: 'C | C G | C F | G C |' },
      B: { from: 69, tune: 'a8. b16 a8 g a b c4 | g8. a16 g8 f e4 g | a8. b16 a8 g a b c a | g c b d c4 c |', chords: 'F | C | F | G C |' },
    },
    form: 'ABABABAB',
  },
  hoot: {
    name: 'Hoot’s Night Song',
    by: 'Professor Hoot',
    style: 'folk',
    boss: 'hoot',
    bpm: 112,
    meter: 4,
    key: 0,
    parts: {
      C1: { from: 69, call: true, tune: 'a4 e a2 | g4 e a2 |', chords: 'Am | G Am |' },
      R1: { like: 'C1' },
      C2: { from: 69, call: true, tune: 'a8 a e4 a8 a e4 | c8 b a g a2 |', chords: 'Am | G Am |' },
      R2: { like: 'C2' },
      C3: { from: 72, call: true, tune: 'c4 b a e | f e8 d e2 |', chords: 'Am | F E |' },
      R3: { like: 'C3' },
      C4: { from: 69, call: true, tune: 'a8 c e c a c e4 | d8 c b g a2 |', chords: 'Am | G Am |' },
      R4: { like: 'C4' },
      C5: { from: 76, call: true, tune: 'e4 e8 d c4 c8 b | a4 e\' a2 |', chords: 'Am | Dm Am |' },
      R5: { like: 'C5' },
      C6: { from: 69, call: true, tune: 'a8 b c d e d c b | c a b g a2 |', chords: 'Am G | F E Am Am |' },
      R6: { like: 'C6' },
      C7: { from: 64, call: true, tune: 'e8 a a b c b a e | f d e e a2 |', chords: 'Am | Dm E Am Am |' },
      R7: { like: 'C7' },
      C8: { from: 69, call: true, tune: 'a8 e\' d c b a g b | a4 e a2 |', chords: 'Am G | E Am |' },
      R8: { like: 'C8' },
    },
    form: ['C1', 'R1', 'C2', 'R2', 'C3', 'R3', 'C4', 'R4', 'C5', 'R5', 'C6', 'R6', 'C7', 'R7', 'C8', 'R8'],
  },

  // ------------------------------------------------ Oompah Square

  saints: {
    name: 'When the Saints Go Marching In',
    by: 'an old marching song',
    style: 'march',
    bpm: 112,
    meter: 4,
    key: 5,
    parts: {
      A: { from: 60, tune: 'r4 c e f | g1 | r4 c, e f | g1 | r4 c, e f | g2 e | c e | d1 |', chords: 'C | C | C | C | C | C | C | G7 |' },
      B: { from: 62, tune: 'r4 e e d | c2. c4 | e2 g4 g | f1 | r4 e f g | e2 c | d1 | c1 |', chords: 'C | C | C7 | F | C | C | G7 | C |' },
    },
    form: 'ABAB',
  },
  parade: {
    name: 'The Oompah Parade',
    by: 'the Oompah Square Band',
    style: 'march',
    bpm: 120,
    meter: 4,
    key: 3,
    parts: {
      A: { from: 67, tune: 'g4 c, e g | c2 g | a4 g f e | d2. r4 | f4 d f a | g2 e | f4 e d g, | c2. r4 |', chords: 'C | C | F C | G7 | G7 | C | F G7 | C |' },
      B: { from: 72, tune: 'c8 c c4 g c | e2 c | d8 d d4 b g | c2. r4 | a8 a a4 f a | g2 e4 c | d e f g | c,2. r4 |', chords: 'C | C | G7 | C | F | C | G7 | C |' },
    },
    form: 'ABAB',
  },
  cancan: {
    name: 'The Can-Can',
    by: 'Jacques Offenbach',
    style: 'march',
    bpm: 126,
    meter: 4,
    key: 0,
    parts: {
      A: { from: 67, tune: 'g4 g a8 c b a | d4 d d8 e b c | a4 a a8 c b a | g g\' f e d c b a | g4 g a8 c b a | d4 d d8 e b c | a8 d c e d f e d | c4 g c r |', chords: 'C | G | F | G7 | C | G | F G7 | C |' },
    },
    form: 'AAAA',
  },
  oompah: {
    name: 'The Sergeant’s March',
    by: 'Sergeant Oompah',
    style: 'march',
    boss: 'oompah',
    bpm: 116,
    meter: 4,
    key: 5,
    parts: {
      C1: { from: 57, call: true, tune: 'a4 a e\' a, | c8 c b4 a2 |', chords: 'Am | E Am |' },
      R1: { like: 'C1' },
      C2: { from: 57, call: true, tune: 'a8 a c c e e c c | d d b b a2 |', chords: 'Am | E Am |' },
      R2: { like: 'C2' },
      C3: { from: 64, call: true, tune: 'e4 e8 e f4 e | d8 d d d e2 |', chords: 'Am | Dm E |' },
      R3: { like: 'C3' },
      C4: { from: 57, call: true, tune: "a8 e' a c e c a e | f d b g a2 |", chords: 'Am | Dm Am |' },
      R4: { like: 'C4' },
      C5: { from: 69, call: true, tune: 'a4 g8 f e4 d8 c | b4 e a,2 |', chords: 'Am Dm | E Am |' },
      R5: { like: 'C5' },
      C6: { from: 57, call: true, tune: 'a8 a a c b b b d | c c c e d4 b |', chords: 'Am E | Am E |' },
      R6: { like: 'C6' },
      C7: { from: 64, call: true, tune: 'e8 f e d c d c b | a c e a, e\'2 |', chords: 'Am Dm | Am E |' },
      R7: { like: 'C7' },
      C8: { from: 57, call: true, tune: 'a8 c e a e c a c | b e b g a2 |', chords: 'Am | E Am |' },
      R8: { like: 'C8' },
    },
    form: ['C1', 'R1', 'C2', 'R2', 'C3', 'R3', 'C4', 'R4', 'C5', 'R5', 'C6', 'R6', 'C7', 'R7', 'C8', 'R8'],
  },

  // ------------------------------------------------ Disco Moon

  turkish: {
    name: 'Turkish March',
    by: 'Wolfgang Amadeus Mozart',
    style: 'disco',
    bpm: 112,
    meter: 4,
    key: 0,
    parts: {
      A: {
        from: 71,
        tune: "b16 a g# a c8 r d16 c b c e8 r | f16 e d# e b' a g# a b a g# a c4 | a8 c b a g a b a | g a b a g f# e4 | b16 a g# a c8 r d16 c b c e8 r | f16 e d# e b' a g# a b a g# a c4 | a8 b c b a g# a e | f d c4 b8. a16 a4 |",
        chords: 'Am | Am | Am | B7 Em | Am | Am | Am E | Dm Am E Am |',
      },
    },
    form: 'AAAA',
  },
  elise: {
    name: 'Für Elise',
    by: 'Ludwig van Beethoven',
    style: 'disco',
    bpm: 132,
    meter: 3,
    key: 0,
    parts: {
      A: { from: 76, tune: 'e8 d# e b d c | a4 r8 c, e a | b4 r8 e, g# b | c4 r8 e, e\' d# | e d# e b d c | a4 r8 c, e a | b4 r8 e, c\' b | a4 r8 b c d |', chords: 'Am | Am | E | Am | Am | Am | E | Am |' },
      B: { from: 74, tune: 'e4. g8 f e | d4. f8 e d | c4. e8 d c | b4 r8 e, e\' d# | e d# e b d c | a4 r8 c, e a | b4 r8 e, c\' b | a2. |', chords: 'C | G | Am | E | Am | Am | E | Am |' },
    },
    form: 'ABABA',
  },
  boogie: {
    name: 'Moonwalk Boogie',
    by: 'the Disco Moon Band',
    style: 'disco',
    bpm: 120,
    meter: 4,
    key: 0,
    parts: {
      A: { from: 64, tune: 'e8 g a4 g8 e d4 | e8 g a c b a g4 | e8 g a4 g8 e d c | d e g e d2 |', chords: 'Am | Am | F | G |' },
      B: { from: 72, tune: 'c8 c c d e4 c | d8 d d e g4 d | e8 e d c a4 c | b8 a g a b2 |', chords: 'F | G | Am | E |' },
    },
    form: 'AABAAB',
  },
  static: {
    name: 'Static Shock',
    by: 'DJ Static',
    style: 'disco',
    boss: 'static',
    bpm: 124,
    meter: 4,
    key: 4,
    parts: {
      C1: { from: 57, call: true, tune: 'a8 a a c a a d c | a a g a a2 |', chords: 'Am | G Am |' },
      R1: { like: 'C1' },
      C2: { from: 57, call: true, tune: 'a8 c e a e c a c | g b d g d b g b |', chords: 'Am | G |' },
      R2: { like: 'C2' },
      C3: { from: 64, call: true, tune: 'e8 e r e d d r d | c c d e a,2 |', chords: 'Am | F Am |' },
      R3: { like: 'C3' },
      C4: { from: 69, call: true, tune: 'a8 g e d c d e g | a4 a8 g e2 |', chords: 'Am | F Am |' },
      R4: { like: 'C4' },
      C5: { from: 57, call: true, tune: 'a16 a a8 c e a, a c e | g,16 g g8 b d g, g b d |', chords: 'Am | G |' },
      R5: { like: 'C5' },
      C6: { from: 64, call: true, tune: 'e8 d e g a g e d | c d e c a2 |', chords: 'Am | F Am |' },
      R6: { like: 'C6' },
      C7: { from: 69, call: true, tune: 'a8 a\' g e d e g a | e d c d a2 |', chords: 'Am | G Am |' },
      R7: { like: 'C7' },
      C8: { from: 57, call: true, tune: 'a8 c e g a g e c | d e g e a2 |', chords: 'Am | G Am |' },
      R8: { like: 'C8' },
    },
    form: ['C1', 'R1', 'C2', 'R2', 'C3', 'R3', 'C4', 'R4', 'C5', 'R5', 'C6', 'R6', 'C7', 'R7', 'C8', 'R8'],
  },

  // ------------------------------------------------ Humdrum Hall

  mountain: {
    name: 'In the Hall of the Mountain King',
    by: 'Edvard Grieg',
    style: 'organ',
    bpm: 100,
    meter: 4,
    key: 2,
    parts: {
      A: { from: 57, tune: 'a8 b c d e c e4 | d#8 b d#4 d8 b d4 | a8 b c d e c e a | g e c e g2 | e8 f# g a b g b4 | a#8 f# a#4 a8 f# a4 | e8 f# g a b g b e | d b g b d2 |', chords: 'Am | B7 E7 | Am | C | Em | F#7 B7 | Em | G |' },
    },
    form: ['A@100', 'A@112', 'A@126', 'A@142'],
  },
  toccata: {
    name: 'Toccata in D Minor',
    by: 'Johann Sebastian Bach',
    style: 'organ',
    // (Its runs of sixteenths just slow enough to be played, every one, on
    // the last stage: 179 ms apart.)
    bpm: 84,
    meter: 4,
    key: 0,
    parts: {
      A: { from: 81, tune: 'a16 g a2.. | g16 f e d c#4 d2 | a16 g a2.. | e8 f c#4 d2 | a16 g a2.. | g16 f e d c#4 d2 | c#8 e g bb c# e g bb | a1 |', chords: 'Dm | A Dm | Dm | A Dm | Dm | A Dm | A7 | A |' },
      B: { from: 69, tune: "a16 g a f g f g e f e f d e d e c# | d8 a' f d a2 | g'16 f g e f e f d e d e c# d c# d a | bb'8 g e c# a2 | d16 e f g a bb c# d e f g a bb a g f | e d c# bb a g f e d4 r | a8 d f a c# e g bb | a1 |", chords: 'Dm | Dm | A7 Dm | A7 | Dm | A7 Dm | A7 | A |' },
    },
    form: 'ABA',
    // (It ends where it began, on D minor.)
    end: 'Dm',
  },
  waltz: {
    name: 'The Humdrum Waltz',
    by: 'Lord Humdrum',
    style: 'organ',
    bpm: 144,
    meter: 3,
    key: 0,
    parts: {
      A: { from: 69, tune: 'a4 c e | a2 g4 | f e d | e2. | d4 f a | d,2 c4 | b a g# | a2. |', chords: 'Am | Am | Dm | E | Dm | Dm | E | Am |' },
      B: { from: 76, tune: 'e4 e f | e d c | d d e | d c b | c c d | c b a | b a g# | a2. |', chords: 'Am | Am | G | G | F | Am | E | Am |' },
    },
    form: 'AABAAB',
  },
  humdrum: {
    name: 'The Humdrum Symphony',
    by: 'Lord Humdrum',
    style: 'organ',
    boss: 'humdrum',
    bpm: 120,
    meter: 4,
    key: 0,
    parts: {
      C1: { from: 62, call: true, tune: "d4 a' f d | c#8 d e c# d2 |", chords: 'Dm | A Dm |' },
      R1: { like: 'C1' },
      C2: { from: 62, call: true, tune: "d8 d a' a f f d d | e f e c# d2 |", chords: 'Dm | A Dm |' },
      R2: { like: 'C2' },
      C3: { from: 69, call: true, tune: "a16 g a8 f d a'16 g a8 f d | bb'8 a g f e c# d4 |", chords: 'Dm | Gm A Dm Dm |' },
      R3: { like: 'C3' },
      C4: { from: 62, call: true, tune: 'd8 f a d c a f a | bb g e c# d2 |', chords: 'Dm F | Gm A |' },
      R4: { like: 'C4' },
      C5: { from: 74, call: true, tune: 'd8 c bb a g f e d | c# e a, c# d2 |', chords: 'Dm Gm | A Dm |' },
      R5: { like: 'C5' },
      C6: { from: 62, call: true, tune: 'd16 e f g a8 f d16 e f g a8 d | c#16 d e f g8 e a,2 |', chords: 'Dm | A |' },
      R6: { like: 'C6' },
      C7: { from: 69, call: true, tune: 'a8 a bb a g g a g | f e d c# d2 |', chords: 'Dm Gm | A Dm |' },
      R7: { like: 'C7' },
      C8: { from: 62, call: true, tune: 'd8 f a d a f d f | e c# a c# d2 |', chords: 'Dm | Dm |' },
      R8: { like: 'C8' },
    },
    form: ['C1', 'R1', 'C2', 'R2', 'C3', 'R3', 'C4', 'R4', 'C5', 'R5', 'C6', 'R6', 'C7', 'R7', 'C8', 'R8'],
  },
};

// Which songs each chapter of Melody Isle plays, in the order they are
// played: the boss's last.
export const CHAPTER_SONGS = {
  bongo: ['twinkle', 'bridge', 'macdonald', 'bongo'],
  whistle: ['jacques', 'joy', 'doodle', 'hoot'],
  oompah: ['saints', 'parade', 'cancan', 'oompah'],
  disco: ['turkish', 'elise', 'boogie', 'static'],
  humdrum: ['mountain', 'toccata', 'waltz', 'humdrum'],
};
