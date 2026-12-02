// The circuit: a closed Catmull-Rom loop sampled into a dense polyline.
// Everything about position on track — progress, lap counting, AI racing
// line, off-track checks — comes from these samples.

import { TRACK_POINTS, GAME } from './config.js';

const SAMPLES_PER_SPAN = 24;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SPAN; k++) {
      raw.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SPAN));
    }
  }
  // Cumulative length and a unit tangent per sample.
  const samples = [];
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    samples.push({ x: a[0], y: a[1], dist: total, tx: dx / len, ty: dy / len });
    total += len;
  }
  return { samples, length: total };
}

export const TRACK = buildSamples();

// Fractional progress 0..1 around the loop from a sample index.
function sampleAt(distance) {
  const { samples, length } = TRACK;
  const d = ((distance % length) + length) % length;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].dist <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const span = (b.dist - a.dist + length) % length || 1;
  const f = Math.min(1, Math.max(0, (d - a.dist) / span));
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    tx: a.tx + (b.tx - a.tx) * f,
    ty: a.ty + (b.ty - a.ty) * f,
    angle: Math.atan2(a.ty + (b.ty - a.ty) * f, a.tx + (b.tx - a.tx) * f),
    index: lo,
  };
}

export function pointAt(distance) {
  return sampleAt(distance);
}

export function pointAtProgress(progress) {
  return sampleAt(progress * TRACK.length);
}

// Curvature ahead: how sharply the track bends in the next stretch, as a
// 0..1 tightness used by the AI to pick a corner speed.
export function bendAhead(distance, lookAhead) {
  const a = sampleAt(distance);
  const b = sampleAt(distance + lookAhead);
  const dot = a.tx * b.tx + a.ty * b.ty;
  return Math.min(1, Math.max(0, (1 - dot) * 2.2));
}

// Nearest sample to a point, with the signed distance off the centreline.
// Brute force over ~360 samples is cheap at 60 Hz for eight cars.
export function nearestOnTrack(x, y) {
  const { samples, length } = TRACK;
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  const s = samples[best];
  // Signed lateral offset: positive to the left of travel.
  const offX = x - s.x;
  const offY = y - s.y;
  const lateral = offX * -s.ty + offY * s.tx;
  return {
    index: best,
    distance: s.dist,
    progress: s.dist / length,
    lateral,
    absOff: Math.sqrt(bestD2),
    onTrack: Math.abs(lateral) <= GAME.trackWidth / 2,
  };
}

// World bounds of the whole circuit, for the camera and the minimap.
export function trackBounds() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of TRACK.samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  return { minX, minY, maxX, maxY };
}
