/* Paints imgs/scene/workshop.webp. Not used by the site at runtime.
 *
 *   tools/paint-workshop.sh                          (paints it and puts it on the page)
 *   node tools/paint-workshop.js <output folder>     (just writes workshop.png, needs ffmpeg)
 *
 * A travelling engineer's field workshop: a deck of boards, a folding desk with a cutting mat, two
 * flying wings and a 3D printer. Built and painted the same way as the ship (tools/paint-ship.js): flat panels in 3D,
 * a few flat tones with brushy joins, cool blue shadows, no outlines.
 * Space: x to the right along the desk, y up from the ground, z towards the viewer. One unit is a metre.
 */
const { spawnSync } = require('child_process');
const path = require('path');
const OUT = process.argv[2] || '.';
const W = 2800, H = 1700, SS = 2;                   // output pixels, supersampling
const YAW = 0.32, EYE = 2.9, DIST = 11, ZOOM = 6100;// how far it's turned, eye height, distance, size
const CX = 1190, GROUND = 1250;                     // where the middle of the deck lands in the image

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
const PAINT = {
	orange: ['#a8434a', '#d1573c', '#f0743a', '#ff994f', '#ffcf94'], cream: ['#86a9c8', '#b9cedb', '#ebe7d8', '#fbf5e3', '#fffdf4'],
	dark: ['#35527a', '#42638c', '#567ba3', '#7296b6', '#98b6c9'], metal: ['#7295b5', '#97b3c6', '#bccdd4', '#dfe5e0', '#fbf8ec'],
	black: ['#2c4468', '#35527a', '#3d5c85', '#476890', '#5f84a8'], glass: ['#246a9c', '#3a8dbd', '#63b3d6', '#a6dbe9', '#f1fbf5'],
	board: ['#6d6480', '#97776f', '#c39768', '#dfb67c', '#f3d6a0'], top: ['#7d6a7c', '#b08466', '#d9a869', '#efc98c', '#fbe3b4'],
	ink: ['#1b2438', '#222d45', '#2a3752', '#374663', '#4d5f80'],
	graphite: ['#28344c', '#39475f', '#4d5c73', '#69788d', '#93a1b0'],
	leaf: ['#2f7d6a', '#45996a', '#6bb566', '#9ccf6c', '#cfe89a'],
	mat: ['#1d4f93', '#2360aa', '#2b72c0', '#3582d0', '#56a0e0'], grid: ['#5b8fca', '#74a8da', '#92c1e8', '#b4d8f2', '#d4ebf8'],
};
const SKY = hex('#a9d8ee'), GRASS = hex('#a5c65a');
for (const k in PAINT) PAINT[k] = PAINT[k].map(hex);

// ---------- building ----------
// A `veil` face is see-through, by that much. A face can also have `look`: given a point on it, the paint there and how much lighter or darker it is.
const faces = [], face = (pts, paint, o = {}) => faces.push({ pts, paint, ...o });
const both = fn => { fn(1); fn(-1); };
function slab(pts, thick, paint, o = {}) { // a flat outline with thickness
	const a = pts.map(p => add(p, thick, 0.5)), b = pts.map(p => add(p, thick, -0.5));
	face(a, paint, o); face(b, paint, o);
	pts.forEach((_, i) => { const j = (i + 1) % pts.length; face([a[i], a[j], b[j], b[i]], paint, o); });
}
const WORLD = { at: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const place = (o, [x, y, z]) => add(add(add(o.at, o.x, x), o.y, y), o.z, z);
const local = (o, p) => { const d = sub(p, o.at); return [dot(d, o.x), dot(d, o.y), dot(d, o.z)]; };
function frame(at, heading, pitch, size = 1) { // heading turns it on the spot, pitch raises its back (+z) end
	const x = [Math.cos(heading), 0, -Math.sin(heading)], f = [Math.sin(heading), 0, Math.cos(heading)], cp = Math.cos(pitch), sp = Math.sin(pitch);
	return { at, x, y: [-f[0] * sp, cp, -f[2] * sp], z: [f[0] * cp, sp, f[2] * cp], size };
}
function box([x0, x1], [y0, y1], [z0, z1], paint, o = {}, on = WORLD) { const z = (z0 + z1) / 2; slab([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].map(p => place(on, p)), on.z.map(v => v * (z1 - z0)), paint, o); }
function tube(a, b, r0, r1, paint, sides = 16) {
	const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
	const ring = (p, r) => Array.from({ length: sides }, (_, k) => { const t = (k + 0.5) / sides * Math.PI * 2; return add(add(p, u, Math.cos(t) * r), v, Math.sin(t) * r); }), A = ring(a, r0), B = ring(b, r1);
	A.forEach((_, i) => { const j = (i + 1) % sides; face([A[i], A[j], B[j], B[i]], paint, { round: true }); }); face(A, paint, { round: true }); face(B, paint, { round: true });
}

// Moulded parts: an outline in x and y, lofted through [z, how far it's pulled in] so the edges can be bevelled.
function moulded(on, outline, levels, paint, o = {}) {
	const n = outline.length, turn = Math.sign(outline.reduce((t, a, i) => { const b = outline[(i + 1) % n]; return t + a[0] * b[1] - b[0] * a[1]; }, 0));
	const inward = outline.map((_, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * turn, (b[0] - a[0]) / l * turn]; });
	const rings = levels.map(([z, d]) => outline.map(([x, y], i) => place(on, [x + inward[i][0] * d, y + inward[i][1] * d, z])));
	for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], paint, { ...o, round: true }); }
	face(rings[0], paint, o); face(rings.at(-1), paint, o);
}
const rounded = (x0, x1, y0, y1, r, n = 6) => [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]].flatMap(([x, y, q]) => Array.from({ length: n + 1 }, (_, i) => { const a = (q + i / n) * Math.PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }));
const soften = (pts, times = 2) => { for (; times--;) pts = pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length]; return [[0, 1].map(k => mix(a[k], b[k], 0.22)), [0, 1].map(k => mix(a[k], b[k], 0.78))]; }); return pts; };
const mirrored = half => [...half, ...half.map(([x, y]) => [-x, y]).reverse()];
const inBox = (x, y, cx, cy, hw, hh, r = 0) => Math.hypot(Math.max(Math.abs(x - cx) - hw + r, 0), Math.max(Math.abs(y - cy) - hh + r, 0)) <= r;

// Deck: loose boards on bearers, a little uneven at the ends.
const FLOOR = 0.17, LEFT = -1.72, RIGHT = 2.42, BEARERS = [-1.55, -0.6, 0.35, 1.3, 2.25], DZ = 1.12, ROWS = 13;
for (const x of BEARERS) box([x - 0.045, x + 0.045], [0.05, 0.135], [-DZ + 0.04, DZ - 0.04], 'board', { tone: -0.12 });
for (const x of BEARERS) for (const z of [-0.98, 0.98]) box([x - 0.08, x + 0.08], [-0.03, 0.06], [z - 0.08, z + 0.08], 'dark');
for (let i = 0; i < ROWS; i++) {
	const step = DZ * 2 / ROWS, z = -DZ + i * step, joint = [0.35, 1.3, -0.6, 1.3, -0.6][i % 5], l = LEFT + (hash(i, 1, 5) - 0.5) * 0.08, r = RIGHT + (hash(i, 2, 5) - 0.5) * 0.08;
	[[l, joint - 0.004], [joint + 0.004, r]].forEach(([a, b], k) => {
		const s = i * 2 + k;
		box([a, b], [0.135, FLOOR], [z + 0.006, z + step - 0.006], 'board', { tone: (hash(s, 3, 5) - 0.5) * 0.17, look: p => {
			if (BEARERS.some(x => Math.abs(p[0] - x) < 0.008) && Math.abs(Math.abs(p[2] - z - step / 2) - 0.045) < 0.008) return ['dark', -0.2]; // screws
			if (Math.min(p[2] - z, z + step - p[2]) < 0.0115) return ['board', -0.36]; // the gap between boards
			return ['board', noise(p[0] * 2.2, p[2] * 75, s) > 0.76 ? -0.13 : 0]; // grain
		} });
	});
}

// Folding desk: a thick timber top on metal A-frames.
const TOP = FLOOR + 0.8, DESK = [-1.08, 1.84], BACK = -0.86, FRONT = 0.08, MAT = { x: 0.72, z0: -0.78, z1: 0.0 };
box(DESK, [TOP - 0.05, TOP], [BACK, FRONT], 'top', { tone: 0.05, look: p => ['top', noise(p[0] * 1.6, p[2] * 45, 77) > 0.74 ? -0.1 : 0] });
[DESK[0] + 0.14, DESK[1] - 0.14].forEach(x => {
	const mid = (BACK + FRONT) / 2;
	for (const e of [-1, 1]) { tube([x, TOP - 0.05, mid + e * 0.2], [x, FLOOR, mid + e * 0.42], 0.021, 0.021, 'metal'); tube([x, FLOOR + 0.03, mid + e * 0.412], [x, FLOOR, mid + e * 0.42], 0.032, 0.032, 'dark'); }
	tube([x, FLOOR + 0.27, mid - 0.345], [x, FLOOR + 0.27, mid + 0.345], 0.015, 0.015, 'metal');
	box([x - 0.035, x + 0.035], [TOP - 0.11, TOP - 0.05], [mid - 0.25, mid + 0.25], 'orange');
});
tube([DESK[0] + 0.14, FLOOR + 0.27, -0.6], [DESK[1] - 0.14, FLOOR + 0.27, -0.6], 0.014, 0.014, 'metal');

// Cutting mat: blue, with a pale grid, heavier every few lines, and a border.
box([-MAT.x, MAT.x], [TOP, TOP + 0.008], [MAT.z0, MAT.z1], 'mat', { look: p => {
	const x = p[0] + MAT.x, z = p[2] - MAT.z0, wx = MAT.x * 2, wz = MAT.z1 - MAT.z0, m = 0.04, inside = Math.min(x, wx - x, z, wz - z) - m;
	if (inside < -0.003) return ['mat', 0];
	if (inside < 0.004) return ['grid', 0.1];
	const near = (v, n) => Math.abs(v / n - Math.round(v / n)) * n, gx = x - wx / 2, gz = z - wz / 2;
	if (near(gx, 0.24) < 0.0045 || near(gz, 0.24) < 0.008) return ['grid', 0.05];
	return near(gx, 0.08) < 0.0026 || near(gz, 0.08) < 0.0045 ? ['grid', -0.2] : ['mat', 0];
} });

// ---------- flying wings ----------
// Stations from the middle to the tip: [span 0..1, leading edge, chord, thickness, height]. z runs from nose to tail.
const WING = [[0, -0.36, 0.62, 0.105, 0], [0.07, -0.325, 0.575, 0.098, 0], [0.16, -0.21, 0.45, 0.066, 0.002], [0.27, -0.115, 0.335, 0.04, 0.006], [0.6, 0.085, 0.235, 0.025, 0.02], [1, 0.33, 0.14, 0.013, 0.038]];
function station(s) { // smooth curve through the stations
	s = Math.min(Math.abs(s), 1); let i = 0; while (i < WING.length - 2 && s > WING[i + 1][0]) i++;
	const at = j => (j < 0 ? [-WING[1][0], ...WING[1].slice(1)] : WING[Math.min(j, WING.length - 1)]), a = at(i), b = at(i + 1), p = at(i - 1), q = at(i + 2), w = b[0] - a[0], t = (s - a[0]) / w;
	return [1, 2, 3, 4].map(k => { const m0 = i || k > 0 ? (b[k] - p[k]) / (b[0] - p[0]) * w : 0, m1 = q === b ? b[k] - a[k] : (q[k] - a[k]) / (q[0] - a[0]) * w; return (2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * b[k] + (t ** 3 - t * t) * m1; });
}
const HALF = 0.7;
function flyingWing(on, livery, from = -1) { // from: where along the span to start; past 0 it's only the end of the right wing
	const k = on.size, P = p => place(on, p.map(v => v * k)), CH = 30, SP = 120;
	const foil = c => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
	const point = (s, c, up) => { const [le, chord, thick, y] = station(s); return P([s * HALF, y + thick * foil(c) * (up > 0 ? 1.25 : -0.75), le + chord * c]); };
	const look = p => { const [X, , z] = local(on, p).map(v => v / k), s = Math.min(1, Math.abs(X) / HALF), [le, chord] = station(s); return livery(s, clamp((z - le) / chord), z, X); };
	for (let i = 0; i < SP; i++) for (let j = 0; j < CH; j++) for (const up of [1, -1]) {
		const a = mix(from, 1, i / SP), b = mix(from, 1, (i + 1) / SP), c0 = (j / CH) ** 1.6, c1 = ((j + 1) / CH) ** 1.6;
		face([point(a, c0, up), point(b, c0, up), point(b, c1, up), point(a, c1, up)], up > 0 ? 'cream' : 'dark', { round: true, look: up > 0 ? look : null });
	}
	both(s => { // raked winglets, leaning out
		if (s < from) return;
		const F = (y, z) => P([s * (HALF + 0.004 + y * 0.28), 0.036 + y, z]);
		slab([F(-0.02, 0.35), F(0.03, 0.375), F(0.17, 0.49), F(0.175, 0.56), F(0.03, 0.49), F(-0.02, 0.46)], on.x.map(v => v * 0.011 * k), 'orange', { look: p => { const y = local(on, p)[1] / k; return [y > 0.135 && y < 0.165 ? 'cream' : 'orange', 0]; } });
	});
	if (from > 0) { // close the cut end
		const cs = Array.from({ length: CH + 1 }, (_, j) => j / CH); face([...cs.map(c => point(from, c, 1)), ...cs.reverse().map(c => point(from, c, -1))], 'orange');
		return;
	}
	// Motor pod and folding prop behind, camera in the nose.
	tube(P([0, 0.022, 0.17]), P([0, 0.02, 0.3]), 0.03 * k, 0.027 * k, 'dark', 20); tube(P([0, 0.02, 0.305]), P([0, 0.02, 0.345]), 0.023 * k, 0.006 * k, 'orange', 20);
	both(s => slab([[0.012, 0.012], [0.05, 0.036], [0.13, 0.03], [0.165, 0.02], [0.12, 0.012], [0.04, 0.006]].map(([x, y]) => P([x * s, 0.02 + (y - 0.02) * s, 0.315])), on.z.map(v => v * 0.005 * k), 'black'));
	tube(P([0, 0.006, -0.335]), P([0, 0.006, -0.372]), 0.024 * k, 0.02 * k, 'black', 20); tube(P([0, 0.006, -0.372]), P([0, 0.006, -0.378]), 0.014 * k, 0.012 * k, 'glass', 20);
}
const seams = (s, c) => (s > 0.31 && s < 0.9 && Math.abs(c - 0.74) < 0.012 && 1) || (c > 0.74 && (Math.abs(s - 0.31) < 0.004 || Math.abs(s - 0.9) < 0.004)) || (Math.abs(s - 0.235) < 0.003);
const hatch = (X, z) => { const a = Math.abs(X), e = Math.max(a / 0.05, Math.abs(z + 0.1) / 0.13, (a / 0.05 + Math.abs(z + 0.1) / 0.13) / 1.75); return e < 1 ? (e > 0.88 ? 2 : 1) : 0; };
const vents = (X, z) => Math.abs(X) > 0.07 && Math.abs(X) < 0.1 && z > 0.02 && z < 0.12 && ((z + Math.abs(X) * 0.5) * 38 % 1) < 0.45;
// One in cream with orange tips; the other in orange with cream bands.
const cream = (s, c, z, X) => {
	const h = hatch(X, z); if (h) return h > 1 ? ['black', 0] : ['dark', 0.05];
	if (vents(X, z)) return ['black', 0]; if (seams(s, c)) return ['cream', -0.34];
	if (s > 0.74 + c * 0.04 || (s > 0.66 + c * 0.04 && s < 0.7 + c * 0.04)) return ['orange', 0];
	return c < 0.05 && s > 0.2 ? ['dark', 0.1] : ['cream', 0];
};
const orange = (s, c, z, X) => {
	const h = hatch(X, z); if (h) return h > 1 ? ['black', 0] : ['cream', 0];
	if (vents(X, z)) return ['black', 0]; if (seams(s, c)) return ['orange', -0.3];
	return (s > 0.84 && s < 0.88) || (s < 0.24 && s > 0.2) ? ['cream', 0] : ['orange', 0];
};

// On the mat, nose towards the viewer and to the left, its tail up on a foam cradle.
const A = frame([0.0, TOP + 0.085, -0.4], Math.PI - 0.32, 0.2, 0.78);
flyingWing(A, cream);
both(s => { const q = place(A, [0.13 * s, 0, 0.1]); box([-0.02, 0.02], [TOP + 0.008 - q[1], -0.012], [-0.07, 0.07], 'black', {}, { ...WORLD, at: q }); });

// On the floor, standing on its wingtips with its back to the desk and its nose resting on the edge.
{
	const k = 0.95, lean = 1.27, B = { x: [1, 0, 0], y: [0, Math.cos(lean), Math.sin(lean)], z: [0, -Math.sin(lean), Math.cos(lean)], size: k };
	B.at = [-0.34, FLOOR + 0.48 * k * Math.sin(lean), FRONT + 0.36 * k * Math.cos(lean) + 0.045];
	flyingWing(B, orange);
}

// Things in use: the transmitter, a battery and a driver on the desk, a tool case on the deck.
{
	{ // Transmitter, after a Spektrum DX8e: it rests on its feet and the handle behind, face tipped back.
		const turn = 0.16, tip = 1.08, u = 0.000505, f = [Math.sin(turn), 0, Math.cos(turn)], C = Math.cos(tip), S = Math.sin(tip); // u: outlines below are in drawing units
		const T = { at: [0.95, TOP + 0.012, -0.3], x: [f[2], 0, -f[0]], y: [-f[0] * C, S, -f[2] * C], z: [f[0] * S, C, f[2] * S] }, at = (x, y, z) => place(T, [x * u, y * u, z]);
		const shape = half => mirrored(half).map(([x, y]) => [x * u, y * u]);
		const GX = 143, GY = 305; // the gimbals
		moulded(T, soften(shape([[118, 34], [140, 12], [172, 0], [200, 4], [214, 60], [232, 160], [247, 262], [238, 350], [222, 425], [190, 452], [110, 462], [60, 480]])), [[-0.03, 0.003], [-0.02, 0], [0.012, 0], [0.02, 0.0035]], 'ink', { look: p => {
			const q = local(T, p), x = q[0] / u, y = q[1] / u, a = Math.abs(x); if (q[2] < 0.0195) return ['ink', a > 200 ? 0.06 : 0];
			const r = Math.hypot(a - GX, y - GY);
			if (r < 68) return r > 55 ? ['metal', -0.42 + (y - GY) * 0.004] : r > 50 ? ['ink', -0.4] : inBox(a, y, GX, GY, 34, 22, 5) ? ['ink', -0.5] : ['ink', -0.2];
			if (inBox(x, y, 0, 108, 106, 56, 10)) { // screen
				if (!inBox(x, y, 0, 111, 90, 44, 4)) return ['ink', -0.4];
				return inBox(x, y, -30, 112, 20, 9) || inBox(x, y, 42, 114, 27, 4) || inBox(x, y, 38, 114, 5, 17) || inBox(x, y, 0, 76, 70, 2) || inBox(x, y, -40, 142, 34, 3) ? ['dark', 0] : ['glass', 0.02];
			}
			if (inBox(x, y, 0, 108, 113, 63, 14)) return ['orange', -0.05];
			if (inBox(x, y, 72, 206, 40, 13, 3)) return ['orange', 0.05]; if (inBox(x, y, -72, 206, 38, 11, 3)) return ['cream', -0.05]; // the name
			if (inBox(a, y, 148, 418, 56, 17, 5)) return ['ink', -0.45];
			if (inBox(x, y, -148, 124, 17, 16, 5) || inBox(x, y, -140, 84, 17, 16, 5)) return ['ink', -0.4]; // clear, back
			if (inBox(x, y, 148, 104, 17, 46, 12)) return ['ink', -0.5];
			return ['ink', a > 178 + Math.max(0, y - 200) * 0.12 ? 0.1 : 0]; // rubber grips
		} });
		moulded(T, shape([[21, 172], [30, 215], [30, 470], [24, 492]]), [[0.01, 0], [0.025, 0], [0.03, 0.003]], 'ink', { tone: 0.12, look: p => { // spine
			const q = local(T, p), x = q[0] / u, y = q[1] / u; if (q[2] < 0.029) return ['ink', 0];
			for (let i = 0; i < 5; i++) if (Math.abs(x + 16 - i * 8) < 2.6 && y > 376 && y < 392 + [4, 9, 6, 13, 10][i]) return ['orange', 0.05];
			return inBox(x, y, 0, 312, 13, 24, 4) ? ['ink', -0.4] : Math.abs(x) < 4 && y > 186 && y < 250 ? ['cream', 0] : ['ink', 0]; } });
		both(s => tube(at(26 * s, 468, 0.008), at(74 * s, 468, 0.008), 0.013, 0.013, 'ink', 18)); // hinge
		moulded(T, soften(shape([[92, 452], [24, 548]]), 1), [[-0.022, 0], [-0.008, 0]], 'ink'); // carry handle
		moulded(T, soften(shape([[24, 470], [23, 560], [13, 650], [7, 664]]), 1), [[-0.004, 0.0015], [0, 0], [0.009, 0], [0.013, 0.0015]], 'ink', { tone: 0.06 }); // antenna
		both(s => { // sticks and switches
			const lean = s > 0 ? 6 : -14; tube(at(GX * s, GY, 0.018), at(GX * s, GY + lean, 0.052), 0.0032, 0.0032, 'metal', 10); tube(at(GX * s, GY + lean, 0.05), at(GX * s, GY + lean * 1.2, 0.062), 0.0054, 0.006, 'metal', 14);
			const flick = (x, y, dx, dy, z = 0.036) => { tube(at(x, y, 0.018), at(x, y, 0.025), 0.0062, 0.0058, 'metal', 12); tube(at(x, y, 0.025), at(x + dx, y + dy, z), 0.0026, 0.0038, 'metal', 10); };
			flick(172 * s, 416, 6 * s, 24); if (s < 0) flick(-128, 420, 3, 26); else tube(at(130, 419, 0.018), at(130, 419, 0.03), 0.0078, 0.007, 'metal', 18);
			tube(at(196 * s, 436, -0.006), at(222 * s, 478, -0.004), 0.003, 0.0046, 'metal', 10);
		});
		tube(at(148, 68, 0.019), at(148, 140, 0.019), 0.0062, 0.0062, 'graphite', 14); // roller
	}
	const K = frame([-0.9, TOP, -0.3], 0.5, 0);
	box([-0.05, 0.05], [0, 0.05], [-0.085, 0.085], 'orange', { look: p => { const z = local(K, p)[2]; return [z > 0.02 && z < 0.055 ? 'cream' : 'orange', 0]; } }, K);
	tube([-0.98, TOP + 0.014, -0.62], [-0.9, TOP + 0.014, -0.68], 0.014, 0.014, 'orange', 12); tube([-0.9, TOP + 0.014, -0.68], [-0.8, TOP + 0.014, -0.755], 0.005, 0.005, 'metal', 8);
	const C = frame([1.98, FLOOR, 0.38], -0.22, 0);
	box([-0.23, 0.23], [0, 0.18], [-0.13, 0.13], 'dark', { look: p => { const [x, y] = local(C, p); return [Math.abs(y - 0.12) < 0.006 ? 'black' : 'dark', Math.abs(Math.abs(x) - 0.17) < 0.016 ? -0.12 : 0]; } }, C);
	both(s => box([0.115 * s - 0.024, 0.115 * s + 0.024], [0.095, 0.145], [0.13, 0.143], 'orange', {}, C));
	both(s => box([0.085 * s - 0.012, 0.085 * s + 0.012], [0.18, 0.215], [-0.015, 0.015], 'black', {}, C)); box([-0.097, 0.097], [0.205, 0.225], [-0.016, 0.016], 'black', {}, C);
}

// 3D printer: a glass-fronted box, part way through printing a full-size wingtip, with a four-spool feeder on top.
{
	const P = { ...WORLD, at: [1.43, TOP, -0.4] }, hw = 0.25, hd = 0.24, y0 = 0.02, y1 = 0.58, part = (x, y, z, paint, o) => box(x, y, z, paint, o, P);
	both(s => { for (const z of [-0.18, 0.18]) part([s * 0.2 - 0.025, s * 0.2 + 0.025], [0, y0], [z - 0.025, z + 0.025], 'black'); });
	part([-hw, hw], [y0, y0 + 0.055], [-hd, hd], 'metal'); part([-hw, hw], [y1 - 0.02, y1], [-hd, hd], 'metal');
	both(s => part([s * (hw - 0.0125) - 0.0125, s * (hw - 0.0125) + 0.0125], [y0 + 0.055, y1 - 0.02], [-hd, hd], 'metal', { look: p => { // cooling slots
		const [, y, z] = local(P, p); return z < -0.03 && z > -0.17 && y > 0.36 && y < 0.5 && (y * 48) % 1 < 0.42 ? ['black', 0] : ['metal', 0]; } }));
	part([-hw + 0.02, hw - 0.02], [y0 + 0.05, y1 - 0.01], [-hd, -hd + 0.02], 'dark', { tone: 0.12 });
	// Front: a dark fascia with the touchscreen, and the frame around the door.
	part([-hw, hw], [y1 - 0.105, y1 - 0.004], [hd - 0.02, hd + 0.008], 'black', { look: p => {
		const [x, y] = local(P, p); if (x > -0.215 && x < -0.075 && y > y1 - 0.09 && y < y1 - 0.02) return y < y1 - 0.074 && x < -0.12 ? ['orange', 0.2] : ['glass', 0.15];
		return ['black', 0]; } });
	both(s => part([s * (hw - 0.011) - 0.011, s * (hw - 0.011) + 0.011], [y0 + 0.05, y1 - 0.1], [hd - 0.015, hd + 0.008], 'black')); part([-hw, hw], [y0 + 0.045, y0 + 0.068], [hd - 0.015, hd + 0.008], 'black');
	// Inside: bed, rails, print head, and the wingtip lying flat, cut end towards the door, winglet standing up behind.
	part([-0.19, 0.19], [0.1, 0.115], [-0.18, 0.18], 'black', { tone: 0.35 });
	part([-0.225, 0.225], [0.405, 0.42], [-0.09, -0.07], 'metal', { tone: 0.3 }); part([0.08, 0.17], [0.355, 0.45], [-0.08, -0.01], 'cream', { tone: 0.15 }); part([0.113, 0.137], [0.325, 0.355], [-0.055, -0.035], 'orange', { tone: 0.2 });
	{
		const k = 0.95, cut = 0.78, on = frame([0, 0, 0], 1.35, 0, k);
		on.at = sub(place(P, [-0.025, 0.115, 0]), place(on, [0.655 * k, 0.015 * k, 0.365 * k])); // middle of the part to the middle of the bed
		flyingWing(on, (...a) => { const [paint, tint] = orange(...a); return [paint, tint + 0.2]; }, cut);
	}
	face([[-hw + 0.02, y0 + 0.066], [hw - 0.02, y0 + 0.066], [hw - 0.02, y1 - 0.104], [-hw + 0.02, y1 - 0.104]].map(([x, y]) => place(P, [x, y, hd + 0.004])), 'glass', { veil: 0.16, look: p => { // reflections
		const [x, y] = local(P, p), g = x * 0.8 - y * 0.5 + 0.21; return ['glass', (g > 0 && g < 0.05) || (g > 0.065 && g < 0.08) ? 9 : 0]; } });
	part([-hw + 0.033, -hw + 0.045], [0.24, 0.35], [hd + 0.006, hd + 0.02], 'metal');

	// The feeder: a tray holding four spools under a smoked, rounded lid.
	const Y = y1 + 0.012, aw = 0.2, ad = 0.15;
	part([-aw + 0.02, aw - 0.02], [y1, Y], [-ad + 0.02, ad - 0.02], 'black'); part([-aw, aw], [Y, Y + 0.075], [-ad, ad], 'metal', { look: p => { const [x, y, z] = local(P, p); return z > ad - 0.004 && Math.abs(y - Y - 0.036) < 0.02 && Math.abs(x) < 0.17 ? ['black', Math.abs(y - Y - 0.036) < 0.006 && Math.abs(Math.abs(Math.abs(x) - 0.0825) - 0.0425) < 0.006 ? 0.6 : 0] : ['metal', 0]; } });
	['orange', 'cream', 'mat', 'leaf'].forEach((paint, i) => {
		const x = -0.129 + i * 0.086, at = dx => place(P, [x + dx, Y + 0.095, 0]);
		tube(at(-0.026), at(0.026), 0.084, 0.084, paint, 40); both(s => tube(at(s * 0.026), at(s * 0.031), 0.096, 0.096, 'black', 40)); tube(at(0.031), at(0.033), 0.034, 0.034, 'metal', 24);
	});
	const arc = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [Y + 0.075 + 0.13 * Math.sin(a) ** 0.7, ad * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7]; }), L = arc.map(([y, z]) => place(P, [-aw, y, z])), R = arc.map(([y, z]) => place(P, [aw, y, z]));
	for (let i = 0; i < 12; i++) face([L[i], R[i], R[i + 1], L[i + 1]], 'glass', { veil: 0.3, round: true, look: i === 3 ? () => ['glass', 9] : null });
	face(R, 'glass', { veil: 0.34, round: true });
	both(s => { const e = s > 0 ? R : L; for (let i = 0; i < 12; i++) tube(e[i], e[i + 1], 0.005, 0.005, 'dark', 6); });
}

// Portable power station behind the tool case, and the cable from it up over the end of the desk to the back of the printer.
{
	const B = frame([2.1, FLOOR, -0.2], -0.12, 0), hw = 0.2, top = 0.285, front = 0.13;
	both(s => both(e => box([0.14 * s - 0.028, 0.14 * s + 0.028], [0, 0.02], [0.085 * e - 0.02, 0.085 * e + 0.02], 'ink', {}, B)));
	moulded(B, rounded(-hw, hw, 0.014, top, 0.032), [[-front, 0.012], [-front + 0.012, 0], [front - 0.012, 0], [front, 0.012]], 'graphite', { tone: 0.04, look: p => {
		const [x, y, z] = local(B, p);
		if (Math.abs(x) > hw - 0.002 && inBox(z, y, 0, 0.165, 0.075, 0.05, 0.008)) return (z * 62 + 40) % 1 < 0.5 ? ['ink', -0.3] : ['graphite', 0]; // fan grille
		if (Math.abs(z - 0.098) < 0.0018) return ['ink', -0.1]; // where the front half of the shell joins
		return ['graphite', y < 0.05 ? -0.1 : 0]; } });
	// Front panel. AC outlets on the left, display and USB in the middle, 12 V on the right.
	const AC = [[-0.122, 0.206], [-0.122, 0.116]], SEG = [[0, 1, 2, 4, 5, 6], [2, 5], [0, 2, 3, 4, 6], [0, 2, 3, 5, 6], [1, 2, 3, 5], [0, 1, 3, 5, 6], [0, 1, 3, 4, 5, 6], [0, 2, 5], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 5, 6]];
	const digit = (n, x, y) => SEG[n].some(k => (k % 3 ? inBox(x, y, k % 3 === 1 ? -0.008 : 0.008, k < 3 ? 0.0085 : -0.0085, 0.0022, 0.0078) : inBox(x, y, 0, 0.017 - k / 3 * 0.017, 0.008, 0.0022)));
	moulded(B, rounded(-0.176, 0.176, 0.048, 0.262, 0.016), [[front - 0.002, 0], [front + 0.003, 0], [front + 0.005, 0.002]], 'ink', { look: p => {
		const [x, y] = local(B, p);
		if (inBox(x, y, 0.004, 0.211, 0.06, 0.034, 0.006)) { // display: charge in percent, a bar, input and output
			if (digit(8, x + 0.034, y - 0.217) || digit(6, x + 0.01, y - 0.217)) return ['glass', 0.3];
			if (inBox(x, y, -0.013, 0.186, 0.031, 0.0035)) return x < 0.01 && ((x + 0.044) * 125) % 1 < 0.78 ? ['leaf', 0.1] : ['ink', 0.1];
			return inBox(x, y, 0.04, 0.23, 0.014, 0.003) || inBox(x, y, 0.036, 0.219, 0.01, 0.003) || inBox(x, y, 0.04, 0.199, 0.014, 0.003) || inBox(x, y, 0.034, 0.188, 0.008, 0.003) ? ['glass', -0.05] : ['ink', -0.6];
		}
		for (const [cx, cy] of AC) if (inBox(x, y, cx, cy, 0.036, 0.036, 0.011)) {
			const u = Math.abs(x - cx), v = y - cy; if (!inBox(x, y, cx, cy, 0.032, 0.032, 0.009)) return ['graphite', 0.1];
			return (Math.abs(u - 0.0115 + (v - 0.007) * 0.45) < 0.0027 && Math.abs(v - 0.007) < 0.0085) || (u < 0.0027 && Math.abs(v + 0.014) < 0.0085) ? ['ink', -0.6] : ['graphite', -0.12]; // slots
		}
		for (const cx of [-0.044, -0.014]) if (inBox(x, y, cx, 0.143, 0.0105, 0.0052, 0.005)) return inBox(x, y, cx, 0.143, 0.0075, 0.0024, 0.002) ? ['ink', -0.6] : ['metal', -0.15]; // USB-C
		for (const cx of [0.02, 0.052]) if (inBox(x, y, cx, 0.143, 0.0125, 0.0068, 0.001)) return inBox(x, y, cx, 0.1415, 0.01, 0.0032) ? ['ink', -0.6] : ['metal', -0.15]; // USB-A
		if (Math.hypot(x - 0.004, y - 0.098) < 0.0135) return Math.hypot(x - 0.004, y - 0.098) < 0.0105 ? ['graphite', 0] : ['orange', 0]; // power button
		const r = Math.hypot(x - 0.124, y - 0.206); if (r < 0.031) return r > 0.026 ? ['metal', -0.12] : r > 0.018 ? ['graphite', -0.1] : r > 0.005 ? ['ink', -0.6] : ['metal', -0.1]; // 12 V socket
		for (const cx of [0.108, 0.14]) { const q = Math.hypot(x - cx, y - 0.143); if (q < 0.0105) return q > 0.0075 ? ['graphite', 0.1] : q > 0.0025 ? ['ink', -0.6] : ['metal', 0]; }
		if (inBox(x, y, 0.124, 0.098, 0.026, 0.0035)) return ['orange', 0];
		return ['ink', 0.04]; } });
	// Carry handle, moulded in one piece with the shell and gripped in rubber.
	moulded(B, [[0.184, top - 0.012], [0.172, top + 0.036], [0.162, top + 0.05], [0.145, top + 0.056], [-0.145, top + 0.056], [-0.162, top + 0.05], [-0.172, top + 0.036], [-0.184, top - 0.012], [-0.146, top - 0.012], [-0.138, top + 0.022], [-0.128, top + 0.03], [0.128, top + 0.03], [0.138, top + 0.022], [0.146, top - 0.012]], [[-0.034, 0.004], [-0.029, 0], [0.029, 0], [0.034, 0.004]], 'graphite', { look: p => [Math.abs(local(B, p)[0]) < 0.105 ? 'ink' : 'graphite', 0.04] });
	const [px, py] = AC[0], plug = place(B, [px, py, front + 0.004]), out = place(B, [px, py - 0.004, front + 0.05]);
	moulded({ ...B, at: place(B, [px, py, 0]) }, rounded(-0.021, 0.021, -0.021, 0.021, 0.008, 3), [[front + 0.004, 0], [front + 0.024, 0], [front + 0.032, 0.007]], 'ink', { tone: 0.1 }); tube(plug, out, 0.0135, 0.0105, 'ink', 14);
	const run = [out, place(B, [-0.128, 0.165, 0.215]), [1.92, FLOOR + 0.03, 0.05], [1.84, FLOOR + 0.01, -0.12], [1.8, FLOOR + 0.012, -0.36], [1.9, FLOOR + 0.12, -0.56], [1.915, FLOOR + 0.45, -0.6], [1.89, TOP - 0.05, -0.6], [1.83, TOP + 0.02, -0.61], [1.74, TOP + 0.011, -0.65], [1.62, TOP + 0.011, -0.75], [1.52, TOP + 0.03, -0.77], [1.47, TOP + 0.09, -0.7], [1.47, TOP + 0.1, -0.64]];
	const curve = []; // smooth line through those points
	for (let i = 0; i + 1 < run.length; i++) { const a = run[Math.max(i - 1, 0)], b = run[i], c = run[i + 1], d = run[Math.min(i + 2, run.length - 1)]; for (let j = 0; j < 10; j++) { const u = j / 10; curve.push(b.map((v, k) => v + 0.5 * u * (c[k] - a[k] + u * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + u * (3 * (v - c[k]) + d[k] - a[k]))))); } }
	curve.push(run.at(-1));
	for (let i = 0; i + 1 < curve.length; i++) tube(curve[i], curve[i + 1], 0.0095, 0.0095, 'ink', 10);
}

// ---------- painting ----------
const c = Math.cos(YAW), s = Math.sin(YAW), w = W * SS, h = H * SS, N = w * h, M0 = GROUND - EYE * ZOOM / DIST;
const view = n => [n[0] * c - n[2] * s, n[1], n[2] * c + n[0] * s];
const project = p => { const v = view(p), d = DIST - v[2], k = ZOOM / d; return [(CX + v[0] * k) * SS, (M0 + (EYE - v[1]) * k) * SS, d]; };
const unproject = (x, y, d) => { const k = ZOOM / d, vx = (x / SS - CX) / k, vz = DIST - d; return [vx * c + vz * s, EYE - (y / SS - M0) / k, vz * c - vx * s]; };
const SUN = unit([-0.5, 0.74, 0.46]); // as seen by the viewer
const Z = new Float32Array(N).fill(1e9), ID = new Int32Array(N).fill(-1);
const VZ = new Float32Array(N).fill(1e9), VID = new Int32Array(N).fill(-1); // the nearest see-through face, kept apart

function triangles(p) { // ear clipping, for outlines with notches
	const idx = p.map((_, i) => i), out = [], area = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
	let total = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; total += a[0] * b[1] - b[0] * a[1]; }); const sign = Math.sign(total) || 1;
	for (let guard = 0; idx.length > 3 && guard < 200; guard++) for (let i = 0; i < idx.length; i++) {
		const a = p[idx[(i + idx.length - 1) % idx.length]], b = p[idx[i]], q = p[idx[(i + 1) % idx.length]];
		if (area(a, b, q) * sign <= 0) continue;
		if (idx.some(j => { const t = p[j]; return t !== a && t !== b && t !== q && area(a, b, t) * sign > 0 && area(b, q, t) * sign > 0 && area(q, a, t) * sign > 0; })) continue;
		out.push([a, b, q]); idx.splice(i, 1); break;
	}
	if (idx.length > 4) console.warn('An outline crosses itself, so part of it is missing.');
	out.push(idx.map(i => p[i])); return out;
}
faces.forEach((f, id) => {
	const n = unit(f.pts.reduce((t, p, i) => add(t, cross(sub(p, f.pts[0]), sub(f.pts[(i + 1) % f.pts.length], f.pts[0]))), [0, 0, 0]));
	f.n = view(n); if (dot(f.n, sub([0, EYE, DIST], view(f.pts[0]))) < 0) f.n = f.n.map(v => -v);
	f.scr = f.pts.map(project); f.top = Math.min(...f.scr.map(p => p[1])); f.bottom = Math.max(...f.scr.map(p => p[1])) + 1;
	const depth = f.veil ? VZ : Z, ids = f.veil ? VID : ID;
	for (const [A, B, C] of triangles(f.scr)) {
		if (!C) continue;
		const ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 0.01) continue;
		for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= Math.min(h - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= Math.min(w - 1, Math.max(A[0], B[0], C[0])); x++) {
			const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / ar, v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / ar, q = 1 - u - v;
			if (u < -1e-4 || v < -1e-4 || q < -1e-4) continue;
			const d = 1 / (u / A[2] + v / B[2] + q / C[2]), i = y * w + x;
			if (d < depth[i]) { depth[i] = d; ids[i] = id; }
		}
	}
});

// Where two panels meet, a thin darker stroke of the same paint, fading in and out. No outlines.
const crease = new Uint8Array(N), dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) {
	const i = y * w + x, f = faces[ID[i]]; if (!f || noise(x / 90, y / 90, 3) < 0.3) continue;
	for (const [dx, dy] of dirs) {
		const o = (y + dy * 2) * w + x + dx * 2, g = faces[ID[o]];
		if (!g || g === f || (f.round && g.round)) continue;
		if (Z[i] - Z[o] > 0.03 || dot(f.n, g.n) < 0.9) { crease[i] = 1; break; }
	}
}

// Shadows things cast on each other: a depth map seen from the sun.
const sunAt = [SUN[0] * c + SUN[2] * s, SUN[1], SUN[2] * c - SUN[0] * s], sunU = unit(cross(sunAt, [0, 1, 0])), sunV = cross(sunU, sunAt), M = 3900, UNIT = M / 6.5;
const shade = new Float32Array(M * M).fill(-1e9), toSun = p => [dot(p, sunU) * UNIT + M / 2, dot(p, sunV) * UNIT + M / 2, dot(p, sunAt)];
for (const f of faces) if (!f.veil) for (const [A, B, C] of triangles(f.pts.map(toSun))) {
	if (!C) continue;
	const ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 0.001) continue;
	for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(M - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(M - 1, Math.max(A[0], B[0], C[0])); x++) {
		const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / ar, v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / ar, q = 1 - u - v;
		if (u >= 0 && v >= 0 && q >= 0) shade[y * M + x] = Math.max(shade[y * M + x], u * A[2] + v * B[2] + q * C[2]);
	}
}
const shadowed = p => { const q = toSun(p); return shade[Math.round(q[1]) * M + Math.round(q[0])] > q[2] + 0.014; };

function colour(f, depth, x, y, wx, wy, creased) {
	const X = x / SS, Y = y / SS, p = unproject(wx, wy, depth), [paint, tint] = f.look ? f.look(p) : [f.paint, 0], pal = PAINT[paint], sun = dot(f.n, SUN), dark = sun > 0 && shadowed(p);
	let l = 0.3 + sun * 0.58 + (f.round ? 0 : (0.5 - clamp((wy - f.top) / (f.bottom - f.top))) * 0.08) + bristle(X, Y, 0.95, 0.31, 6, 160, 4) * 0.06 + tint + (f.tone || 0);
	if (dark) l = Math.min(l, 0.5 + (tint + (f.tone || 0)) * 0.5) - 0.2;
	if (creased) l -= 0.15;
	const k = clamp(l, 0, 0.9999) * pal.length, n = Math.floor(k), e = k - n;
	const col = lerp(n + 1 < pal.length && e > 0.82 ? lerp(pal[n], pal[n + 1], (e - 0.82) / 0.18) : pal[n], SKY, clamp(f.n[1]) * 0.08 + 0.03); // upward panels pick up the sky
	return lerp(col, GRASS, clamp(1 - p[1] / 0.5) * (dark || sun < 0.1 ? 0.2 : 0.05)); // anything near the ground picks up the meadow
}

const data = new Float32Array(W * H * 4);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
	// Every edge wavers slightly, as if cut in by hand.
	const wx = Math.round(x + (noise(x / 60, y / 60, 50) - 0.5) * 4 + (noise(x / 9, y / 9, 51) - 0.5) * 1.4), wy = Math.round(y + (noise(x / 60, y / 60, 52) - 0.5) * 4 + (noise(x / 9, y / 9, 53) - 0.5) * 1.4);
	if (wx < 0 || wy < 0 || wx >= w || wy >= h) continue;
	const i = wy * w + wx, f = faces[ID[i]], veil = VZ[i] < Z[i] ? faces[VID[i]] : null; if (!f && !veil) continue;
	let col = f ? colour(f, Z[i], x, y, wx, wy, crease[i]) : null, cover = 1;
	if (veil) {
		const glint = veil.look && veil.look(unproject(wx, wy, VZ[i]))[1] > 1, thick = veil.veil + (glint ? 0.22 : 0), over = glint ? PAINT.glass[4] : colour(veil, VZ[i], x, y, wx, wy, 0);
		if (col) col = lerp(col, over, thick); else { col = over; cover = Math.min(1, thick + 0.15); }
	}
	const o = ((y / SS | 0) * W + (x / SS | 0)) * 4, a = cover / (SS * SS);
	data[o] += col[0] * a; data[o + 1] += col[1] * a; data[o + 2] += col[2] * a; data[o + 3] += a;
}
// Trim to the drawing.
let x0 = W, x1 = 0, y0 = H, y1 = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
if (!x0 || !y0 || x1 === W - 1 || y1 === H - 1) console.warn('The workshop is touching the edge of the frame.');
const tw = x1 - x0 + 1, th = y1 - y0 + 1, raw = Buffer.alloc(tw * th * 4);
for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const o = (y * tw + x) * 4, i = ((y + y0) * W + x + x0) * 4, a = data[i + 3]; for (let k = 0; k < 3; k++) raw[o + k] = a ? clamp(Math.round(data[i + k] / a), 0, 255) : 220; raw[o + 3] = Math.round(clamp(a) * 255); }
const run = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${tw}x${th}`, '-i', '-', path.join(OUT, 'workshop.png')], { input: raw });
if (run.status) throw new Error(String(run.stderr || run.error));
console.log('workshop', `${tw}x${th}`);
