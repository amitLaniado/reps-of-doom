// Plays a score with plucked strings, drums and a very angry voice. Plain arithmetic, no samples.
import { STEPS, random } from "./song.js";

export const RATE = 44100;
const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Second-order filter, coefficients from the Audio EQ Cookbook. */
function filter(buffer, type, freq, q = 0.707, gainDb = 0) {
  const w = (2 * Math.PI * freq) / RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = 10 ** (gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === "low") {
    [b0, b1, b2, a0, a1, a2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  } else if (type === "high") {
    [b0, b1, b2, a0, a1, a2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  } else if (type === "band") {
    [b0, b1, b2, a0, a1, a2] = [alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha];
  } else {
    [b0, b1, b2, a0, a1, a2] = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
  }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buffer.length; i++) {
    const x = buffer[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    buffer[i] = y;
  }
  return buffer;
}

/** A plucked string (Karplus-Strong), added into the buffer. */
function pluck(out, start, seconds, midi, { level = 1, muted = false, bright = 0.6, rng }) {
  const period = RATE / frequency(midi) - 0.5;
  const size = Math.floor(period);
  const fraction = period - size;
  const line = new Float32Array(size + 1);
  let last = 0;
  for (let i = 0; i <= size; i++) line[i] = last = last * (1 - bright) + (rng() * 2 - 1) * bright;
  const loss = muted ? 0.982 : 0.998;
  const from = Math.max(0, Math.floor(start * RATE));
  const count = Math.min(out.length - from, Math.floor(seconds * RATE));
  const release = Math.min(count, 0.012 * RATE);
  let at = 0, previous = 0;
  for (let i = 0; i < count; i++) {
    const next = (at + 1) % (size + 1);
    const value = line[at] * fraction + line[next] * (1 - fraction);
    line[at] = loss * 0.5 * (value + previous);
    previous = value;
    at = next;
    out[from + i] += value * level * Math.min(1, (count - i) / release);
  }
}

function amplifier(buffer, drive) {
  filter(buffer, "high", 90);
  filter(buffer, "peak", 800, 0.7, 7);
  for (let i = 0; i < buffer.length; i++) buffer[i] = Math.tanh(buffer[i] * drive);
  filter(buffer, "high", 60);
  for (let i = 0; i < buffer.length; i++) buffer[i] = Math.tanh(buffer[i] * 2.2 + 0.08) - 0.08;
  // The loudspeaker cabinet does most of the work of making distortion sound like a guitar
  filter(buffer, "high", 75);
  filter(buffer, "peak", 110, 1, 4);
  filter(buffer, "peak", 420, 0.9, -5);
  filter(buffer, "peak", 2400, 1.1, 4);
  filter(buffer, "low", 4600, 0.8);
  filter(buffer, "low", 5200, 0.7);
  return buffer;
}

function drum(out, start, seconds, sample) {
  const from = Math.floor(start * RATE);
  const count = Math.min(out.length - from, Math.floor(seconds * RATE));
  for (let i = 0; i < count; i++) out[from + i] += sample(i / RATE);
}

function drums(length, rng) {
  const low = new Float32Array(length);
  const noise = new Float32Array(length);
  const metal = new Float32Array(length);
  return {
    low, noise, metal,
    kick: (t, level = 1) =>
      drum(low, t, 0.22, (s) =>
        level * (Math.sin(2 * Math.PI * (48 * s + 3.2 * (1 - Math.exp(-s * 38)))) * Math.exp(-s * 15) + (s < 0.004 ? (rng() - 0.5) * 1.6 : 0))),
    snare: (t, level = 1) => {
      drum(low, t, 0.14, (s) => level * 0.5 * Math.sin(2 * Math.PI * 188 * s) * Math.exp(-s * 26));
      drum(noise, t, 0.24, (s) => level * 0.75 * (rng() * 2 - 1) * Math.exp(-s * 17));
    },
    hat: (t, level = 0.2) => drum(metal, t, 0.06, (s) => level * (rng() * 2 - 1) * Math.exp(-s * 70)),
    crash: (t, level = 0.4) => drum(metal, t, 1.6, (s) => level * (rng() * 2 - 1) * Math.exp(-s * 2.8)),
  };
}

/** A growl: a rough low buzz pushed through the resonances of an open mouth. */
function growl(out, start, seconds, rng) {
  const count = Math.floor(seconds * RATE);
  const throat = new Float32Array(count);
  let phase = 0, jitter = 0;
  for (let i = 0; i < count; i++) {
    const s = i / RATE;
    if (i % 300 === 0) jitter = (rng() - 0.5) * 26;
    phase += (92 - 26 * (s / seconds) + jitter) / RATE;
    const envelope = Math.min(1, s / 0.05) * Math.min(1, (seconds - s) / 0.18);
    throat[i] = envelope * Math.tanh(3 * ((phase % 1) * 2 - 1) + 2.4 * (rng() * 2 - 1));
  }
  const voices = [[620, 5, 1], [1080, 7, 0.7], [2500, 8, 0.35]].map(([freq, q, level]) => {
    const voice = filter(Float32Array.from(throat), "band", freq, q);
    return voice.map((v) => v * level);
  });
  const from = Math.floor(start * RATE);
  for (let i = 0; i < count && from + i < out.length; i++)
    out[from + i] += Math.tanh(4 * (voices[0][i] + voices[1][i] + voices[2][i]));
}

const SOLO_SCALE = [0, 3, 5, 6, 7, 10, 12, 15, 17, 18, 19, 22, 24];

function solo(out, section, root, rng) {
  const notes = 16;
  const step = section.length / notes;
  let place = 4;
  let phase = 0;
  for (let n = 0; n < notes; n++) {
    place = Math.max(0, Math.min(SOLO_SCALE.length - 2, place + Math.floor(rng() * 6) - 2));
    if (n === notes - 1) place = SOLO_SCALE.length - 1;
    const target = frequency(root + (root < 38 ? 36 : 24) + SOLO_SCALE[place]);
    const from = Math.floor((section.start + n * step) * RATE);
    const held = n === notes - 1 ? step + 0.7 : step;
    const count = Math.floor(held * RATE);
    for (let i = 0; i < count && from + i < out.length; i++) {
      const s = i / RATE;
      const bend = 1 - 0.055 * Math.exp(-s * 45);
      const vibrato = 1 + 0.012 * Math.sin(2 * Math.PI * 6 * s) * Math.min(1, s * 5);
      phase = (phase + (target * bend * vibrato) / RATE) % 1;
      out[from + i] += (phase * 2 - 1) * Math.min(1, s / 0.004) * Math.min(1, (held - s) / 0.02);
    }
  }
}

function drumBar(kit, song, section) {
  const bar = 240 / song.bpm;
  const total = section.length / bar;
  if (section.firstOfExercise || section.solo) kit.crash(section.start);
  if (section.kind === "clean") {
    for (let q = 0; q < total * 4; q++) kit.hat(section.start + (q * bar) / 4, 0.12);
    return;
  }
  if (section.kind === "drone") {
    for (let b = 0; b < total; b++) kit.kick(section.start + b * bar);
    return;
  }
  const stretch = section.half ? 2 : 1;
  const sixteenth = bar / STEPS;
  // The kick drum follows the guitar, so every rep is felt twice
  for (const note of section.notes) kit.kick(section.start + note.at * sixteenth * stretch, 0.9);
  const perBar = section.notes.length / section.bars;
  for (let b = 0; b < total; b++) {
    const start = section.start + b * bar;
    const snares = section.half ? [8] : perBar >= 13 ? [2, 6, 10, 14] : perBar <= 5 ? [8] : [4, 12];
    for (const step of snares) kit.snare(start + step * sixteenth);
    for (let e = 0; e < 8; e++) kit.hat(start + e * 2 * sixteenth, e % 2 ? 0.12 : 0.22);
  }
}

/** Renders the song to two channels of samples between -1 and 1. */
export function render(song) {
  const length = Math.ceil(song.duration * RATE);
  const rng = random(song.seed);
  const guitars = [new Float32Array(length), new Float32Array(length)];
  const clean = new Float32Array(length);
  const bass = new Float32Array(length);
  const lead = new Float32Array(length);
  const voice = new Float32Array(length);
  const kit = drums(length, rng);
  const sixteenth = 15 / song.bpm;

  for (const section of song.sections) {
    const stretch = section.half ? 2 : 1;
    drumBar(kit, song, section);
    if (section.growl) growl(voice, section.start, Math.min(section.length, 2.4), rng);
    if (section.solo) solo(lead, section, song.root, rng);
    section.notes.forEach((note, index) => {
      const start = section.start + note.at * sixteenth * stretch;
      const seconds = note.length * sixteenth * stretch;
      const midi = song.root + note.pitch;
      if (section.kind === "clean") {
        const arpeggio = [12, 19, 24, 27, 24, 19][index % 6];
        pluck(clean, start, seconds + 0.6, song.root + arpeggio, { level: 0.5, bright: 0.45, rng });
        return;
      }
      guitars.forEach((guitar, side) => {
        const late = side ? 0.007 + rng() * 0.006 : rng() * 0.004;
        const detune = side ? 0.05 : -0.04;
        const options = { muted: !note.open, bright: note.open ? 0.6 : 0.3, rng };
        pluck(guitar, start + late, seconds, midi + detune, { level: 1, ...options });
        pluck(guitar, start + late, seconds, midi + 7 + detune, { level: 0.8, ...options });
        if (note.open) pluck(guitar, start + late, seconds, midi + 12 + detune, { level: 0.6, ...options });
      });
      pluck(bass, start, seconds, midi - 12 < 24 ? midi : midi - 12, { level: 1, muted: false, bright: 0.35, rng });
    });
  }

  if (song.sections.some((section) => section.kind !== "clean")) {
    const end = song.duration - 3;
    guitars.forEach((guitar, side) => {
      for (const [interval, level] of [[0, 1], [7, 0.8], [12, 0.6]])
        pluck(guitar, end, 3, song.root + interval + (side ? 0.05 : -0.04), { level, bright: 0.8, rng });
    });
    pluck(bass, end, 3, song.root, { level: 1, bright: 0.35, rng });
    kit.crash(end, 0.55);
    kit.kick(end);
  }

  guitars.forEach((guitar) => amplifier(guitar, 9));
  amplifier(lead, 3);
  filter(filter(bass, "low", 900), "high", 38);
  filter(kit.noise, "high", 900);
  filter(kit.metal, "high", 6500);
  filter(voice, "high", 150);

  const echo = Math.floor(sixteenth * 3 * RATE);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  let peak = 1e-6;
  for (let i = 0; i < length; i++) {
    const middle =
      Math.tanh(bass[i] * 1.6) * 0.42 + kit.low[i] * 0.85 + kit.noise[i] * 0.42 + kit.metal[i] * 0.3 + voice[i] * 0.42 + lead[i] * 0.4 + clean[i] * 0.55;
    const echoed = i > echo ? (lead[i - echo] * 0.16 + voice[i - echo] * 0.1 + clean[i - echo] * 0.2) : 0;
    left[i] = Math.tanh(0.7 * (middle + guitars[0][i] * 0.36 + guitars[1][i] * 0.06 + echoed));
    right[i] = Math.tanh(0.7 * (middle + guitars[1][i] * 0.36 + guitars[0][i] * 0.06 + echoed * 0.6));
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  for (let i = 0; i < length; i++) {
    const fade = Math.min(1, (length - i) / (RATE * 1.2));
    left[i] *= (0.95 / peak) * fade;
    right[i] *= (0.95 / peak) * fade;
  }
  return { left, right };
}

export function toWav({ left, right }) {
  const bytes = new ArrayBuffer(44 + left.length * 4);
  const view = new DataView(bytes);
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + left.length * 4, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, Math.round(left[i] * 32767), true);
    view.setInt16(46 + i * 4, Math.round(right[i] * 32767), true);
  }
  return bytes;
}
