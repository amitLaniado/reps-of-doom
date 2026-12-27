// Invented workouts, so that anyone can listen without an account.
const set = (weight, reps, type = "normal") => ({ type, weight, reps, seconds: 0 });
const hold = (seconds) => ({ type: "normal", weight: null, reps: 0, seconds });
const day = (id, title, start, ...exercises) => ({
  id, title, start,
  exercises: exercises.map(([name, ...sets]) => ({ id: name, title: name, sets })),
});

export const demoWorkouts = [
  day("demo-5", "Leg Day", "2026-12-23T17:30:00Z",
    ["Squat (Barbell)", set(60, 5, "warmup"), set(100, 3, "warmup"), set(140, 5), set(150, 3), set(160, 2)],
    ["Romanian Deadlift (Barbell)", set(100, 8), set(110, 8), set(110, 7, "failure")],
    ["Leg Press (Machine)", set(220, 12), set(220, 11), set(160, 14, "dropset")],
    ["Plank", hold(90)]),
  day("demo-4", "Push", "2026-12-21T17:30:00Z",
    ["Bench Press (Barbell)", set(40, 8, "warmup"), set(80, 8), set(85, 8), set(90, 6)],
    ["Overhead Press (Barbell)", set(45, 8), set(47.5, 7), set(47.5, 6, "failure")],
    ["Triceps Pushdown", set(30, 12), set(30, 12), set(20, 15, "dropset")]),
  day("demo-3", "Arms of the Apocalypse", "2026-12-18T17:30:00Z",
    ["Bicep Curl (Dumbbell)", set(14, 12), set(14, 12), set(16, 10)],
    ["Hammer Curl (Dumbbell)", set(16, 12), set(16, 11), set(12, 18, "failure")],
    ["Skullcrusher (Barbell)", set(30, 12), set(30, 12), set(32.5, 10)]),
  day("demo-2", "Bodyweight Blitz", "2026-12-15T07:00:00Z",
    ["Push Up", set(null, 25), set(null, 22), set(null, 20)],
    ["Pull Up", set(null, 12), set(null, 10), set(null, 9, "failure")],
    ["Bodyweight Squat", set(null, 30), set(null, 30)]),
  day("demo-1", "Leg Day", "2026-12-09T17:30:00Z",
    ["Squat (Barbell)", set(60, 5, "warmup"), set(135, 5), set(145, 3), set(155, 2)],
    ["Leg Press (Machine)", set(200, 12), set(200, 12)]),
];
