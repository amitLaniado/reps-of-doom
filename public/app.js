import { bandName, bestBefore, composeSong, weightText } from "./song.js";
import { drawCover } from "./cover.js";
import { demoWorkouts } from "./demo.js";

const $ = (id) => document.getElementById(id);
const ERRORS = {
  setup: "Connecting to Hevy is not switched on yet. The sample songs still work.",
  state: "That sign-in took too long or started in another browser. Press Connect Hevy to try again.",
  denied: "Hevy was not connected. You can keep listening to the sample songs.",
  signin: "Hevy did not accept the sign-in. Press Connect Hevy to try again.",
  expired: "Your Hevy connection ran out. Press Connect Hevy to load your workouts again.",
  busy: "Hevy is getting too many requests. Wait a minute, then reload the page.",
  hevy: "Hevy did not answer. Reload the page to try again. Here are sample songs meanwhile.",
  empty: "Your Hevy account has no workouts yet. Log one and come back. Here are sample songs meanwhile.",
};

const audio = new Audio();
const worker = new Worker("worker.js", { type: "module" });
let workouts = [];
let band = "";
let song = null;
let lines = []; // the lyric element of each section
let ready = null; // promise of the current song's WAV address
let requests = 0;
let unit = "kg";
try {
  unit = localStorage.getItem("unit") === "lbs" ? "lbs" : "kg";
} catch { /* storage may be blocked, kg is fine */ }

function notice(text) {
  $("notice").hidden = !text;
  $("notice").textContent = text ?? "";
}

const compose = (workout) => composeSong(workout, bestBefore(workouts, workout), unit);
const cover = (canvas, item) => drawCover(canvas, item, band, weightText(item.top, unit));
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const date = (value) => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function forge(item) {
  const id = ++requests;
  return new Promise((resolve, reject) => {
    worker.addEventListener("message", function listen({ data }) {
      if (data.id !== id) return;
      worker.removeEventListener("message", listen);
      if (data.error) reject(new Error(data.error));
      else resolve(URL.createObjectURL(new Blob([data.wav], { type: "audio/wav" })));
    });
    worker.postMessage({ id, song: item });
  });
}

function showLyrics() {
  const rows = [];
  lines = [];
  for (const section of song.sections) {
    if (section.firstOfExercise) {
      const verse = document.createElement("li");
      verse.className = "verse";
      verse.textContent = section.exercise;
      rows.push(verse);
    }
    const line = document.createElement("li");
    line.classList.toggle("record", Boolean(section.solo));
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = section.text;
    button.addEventListener("click", () => play(section.start));
    line.append(button);
    lines.push(line);
    rows.push(line);
  }
  $("lyrics").replaceChildren(...rows);
  $("lyrics").scrollTop = 0;
}

function choose(workout) {
  audio.pause();
  if (audio.src) URL.revokeObjectURL(audio.src);
  audio.removeAttribute("src");
  song = compose(workout);
  ready = null;
  cover($("cover"), song);
  $("cover").setAttribute("aria-label", `Album cover: ${song.title} by ${band}`);
  $("band").textContent = band;
  $("title").textContent = song.title;
  const records = song.records.length;
  $("facts").textContent = [
    `${song.genre}, ${song.bpm} BPM, ${song.tuning}`,
    `${song.workoutTitle}, ${date(song.date)}`,
    records ? `${records} ${records === 1 ? "record" : "records"}` : null,
  ].filter(Boolean).join("  ·  ");
  showLyrics();
  progress();
  for (const item of $("albums").querySelectorAll("button"))
    item.toggleAttribute("aria-current", item.dataset.id === song.id);
}

/** Makes the sound once per song, the first time somebody asks for it. */
function load() {
  const current = song;
  ready ??= forge(current).then((url) => {
    if (song !== current) {
      URL.revokeObjectURL(url);
      return null;
    }
    audio.src = url;
    return url;
  });
  return ready;
}

async function play(from) {
  const button = $("play");
  if (!audio.src) button.textContent = "Tuning down...";
  button.disabled = !audio.src;
  try {
    if (!(await load())) return;
    if (from !== undefined) audio.currentTime = from;
    await audio.play();
  } catch (error) {
    console.error(error);
    ready = audio.src ? ready : null;
    // Some browsers only allow sound straight after a tap, so a second tap starts it
    notice(error.name === "NotAllowedError" ? "The song is ready. Press Unleash once more." : "The song could not be played. Press Unleash to try again.");
  } finally {
    button.disabled = false;
    label();
  }
}

function label() {
  $("play").textContent = audio.paused ? "Unleash" : "Silence";
}

function progress() {
  const at = audio.src ? audio.currentTime : 0;
  $("seek").value = song ? String((at / song.duration) * 1000) : "0";
  $("seek").setAttribute("aria-valuetext", clock(at));
  $("clock").textContent = clock(at);
  const playing = audio.src && (at > 0 || !audio.paused);
  for (const [index, section] of (song?.sections ?? []).entries()) {
    const line = lines[index];
    const now = Boolean(playing) && at >= section.start && at < section.start + section.length;
    if (now && !line.classList.contains("now")) {
      const box = $("lyrics");
      box.scrollTop = line.offsetTop - box.clientHeight / 3;
    }
    line.classList.toggle("now", now);
  }
}

function tick() {
  progress();
  if (!audio.paused) requestAnimationFrame(tick);
}

function save(url, name) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}
const fileName = () => song.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase() || "song";

function showAlbums() {
  $("albums").replaceChildren(
    ...workouts.map((workout) => {
      const item = compose(workout);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.id = item.id;
      const art = document.createElement("canvas");
      const big = document.createElement("canvas");
      cover(big, item);
      art.width = art.height = 360;
      art.getContext("2d").drawImage(big, 0, 0, 360, 360);
      const name = document.createElement("b");
      name.textContent = item.title;
      const day = document.createElement("span");
      day.textContent = `${item.workoutTitle}, ${date(item.date)}`;
      button.append(art, name, day);
      button.addEventListener("click", () => {
        choose(workout);
        $("title").scrollIntoView({ block: "center" });
        play();
      });
      const row = document.createElement("li");
      row.append(button);
      return row;
    }),
  );
}

function open(list, isDemo, connected) {
  workouts = list.filter((workout) => workout.exercises.some((exercise) => exercise.sets.length));
  // The oldest loaded workout names the band, so the name stays put while you listen
  band = bandName(isDemo ? "demo" : workouts.at(-1).id);
  $("list-title").textContent = isDemo ? "Sample songs" : "Your discography";
  $("list-note").textContent = isDemo
    ? `Made from invented workouts.${connected ? "" : " Connect Hevy to hear your own."}`
    : `Your latest ${workouts.length} workouts. A record means more weight than in any earlier workout shown here.`;
  showAlbums();
  choose(workouts[0]);
}

$("play").addEventListener("click", () => (audio.paused ? play() : audio.pause()));
$("seek").addEventListener("change", (event) => play((event.target.value / 1000) * song.duration));
audio.addEventListener("play", () => { notice(null); label(); tick(); });
audio.addEventListener("pause", label);
audio.addEventListener("ended", () => { audio.currentTime = 0; label(); progress(); });
$("save-song").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const url = await load();
    if (url) save(url, `${fileName()}.wav`);
  } catch {
    ready = null;
    notice("The song could not be saved. Try again.");
  } finally {
    button.disabled = false;
  }
});
$("save-cover").addEventListener("click", () => {
  $("cover").toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    save(url, `${fileName()}.png`);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  });
});
function showUnit() {
  $("unit").textContent = unit;
  $("unit").setAttribute("aria-label", `Weights in ${unit}. Press to switch.`);
}
$("unit").addEventListener("click", () => {
  unit = unit === "kg" ? "lbs" : "kg";
  try { localStorage.setItem("unit", unit); } catch { /* the choice just won't be remembered */ }
  showUnit();
  const id = song.id;
  showAlbums();
  choose(workouts.find((workout) => workout.id === id));
});
$("disconnect").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/logout", { method: "POST" });
    if (!response.ok) throw new Error();
    location.assign("/");
  } catch {
    notice("Could not disconnect. Check your connection and try again.");
  }
});

showUnit();
await Promise.all([document.fonts.load('40px "Metal Mania"'), document.fonts.load('500 30px "Barlow Condensed"')]).catch(() => {});

const reason = new URLSearchParams(location.search).get("error");
if (reason) {
  history.replaceState(null, "", "/");
  notice(ERRORS[reason]);
}
let answer = {};
try {
  answer = await (await fetch("/api/workouts")).json();
} catch { /* without the server the sample songs still work */ }
$("connect").hidden = Boolean(answer.connected);
$("disconnect").hidden = !answer.connected;
const mine = (answer.workouts ?? []).filter((workout) => workout.exercises.some((exercise) => exercise.sets.length));
if (answer.error) notice(ERRORS[answer.error]);
else if (answer.connected && !mine.length) notice(ERRORS.empty);
open(mine.length ? mine : demoWorkouts, !mine.length, answer.connected);
