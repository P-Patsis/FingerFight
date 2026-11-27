import { fitFactors } from './fit.js';
import { handBack, segmentsBehindPalm } from './hand-pose.js';
import { palmTexture } from './hand-surfaces.js';
import { depthGroups,drawDepthGroups } from './puppet-depth.js';
export { handBack };
// The puppet hand: a 2D rig that poses a SKIN (a set of named vector parts, see SKINS.md) on the 21 MediaPipe landmarks.
// Pure geometry first (rigPlan: no canvas, testable), then a thin canvas renderer. No camera pixels, no 3D, no dependencies.
//
// Landmarks: 0 wrist; thumb 1-4; index 5-8; middle 9-12; ring 13-16; pinky 17-20 (MCP, PIP, DIP, TIP for the fingers).
// Every finger is three segments (base, mid, tip) between consecutive landmarks; the palm is one shape mapped onto the
// triangle wrist / index knuckle / pinky knuckle; each segment is a shape whose pivot is its origin and which points up (-y).

import { parseMeta } from './layers.js';

export const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'pinky'];
export const SEGMENT_NAMES = ['base', 'mid', 'tip'];
/** Landmark ids at the start of each finger chain: [first joint, ..., tip]. The thumb chain starts at its CMC joint (1). */
export const CHAIN = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
export const PART_NAMES = ['palm', ...FINGER_NAMES.flatMap(f => SEGMENT_NAMES.map(s => f + '_' + s))];
/** Draw order when a skin does not give its own: palm first, then thumb, then each finger from base to tip. */
export const DEFAULT_ORDER = PART_NAMES;

/** part name -> [from landmark, to landmark] for the 15 segments. */
export const SEGMENTS = Object.fromEntries(FINGER_NAMES.flatMap(f => SEGMENT_NAMES.map((s, i) => [f + '_' + s, [CHAIN[f][i], CHAIN[f][i + 1]]])));

const COLOR = /^(none|#[0-9a-fA-F]{3,8})$/;                      // plain colours only: no url(), no named references
const PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]{1,4000}$/;      // path data only
const num = v => typeof v === 'number' && Number.isFinite(v);
const pt = v => Array.isArray(v) && v.length === 2 && v.every(num);

/** Idle animation of one shape (all optional, all numbers; see animState): pulse [speed Hz, amount 0-1, phase], drift [ax, ay, speed Hz, phase],
 *  spin [cx, cy, radians/s] about a point in the part's space, blink [cy, period s, phase]. Only these keys, only numbers in range. */
const ANIM = { pulse: [[0.05, 8], [0, 1], [-7, 7]], drift: [[-30, 30], [-30, 30], [0.05, 4], [-7, 7]], spin: [[-500, 500], [-500, 500], [-10, 10]], blink: [[-500, 500], [1, 12], [0, 12]] };
export function parseAnim(a, where = 'shape') {
  if (a === undefined || a === null) return null;
  if (typeof a !== 'object' || Array.isArray(a)) throw new Error(where + ': anim must be an object');
  const out = {};
  for (const [k, v] of Object.entries(a)) {
    const spec = ANIM[k];
    if (!spec) throw new Error(where + ': anim.' + k + ' is not an animation (' + Object.keys(ANIM).join(', ') + ')');
    if (!Array.isArray(v) || v.length !== spec.length || v.some((x, i) => !(num(x) && x >= spec[i][0] && x <= spec[i][1]))) throw new Error(where + ': anim.' + k + ' needs ' + spec.length + ' numbers in range');
    out[k] = v.slice();
  }
  return Object.keys(out).length ? out : null;
}
/** A "dynamic" setting for an item or overlay: it follows how stretched the finger is. true or {pivot, min, hide, only}; missing = static = null.
 *  pivot: where (a share of the part's length up from its pivot) the shape shrinks toward; min: its size when the finger is curled (0-1);
 *  hide: not drawn at all once the finger is curled; only: 'tip' (just the *_tip parts follow the finger) or 'all'. */
export function parseDynamic(d, id = 'item') {
  if (d === undefined || d === null || d === false) return null;
  if (d === true) d = {};
  if (typeof d !== 'object' || Array.isArray(d)) throw new Error(id + ': dynamic must be true or an object');
  const pivot = d.pivot === undefined ? 0.75 : d.pivot, min = d.min === undefined ? 0.2 : d.min;
  if (!inRange(pivot, 0, 1.5)) throw new Error(id + ': dynamic.pivot must be 0-1.5');
  if (!inRange(min, 0, 1)) throw new Error(id + ': dynamic.min must be 0-1');
  if (d.hide !== undefined && typeof d.hide !== 'boolean') throw new Error(id + ': dynamic.hide must be true or false');
  if (d.only !== undefined && !['tip', 'all'].includes(d.only)) throw new Error(id + ': dynamic.only must be tip or all');
  return { pivot, min, hide: d.hide !== false, only: d.only || 'tip' };
}

export function parseShapes(list, where) {
  if (!Array.isArray(list) || !list.length || list.length > 12) throw new Error(where + ': shapes must be a list of 1-12 shapes');
  return list.map((s, i) => {
    const at = where + ' shape ' + i;
    if (!s || typeof s.d !== 'string' || !PATH.test(s.d)) throw new Error(at + ': "d" must be SVG path data');
    for (const k of ['fill', 'stroke']) if (s[k] !== undefined && !(typeof s[k] === 'string' && COLOR.test(s[k]))) throw new Error(at + ': ' + k + ' must be a #colour or "none"');
    if (s.strokeWidth !== undefined && !(num(s.strokeWidth) && s.strokeWidth >= 0 && s.strokeWidth <= 40)) throw new Error(at + ': strokeWidth must be 0-40');
    if (s.opacity !== undefined && !(num(s.opacity) && s.opacity >= 0 && s.opacity <= 1)) throw new Error(at + ': opacity must be 0-1');
    if (s.side !== undefined && !['back', 'palm', 'both'].includes(s.side)) throw new Error(at + ': side must be back, palm or both');
    return { d: s.d, fill: s.fill ?? 'none', stroke: s.stroke ?? 'none', strokeWidth: s.strokeWidth ?? 0, opacity: s.opacity ?? 1, anim: parseAnim(s.anim, at), ...(s.side === undefined ? {} : { side: s.side }) };
  });
}

// ---- rig extensions: a web membrane between fingers, and fingers drawn PAST the tip ---------------------------------------
// Both are optional skin fields, and both are DRAWING ONLY: rigPlan reads the landmarks and never changes them, so finger counting
// (gestures.js, which reads the tracker's landmarks) cannot be affected.
//   "web":    { "fill": "#6dbf4b", "stroke": "#2f6b36", "strokeWidth": 1.6, "opacity": 0.95, "reach": 0.7, "scallop": 0.25 }
//   "extend": { "len": 0.9, "pieces": 3, "droop": 1.2, "fingers": ["index", ...] }   (a skin or a layer item)
// A web is one membrane per gap (index-middle, middle-ring, ring-pinky), anchored on the landmarks of BOTH neighbouring fingers, so it spans
// the gap however far the fingers spread. An extension continues each finger beyond its tip landmark along the finger's own direction, in
// `pieces` links that turn toward screen-down by `droop` radians in total, drawn with the base hand's own mid / tip shapes (so it always
// matches the hand's colours, shape and recolouring).
export const WEB_GAPS = Object.freeze([['index', 'middle'], ['middle', 'ring'], ['ring', 'pinky']]);
const WEB_ROOT = 0;                                   // the membrane starts exactly at each finger base

const inRange = (v, lo, hi) => num(v) && v >= lo && v <= hi;
/** Checks a skin's "web" (missing = no web = null). */
export function parseWeb(w, id = 'skin') {
  if (w === undefined || w === null) return null;
  if (typeof w !== 'object' || Array.isArray(w)) throw new Error(id + ': web must be an object');
  if (typeof w.fill !== 'string' || !/^#[0-9a-fA-F]{3,8}$/.test(w.fill)) throw new Error(id + ': web.fill must be a #colour');
  if (w.stroke !== undefined && !(typeof w.stroke === 'string' && COLOR.test(w.stroke))) throw new Error(id + ': web.stroke must be a #colour or "none"');
  if (w.strokeWidth !== undefined && !inRange(w.strokeWidth, 0, 40)) throw new Error(id + ': web.strokeWidth must be 0-40');
  if (w.opacity !== undefined && !inRange(w.opacity, 0, 1)) throw new Error(id + ': web.opacity must be 0-1');
  if (w.reach !== undefined && !inRange(w.reach, 0.2, 1)) throw new Error(id + ': web.reach must be 0.2-1');
  if (w.scallop !== undefined && !inRange(w.scallop, 0, 0.6)) throw new Error(id + ': web.scallop must be 0-0.6');
  return { fill: w.fill, stroke: w.stroke ?? 'none', strokeWidth: w.strokeWidth ?? 0, opacity: w.opacity ?? 1, reach: w.reach ?? 0.7, scallop: w.scallop ?? 0.25 };
}
/** Checks an "extend" (missing = none = null). */
export function parseExtend(e, id = 'skin') {
  if (e === undefined || e === null) return null;
  if (typeof e !== 'object' || Array.isArray(e)) throw new Error(id + ': extend must be an object');
  if (!inRange(e.len, 0.05, 2)) throw new Error(id + ': extend.len must be 0.05-2 (a share of the finger length)');
  const pieces = e.pieces === undefined ? 3 : e.pieces;
  if (!(Number.isInteger(pieces) && pieces >= 1 && pieces <= 4)) throw new Error(id + ': extend.pieces must be a whole number 1-4');
  const droop = e.droop === undefined ? 0 : e.droop;
  if (!inRange(droop, 0, 2)) throw new Error(id + ': extend.droop must be 0-2 (radians)');
  const fingers = e.fingers === undefined ? FINGER_NAMES.slice() : e.fingers;
  if (!Array.isArray(fingers) || !fingers.length || fingers.some((f, i) => !FINGER_NAMES.includes(f) || fingers.indexOf(f) !== i)) throw new Error(id + ': extend.fingers must list finger names once each');
  if (e.physics !== undefined && typeof e.physics !== 'boolean') throw new Error(id + ': extend.physics must be true or false');
  if (e.spread !== undefined && !inRange(e.spread, 0, 1)) throw new Error(id + ': extend.spread must be 0-1');
  return { len: e.len, pieces, droop, fingers: fingers.slice(), physics: e.physics === true, ...(e.spread === undefined ? {} : { spread: e.spread }) };
}
/** Checks a skin's "sand" (the grains of a sand hand; see js/sand.js). Missing = not a sand hand = null. */
export function parseSand(s, id = 'skin') {
  if (s === undefined || s === null) return null;
  if (typeof s !== 'object' || Array.isArray(s)) throw new Error(id + ': sand must be an object');
  for (const k of ['color', 'color2']) if (typeof s[k] !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(s[k])) throw new Error(id + ': sand.' + k + ' must be #rrggbb');
  if (s.chunks !== undefined && typeof s.chunks !== 'boolean') throw new Error(id + ': sand.chunks must be boolean');
  return { color: s.color.toLowerCase(), color2: s.color2.toLowerCase(), ...(s.chunks === undefined ? {} : { chunks: s.chunks }) };
}

/**
 * Checks a skin file's JSON and returns the normalised skin; throws an Error that says what is wrong.
 * A part may be {"use": "other_part"} to share another part's definition (one finger shape for all fingers).
 */
export function parseSkin(json) {
  if (!json || typeof json !== 'object') throw new Error('skin: not an object');
  if (json.format !== 1) throw new Error('skin: unknown format ' + json.format);
  if (typeof json.id !== 'string' || !/^[a-z]{1,12}$/.test(json.id)) throw new Error('skin: id must be 1-12 lower-case letters');
  const name = typeof json.name === 'string' && json.name.trim() ? json.name.trim().slice(0, 24) : json.id;
  const parts = {};
  for (const p of PART_NAMES) {
    let def = json.parts?.[p];
    for (let hops = 0; def && def.use !== undefined && hops < 4; hops++) def = json.parts?.[def.use];
    if (!def || def.use !== undefined) throw new Error('skin ' + json.id + ': missing part ' + p);
    const out = { shapes: parseShapes(def.shapes, p) };
    if (p === 'palm') {
      const r = def.ref;
      if (!r || !pt(r.wrist) || !pt(r.index) || !pt(r.pinky)) throw new Error('skin ' + json.id + ': palm.ref needs wrist, index and pinky points');
      const det = (r.index[0] - r.wrist[0]) * (r.pinky[1] - r.wrist[1]) - (r.index[1] - r.wrist[1]) * (r.pinky[0] - r.wrist[0]);
      if (Math.abs(det) < 1) throw new Error('skin ' + json.id + ': palm.ref points must not be in a line');
      out.ref = { wrist: r.wrist, index: r.index, pinky: r.pinky };
    } else {
      if (!(num(def.length) && def.length > 0 && def.length <= 1000)) throw new Error('skin ' + json.id + ': ' + p + '.length must be a positive number');
      out.length = def.length;
    }
    parts[p] = out;
  }
  const overlays = (json.overlays || []).map((o, i) => {
    if (!o || !PART_NAMES.includes(o.part)) throw new Error('skin ' + json.id + ': overlay ' + i + ' names an unknown part');
    return { part: o.part, shapes: parseShapes(o.shapes, 'overlay ' + i), dynamic: parseDynamic(o.dynamic, 'overlay ' + i) };
  });
  const order = json.order === undefined ? DEFAULT_ORDER : json.order;
  if (!Array.isArray(order) || order.some(p => !PART_NAMES.includes(p))) throw new Error('skin ' + json.id + ': order must list known part names');
  return { id: json.id, name, author: typeof json.author === 'string' ? json.author.slice(0, 40) : '', parts, overlays, order, web: parseWeb(json.web, json.id), extend: parseExtend(json.extend, json.id), sand: parseSand(json.sand, json.id), ...parseMeta(json, 'base') };
}

// ---- rig math (pixel space in, canvas matrices out) --------------------------------------------------------------------

/** 3 reference points -> 3 target points, as a canvas matrix [a, b, c, d, e, f] (handles rotation, scale, skew and mirroring). */
export function affineFrom3(r0, r1, r2, p0, p1, p2) {
  const r1x = r1[0] - r0[0], r1y = r1[1] - r0[1], r2x = r2[0] - r0[0], r2y = r2[1] - r0[1];
  const p1x = p1.x - p0.x, p1y = p1.y - p0.y, p2x = p2.x - p0.x, p2y = p2.y - p0.y;
  const det = r1x * r2y - r1y * r2x;
  if (Math.abs(det) < 1e-9) return null;
  const a = (p1x * r2y - p2x * r1y) / det, c = (p2x * r1x - p1x * r2x) / det;
  const b = (p1y * r2y - p2y * r1y) / det, d = (p2y * r1x - p1y * r2x) / det;
  return [a, b, c, d, p0.x - (a * r0[0] + c * r0[1]), p0.y - (b * r0[0] + d * r0[1])];
}

/** Matrix that puts a segment's pivot (0,0) on A and its end (0,-length) on B, with its width scaled by [sx]. */
export function segmentMatrix(A, B, length, sx) {
  const dx = B.x - A.x, dy = B.y - A.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  const ux = dx / len, uy = dy / len;                   // local "up" (0,-1) must point along A->B
  const sin = ux, cos = -uy, sy = len / length;
  return [cos * sx, sin * sx, -sin * sy, cos * sy, A.x, A.y];
}

/**
 * Which side of the hand an item is on: 'back' (nail polish always; a tattoo may say so), 'palm', or 'both' (rings, gloves, most tattoos).
 * [back]: true = the back of this hand faces the camera (nails show), false = the palm faces it (nails hidden), undefined = not known
 * (simulator poses, old pictures): everything is drawn, as before.
 */
export function sideOf(L) { return L.side || (L.layer === 'nails' ? 'back' : 'both'); }
export function sideShown(L, back) {
  const side = sideOf(L);
  if (side === 'both' || back === undefined || back === null) return true;
  return side === 'back' ? back === true : back === false;
}
// Preserve the existing shape array unless a known facing actually hides a detail.
function visibleShapes(shapes, back) {
  if (back === undefined || back === null || !shapes.some(s => !sideShown(s, back))) return shapes;
  return shapes.filter(s => sideShown(s, back));
}
// The model label belongs to the raw image. Display mirroring is separate.
export const LABEL_MIRRORED = false;

const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dist3 = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
const f1 = v => Math.round(v * 10) / 10;
const at = p => f1(p.x) + ' ' + f1(p.y);
const clamp01 = v => Math.min(1, Math.max(0, v));

/** The part of a polyline between fractions [s0] and [s1] of its length, as points (the vertices in between are kept, so it follows a bent finger). */
export function polySlice(pts, s0, s1) {
  const seg = [];
  let total = 0;
  for (let k = 0; k < pts.length - 1; k++) { seg.push(dist2(pts[k], pts[k + 1])); total += seg[k]; }
  const pointAt = s => {
    let d = clamp01(s) * total;
    for (let k = 0; k < seg.length; k++) {
      if (d <= seg[k] || k === seg.length - 1) { const t = seg[k] > 0 ? Math.min(1, d / seg[k]) : 0; return { x: pts[k].x + (pts[k + 1].x - pts[k].x) * t, y: pts[k].y + (pts[k + 1].y - pts[k].y) * t }; }
      d -= seg[k];
    }
  };
  const out = [pointAt(s0)];
  let acc = 0;
  for (let k = 0; k < seg.length - 1; k++) { acc += seg[k]; const s = total > 0 ? acc / total : 0; if (s > s0 + 1e-6 && s < s1 - 1e-6) out.push(pts[k + 1]); }
  out.push(pointAt(s1));
  return out;
}
/** The part of a finger's landmark chain between fractions [s0] and [s1] of its length. */
export function chainSlice(lm, finger, s0, s1) { return polySlice(CHAIN[finger].map(i => lm[i]), s0, s1); }

/**
 * How stretched out a finger is, 0 (curled) .. 1 (straight), from the landmarks only: the straight-line distance knuckle -> tip over the length
 * of the chain. A straight finger is ~1, a curled one ~0.2-0.5. Drawing aids (dynamic nails / claws / hooks) use it; counting does not.
 */
export const EXT_CURLED = 0.55, EXT_STRAIGHT = 0.85;
const THUMB_CURLED = 0.72, THUMB_STRAIGHT = 0.92;      // a thumb never folds as far as a finger, so its ratio is higher at both ends
export function fingerExtension(lm, finger) {
  const pts = CHAIN[finger].map(i => lm[i]);
  if (pts.some(p => !p || !num(p.x) || !num(p.y))) return 1;
  let chain = 0;
  for (let k = 0; k < 3; k++) chain += dist3(pts[k], pts[k + 1]);
  if (!(chain > 0)) return 1;
  const lo = finger === 'thumb' ? THUMB_CURLED : EXT_CURLED, hi = finger === 'thumb' ? THUMB_STRAIGHT : EXT_STRAIGHT;
  const x = clamp01((dist3(pts[0], pts[3]) / chain - lo) / (hi - lo));
  return x * x * (3 - 2 * x);
}

/** The finger's centre line for drawing: its landmark chain, then the ends of its extension links (so a web or a dynamic item follows the LONG finger). */
function fingerPolyline(lm, finger, ext, ends) {
  const pts = CHAIN[finger].map(i => lm[i]);
  if (ext && ext.fingers.includes(finger)) for (const p of extensionPieces(lm, finger, ext, ends?.[finger])) pts.push(p.b);
  return pts;
}

/**
 * The web membranes of one hand (pure geometry, pixel points in and out): one per gap between neighbouring fingers. Each is a polygon whose
 * two long sides are slices of the neighbouring fingers' own centre lines (landmark chain + extension, so it is pinned to both fingers, follows
 * the spread and the length) and whose free edge is a scallop curve dipping back toward the knuckles. Returns [{pair, fill, edge}] as path data in pixel space.
 */
// The thumb web must stay outside the palm's wrist-index boundary, on the side
// opposite the pinky. This works for either hand and a mirrored camera.
export function thumbWebOpen(lm) {
  const w = lm[0], index = lm[5], pinky = lm[17];
  const cross = p => (index.x - w.x) * (p.y - w.y) - (index.y - w.y) * (p.x - w.x);
  const side = Math.sign(cross(pinky)), width = dist2(index, pinky);
  const edge = dist2(w, index);
  if (!side || !edge || !width || fingerExtension(lm, 'index') < 0.5) return false;
  // Every distal thumb joint must be clearly outside: a tucked or crossed thumb draws no web.
  return [2, 3, 4].every(i => -side * cross(lm[i]) / edge > width * 0.06);
}

export function webGeometry(lm, web, ext = null, ends = null) {
  const out = [];
  const gaps = thumbWebOpen(lm) ? [...WEB_GAPS, ['thumb', 'index']] : WEB_GAPS;
  for (const [fa, fb] of gaps) {
    const thumb = fa === 'thumb';
    // Root the membrane at the thumb CMC and index MCP; tucked thumbs are hidden.
    const A = thumb ? polySlice(fingerPolyline(lm, fa, ext, ends), 0, Math.min(web.reach, 0.8)) : polySlice(fingerPolyline(lm, fa, ext, ends), WEB_ROOT, web.reach);
    const B = polySlice(fingerPolyline(lm, fb, ext, ends), WEB_ROOT, thumb ? Math.min(web.reach, 0.65) : web.reach);
    if (thumb) {
      const w = lm[1], k = lm[5], p = lm[0];
      const cross = q => (k.x - w.x) * (q.y - w.y) - (k.y - w.y) * (q.x - w.x);
      if ([...A, ...B].some(q => cross(q) * Math.sign(cross(p)) > 1e-6)) continue;
    }
    const a0 = A[0], a1 = A[A.length - 1], b0 = B[0], b1 = B[B.length - 1];
    const m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 }, m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
    const k = web.scallop * 2;                           // the curve's middle ends up `scallop` of the way from the free edge to the knuckles
    const c = { x: m1.x + (m0.x - m1.x) * k, y: m1.y + (m0.y - m1.y) * k };
    const edge = 'M ' + at(a1) + ' Q ' + at(c) + ' ' + at(b1);
    const fill = 'M ' + A.map(at).join(' L ') + ' Q ' + at(c) + ' ' + at(b1) + ' L ' + B.slice(0, -1).reverse().map(at).join(' L ') + ' Z';
    out.push({ pair: [fa, fb], fill, edge });
  }
  return out;
}

/**
 * The links of one finger's extension past its tip landmark (pure geometry): [{a, b, last}], a and b the link's two end points in pixels.
 * The first link starts ON the tip landmark and runs along the finger's direction (dip -> tip); each following link turns toward screen-down
 * (gravity) a little more, `droop` radians in all, so a floppy finger sags. A finger that is folded over shortens its extension (a fist does not
 * sprout long fingers). Returns [] for a finger that cannot be posed. The landmarks are only read.
 * [ends]: link end points from the physics (js/dynamics.js) to use instead of the ideal ones (the finger lags and wobbles); same count as the links.
 */
export function extensionPieces(lm, finger, ext, ends = null) {
  const ids = CHAIN[finger], pts = ids.map(i => lm[i]);
  if (pts.some(p => !p || !num(p.x) || !num(p.y))) return [];
  let chain = 0;
  for (let k = 0; k < 3; k++) chain += dist2(pts[k], pts[k + 1]);
  let dx = pts[3].x - pts[2].x, dy = pts[3].y - pts[2].y;
  const dl = Math.hypot(dx, dy);
  if (!(dl > 1e-6) || !(chain > 0)) return [];
  dx /= dl; dy /= dl;
  const straight = dist2(pts[0], pts[3]) / chain;
  const total = ext.len * chain * (0.3 + 0.7 * clamp01((straight - 0.4) / 0.5));
  const n = ext.pieces, L = total / n, out = [];
  const spread = ext.spread || 0, fi = FINGER_NAMES.indexOf(finger);
  const bias = Math.sin((fi + 1) * 2.37) * spread * 0.52;
  const fallSide = spread && Math.abs(dx) < 0.35 ? (bias >= 0 ? 1 : -1) : (dx >= 0 ? 1 : -1);
  let x = pts[3].x, y = pts[3].y;
  for (let k = 0; k < n; k++) {
    const want = ext.droop * (1 - spread * (0.25 + Math.sin(fi * 1.7) * 0.18)) * 2 * (k + 1) / (n * (n + 1));            // the steps add up to `droop`, growing toward the end
    const angle = Math.atan2(Math.abs(dx), dy);                      // angle between the direction and screen-down (0 = already hanging)
    const turn = Math.min(want, angle), sgn = spread ? fallSide : (dx >= 0 ? 1 : -1), cos = Math.cos(turn * sgn), sin = Math.sin(turn * sgn);
    [dx, dy] = [dx * cos - dy * sin, dx * sin + dy * cos];
    if (spread) { const a = bias * (k + 1) / (n * 2), c = Math.cos(a), s = Math.sin(a); [dx, dy] = [dx * c - dy * s, dx * s + dy * c]; }
    const nx = x + dx * L, ny = y + dy * L;
    const b = ends && ends.length === n && ends[k] && num(ends[k].x) && num(ends[k].y) ? ends[k] : { x: nx, y: ny };
    out.push({ a: { x, y }, b, last: k === n - 1, ideal: { x: nx, y: ny }, len: L });
    x = nx; y = ny;
    if (ends && ends.length === n && ends[k]) { x = ends[k].x; y = ends[k].y; }
  }
  return out;
}

/** The extension that applies to a hand: the last worn item that has one, else the skin's own. Null = none. */
export function activeExtend(skin, layers = []) {
  for (let i = layers.length - 1; i >= 0; i--) if (layers[i]?.extend) return layers[i].extend;
  return skin?.extend || null;
}
/** Where an extension reaches, as pixel points (for fitting a picture so the long fingers are not cut off). */
export function extensionEnds(lm, skin, layers = []) {
  const ext = activeExtend(skin, layers), out = [];
  if (!ext || !Array.isArray(lm) || lm.length < 21 || lm.slice(0, 21).some(p => !p || !num(p.x) || !num(p.y))) return out;
  for (const f of ext.fingers) for (const p of extensionPieces(lm, f, ext)) out.push(p.b);
  return out;
}
const IDENTITY = [1, 0, 0, 1, 0, 0];
const DYN_HIDE = 0.1;                                    // below this stretch a dynamic shape is not drawn at all

/** Matrix [m] with the shape squashed along the finger about the point [pivot x length] up its own part: how a nail / claw / hook retracts. Null = hidden. */
export function dynamicMatrix(m, cfg, length, e, shown) {
  if (cfg.hide && (shown === undefined ? e < DYN_HIDE : !shown)) return null;
  const k = cfg.min + (1 - cfg.min) * e, y0 = -cfg.pivot * length;
  return [m[0], m[1], m[2] * k, m[3] * k, m[4] + m[2] * y0 * (1 - k), m[5] + m[3] * y0 * (1 - k)];
}
/** Matrix product [m] x [t] (t applied first, in the shape's own space). */
export const mulM = (m, t) => [m[0] * t[0] + m[2] * t[1], m[1] * t[0] + m[3] * t[1], m[0] * t[2] + m[2] * t[3], m[1] * t[2] + m[3] * t[3], m[0] * t[4] + m[2] * t[5] + m[4], m[1] * t[4] + m[3] * t[5] + m[5]];

/**
 * Where every part of [skin] goes for one hand. [lm]: 21 {x, y} points in PIXELS. Returns [{part, m, shapes}] in draw
 * order, ready for the renderer (overlays follow the part they belong to, in that part's transform). Hands that cannot
 * be posed (collapsed or missing points) give an empty plan.
 * [dyn]: optional live state of this hand (js/dynamics.js): `ext` {finger: 0..1} smoothed stretch, `shown` {finger: bool} for dynamic items,
 * `ends` {finger: [points]} physics-driven extension links. Without it everything is computed from [lm] alone (pictures, previews).
 * LENGTH-AWARE: when a finger is extended (hotdog / longer fingers), the tip shapes of every item and overlay ride the LAST link, the mid shapes
 * fill the real tip and the inner links, and the web follows the long finger, so nothing floats mid-finger.
 */
// The transverse direction of the projected nail comes from its local
// 3D frame. Keep the artwork's existing anchor along the distal bone.
export function projectNail(matrix,a,b,normal){
  const x=b.x-a.x,y=b.y-a.y,z=(b.z??0)-(a.z??0);
  const length=Math.hypot(x,y,z)||1;
  let u=(y*normal.z-z*normal.y)/length,v=(z*normal.x-x*normal.z)/length;
  if(u*matrix[0]+v*matrix[1]<0){u=-u;v=-v;}
  const width=Math.hypot(matrix[0],matrix[1]);
  const fade=clamp01((-normal.z-.07)/.26);
  return {m:[u*width,v*width,matrix[2],matrix[3],
    matrix[4]+normal.x*width*4,matrix[5]+normal.y*width*4],opacity:fade*fade*(3-2*fade)};
}

function palmProjection(lm,spatialWidth){
  const [wrist,index,mid,pinky]=[lm[0],lm[5],lm[9],lm[17]];
  if(!spatialWidth)return [wrist,index,pinky];
  const dx=mid.x-wrist.x,dy=mid.y-wrist.y,length=Math.hypot(dx,dy);
  if(length<1e-5)return [wrist,index,pinky];
  const x=-dy/length,y=dx/length;
  const spread=(pinky.x-index.x)*x+(pinky.y-index.y)*y;
  const minimum=spatialWidth*.105;
  if(Math.abs(spread)>=minimum)return [wrist,index,pinky];
  const direction=Math.sign(spread||pinky.z-index.z||1);
  const offset=(direction*minimum-spread)/2;
  return [wrist,{x:index.x-offset*x,y:index.y-offset*y},
    {x:pinky.x+offset*x,y:pinky.y+offset*y}];
}

function projectedSegment(lm,a,b,spatialWidth){
  const first=lm[a],last=lm[b];
  const min=spatialWidth*.055;
  const dx=last.x-first.x,dy=last.y-first.y,length=Math.hypot(dx,dy);
  if(length>=min)return last;
  const previous=lm[a-1]||lm[0];
  const x=length>1e-5?dx:first.x-previous.x,y=length>1e-5?dy:first.y-previous.y;
  const direction=Math.hypot(x,y);
  return {x:first.x+(direction>1e-5?x/direction:0)*min,
    y:first.y+(direction>1e-5?y/direction:-1)*min};
}

export function rigPlan(lm, skin, layers = [], back, dyn = null, nails = null, normals = null) {
  if (!Array.isArray(lm) || lm.length < 21 || lm.slice(0, 21).some(p => !p || !num(p.x) || !num(p.y))) return [];
  const palm = skin.parts.palm;
  const ref = palm.ref;
  const refW = Math.hypot(ref.index[0] - ref.pinky[0], ref.index[1] - ref.pinky[1]);
  const hasDepth=Number.isFinite(lm[5].z)&&Number.isFinite(lm[17].z);
  const spatialWidth=hasDepth?dist3(lm[5],lm[17]):0;
  const projectedWidth=Math.hypot(lm[5].x-lm[17].x,lm[5].y-lm[17].y);
  const palmW=Math.max(projectedWidth,spatialWidth*.76);
  if (!(refW > 0) || !(palmW > 0)) return [];
  const fit=fitFactors(skin.fit),sx = palmW / refW*(fit.finger+fit.margin*refW/7);                              // finger thickness follows the size of the hand, lengths follow the landmarks
  const matrices = {};
  matrices.palm = affineFrom3(ref.wrist,ref.index,ref.pinky,...palmProjection(lm,spatialWidth));
  if(matrices.palm){const k=fit.palm+fit.margin*2;matrices.palm=mulM(matrices.palm,[k,0,0,1,ref.wrist[0]*(1-k),0]);}
  for (const [name, [a, b]] of Object.entries(SEGMENTS)){matrices[name] = segmentMatrix(lm[a],projectedSegment(lm,a,b,spatialWidth),skin.parts[name].length,sx);if(name.endsWith('_tip')&&matrices[name]&&fit.margin){const length=Math.hypot(lm[b].x-lm[a].x,lm[b].y-lm[a].y)||1;matrices[name]=mulM(matrices[name],[1,0,0,1+palmW*fit.margin/length,0,0]);}}
  const ext = activeExtend(skin, layers);
  const stretch = f => dyn?.ext?.[f] ?? fingerExtension(lm, f);
  const links = {};                                     // finger -> [{m, last}] in the order out from the tip
  if (ext) for (const f of ext.fingers) {
    links[f] = extensionPieces(lm, f, ext, dyn?.ends?.[f]).map(p => ({ m: segmentMatrix(p.a, p.b, skin.parts[f + (p.last ? '_tip' : '_mid')].length, sx), last: p.last, kind: p.last ? 'tip' : 'mid' })).filter(l => l.m);
    if (!links[f].length) delete links[f];
  }
  /** Where shapes authored for part [name] are drawn: its own matrix, or (a finger with an extension) tip -> last link; mid -> mid, real tip, inner links. */
  const targets = name => {
    const [f, kind] = name.split('_');
    const L = links[f];
    if (!L || !matrices[name]) return matrices[name] ? [matrices[name]] : [];
    if (kind === 'base') return [matrices[name]];
    if (kind === 'mid') return [matrices[name], matrices[f + '_tip'], ...L.filter(l => !l.last).map(l => l.m)].filter(Boolean);
    return L.filter(l => l.last).map(l => l.m);
  };
  const plan = [];
  const tipFaces = name => {
    const [finger,kind]=name.split('_');
    return kind==='tip'&&nails?nails[FINGER_NAMES.indexOf(finger)]:back;
  };
  let webDone = !skin.web;
  const pushWeb = () => {                                // the membrane sits just over the palm and under every finger
    webDone = true;
    const shape = (d, fill, stroke, w) => ({ d, fill, stroke, strokeWidth: w * sx, opacity: skin.web.opacity, anim: null });
    for (const g of webGeometry(lm, skin.web, ext, dyn?.ends)) {
      plan.push({ part: 'web', m: IDENTITY, shapes: [shape(g.fill, skin.web.fill, 'none', 0)] });
      if (skin.web.stroke !== 'none' && skin.web.strokeWidth > 0) plan.push({ part: 'web', m: IDENTITY, shapes: [shape(g.edge, 'none', skin.web.stroke, skin.web.strokeWidth)] });
    }
  };
  /** Pushes [shapes] on each target of part [name], honouring a dynamic setting (retract / hide with the finger). */
  const place = (name, shapes, tag, cfg, authored = name, nailScale = 1, nailAnchor = undefined, nailLayer = false) => {
    shapes = visibleShapes(shapes, tipFaces(name));
    if (!shapes.length) return;
    const f = name.split('_')[0], kind = name.split('_')[1];
    for (const m0 of targets(authored)) {
      let m = m0;
      if (cfg && (cfg.only === 'all' || kind === 'tip')) m = dynamicMatrix(m0, cfg, skin.parts[name].length, stretch(f), dyn?.shown?.[f]);
      if (m && nailScale !== 1) { const anchor = nailAnchor ?? -skin.parts[name].length; m = mulM(m, [1, 0, 0, nailScale, 0, anchor * (1 - nailScale)]); }
      if (!m||nailScale<=0)continue;
      const normal=kind==='tip'?normals?.[FINGER_NAMES.indexOf(f)]:null;
      if(normal&&(nailLayer||shapes.every(shape=>shape.side==='back'))){
        const [, , a,b]=CHAIN[f];
        const projected=projectNail(m,lm[a],lm[b],normal);
        if(projected.opacity>.01)plan.push({part:name+tag,shapes,...projected});
      } else plan.push({ part: name + tag, m, shapes });
    }
  };
  for (const name of skin.order) {
    if (!matrices[name]) continue;
    if (!webDone && name !== 'palm') pushWeb();
    const f=name.split('_')[0];
    const fittedNails=name.endsWith('_tip')&&normals?.[FINGER_NAMES.indexOf(f)];
    const bodyShapes=shapes=>fittedNails?shapes.filter(shape=>shape.side!=='back'):shapes;
    const baseShapes=skin.parts[name].shapes;
    plan.push({part:name,m:matrices[name],shapes:visibleShapes(bodyShapes(baseShapes),tipFaces(name))});
    const builtInNails=fittedNails?baseShapes.filter(shape=>shape.side==='back'):[];
    if(builtInNails.length)place(name,builtInNails,'+nail',null);
    if(name==='palm'&&lm.some(p=>Number.isFinite(p.z))){
      const texture=palmTexture(skin.id,back);
      if(texture){
        const surface=affineFrom3([50,100],[20,38],[80,46],{x:ref.wrist[0],y:ref.wrist[1]},{x:ref.index[0],y:ref.index[1]},{x:ref.pinky[0],y:ref.pinky[1]});
        plan.push({part:'palm+texture',m:mulM(matrices.palm,surface),shapes:[texture]});
      }
    }
    if(name.endsWith('_tip')&&links[f])for(const l of links[f]){
      const shapes=skin.parts[f+'_'+l.kind].shapes;
      plan.push({part:f+'_ext',m:l.m,shapes:visibleShapes(l.last?bodyShapes(shapes):shapes,l.last?tipFaces(name):back)});
    }
    for (const o of skin.overlays) if (o.part === name) place(name, o.shapes, '+', o.dynamic, name, skin.id === 'paw' ? skin.nailScale ?? 1 : 1);
  }
  if (!webDone) pushWeb();
  // cosmetic layers (tattoo, nails, ring, glove...): one whole pass each, in z-order, so a glove covers a ring on ANY finger.
  // Each layer item gives shapes per named part; they ride the same matrices as the base hand's parts (or its extension links).
  for (const L of layers) {
    for (const name of PART_NAMES) {
      if (!sideShown(L, L.layer==='nails'?tipFaces(name):back)) continue;
      const shapes = L.parts?.[name];
      if (!shapes) continue;
      if (name === 'palm') { if (matrices.palm) { const scale = L.nailScale ?? 1, anchor = L.nailAnchor ?? 40; plan.push({ part: 'palm@' + L.id, m: scale === 1 ? matrices.palm : mulM(matrices.palm, [1, 0, 0, scale, 0, anchor * (1 - scale)]), shapes }); } continue; }
      place(name, shapes, '@' + L.id, L.dynamic, name, name.endsWith('_tip') ? L.nailScale ?? 1 : 1, L.nailAnchor,L.layer==='nails');
    }
  }
  const far=segmentsBehindPalm(lm,SEGMENTS);
  if(!far.size)return plan;
  const hidden=[],front=[];
  for(const step of plan){
    const part=step.part.split(/[+@]/,1)[0].replace(/_ext$/,'_tip');
    (far.has(part)?hidden:front).push(step);
  }
  return [...hidden,...front];
}

// ---- canvas renderer ----------------------------------------------------------------------------------------------------

const pathCache = new WeakMap();                         // shape -> Path2D, built once per shape
function pathOf(shape) {
  let p = pathCache.get(shape);
  if (!p) { p = new Path2D(shape.d); pathCache.set(shape, p); }
  return p;
}

/** The matrix and opacity factor of an animated shape at [time] seconds (idle animation: pulse, drift, spin, blink); pure, so it is testable. */
export function animState(anim, m, time, strength = 1) {
  strength = num(strength) ? Math.max(0, Math.min(2, strength)) : 1;
  if (!strength) return { m, k: 1, moved: false };
  let k = 1, t = IDENTITY;
  if (anim.drift) { const [ax, ay, sp, ph] = anim.drift, a = time * sp * 2 * Math.PI + ph; t = mulM(t, [1, 0, 0, 1, ax * strength * Math.sin(a), ay * strength * Math.cos(a)]); }
  if (anim.spin) { const [cx, cy, sp] = anim.spin, a = time * sp * strength, c = Math.cos(a), s = Math.sin(a); t = mulM(t, [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]); }
  if (anim.blink) {                                     // the shape squashes flat for 0.16 s every `period` seconds
    const [cy, period, ph] = anim.blink, x = (time + ph) % period;
    if (x < 0.16) { const q = 1 - Math.sin(Math.PI * x / 0.16) * 0.92 * Math.min(1, strength); t = mulM(t, [1, 0, 0, q, 0, cy * (1 - q)]); }
  }
  if (anim.pulse) { const [sp, amt, ph] = anim.pulse; const amount = Math.min(1, amt * strength); k = 1 - amount + amount * (0.5 + 0.5 * Math.sin(time * sp * 2 * Math.PI + ph)); }
  return { m: t === IDENTITY ? m : mulM(m, t), k, moved: t !== IDENTITY };
}

/** Draws a plan made by rigPlan. Needs Path2D (every browser); where it is missing nothing is drawn.
 *  [time]: seconds for the idle animations (null / undefined = still: reduced motion, pictures). */
export function drawPlan(ctx, plan, alpha = 1, time = null, strength = 1, partAlphas = null, origin = null) {
  if (typeof Path2D === 'undefined' || !(alpha > 0.01)) return;
  const transform=m=>{
    if(origin)ctx.setTransform(m[0],m[1],m[2],m[3],m[4]-origin.left,m[5]-origin.top);
    else ctx.setTransform(...m);
  };
  ctx.save();
  try {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const step of plan) {
    let opacity = alpha*(step.opacity??1);
    if (partAlphas) {
      const part = step.part?.split(/[@+]/)[0];
      opacity *= partAlphas[part] ?? (part?.endsWith('_ext') ? partAlphas[part.replace('_ext', '_tip')] : undefined) ?? 1;
    }
    if (!(opacity > 0.01)) continue;
    transform(step.m);
    for (const s of step.shapes) {
      const p = pathOf(s);
      let k = 1;
      let moved = false;
      if (s.anim && time !== null && time !== undefined) { const a = animState(s.anim, step.m, time, strength); k = a.k; if (a.moved) { moved = true; transform(a.m); } }
      ctx.globalAlpha = s.opacity * opacity * k;
      if (s.fill !== 'none') { ctx.fillStyle = s.fill; ctx.fill(p); }
      if (s.stroke !== 'none' && s.strokeWidth > 0) { ctx.lineWidth = s.strokeWidth; ctx.strokeStyle = s.stroke; ctx.stroke(p); }
      if (moved) transform(step.m);
    }
  }
  } finally {ctx.restore();}                              // restore even when a path/draw operation fails
}

/** One call: pose [skin] on each hand ([hands]: lists of 21 {x, y} pixel points) and draw it.
 *  [dyns]: per-hand live state (js/dynamics.js: stretch, physics, idle time); [alphas]: a crumbling sand hand fades as its grains take over. */
export function drawPuppetHand(ctx,lm,skin,layers,back,d,nails,normals,{alpha=1,parts=null,overlayOnly=false}={}){
  const plan=rigPlan(lm,skin,layers,back,d,nails,normals);
  const pick=step=>!overlayOnly||step.part.includes('@')||step.part==='palm+texture';
  const paint=(target,steps,origin)=>drawPlan(target,steps,alpha,d?.animTime??null,d?.animStrength??1,parts,origin);
  if(ctx.canvas&&typeof Path2D!=='undefined'&&drawDepthGroups(ctx,depthGroups(plan,lm,skin,SEGMENTS),paint,pathOf,pick,!overlayOnly&&alpha===1&&!parts))return;
  paint(ctx,overlayOnly?plan.filter(pick):plan);
}

export function drawPuppet(ctx, hands, skin, layers = [], backs = [], alphas = null, dyns = null, parts = null, nails = null, normals = null) {
  hands.forEach((lm,i)=>{
    const d=dyns?.[i]??null;
    drawPuppetHand(ctx,lm,skin,layers,d?.back??backs?.[i],d,nails?.[i],normals?.[i],
      {alpha:parts?.[i]?1:alphas?.[i]??1,parts:parts?.[i]});
  });
}

// ---- a pose for finger states (when there are no landmarks: simulator, filtered pictures, old clients) -----------------

const BASE_KNUCKLES = { index: [200, 520], middle: [300, 490], ring: [395, 510], pinky: [480, 570] };
const FINGER_UP = { index: [125, 95, 70], middle: [140, 105, 78], ring: [128, 95, 70], pinky: [98, 72, 55] };   // base, mid, tip lengths when raised
const SPLAY = { index: -0.10, middle: 0, ring: 0.08, pinky: 0.2 };

/**
 * A believable pose of a hand (palm to the camera, thumb on the left) as 21 [x, y] points, 0..1000 in y and 0..600 in x,
 * from which fingers are up. [shiftX] moves it sideways (to put two hands side by side), [mirror] flips it left-right.
 */
export function statesToLandmarks(st, shiftX = 0, mirror = false) {
  const lm = new Array(21);
  lm[0] = [300, 950];
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const ids = CHAIN[f], [kx, ky] = BASE_KNUCKLES[f];
    lm[ids[0]] = [kx, ky];
    if (st[f]) {
      let x = kx, y = ky;
      FINGER_UP[f].forEach((len, i) => { x += Math.sin(SPLAY[f]) * len; y -= Math.cos(SPLAY[f]) * len; lm[ids[i + 1]] = [Math.round(x), Math.round(y)]; });
    } else {                                               // curled: up to the middle joint, then folded back down over the palm
      lm[ids[1]] = [kx, ky - 90]; lm[ids[2]] = [kx, ky - 20]; lm[ids[3]] = [kx, ky + 40];
    }
  }
  if (st.thumb) { lm[1] = [235, 830]; lm[2] = [165, 745]; lm[3] = [115, 660]; lm[4] = [80, 590]; }
  else { lm[1] = [235, 830]; lm[2] = [215, 740]; lm[3] = [275, 700]; lm[4] = [335, 725]; }
  return lm.map(([x, y]) => [Math.round((mirror ? 600 - x : x) + shiftX), y]);
}

/** Authored fitting points for oversized items, transformed by the exact live rig matrices. */
export function cosmeticEnds(lm, skin, layers = []) {
  if (!layers.some(l => l.fit?.length)) return [];
  const plan = rigPlan(lm, skin, layers), out = [];
  for (const layer of layers) for (const p of layer.fit || []) {
    const step = plan.find(s => s.part === p.part + '@' + layer.id);
    if (step) { const m = step.m; out.push({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] }); }
  }
  return out;
}
