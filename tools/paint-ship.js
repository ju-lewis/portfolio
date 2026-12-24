/* Paints imgs/scene/ship.webp. Not used by the site at runtime.
 *
 *   tools/paint-ship.sh                          (paints it and puts it on the page)
 *   node tools/paint-ship.js <output folder>     (just writes ship.png, needs ffmpeg)
 *
 * The ship is a set of flat panels in 3D, so the perspective is right, but it's coloured like the
 * rest of the scene: a few flat tones per panel, brushy joins, and ink lines round the edges.
 * Ship space: x towards the nose, y up from the ground, z towards the viewer. One unit is about a metre.
 */
const { spawnSync } = require('child_process');
const path = require('path');
const OUT = process.argv[2] || '.';
const W = 2600, H = 1200, SS = 2;                  // output pixels, supersampling
const YAW = 0.62, EYE = 3.7, DIST = 25, ZOOM = 3500; // how far it's turned, eye height, distance, size
const CX = 1560, GROUND = 1080;                     // where the ship's origin lands in the image

// ---------- helpers ----------
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
function hash(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 974634777) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, y, s = 0) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return mix(mix(hash(ix, iy, s), hash(ix + 1, iy, s), u), mix(hash(ix, iy + 1, s), hash(ix + 1, iy + 1, s), u), v); }
const bristle = (x, y, dx, dy, wide, long, s) => { const a = x * dx + y * dy, b = y * dx - x * dy; return noise(b / wide, a / long, s) * 0.65 + noise(b / wide * 2.3, a / long * 1.7, s + 1) * 0.35 - 0.5; };

// ---------- paint: shadow to highlight ----------
const INK = hex('#241322');
const PAINT = {
	hull: ['#8e2a2c', '#c4402c', '#e65f33', '#f98a4a', '#ffc58a'], cream: ['#a9988f', '#d3c3ae', '#efe3ca', '#fbf4e0', '#fffdf4'],
	dark: ['#2e2c3d', '#44445a', '#5f6378', '#828a9c', '#b4bdc8'], metal: ['#5b5866', '#85838d', '#b0aeb0', '#d6d3cc', '#f4f1e6'],
	glass: ['#0f4a63', '#17718a', '#2ba3b4', '#7ed9d6', '#e2fbf3'], pipe: ['#8a4b2b', '#c07833', '#e6a63f', '#f8cf6c', '#fff0b5'],
	black: ['#1d1626', '#241c2e', '#2e2738', '#3c3548', '#565066'], glow: ['#f2a03d', '#f9be55', '#ffd97a', '#fff0b0', '#fffbe0'],
};
for (const k in PAINT) PAINT[k] = PAINT[k].map(hex);

// ---------- building ----------
const faces = [], lines = [];
const face = (pts, paint, o = {}) => faces.push({ pts, paint, ...o });
const line = (pts, wide = 1) => lines.push({ pts, wide });
const both = fn => { fn(1); fn(-1); };
function slab(pts, thick, paint, side = paint, o = {}) { // a flat outline with thickness
	const a = pts.map(p => add(p, thick, 0.5)), b = pts.map(p => add(p, thick, -0.5));
	face(a, paint, o); face(b, paint, o);
	pts.forEach((_, i) => { const j = (i + 1) % pts.length; face([a[i], a[j], b[j], b[i]], side, o); });
}
function box([x0, x1], [y0, y1], [z0, z1], paint, o) { slab([[x0, y0, (z0 + z1) / 2], [x1, y0, (z0 + z1) / 2], [x1, y1, (z0 + z1) / 2], [x0, y1, (z0 + z1) / 2]], [0, 0, z1 - z0], paint, paint, o); }
function loft(rings, paint, caps = true, o = {}) {
	for (let i = 0; i + 1 < rings.length; i++) rings[i].forEach((_, j) => { const k = (j + 1) % rings[i].length; const p = typeof paint === 'function' ? paint(i, j) : paint; if (p) face([rings[i][j], rings[i + 1][j], rings[i + 1][k], rings[i][k]], p, o); });
	if (caps) { const p = typeof paint === 'function' ? paint(0, 0) : paint; face(rings[0], p, o); face(rings.at(-1), p, o); }
}
function tube(pts, radii, paint, sides = 14, caps = true) { // round things: pipes, engines, struts
	const at = i => unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
	const rings = pts.map((p, i) => { const d = at(i), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), r = Array.isArray(radii) ? radii[i] : radii; return Array.from({ length: sides }, (_, k) => { const a = ((k + 0.5) / sides) * Math.PI * 2; return add(add(p, u, Math.cos(a) * r), v, Math.sin(a) * r); }); });
	loft(rings, paint, caps, { round: true });
}
const arc = (c, r, a0, a1, n, z0, z1) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = mix(a0, a1, t); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, mix(z0, z1, t)]; });

// Fuselage: slices along x. [x, top half-width, top, side half-width, shoulder, chine, belly half-width, belly]
const RIBS = [
	[-3.5, 0.55, 2.62, 1.0, 2.2, 1.45, 0.7, 1.12], [-1.7, 0.6, 2.86, 1.12, 2.3, 1.42, 0.75, 1.02], [-0.5, 0.52, 2.72, 1.05, 2.22, 1.42, 0.7, 1.0],
	[1.5, 0.42, 2.34, 0.86, 2.06, 1.42, 0.55, 1.04], [3.4, 0.36, 2.2, 0.7, 1.97, 1.42, 0.44, 1.1], [5.5, 0.27, 2.03, 0.52, 1.84, 1.41, 0.32, 1.17], [5.62, 0.31, 2.09, 0.58, 1.88, 1.38, 0.36, 1.13],
	[7.2, 0.18, 1.82, 0.36, 1.66, 1.34, 0.2, 1.19], [8.9, 0.04, 1.42, 0.07, 1.37, 1.29, 0.04, 1.25],
];
const ring = ([x, tw, yt, w, ys, yc, bw, yb]) => [[x, yt, tw], [x, ys, w], [x, yc, w], [x, yb, bw], [x, yb, -bw], [x, yc, -w], [x, ys, -w], [x, yt, -tw]];
function rib(x) { let i = 0; while (i < RIBS.length - 2 && x > RIBS[i + 1][0]) i++; const t = (x - RIBS[i][0]) / (RIBS[i + 1][0] - RIBS[i][0]); return ring(RIBS[i].map((v, k) => mix(v, RIBS[i + 1][k], t))); }
// A point on the near side: panel 0 is the sloping shoulder, 1 the side, 2 the lower chine. t runs down it.
const skin = (panel, x, t, lift = 0.012) => { const r = rib(x), a = r[panel], b = r[panel + 1], n = unit(cross(sub(b, a), [1, 0, 0])); return add(lerp(a, b, t), n[2] < 0 ? n.map(v => -v) : n, lift); };
const patch = (panel, pts, paint, o) => face(pts.map(([x, t]) => skin(panel, x, t)), paint, { decal: true, ...o });
const seam = (panel, pts, wide) => line(pts.map(([x, t]) => skin(panel, x, t, 0.02)), wide);
loft(RIBS.map(ring), i => (i >= 6 ? 'dark' : i === 5 ? 'metal' : 'hull'));

// Markings and panel seams.
patch(1, [[5.35, 0.02], [4.75, 0.02], [4.25, 0.98], [4.85, 0.98]], 'cream'); patch(1, [[4.55, 0.02], [4.3, 0.02], [3.8, 0.98], [4.05, 0.98]], 'cream'); patch(1, [[4.1, 0.02], [3.98, 0.02], [3.48, 0.98], [3.6, 0.98]], 'cream');
patch(0, [[5.35, 0.98], [4.75, 0.98], [5.05, 0.02], [5.4, 0.02]], 'cream');
patch(1, [[3.3, 0.36], [1.55, 0.36], [1.35, 0.72], [3.05, 0.72]], 'black'); // open service bay
for (let i = 0; i < 5; i++) patch(1, [[2.95 - i * 0.31, 0.43], [2.78 - i * 0.31, 0.43], [2.72 - i * 0.31, 0.65], [2.89 - i * 0.31, 0.65]], i % 2 ? 'pipe' : 'metal', { decal: 2 });
patch(1, [[7.0, 0.2], [6.55, 0.2], [6.4, 0.75], [6.85, 0.75]], 'black'); patch(0, [[6.7, 0.25], [6.0, 0.25], [6.0, 0.75], [6.6, 0.75]], 'metal');
seam(1, [[3.42, 0], [3.42, 1]]); seam(0, [[3.42, 0], [3.42, 1]]); seam(1, [[7.75, 0], [7.6, 1]]); seam(0, [[7.75, 0], [7.75, 1]]); seam(1, [[0.9, 0.02], [0.9, 0.5], [0.4, 1]]); seam(0, [[4.6, 0.5], [2.2, 0.5]]);
seam(1, [[3.42, 0.2], [1.2, 0.2], [0.9, 0.36]]); seam(1, [[5.5, 0.84], [2.2, 0.84]]); seam(2, [[4.8, 0], [4.7, 1]]); seam(2, [[2.4, 0], [2.3, 1]]);
for (let i = 0; i < 4; i++) seam(0, [[1.35 - i * 0.2, 0.25], [1.25 - i * 0.2, 0.85]], 1.5);

// Canopy: a faceted wedge with dark frames.
const CAN = [[2.7, 0.06, 2.26, 0.34, 2.18], [1.55, 0.2, 2.8, 0.46, 2.28], [0.35, 0.27, 3.08, 0.52, 2.44], [-0.75, 0.26, 3.02, 0.54, 2.62]];
loft(CAN.map(([x, tw, yt, w, yb]) => [[x, yt, tw], [x, yb, w], [x, yb, -w], [x, yt, -tw]]), 'glass');
for (const [i, w] of [[1, 0.1], [2, 0.08]]) { const [x, tw, yt, bw, yb] = CAN[i]; face([[x - w, yt + 0.02, tw + 0.02], [x + w, yt - 0.03, tw + 0.02], [x + w, yb, bw + 0.03], [x - w, yb, bw + 0.03]], 'dark', { decal: true }); }
slab([[2.95, 2.2, 0.42], [-0.8, 2.6, 0.6], [-0.8, 2.42, 0.72], [2.95, 2.08, 0.56]], [0, 0.07, 0.05], 'dark');

// Spine and engine housing behind the cockpit.
loft([[-0.6, 0.34, 3.1, 0.66, 2.6], [-1.0, 0.42, 3.36, 0.8, 2.62], [-2.5, 0.42, 3.3, 0.8, 2.6], [-3.0, 0.3, 3.05, 0.66, 2.5]].map(([x, tw, yt, w, yb]) => [[x, yt, tw], [x, (yt + yb) / 2 + 0.1, w], [x, yb - 0.2, w], [x, yb - 0.2, -w], [x, (yt + yb) / 2 + 0.1, -w], [x, yt, -tw]]), 'hull');
face([[-1.15, 2.98, 0.82], [-2.3, 2.95, 0.82], [-2.45, 2.62, 0.82], [-1.15, 2.62, 0.82]], 'cream', { decal: true });
for (let i = 0; i < 4; i++) line([[-1.35 - i * 0.22, 2.9, 0.86], [-1.45 - i * 0.22, 2.68, 0.86]], 1.6);
both(s => {
	// Boxy intake beside the hull, open at the front.
	loft([[0.55, 1.02, 2.12, 1.5, 1.5], [0.2, 0.95, 2.3, 1.72, 1.45], [-2.4, 0.9, 2.4, 1.78, 1.45], [-3.3, 0.9, 2.2, 1.55, 1.5]].map(([x, a, yt, b, yb]) => [[x, yt, a * s], [x, yt - 0.14, b * s], [x, yb, b * s], [x, yb, a * s]]), 'hull');
	face([[0.57, 2.04, 1.06 * s], [0.57, 1.92, 1.44 * s], [0.57, 1.56, 1.44 * s], [0.57, 1.56, 1.06 * s]], 'black', { decal: true });
	face([[-0.2, 2.15, 1.775 * s], [-0.95, 2.17, 1.79 * s], [-1.15, 1.6, 1.79 * s], [-0.4, 1.6, 1.775 * s]], 'cream', { decal: true });
	line([[-1.5, 2.22, 1.8 * s], [-1.5, 1.7, 1.8 * s], [-2.3, 1.7, 1.8 * s], [-2.3, 2.22, 1.8 * s], [-1.5, 2.22, 1.8 * s]]);
	for (let i = 0; i < 3; i++) line([[-1.65, 2.1 - i * 0.13, 1.81 * s], [-2.12, 2.1 - i * 0.13, 1.81 * s]], 1.4);
	// Main engines.
	const z = 0.98 * s;
	tube([[-3.0, 2.0, z], [-3.6, 2.02, z], [-3.62, 2.02, z], [-4.0, 2.03, z]], [0.56, 0.6, 0.48, 0.48], 'metal', 16);
	tube([[-3.95, 2.03, z], [-4.15, 2.03, z], [-5.0, 2.05, z]], [0.5, 0.62, 0.46], 'dark', 16, false);
	tube([[-4.75, 2.05, z], [-4.8, 2.05, z]], [0.44, 0.43], 'glow', 16);
	for (const x of [-4.4, -4.68]) tube([[x, 2.04, z], [x - 0.08, 2.04, z]], 0.615 + (x + 4.4) * 0.17, 'pipe', 16, false);
});
// Exposed plumbing on top.
tube([[-2.7, 3.05, 0.2], [-3.3, 3.12, 0.2], [-4.0, 3.02, 0.2]], [0.36, 0.42, 0.3], 'metal', 14); tube([[-4.0, 3.02, 0.2], [-4.35, 2.98, 0.2]], [0.36, 0.28], 'dark', 14);
tube(arc([-3.05, 2.6], 0.62, -0.2, 3.3, 12, 0.6, 0.85), 0.12, 'pipe', 10); tube(arc([-3.4, 2.62], 0.56, -0.3, 3.5, 12, 0.75, 1.0), 0.1, 'hull', 10); tube(arc([-3.75, 2.55], 0.46, -0.3, 3.5, 12, 0.9, 1.1), 0.08, 'metal', 10);

// Swept wings drooping to the tips, dark along the leading edge.
both(s => {
	const P = (x, z, y) => [x, y ?? 1.52 - (z - 0.9) * 0.2, z * s], t = [0, 0.13, 0];
	slab([P(4.3, 0.62), P(1.6, 1.25), P(-0.6, 2.45), P(-2.35, 3.96), P(-3.5, 3.96), P(-3.2, 0.9)], t, 'hull');
	slab([P(4.95, 0.6), P(1.75, 1.42), P(-0.38, 2.62), P(-2.05, 4.04), P(-2.4, 3.96), P(-0.62, 2.45), P(1.58, 1.25), P(4.3, 0.6)], [0, 0.2, 0], 'dark');
	const Q = (x, z) => [x, 1.52 - (z - 0.9) * 0.2 + 0.08, z * s];
	face([Q(-0.4, 2.0), Q(-1.95, 3.55), Q(-2.35, 3.55), Q(-0.95, 2.0)], 'cream', { decal: true });
	face([Q(-1.2, 2.0), Q(-2.55, 3.55), Q(-2.7, 3.55), Q(-1.4, 2.0)], 'cream', { decal: true });
	line([Q(1.5, 1.3), Q(-3.2, 1.75)]); line([Q(-2.6, 1.8), Q(-2.85, 3.95)]);
	for (const [a, b] of [[[3.3, 0.86], [3.5, 1.0]], [[2.4, 1.08], [2.6, 1.22]], [[0.5, 1.85], [0.75, 2.02]], [[-0.62, 2.45], [-0.36, 2.64]], [[-1.4, 3.2], [-1.15, 3.36]]]) line([add(Q(...a), [0, 0.04, 0]), add(Q(...b), [0, 0.04, 0])]);
	// Tall knife-like tip fins, leaning out.
	const F = (x, y) => [x, y, (4.12 + (y - 0.9) * 0.17) * s], k = [0, 0, 0.14];
	slab([F(-1.7, 0.95), F(-3.15, 3.3), F(-4.35, 3.55), F(-3.95, 1.0), F(-3.3, 0.42)], k, 'hull');
	slab([F(-1.35, 0.98), F(-2.95, 3.55), F(-4.75, 3.86), F(-4.4, 3.55), F(-3.15, 3.3), F(-1.7, 0.95), F(-3.3, 0.42), F(-3.1, 0.3)], [0, 0, 0.22], 'dark');
	const G = (x, y) => add(F(x, y), [0, 0, 0.09 * s]);
	face([G(-2.62, 2.3), G(-3.98, 2.3), G(-3.93, 1.95), G(-2.38, 1.95)], 'cream', { decal: true }); face([G(-2.3, 1.82), G(-3.91, 1.82), G(-3.89, 1.7), G(-2.22, 1.7)], 'cream', { decal: true });
	line([G(-3.35, 3.2), G(-3.15, 1.0)]); line([G(-2.95, 2.85), G(-4.1, 2.85)]);
	// Little canards near the nose.
	slab([[4.6, 1.78, 0.6 * s], [3.75, 1.8, 0.62 * s], [3.05, 2.02, 1.5 * s], [3.45, 2.02, 1.5 * s]], [0, 0.07, 0], 'dark');
});

// Dorsal fin with its top swept back, and a stub behind the canopy.
const D = 0.04;
slab([[-0.95, 3.3, D], [-2.15, 5.0, D], [-3.15, 5.06, D], [-2.75, 4.55, D], [-2.55, 3.25, D]], [0, 0, 0.16], 'hull');
slab([[-0.6, 3.28, D], [-1.95, 5.28, D], [-4.6, 5.5, D], [-3.15, 5.06, D], [-2.15, 5.0, D], [-0.95, 3.28, D]], [0, 0, 0.24], 'dark');
face([[-1.72, 4.35, D + 0.1], [-2.72, 4.35, D + 0.1], [-2.68, 4.1, D + 0.1], [-1.54, 4.1, D + 0.1]], 'cream', { decal: true });
line([[-1.95, 4.65, D + 0.1], [-1.75, 3.4, D + 0.1]]); line([[-1.4, 3.85, D + 0.1], [-2.6, 3.85, D + 0.1]]);
tube([[-4.55, 5.49, D], [-5.1, 5.54, D]], 0.02, 'dark', 6);

// Aerials.
tube([[8.8, 1.33, 0], [9.75, 1.27, 0]], [0.03, 0.012], 'dark', 6); tube([[6.9, 1.2, 0.1], [6.8, 0.95, 0.1], [7.4, 0.9, 0.1]], 0.025, 'dark', 6);
tube([[-0.9, 3.35, -0.3], [-1.1, 4.3, -0.3]], 0.018, 'dark', 6);

// Landing skids.
function skid(x, z, top) {
	tube([[x, top, z], [x - 0.12, 0.62, z]], 0.13, 'metal', 10); tube([[x - 0.12, 0.66, z], [x - 0.18, 0.16, z]], 0.08, 'pipe', 10);
	tube([[x + 0.55, top, z], [x - 0.1, 0.35, z]], 0.055, 'dark', 8);
	slab([[x + 0.95, 0.36, z], [x + 0.62, 0.1, z], [x - 0.85, 0.06, z], [x - 0.85, 0.18, z], [x + 0.55, 0.22, z], [x + 0.88, 0.44, z]], [0, 0, 0.36], 'metal');
}
skid(5.0, 0, 1.2); skid(-0.9, 1.75, 1.3); skid(-0.9, -1.75, 1.3);
box([-2.6, 0.3], [0.86, 1.2], [-0.6, 0.6], 'dark');

// ---------- painting ----------
const c = Math.cos(YAW), s = Math.sin(YAW), w = W * SS, h = H * SS, N = w * h;
const project = p => { const d = DIST - (p[2] * c + p[0] * s), k = ZOOM / d; return [(CX + (-p[0] * c + p[2] * s) * k * 0.98) * SS, (GROUND - (p[1] - EYE) * k - EYE * ZOOM / DIST) * SS, d]; };
const view = n => [-n[0] * c + n[2] * s, n[1], n[2] * c + n[0] * s];
const SUN = unit([-0.5, 0.74, 0.46]);
const Z = new Float32Array(N).fill(1e9), ID = new Int16Array(N).fill(-1);

function triangles(p) { // ear clipping, for outlines with notches
	const idx = p.map((_, i) => i), out = [], area = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
	let total = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; total += a[0] * b[1] - b[0] * a[1]; }); const sign = Math.sign(total) || 1;
	for (let guard = 0; idx.length > 3 && guard < 200; guard++) for (let i = 0; i < idx.length; i++) {
		const a = p[idx[(i + idx.length - 1) % idx.length]], b = p[idx[i]], q = p[idx[(i + 1) % idx.length]];
		if (area(a, b, q) * sign <= 0) continue;
		if (idx.some(j => { const t = p[j]; return t !== a && t !== b && t !== q && area(a, b, t) * sign > 0 && area(b, q, t) * sign > 0 && area(q, a, t) * sign > 0; })) continue;
		out.push([a, b, q]); idx.splice(i, 1); break;
	}
	out.push(idx.map(i => p[i])); return out;
}
faces.forEach((f, id) => {
	const n = unit(f.pts.reduce((t, p, i) => add(t, cross(sub(p, f.pts[0]), sub(f.pts[(i + 1) % f.pts.length], f.pts[0]))), [0, 0, 0]));
	f.n = view(n); if (f.n[2] < 0) f.n = f.n.map(v => -v);
	f.scr = f.pts.map(project); f.y = Math.min(...f.pts.map(p => p[1]));
	const bias = f.decal ? 0.03 * (f.decal === 2 ? 2 : 1) : 0;
	for (const [A, B, C] of triangles(f.scr)) {
		if (!C) continue;
		const ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 0.01) continue;
		for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= Math.min(h - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= Math.min(w - 1, Math.max(A[0], B[0], C[0])); x++) {
			const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / ar, v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / ar, q = 1 - u - v;
			if (u < -1e-4 || v < -1e-4 || q < -1e-4) continue;
			const d = 1 / (u / A[2] + v / B[2] + q / C[2]) - bias, i = y * w + x;
			if (d < Z[i]) { Z[i] = d; ID[i] = id; }
		}
	}
});

// Which pixels are ink: outlines are heavy, folds and paint edges lighter, all slightly uneven.
const ink = new Uint8Array(N), dirs = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * 6.2832), Math.sin(i / 12 * 6.2832)]);
for (let y = 6; y < h - 6; y++) for (let x = 6; x < w - 6; x++) {
	const i = y * w + x, a = ID[i], f = faces[a], hand = 0.6 + noise(x / 60, y / 60, 3) * 0.9;
	for (const [dx, dy] of dirs) {
		const far = Math.round(y + dy * 3.6 * hand) * w + Math.round(x + dx * 3.6 * hand), b = ID[far];
		if (b !== a && (a < 0 || b < 0 || Math.abs(Z[far] - Z[i]) > 0.22)) { ink[i] = 1; break; }
		const near = Math.round(y + dy * 1.7 * hand) * w + Math.round(x + dx * 1.7 * hand), e = ID[near];
		if (e === a || a < 0 || e < 0) continue;
		const g = faces[e];
		if (f.paint !== g.paint ? !(f.decal && f.paint === 'cream') && !(g.decal && g.paint === 'cream') : !(f.round && g.round) && dot(f.n, g.n) < 0.93) { ink[i] = 1; break; }
	}
}
for (const { pts, wide } of lines) for (let k = 0; k + 1 < pts.length; k++) {
	const A = project(pts[k]), B = project(pts[k + 1]), n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) * 1.5);
	for (let j = 0; j <= n; j++) {
		const t = j / n, x = mix(A[0], B[0], t), y = mix(A[1], B[1], t), d = mix(A[2], B[2], t), r = wide * 1.7 * (0.6 + noise(x / 50, y / 50, 9) * 0.8);
		if (noise(x / 45, y / 45, 21) < 0.16) continue; // the pen lifts now and then
		for (let py = Math.floor(y - r); py <= y + r; py++) for (let px = Math.floor(x - r); px <= x + r; px++) if (px >= 0 && py >= 0 && px < w && py < h && Math.hypot(px - x, py - y) <= r && d < Z[py * w + px] + 0.08) ink[py * w + px] = 1;
	}
}

// Shadows the ship casts on itself: a depth map seen from the sun.
const sunAt = [-SUN[0] * c + SUN[2] * s, SUN[1], SUN[0] * s + SUN[2] * c], sunU = unit(cross(sunAt, [0, 1, 0])), sunV = cross(sunU, sunAt), M = 2400, UNIT = M / 24;
const shade = new Float32Array(M * M).fill(-1e9), toSun = p => [dot(p, sunU) * UNIT + M / 2, dot(p, sunV) * UNIT + M / 2, dot(p, sunAt)];
for (const f of faces) if (!f.decal) for (const [A, B, C] of triangles(f.pts.map(toSun))) {
	const ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 0.01) continue;
	for (let y = Math.ceil(Math.min(A[1], B[1], C[1])); y <= Math.max(A[1], B[1], C[1]); y++) for (let x = Math.ceil(Math.min(A[0], B[0], C[0])); x <= Math.max(A[0], B[0], C[0]); x++) {
		const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / ar, v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / ar, q = 1 - u - v;
		if (u >= 0 && v >= 0 && q >= 0) shade[y * M + x] = Math.max(shade[y * M + x], u * A[2] + v * B[2] + q * C[2]);
	}
}
function shadowed(x, y, d) { // screen position back to ship space, then compare with what the sun sees
	const k = ZOOM / d, r = (x / SS - CX) / (k * 0.98), up = EYE + (GROUND - EYE * ZOOM / DIST - y / SS) / k, v = DIST - d, q = toSun([-c * r + s * v, up, s * r + c * v]);
	return shade[Math.round(q[1]) * M + Math.round(q[0])] > q[2] + 0.12;
}

const data = new Float32Array(W * H * 4);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
	const i = y * w + x, f = faces[ID[i]]; if (!f && !ink[i]) continue;
	let col = INK;
	if (!ink[i]) {
		const X = x / SS, Y = y / SS, pal = PAINT[f.paint], long = f.paint === 'glass' ? [0.5, 0.86] : [0.985, -0.17];
		let l = 0.36 + dot(f.n, SUN) * 0.5 + bristle(X, Y, ...long, 7, 130, 4) * 0.24 + (noise(X / 90, Y / 60, 6) - 0.5) * 0.16;
		if (f.decal && f.paint === 'cream') l += 0.06;
		if (shadowed(x, y, Z[i])) l = Math.min(l, 0.42) - 0.2;
		if (f.paint === 'glow') l = 0.85;
		// A lit rim just inside edges that face the sun, broken up like a quick brush stroke.
		if (!f.round && f.paint !== 'black') for (let k = 0; k < f.scr.length; k++) {
			const A = f.scr[k], B = f.scr[(k + 1) % f.scr.length], ex = B[0] - A[0], ey = B[1] - A[1], len = Math.hypot(ex, ey); if (len < 60) continue;
			const t = clamp(((x - A[0]) * ex + (y - A[1]) * ey) / (len * len)), px = A[0] + ex * t - x, py = A[1] + ey * t - y, d = Math.hypot(px, py);
			if (d < 13 && (px * -0.45 + py * -0.9) / (d + 0.01) > 0.6 && noise(X / 55, Y / 55, k + 30) > 0.4) l += 0.24;
		}
		const k = clamp(l, 0, 0.9999) * pal.length, n = Math.floor(k), e = k - n;
		col = n + 1 < pal.length && e > 0.9 ? lerp(pal[n], pal[n + 1], (e - 0.9) * 10) : pal[n];
		// Grime and chipped paint, down low and along the back.
		if (f.paint === 'hull' && noise(X / 5, Y / 4, 41) * 0.5 + noise(X / 26, Y / 15, 42) * 0.5 > 0.8) col = PAINT.metal[2];
	}
	const o = ((y / SS | 0) * W + (x / SS | 0)) * 4, a = 1 / (SS * SS);
	data[o] += col[0] * a; data[o + 1] += col[1] * a; data[o + 2] += col[2] * a; data[o + 3] += a;
}
// Trim to the drawing.
let x0 = W, x1 = 0, y0 = H, y1 = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
if (!x0 || !y0 || x1 === W - 1 || y1 === H - 1) console.warn('The ship is touching the edge of the frame.');
const tw = x1 - x0 + 1, th = y1 - y0 + 1, raw = Buffer.alloc(tw * th * 4);
for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const o = (y * tw + x) * 4, i = ((y + y0) * W + x + x0) * 4, a = data[i + 3]; for (let k = 0; k < 3; k++) raw[o + k] = a ? clamp(Math.round(data[i + k] / a), 0, 255) : INK[k]; raw[o + 3] = Math.round(clamp(a) * 255); }
const run = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${tw}x${th}`, '-i', '-', path.join(OUT, 'ship.png')], { input: raw });
if (run.status) throw new Error(String(run.stderr || run.error));
console.log('ship', `${tw}x${th}`);
