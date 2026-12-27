import assert from "node:assert/strict";
import { test } from "node:test";
import { bestBefore, composeSong, placeReps } from "../public/song.js";
import { render, RATE, toWav } from "../public/synth.js";
import { platesFor } from "../public/cover.js";
import { demoWorkouts } from "../public/demo.js";

const workout = (sets, title = "Bench Press (Barbell)", id = "w", start = "2026-12-20T10:00:00Z") => ({
  id, title: "Test", start, exercises: [{ id: title, title, sets }],
});
const set = (weight, reps, type = "normal") => ({ type, weight, reps, seconds: 0 });

test("the same workout always gives the same song", () => {
  assert.deepEqual(composeSong(demoWorkouts[0]), composeSong(demoWorkouts[0]));
});

test("every rep is one hit, inside its section", () => {
  for (let reps = 1; reps <= 128; reps++) {
    const [section] = composeSong(workout([set(50, reps)])).sections;
    assert.equal(section.notes.length, reps * (section.played ?? 1), `${reps} reps`);
    const steps = section.bars * 16;
    section.notes.forEach((note, i) => {
      assert.ok(note.length > 0 && note.at + note.length <= steps, `${reps} reps, note ${i}`);
      if (i) assert.ok(note.at > section.notes[i - 1].at);
    });
  }
  assert.deepEqual(placeReps(4, 16), [0, 4, 8, 12]);
});

test("heavier workouts are tuned lower and fewer reps are slower", () => {
  assert.equal(composeSong(workout([set(180, 5)])).tuning, "Drop A");
  assert.equal(composeSong(workout([set(20, 5)])).tuning, "E standard");
  assert.ok(composeSong(workout([set(100, 5)])).bpm < composeSong(workout([set(100, 15)])).bpm);
});

test("only a heavier working set than before earns a solo", () => {
  const old = workout([set(100, 5), set(200, 5, "warmup")], undefined, "old", "2026-12-01T10:00:00Z");
  const solos = (sets, title) => {
    const now = workout(sets, title);
    const before = title ? workout([set(100, 5)], title, "old", "2026-12-01T10:00:00Z") : old;
    return composeSong(now, bestBefore([now, before], now)).sections.map((s) => s.solo);
  };
  assert.deepEqual(solos([set(100, 5), set(105, 3), set(110, 1), set(110, 1)]), [false, false, true, false]);
  assert.deepEqual(solos([set(100, 9)]), [false]);
  assert.deepEqual(solos([set(120, 3, "warmup")]), [false]);
  assert.deepEqual(solos([set(120, 3)], "Pull Up (Assisted)"), [false]);
  assert.equal(composeSong(workout([set(110, 1)])).records.length, 0, "a first workout has nothing to beat");
});

test("odd workouts still make a playable song", () => {
  const odd = [
    { id: "a", title: "Empty", start: "2026-12-20T10:00:00Z", exercises: [] },
    workout([{ type: "normal", weight: 0, reps: 0, seconds: 0 }], "Plank"),
    workout([{ type: "normal", weight: 0, reps: 0, seconds: 7200 }], "Running"),
    workout([set(0, 500)], "Push Up"),
    workout([set(400, 1, "dropset")], "深蹲"),
  ];
  for (const item of odd) {
    const song = composeSong(item);
    assert.ok(song.title);
    const { left } = render(song);
    assert.equal(left.length, Math.ceil(song.duration * RATE));
    assert.ok(left.every((v) => Number.isFinite(v) && Math.abs(v) <= 1), item.title);
  }
});

test("a set can be heard for as long as it lasts", () => {
  const song = composeSong(demoWorkouts[0], bestBefore(demoWorkouts, demoWorkouts[0]));
  const sound = render(song);
  for (const section of song.sections) {
    const part = sound.left.subarray(Math.floor(section.start * RATE), Math.floor((section.start + section.length) * RATE));
    assert.ok(Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length) > 0.01, section.text);
  }
  const wav = Buffer.from(toWav(sound));
  assert.equal(wav.toString("latin1", 0, 4), "RIFF");
  assert.equal(wav.length, 44 + sound.left.length * 4);
});

test("the barbell on the cover adds up", () => {
  const total = (kg) => 20 + 2 * platesFor(kg).reduce((sum, plate) => sum + plate.weight, 0);
  for (const kg of [20, 60, 100, 142.5, 220]) assert.equal(total(kg), kg);
  assert.deepEqual(platesFor(0), []);
});
