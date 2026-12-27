// Draws the album cover. The barbell carries the workout's real top weight.
import { random } from "./song.js";

const SIZE = 1000;
const INKS = {
  "Doom metal": ["#1a2412", "#6f8a3a", "#d9e8a0"],
  "Groove metal": ["#2a0d08", "#b8391b", "#ffc27a"],
  "Thrash metal": ["#0d1a2b", "#2f7fb8", "#d6f1ff"],
  "Speed metal": ["#25082a", "#a72fa0", "#ffd0f4"],
  "Drone metal": ["#16161a", "#6b6b78", "#e6e6ee"],
};
const PLATES = [
  [25, "#b3261e", 150], [20, "#24508f", 150], [15, "#c69a1b", 132], [10, "#2f7a3d", 112], [5, "#d8d4c8", 84], [2.5, "#3a3a3a", 66], [1.25, "#8d8d8d", 52],
];

/** Plates for one side of a 20 kg bar, heaviest first, never above the real weight. */
export function platesFor(kg) {
  let side = (kg - 20) / 2;
  const list = [];
  for (const [weight, colour, height] of PLATES)
    while (side >= weight - 1e-6 && list.length < 9) {
      list.push({ weight, colour, height });
      side -= weight;
    }
  return list;
}

function fit(ctx, text, font, size, width) {
  do ctx.font = `${size}px ${font}`;
  while (ctx.measureText(text).width > width && (size -= 2) > 14);
  return size;
}

function ridge(ctx, rng, base, height, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, SIZE);
  for (let x = 0; x <= SIZE; x += 25) ctx.lineTo(x, base - Math.abs(Math.sin(x / 90 + rng() * 0.8)) * height * (0.5 + rng() * 0.6));
  ctx.lineTo(SIZE, SIZE);
  ctx.fill();
}

function bolt(ctx, rng, x, y, reach, width) {
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  while (y < reach) {
    x += (rng() - 0.5) * 70;
    y += 18 + rng() * 30;
    ctx.lineTo(x, y);
    if (width > 2 && rng() < 0.16) {
      ctx.stroke();
      bolt(ctx, rng, x, y, y + 90, width / 2);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  }
  ctx.stroke();
}

function skull(ctx, x, y, r, bone, dark, rng) {
  ctx.fillStyle = bone;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.72, y + r * 0.45);
  ctx.lineTo(x - r * 0.5, y + r * 1.32);
  ctx.lineTo(x + r * 0.5, y + r * 1.32);
  ctx.lineTo(x + r * 0.72, y + r * 0.45);
  ctx.fill();
  ctx.fillStyle = dark;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.12, y + r * 0.16);
    ctx.lineTo(x + side * r * 0.72, y - r * 0.24);
    ctx.quadraticCurveTo(x + side * r * 0.82, y + r * 0.42, x + side * r * 0.4, y + r * 0.46);
    ctx.quadraticCurveTo(x + side * r * 0.1, y + r * 0.44, x + side * r * 0.12, y + r * 0.16);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.42);
  ctx.lineTo(x - r * 0.13, y + r * 0.72);
  ctx.lineTo(x + r * 0.13, y + r * 0.72);
  ctx.fill();
  for (let i = -3; i <= 3; i++) ctx.fillRect(x + i * r * 0.135 - r * 0.012, y + r * 0.93, r * 0.026, r * 0.39);
  ctx.fillRect(x - r * 0.48, y + r * 1.1, r * 0.96, r * 0.03);
  ctx.strokeStyle = dark;
  ctx.lineWidth = r * 0.025;
  ctx.beginPath();
  let cx = x + r * (rng() - 0.5) * 0.5, cy = y - r * 0.9;
  ctx.moveTo(cx, cy);
  for (let i = 0; i < 5; i++) ctx.lineTo((cx += (rng() - 0.5) * r * 0.3), (cy += r * 0.12));
  ctx.stroke();
}

const HEADGEAR = [
  function horns(ctx, x, y, r) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.55, y - r * 0.75);
      ctx.bezierCurveTo(x + side * r * 1.3, y - r * 0.9, x + side * r * 1.55, y - r * 1.5, x + side * r * 1.25, y - r * 2);
      ctx.bezierCurveTo(x + side * r * 1.9, y - r * 1.3, x + side * r * 1.6, y - r * 0.4, x + side * r * 0.88, y - r * 0.35);
      ctx.fill();
    }
  },
  function mohawk(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r * 0.6);
    for (let i = 0; i < 7; i++) {
      const middle = x + (i - 3) * r * 0.24;
      ctx.lineTo(middle + (i - 3) * r * 0.16, y - r * (1.85 - Math.abs(i - 3) * 0.13));
      ctx.lineTo(middle + r * 0.12, y - r * 0.95);
    }
    ctx.lineTo(x + r * 0.6, y - r * 0.6);
    ctx.fill();
  },
  function crown(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.85, y - r * 0.55);
    ctx.lineTo(x - r * 1.05, y - r * 1.6);
    for (let i = 0; i < 4; i++) {
      ctx.lineTo(x + (i - 1.5) * r * 0.5 - r * 0.02, y - r * 1.02);
      ctx.lineTo(x + (i - 1) * r * 0.5 + (i === 3 ? r * 0.05 : 0), y - r * (i === 1 ? 1.95 : 1.65));
    }
    ctx.lineTo(x + r * 0.85, y - r * 0.55);
    ctx.fill();
  },
  function hair(ctx, x, y, r) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.12);
      ctx.bezierCurveTo(x + side * r * 1.5, y - r * 1.4, x + side * r * 1.5, y + r * 0.3, x + side * r * 1.75, y + r * 1.5);
      for (let i = 1; i <= 4; i++) ctx.lineTo(x + side * r * (1.75 - i * 0.2), y + r * (i % 2 ? 1.05 : 1.45));
      ctx.lineTo(x + side * r * 0.7, y);
      ctx.fill();
    }
  },
];

function barbell(ctx, y, kg) {
  const steel = ctx.createLinearGradient(0, y - 9, 0, y + 9);
  steel.addColorStop(0, "#f2f2f2");
  steel.addColorStop(1, "#55585c");
  ctx.fillStyle = steel;
  ctx.fillRect(70, y - 8, SIZE - 140, 16);
  for (const side of [-1, 1]) {
    let x = SIZE / 2 + side * 205;
    ctx.fillStyle = "#c9ccd0";
    ctx.fillRect(x - 7, y - 22, 14, 44);
    x += side * 10;
    for (const plate of platesFor(kg)) {
      const width = plate.weight >= 10 ? 21 : 13;
      ctx.fillStyle = plate.colour;
      ctx.strokeStyle = "#0b0b0b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(side > 0 ? x : x - width, y - plate.height, width, plate.height * 2, 6);
      ctx.fill();
      ctx.stroke();
      x += side * (width + 1);
    }
  }
}

export function drawCover(canvas, song, band, weightLabel) {
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  const rng = random(song.seed);
  const [dark, glow, bone] = INKS[song.genre];
  const sky = ctx.createRadialGradient(500, 470, 60, 500, 500, 720);
  sky.addColorStop(0, glow);
  sky.addColorStop(0.55, dark);
  sky.addColorStop(1, "#050505");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.strokeStyle = bone;
  ctx.globalAlpha = 0.75;
  bolt(ctx, rng, 90 + rng() * 120, 0, 640, 5);
  bolt(ctx, rng, 800 + rng() * 120, 0, 640, 5);
  ctx.globalAlpha = 1;
  ridge(ctx, rng, 760, 120, dark);
  ridge(ctx, rng, 860, 110, "#070707");

  ctx.fillStyle = "#0a0a0a";
  HEADGEAR[song.seed % HEADGEAR.length](ctx, 500, 445, 145);
  skull(ctx, 500, 445, 145, bone, "#0a0a0a", rng);
  barbell(ctx, 672, song.top);

  // Print grain, so that it looks like a sleeve that lived in a gym bag
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rng() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.16)";
    ctx.fillRect(rng() * SIZE, rng() * SIZE, 1 + rng() * 3, 1 + rng() * 3);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fit(ctx, band, '"Metal Mania"', 128, 900);
  ctx.lineJoin = "round";
  ctx.lineWidth = 18;
  ctx.strokeStyle = "#050505";
  ctx.strokeText(band, 500, 104);
  ctx.fillStyle = bone;
  ctx.fillText(band, 500, 104);

  fit(ctx, song.title, '"Metal Mania"', 66, 880);
  ctx.lineWidth = 12;
  ctx.strokeText(song.title, 500, 880);
  ctx.fillText(song.title, 500, 880);
  ctx.font = '500 30px "Barlow Condensed"';
  const line = [song.genre, song.top ? `heaviest set ${weightLabel}` : null, `${song.totalReps} reps`].filter(Boolean).join("  ·  ");
  ctx.lineWidth = 8;
  ctx.strokeText(line, 500, 946);
  ctx.fillText(line, 500, 946);
}
