// Turns a Hevy workout into the score of a heavy metal song.
// Everything here is decided by the workout itself, so the same workout always gives the same song.

export const STEPS = 16; // sixteenth notes in a bar

export function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// The heaviest set of the workout decides how low the guitars are tuned. Notes are MIDI numbers.
const TUNINGS = [
  { from: 0, name: "E standard", root: 40 },
  { from: 60, name: "Drop D", root: 38 },
  { from: 100, name: "Drop C", root: 36 },
  { from: 140, name: "Drop B", root: 35 },
  { from: 180, name: "Drop A", root: 33 },
];

// The usual number of reps decides the genre and the speed.
const GENRES = [
  { upTo: 5, name: "Doom metal", bpm: 84 },
  { upTo: 8, name: "Groove metal", bpm: 118 },
  { upTo: 12, name: "Thrash metal", bpm: 164 },
  { upTo: Infinity, name: "Speed metal", bpm: 196 },
];
const DRONE = { name: "Drone metal", bpm: 72 };

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const largest = (list) => list.reduce((a, b) => Math.max(a, b), 0);
const isWarmup = (set) => set.type === "warmup";

/** The best weight for each exercise before this workout, from the older workouts in the list. */
export function bestBefore(workouts, workout) {
  const best = new Map();
  for (const other of workouts) {
    if (!(Date.parse(other.start) < Date.parse(workout.start))) continue;
    for (const exercise of other.exercises)
      for (const set of exercise.sets)
        if (!isWarmup(set) && set.weight > 0 && set.reps > 0)
          best.set(exercise.id, Math.max(best.get(exercise.id) ?? 0, set.weight));
  }
  return best;
}

/** A riff belongs to its exercise: your bench press sounds the same every week, only heavier. */
function makeRiff(exercise) {
  const rng = random(hash(exercise.title.toLowerCase()));
  const scale = pick(rng, [
    [0, 1, 3, 5, 7, 8, 10],
    [0, 2, 3, 5, 7, 8, 10],
    [0, 1, 3, 6, 7, 8, 10],
  ]);
  return {
    scale,
    degrees: [0, pick(rng, [1, 2, 3]), pick(rng, [0, 4, 5]), pick(rng, [1, 2, 6])],
  };
}

/** Spreads a set's reps over the bar. Every rep is exactly one hit. */
export function placeReps(reps, steps) {
  return Array.from({ length: reps }, (_, i) => Math.floor((i * steps) / reps));
}

const DIVISIONS = 32; // the fastest notes a bar may hold

function repBar(set, exercise, riff, top, isRecord) {
  const bars = Math.min(4, Math.ceil(set.reps / DIVISIONS));
  const reps = Math.min(set.reps, bars * DIVISIONS);
  const steps = bars * STEPS;
  // Up to 16 hits fit on sixteenth notes. More than that needs thirty-seconds.
  const grid = reps <= steps ? 1 : 2;
  const hits = placeReps(reps, steps * grid).map((at) => at / grid);
  // The heaviest set of the exercise is played on the lowest string.
  const share = top > 0 && set.weight > 0 ? set.weight / top : 1;
  const lift = share >= 0.95 ? 0 : share >= 0.8 ? 2 : share >= 0.6 ? 5 : 7;
  // The riff has four turns. The first hit of each turn rings, and the rest are muted chugs.
  const turn = (i) => Math.floor((i * 4) / reps);
  const notes = hits.map((at, i) => {
    const leads = i === 0 || turn(i) !== turn(i - 1);
    return {
      at,
      length: (hits[i + 1] ?? steps) - at,
      pitch: lift + (leads ? riff.scale[riff.degrees[turn(i)]] : 0),
      open: leads && (reps <= 6 || i > 0),
    };
  });
  return { bars, notes, solo: isRecord, growl: set.type === "failure", half: set.type === "dropset" };
}

const NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const spell = (n) => capital(NUMBERS[n] ?? String(n));

export function weightText(kg, unit = "kg") {
  const value = unit === "lbs" ? kg * 2.2046226 : kg;
  return `${Math.round(value * 10) / 10} ${unit}`;
}

const plain = (title) => title.replace(/\s*\(.*?\)\s*/g, " ").trim();

const WARMUPS = [
  (load, times) => `The iron sleeps... ${load}, ${times}`,
  (load, times) => `Softly now... ${load}, ${times}. It suspects nothing`,
  (load, times) => `A gentle ${load}. The calm before the grunting`,
  (load, times) => `${load}, ${times}... a hymn for cold knees`,
];
const LOADED = [
  (load, times) => `${times} the beast of ${load}!`,
  (load, times) => `${load}! ${times}! The floor remembers!`,
  (load, times, name) => `${times} I fed the ${name.toLowerCase()}!`,
  (load) => `Bow before ${load}!`,
  (load, times) => `${times}! And the man by the mirror saw NOTHING!`,
  (load) => `${load}! Forged in chalk! Racked by no one!`,
  (load, times) => `${times}! My pre-workout has become sentient!`,
  (load) => `${load}! The spotter weeps!`,
  (load, times) => `I said one more! I LIED! ${times}!`,
  (load) => `Three minutes of rest! ELEVEN on my phone! ${load}!`,
];
const UNLOADED = [
  (load, times) => `${times} against gravity itself!`,
  (load, times) => `No plates! No mercy! ${times}!`,
  (load, times) => `${times}, and only flesh to lift!`,
  (load, times) => `${times}! The planet was pushed away!`,
];
const FAILURES = [
  (load, times) => `${times} I rose. Then came FAILURE!`,
  (load, times) => `${times}! And then my arms resigned!`,
  (load, times) => `${times}! Tell my family... I skipped cardio!`,
];
const RECORDS = [
  (load) => `${load}! No mortal hands had moved it before!`,
  (load) => `${load}! CARVE IT INTO THE SQUAT RACK!`,
  (load) => `${load}! Somebody was filming, RIGHT?!`,
];
const TIMED = [
  (time, name) => `${name}. ${time} in the void`,
  (time, name) => `${time} of ${name.toLowerCase()}. Time itself has cramps`,
];

function duration(seconds) {
  if (!seconds) return "An age";
  if (seconds < 90) return `${Math.round(seconds)} seconds`;
  return `${Math.round(seconds / 60)} minutes`;
}

function lyric(set, exercise, choose, unit, isRecord) {
  const name = plain(exercise.title);
  const load = set.weight > 0 ? weightText(set.weight, unit) : null;
  if (!set.reps) return choose(TIMED)(duration(set.seconds), name);
  const times = set.reps === 1 ? "Once" : `${spell(set.reps)} times`;
  if (isRecord) return choose(RECORDS)(load);
  if (set.type === "failure") return choose(FAILURES)(load, times);
  if (set.type === "dropset") return `Strip the plates! ${times} more!`;
  if (isWarmup(set)) return choose(WARMUPS)(load ?? name, times.toLowerCase());
  return choose(load ? LOADED : UNLOADED)(load, times, name);
}

/** Goes through each list in a shuffled order, so no line comes back before the others have been sung. */
function lyricist(rng) {
  const left = new Map();
  return (list) => {
    if (!left.get(list)?.length) left.set(list, [...list]);
    const rest = left.get(list);
    return rest.splice(Math.floor(rng() * rest.length), 1)[0];
  };
}

const FIRST = "Iron Rusted Chalk Eternal Blackened Sweat Bent Cursed Hollow Molten Unracked Frozen Savage Grim".split(" ");
const SECOND = "Barbell Plates Collar Rack Tendon Bench Spotter Kettle Squat Locker Shaker Sleeve Callus Dumbbell".split(" ");
const THIRD = "Coven Tomb Prophecy Legion Funeral Throne Ritual Inquisition Horde Requiem Dynasty Abyss".split(" ");

function songTitle(workout, exercise, rng, unit, records) {
  const name = plain(exercise.title);
  const top = largest(exercise.sets.map((set) => set.weight ?? 0));
  const load = top > 0 ? weightText(top, unit) : name;
  if (records.length) return pick(rng, [`The Night ${load} Fell`, `${load} of Glory`]);
  return pick(rng, [
    `Curse of the ${name}`,
    `${name} Must Die`,
    `${load} Beneath the Earth`,
    `In the Shadow of the ${name}`,
    `${workout.title}: The Reckoning`,
    `Hymn to the ${name}`,
    `${name} of the Damned`,
    `I Was Born Under the ${name}`,
    `No Rest Day for the Wicked`,
    `They Buried Me at the ${name}`,
  ]);
}

/**
 * @param workout  {id, title, start, exercises: [{id, title, sets: [{type, weight, reps, seconds, meters}]}]}
 * @param best     Map of exercise id to the best earlier weight, from bestBefore()
 */
export function composeSong(workout, best = new Map(), unit = "kg") {
  const rng = random(hash(workout.id));
  const exercises = workout.exercises.filter((exercise) => exercise.sets.length);
  const sets = exercises.flatMap((exercise) => exercise.sets);
  const working = sets.filter((set) => !isWarmup(set));
  const reps = working.filter((set) => set.reps > 0).map((set) => set.reps);
  const top = largest(working.map((set) => set.weight ?? 0));

  const genre = reps.length ? GENRES.find((g) => median(reps) <= g.upTo) : DRONE;
  const tuning = [...TUNINGS].reverse().find((t) => top >= t.from);

  const choose = lyricist(rng);
  const sections = [];
  const records = [];
  for (const exercise of exercises) {
    const riff = makeRiff(exercise);
    const exerciseTop = largest(exercise.sets.map((set) => set.weight ?? 0));
    const earlier = best.get(exercise.id) ?? 0;
    let recordAt = -1;
    // On an assisted machine more weight means more help, so it can't set a record
    if (earlier > 0 && !/assisted/i.test(exercise.title)) {
      const beaten = exercise.sets.map((set) => (!isWarmup(set) && set.reps > 0 ? (set.weight ?? 0) : 0));
      const peak = largest(beaten);
      if (peak > earlier) recordAt = beaten.indexOf(peak);
    }
    exercise.sets.forEach((set, index) => {
      const isRecord = index === recordAt;
      if (isRecord) records.push({ exercise: exercise.title, weight: set.weight, before: earlier });
      const common = {
        exercise: exercise.title,
        firstOfExercise: index === 0,
        text: lyric(set, exercise, choose, unit, isRecord),
        reps: set.reps || 0,
        weight: set.weight ?? 0,
        warmup: isWarmup(set),
      };
      if (set.reps > 0) {
        sections.push({ kind: isWarmup(set) ? "clean" : "riff", ...common, ...repBar(set, exercise, riff, exerciseTop, isRecord) });
      } else {
        // Planks, runs and carries have no reps, so they ring out as one long drone.
        const bars = Math.min(4, Math.max(1, Math.round((set.seconds || 60) / 60)));
        const note = { at: 0, length: bars * STEPS, pitch: 0, open: true };
        sections.push({ kind: "drone", ...common, bars, notes: [note], solo: false, growl: false, half: false });
      }
    });
  }

  let bar = 0;
  const secondsPerBar = 240 / genre.bpm;
  for (const section of sections) {
    // Fast songs would be over in seconds, so each set is played twice: once for the lift, once for the glory
    if (genre.bpm > 150 && section.kind === "riff" && !section.half) {
      const length = section.bars * STEPS;
      section.notes = section.notes.concat(section.notes.map((note) => ({ ...note, at: note.at + length })));
      section.bars *= 2;
      section.played = 2;
    }
    section.start = bar * secondsPerBar;
    section.length = section.bars * (section.half ? 2 : 1) * secondsPerBar;
    bar += section.bars * (section.half ? 2 : 1);
  }

  const headliner = exercises.reduce(
    (a, b) => (largest(b.sets.map((s) => (s.weight ?? 0) * (s.reps ?? 0))) > largest(a.sets.map((s) => (s.weight ?? 0) * (s.reps ?? 0))) ? b : a),
    exercises[0],
  );
  return {
    id: workout.id,
    date: workout.start,
    workoutTitle: workout.title,
    title: headliner ? songTitle(workout, headliner, rng, unit, records) : "Four Minutes of Silence",
    genre: genre.name,
    bpm: genre.bpm,
    tuning: tuning.name,
    root: tuning.root,
    seed: hash(workout.id),
    sections,
    records,
    top,
    volume: working.reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0),
    totalReps: sets.reduce((sum, set) => sum + (set.reps ?? 0), 0),
    duration: bar * secondsPerBar + 3, // the last chord rings out
  };
}

/** One band per athlete, so the whole history reads like a discography. */
export function bandName(seed) {
  const rng = random(hash(seed));
  return `${pick(rng, FIRST)} ${pick(rng, SECOND)} ${pick(rng, THIRD)}`;
}
