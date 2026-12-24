/* Paints the images in imgs/scene (sky, clouds, mountains). Not used by the site at runtime.
 *
 *   node tools/paint-scene.js <output folder> [sky] [cirrus] [clouds] [bank] [mountains]
 *
 * Writes PNGs (needs ffmpeg). Convert them to WebP at about 85% quality into imgs/scene.
 * Everything is flat tones: light is worked out per shape, roughened with brush-stroke noise,
 * then snapped to a small palette. Units are 1600 across; images are 2 pixels per unit.
 */
const { Worker, isMainThread, parentPort } = require('worker_threads');
const { spawnSync } = require('child_process');
const path = require('path'), os = require('os');
const OUT = process.argv[2] || '.', S = 2, TAU = Math.PI * 2;

// ---------- palettes ----------
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const CLOUD = ['#86b4d6', '#a9cce2', '#cfe2e8', '#f3eedc', '#fffbee'].map(hex);
const BANK = ['#9cc6e0', '#b5d6e6', '#d3e6ea', '#f1efe0', '#fdf9ec'].map(hex);
const ROCK = ['#4f7fae', '#6592bd', '#86adcb', '#a9c5d6'].map(hex);
const SNOW = ['#8db8dc', '#b4d3ea', '#eef3ee', '#fffdf3'].map(hex);
const FOREST = ['#2f7466', '#3d8a68', '#5aa564', '#86bf5f'].map(hex);
const AIR = hex('#bfe0ea');

// ---------- maths ----------
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function rngFrom(seed) {
	return () => {
		seed = (seed + 0x6D2B79F5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
function hash(x, y, s) {
	let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 974634777) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, s = 0) {
	const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
	return mix(mix(hash(ix, iy, s), hash(ix + 1, iy, s), u), mix(hash(ix, iy + 1, s), hash(ix + 1, iy + 1, s), u), v);
}
const fbm = (x, y, s = 0, oct = 4) => { let a = 0, k = 0.5, n = 0; for (let i = 0; i < oct; i++) { a += k * noise(x, y, s + i); n += k; k /= 2; x *= 2.03; y *= 2.03; } return a / n; };
// Noise stretched along a direction: reads as the bristles of a brush.
const bristle = (x, y, dx, dy, wide, long, s) => { const a = x * dx + y * dy, b = y * dx - x * dy; return noise(b / wide, a / long, s) * 0.65 + noise(b / wide * 2.3, a / long * 1.7, s + 1) * 0.35 - 0.5; };
function tone(palette, v, soft = 0.03) { // v 0..1 to a flat colour, with a hair of softness at the joins
	const n = palette.length, k = clamp(v, 0, 0.9999) * n, i = Math.floor(k), f = k - i;
	return i + 1 < n && f > 1 - soft * n ? mix3(palette[i], palette[i + 1], (f - 1 + soft * n) / (soft * n)) : palette[i];
}

// ---------- puffs: clouds and round trees ----------
// Circles with a little sphere shading each, small ones growing out of big ones.
const LIGHT = (l => [-0.62 / l, -0.66 / l, 0.44 / l])(Math.hypot(0.62, 0.66, 0.44));
function grow(circles, r, x, y, z, rad, bias, level, small) {
	circles.push([x, y, z, rad, bias]);
	if (!level || rad < small) return;
	for (let i = 0, n = level > 1 ? 12 : 8; i < n; i++) {
		const a = r() * TAU, d = Math.sqrt(mix(0.12, 1, r())) * 0.92, nx = Math.cos(a) * d, ny = Math.sin(a) * d - 0.08, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
		const own = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
		grow(circles, r, x + nx * rad, y + ny * rad, z + nz * rad * 0.8, rad * mix(0.3, 0.56, r()), mix(bias, own, 0.55), level - 1, small);
	}
}
// Broad puffs, each sprouting one set of smaller ones, but lit as one mass. More detail than this
// and they turn to popcorn.
function renderCloud({ seed, w, h, tops, palette = CLOUD }) {
	const ss = 2, k = S * ss, W = Math.round(w * k), H = Math.round(h * k), r = rngFrom(seed), base = h * 0.88, circles = [];
	const top = u => { let m = 0; for (const [c, t, wd] of tops) m = Math.max(m, t * Math.pow(Math.max(0, 1 - ((u - c) / wd) ** 2), 0.6)); return m; };
	const size = Math.min(h, 300), step = size * 0.13 / w; // size: puffs stop growing on big clouds, there are just more of them
	for (let u = 0.03; u < 0.97; u += step) {
		const t = top(u) * base * 0.94; if (t < 4) continue;
		for (let y = 0; y < t; ) {
			const rad = clamp(mix(0.32, 0.22, y / base) * size * mix(0.6, 1.25, r()), 0, Math.max(5, t * 0.5));
			const cy = Math.min(y + rad * 0.5, t - rad);
			grow(circles, r, (0.1 + 0.8 * u) * w + (r() - 0.5) * step * w * 1.6, base - Math.max(cy, rad * 0.2), r() * h * 0.12 - cy * 0.1, rad, mix(-0.1, 0.6, clamp(cy / t)), 1, 11);
			y += rad * 1.1;
		}
	}
	const Z = new Float32Array(W * H).fill(-1e9), L = new Float32Array(W * H), wx = new Float32Array(W * H), wy = new Float32Array(W * H);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // roughen every outline
		const u = x / k, v = y / k, i = y * W + x;
		wx[i] = u + (noise(u / 11, v / 11, seed) - 0.5) * 6 + (noise(u / 3, v / 3, seed + 1) - 0.5) * 1;
		wy[i] = v + (noise(u / 11, v / 11, seed + 2) - 0.5) * 6 + (noise(u / 3, v / 3, seed + 3) - 0.5) * 1;
	}
	for (const [cx, cy, cz, rad, bias] of circles) {
		const x0 = Math.max(0, Math.floor((cx - rad - 4) * k)), x1 = Math.min(W - 1, Math.ceil((cx + rad + 4) * k)), y0 = Math.max(0, Math.floor((cy - rad - 4) * k)), y1 = Math.min(H - 1, Math.ceil((cy + rad + 4) * k));
		for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
			const i = y * W + x, dx = (wx[i] - cx) / rad, dy = (wy[i] - cy) / rad, q = 1 - dx * dx - dy * dy;
			if (q <= 0) continue;
			const nz = Math.sqrt(q), z = cz + nz * rad;
			if (z <= Z[i]) continue;
			Z[i] = z; L[i] = (dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]) * 0.3 + bias * 0.62;
		}
	}
	const w1 = Math.round(w * S), h1 = Math.round(h * S), data = new Float32Array(w1 * h1 * 4);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const i = y * W + x; if (Z[i] < -1e8) continue;
		const u = x / k, v = y / k, up = (base - v) / base;
		// A flat underside with a slow, gentle waver.
		if (v > base - h * 0.04 + (noise(u / (h * 0.35), 3, seed + 9) - 0.5) * h * 0.045) continue;
		const l = 0.24 + L[i] * 0.74 + smooth(0, 0.7, up) * 0.26 - (1 - smooth(0, 0.42, up)) * 0.23
			+ (fbm(u / 34, v / 26, seed + 6, 2) - 0.5) * 0.14 + bristle(u, v, 0.94, -0.34, 3, 34, seed + 5) * 0.1;
		const c = tone(palette, l), o = ((y / ss | 0) * w1 + (x / ss | 0)) * 4, a = 1 / (ss * ss);
		data[o] += c[0] * a; data[o + 1] += c[1] * a; data[o + 2] += c[2] * a; data[o + 3] += a;
	}
	return { w: w1, h: h1, data };
}

// ---------- high wispy strokes ----------
function renderCirrus({ w, h, seed }) {
	const W = w * S, H = h * S, data = new Float32Array(W * H * 4), r = rngFrom(seed), strokes = [];
	for (let g = 0; g < 9; g++) {
		const gx = (g + r() * 0.8) / 9 * w, gy = mix(0.12, 0.85, r()) * h, ang = mix(-0.5, -0.18, r());
		for (let i = 0, n = 3 + r() * 5; i < n; i++) strokes.push([gx + (r() - 0.5) * 170, gy + (r() - 0.5) * 80, ang + (r() - 0.5) * 0.12, mix(40, 170, r() * r()), mix(2, 13, r() * r()), (r() - 0.5) * 0.0022, r() * 999 | 0, mix(0.35, 0.85, r())]);
	}
	for (const [cx, cy, ang, len, wide, curve, s, op] of strokes) for (const wrap of [-w, 0, w]) {
		const c = Math.cos(ang), d = Math.sin(ang), R = len + wide + 6;
		for (let y = Math.max(0, (cy - R) * S | 0); y < Math.min(H, (cy + R) * S); y++) for (let x = Math.max(0, (cx + wrap - R) * S | 0); x < Math.min(W, (cx + wrap + R) * S); x++) {
			const u = x / S - cx - wrap, v = y / S - cy, a = u * c + v * d, b = v * c - u * d - curve * a * a, t = a / len;
			if (Math.abs(t) > 1) continue;
			const half = wide * Math.pow(1 - t * t, 0.8) * (0.55 + 0.45 * t) , edge = half - Math.abs(b) + (noise(a / 9, b / 2, s) - 0.5) * 3;
			if (edge < 0) continue;
			const dry = smooth(0.34, 0.42, noise(b / 1.3, a / 45, s + 1) + (1 - Math.abs(t)) * 0.32 - 0.05), k = clamp(edge * S) * dry * op, o = (y * W + x) * 4;
			for (let i = 0; i < 3; i++) data[o + i] = [226, 241, 246][i] * k + data[o + i] * (1 - k);
			data[o + 3] = k + data[o + 3] * (1 - k);
		}
	}
	return { w: W, h: H, data };
}

// ---------- mountains ----------
// Ridges branch downhill from each summit; the faces between them stay flat planes, so each one
// takes a single light or shadow tone.
function ridges(list, r, x, z, h, ang, len, fall, level) {
	const steps = Math.max(2, Math.round(len / 26));
	for (let i = 0; i < steps && h > 0; i++) {
		const a = ang + (r() - 0.5) * 0.9, d = len / steps, nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d * 0.8, nh = h - d * fall * mix(0.1, 1.9, r());
		list.push([x, z, h, nx, nz, nh]);
		x = nx; z = nz; h = nh;
		if (level) for (const side of r() < 0.6 ? [1, -1] : [r() < 0.5 ? 1 : -1]) ridges(list, r, x, z, h - 1.5, ang + side * mix(0.65, 1.15, r()), len * mix(0.28, 0.5, r()), fall * 1.15, level - 1);
	}
}
function renderRange({ x0, x1, H, peaks, seed, steep, palette, snow, haze, hazeTop }) {
	const ss = 2, k = S * ss, r = rngFrom(seed), segs = [];
	for (const [px, ph, reach] of peaks) for (const a of [0.12, 1.1, 1.75, 2.5, 3.05, 4.4]) ridges(segs, r, px, 0, ph, a * -1 + (r() - 0.5) * 0.3, reach * mix(0.8, 1.2, r()), ph / reach, 2);
	const W = (x1 - x0) * S, data = new Float32Array(W * H * S * 4);
	for (let sx = 0; sx < W * ss; sx++) {
		const X = x0 + (sx + 0.5) / k, near = segs.filter(s => { const m = Math.max(s[2], s[5]) / steep; return X > Math.min(s[0], s[3]) - m && X < Math.max(s[0], s[3]) + m; });
		let top = H * k;
		for (let z = -700; z < 120 && top > 0; z += 0.8) {
			const x = X + (noise(X / 14, z / 14, seed) - 0.5) * 7 + (noise(X / 4, z / 4, seed + 1) - 0.5) * 2;
			let best = -1e9, gx = 0, gz = 0, along = 0, away = 0;
			for (const s of near) {
				const dx = s[3] - s[0], dz = s[4] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz)), ex = x - s[0] - dx * t, ez = z - s[1] - dz * t, d = Math.sqrt(ex * ex + ez * ez), h = mix(s[2], s[5], t) - d * steep;
				if (h > best) { best = h; gx = ex / (d + 0.01); gz = ez / (d + 0.01); along = s[0] + s[1] * 1.7 + t * Math.hypot(dx, dz); away = d; }
			}
			if (best < 0) continue;
			const up = best + Math.max(-26, z * 0.1 + 26), y = Math.max(0, Math.ceil((H - up) * k));
			if (y >= top) continue;
			for (let py = y; py < top; py++) {
				const v = py / k, st = bristle(away, along, 1, 0.25, 2.4, 22, seed + 4);
				const light = 0.47 - gx * 0.4 - gz * 0.1 + st * 0.3, line = snow + (fbm(X / 60, v / 60, seed + 7) - 0.5) * 210 + st * 50 - gx * 34;
				let c = tone(best > line ? SNOW : palette, light);
				c = mix3(c, AIR, clamp(haze + (hazeTop - haze) * smooth(0, 1, 1 - best / 130)));
				const o = ((py / ss | 0) * W + (sx / ss | 0)) * 4, a = 1 / (ss * ss);
				data[o] += c[0] * a; data[o + 1] += c[1] * a; data[o + 2] += c[2] * a; data[o + 3] += a;
			}
			top = y;
		}
	}
	return { w: W, h: H * S, data };
}

// ---------- rolling farmland under the mountains ----------
function renderHills({ x0, x1, H, hills }) {
	const ss = 2, k = S * ss, W = (x1 - x0) * S, data = new Float32Array(W * H * S * 4);
	for (let sy = 0; sy < H * k; sy++) for (let sx = 0; sx < W * ss; sx++) {
		const x = x0 + (sx + 0.5) / k, y = (sy + 0.5) / k;
		for (let i = hills.length - 1; i >= 0; i--) { // front to back
			const hill = hills[i], crest = u => H - hill.y - (fbm(u / hill.w + 3, i * 7, hill.seed, 3) - 0.5) * hill.amp, t = crest(x) + (noise(x / 3, 0, 5) - 0.5) * 0.8;
			if (y < t) continue;
			const depth = y - t, slope = (crest(x + 6) - crest(x - 6)) / 12, st = bristle(x, depth, 1, 0, 1.4, 40, hill.seed + 2);
			let c;
			if (hill.wood) c = tone(FOREST, 0.42 + slope * 0.9 + (fbm(x / 9, y / 5, hill.seed) - 0.5) * 0.9 + st * 0.2);
			else {
				// Fields: long strips divided by wandering edges.
				const px = (x - 800) / (0.35 + depth / 60) + 900, id = hash(Math.floor(px / 170 + fbm(depth / 14, x / 400, 3) * 1.2), Math.floor(Math.sqrt(depth) / 2.1 + fbm(x / 210, 1, hill.seed) * 2.4), hill.seed), set = hill.fields[Math.floor(id * hill.fields.length)];
				c = tone(set, 0.5 + slope * 1.1 + st * 0.75 + (fbm(x / 60, y / 14, 8) - 0.5) * 0.5);
			}
			c = mix3(c, AIR, hill.haze);
			const o = ((sy / ss | 0) * W + (sx / ss | 0)) * 4, a = 1 / (ss * ss);
			data[o] += c[0] * a; data[o + 1] += c[1] * a; data[o + 2] += c[2] * a; data[o + 3] += a;
			break;
		}
	}
	return { w: W, h: H * S, data };
}
const crestOf = (hill, i, H, u) => H - hill.y - (fbm(u / hill.w + 3, i * 7, hill.seed, 3) - 0.5) * hill.amp;

function renderTrees({ x0, x1, H, trees }) {
	const ss = 2, k = S * ss, W = (x1 - x0) * S, big = new Float32Array(W * ss * H * k * 4), BW = W * ss;
	for (const { x: tx, y: ty, s, kind, seed, haze } of trees) {
		if (tx + s * 1.2 < x0 || tx - s * 1.2 > x1) continue;
		const r = rngFrom(seed), pal = FOREST.map(c => mix3(c, AIR, haze)), parts = [];
		if (kind === 'fir') for (let i = 0; i < 9; i++) { const t = i / 8; for (let j = -1; j <= 1; j++) parts.push([tx + j * s * 0.13 * (1 - t) + (r() - 0.5) * s * 0.05, ty - s * (0.12 + t * 0.95), s * mix(0.17, 0.035, t)]); }
		else for (let i = 0; i < 13; i++) { const a = r() * TAU, d = Math.sqrt(r()); parts.push([tx + Math.cos(a) * d * s * 0.42, ty - s * 0.36 + Math.sin(a) * d * s * 0.26, s * mix(0.14, 0.27, r())]); }
		parts.sort((a, b) => b[1] - a[1]);
		for (const [cx, cy, rad] of parts) for (let y = Math.max(0, (cy - rad - 1) * k | 0); y < Math.min(H * k, (cy + rad + 1) * k); y++) for (let x = Math.max(0, (cx - rad - 1 - x0) * k | 0); x < Math.min(BW, (cx + rad + 1 - x0) * k); x++) {
			const u = x / k + x0, v = y / k, dx = (u - cx) / rad + (noise(u / 1.3, v / 1.3, seed) - 0.5) * 0.7, dy = (v - cy) / rad + (noise(u / 1.3, v / 1.3, seed + 1) - 0.5) * 0.7;
			if (dx * dx + dy * dy > 1) continue;
			const c = tone(pal, 0.3 - dx * 0.26 - dy * 0.3 + (ty - v) / s * 0.22 - (u - tx) / s * 0.4), o = (y * BW + x) * 4;
			big[o] = c[0]; big[o + 1] = c[1]; big[o + 2] = c[2]; big[o + 3] = 1;
		}
	}
	const data = new Float32Array(W * H * S * 4);
	for (let y = 0; y < H * k; y++) for (let x = 0; x < BW; x++) { const i = (y * BW + x) * 4, o = ((y / ss | 0) * W + (x / ss | 0)) * 4; for (let c = 0; c < 4; c++) data[o + c] += big[i + c] / (ss * ss); }
	return { w: W, h: H * S, data };
}

// ---------- sky ----------
function renderSky({ w, h }) {
	const W = w * S, H = h * S, data = new Float32Array(W * H * 4), stops = ['#2c84c6', '#3892d0', '#4ba2d8', '#69b6df', '#92cde6', '#bfe3ea', '#dff0e8'].map(hex);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const u = x / S, v = y / S, a = -0.16, st = bristle(u, v, Math.cos(a), Math.sin(a), 13, 260, 3) + bristle(u, v, Math.cos(a), Math.sin(a), 3.5, 150, 8) * 0.45;
		// Halfway between a smooth gradient and flat painted bands.
		const t = clamp(v / h + st * 0.1) * (stops.length - 1), i = Math.min(stops.length - 2, t | 0), f = t - i, c = mix3(stops[i], stops[i + 1], mix(f, smooth(0.3, 0.7, f), 0.75)), o = (y * W + x) * 4;
		data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 1;
	}
	return { w: W, h: H, data };
}

// ---------- running it ----------
const JOBS = { renderCloud, renderCirrus, renderRange, renderHills, renderTrees, renderSky };
if (!isMainThread) parentPort.on('message', ({ id, fn, args }) => { const res = JOBS[fn](args); parentPort.postMessage({ id, res }, [res.data.buffer]); });
else main();

function pool() {
	const queue = [], waiting = new Map(), idle = []; let id = 0;
	const next = () => { while (idle.length && queue.length) idle.pop().postMessage(queue.shift()); };
	const workers = Array.from({ length: Math.max(1, os.cpus().length - 2) }, () => {
		const wk = new Worker(__filename, { argv: process.argv.slice(2) });
		wk.on('message', m => { waiting.get(m.id)(m.res); idle.push(wk); next(); });
		wk.on('error', e => { console.error(e); process.exit(1); });
		idle.push(wk); return wk;
	});
	return { run: (fn, args) => new Promise(ok => { waiting.set(++id, ok); queue.push({ id, fn, args }); next(); }), end: () => workers.forEach(w => w.terminate()) };
}
function blend(dst, W, H, src, ox, oy, wrap = false) {
	for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
		let px = ox + x; const py = oy + y; if (wrap) px = ((px % W) + W) % W;
		if (px < 0 || py < 0 || px >= W || py >= H) continue;
		const s = (y * src.w + x) * 4, d = (py * W + px) * 4, a = src.data[s + 3]; if (!a) continue;
		for (let i = 0; i < 4; i++) dst[d + i] = src.data[s + i] + dst[d + i] * (1 - a);
	}
}
function save(name, W, H, data) {
	const raw = Buffer.alloc(W * H * 4);
	for (let i = 0; i < raw.length; i += 4) { const a = data[i + 3]; for (let c = 0; c < 3; c++) raw[i + c] = a > 0.001 ? clamp(Math.round(data[i + c] / a), 0, 255) : 220; raw[i + 3] = clamp(Math.round(a * 255), 0, 255); }
	const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', path.join(OUT, name + '.png')], { input: raw });
	if (r.status) throw new Error(String(r.stderr || r.error));
	console.log(name, `${W}x${H}`);
}

async function main() {
	const want = process.argv.slice(3), p = pool(), on = n => !want.length || want.includes(n), tasks = [];
	const strip = async (name, h, list) => { // clouds that wrap round, so the strip can drift forever
		const W = 1600 * S, H = h * S, img = new Float32Array(W * H * 4), done = await Promise.all(list.map(c => p.run('renderCloud', c[2])));
		done.forEach((c, i) => blend(img, W, H, c, list[i][0] * S, list[i][1] * S, true));
		save(name, W, H, img);
	};
	if (on('sky')) tasks.push(p.run('renderSky', { w: 1200, h: 675 }).then(r => save('sky', r.w, r.h, r.data)));
	if (on('cirrus')) tasks.push(p.run('renderCirrus', { w: 1600, h: 500, seed: 12 }).then(r => save('cirrus', r.w, r.h, r.data)));
	if (on('clouds')) tasks.push(strip('clouds', 460, [
		[40, 10, { seed: 4, w: 600, h: 280, tops: [[0.1, 0.2, 0.12], [0.3, 0.5, 0.16], [0.5, 0.92, 0.17], [0.68, 0.6, 0.15], [0.88, 0.24, 0.13]] }],
		[740, 30, { seed: 9, w: 330, h: 120, tops: [[0.14, 0.3, 0.14], [0.38, 0.86, 0.19], [0.62, 0.55, 0.17], [0.86, 0.26, 0.13]] }],
		[1000, 80, { seed: 15, w: 480, h: 200, tops: [[0.12, 0.26, 0.13], [0.34, 0.56, 0.17], [0.58, 0.9, 0.18], [0.78, 0.46, 0.14], [0.92, 0.2, 0.09]] }],
		[1370, 40, { seed: 22, w: 250, h: 84, tops: [[0.18, 0.4, 0.16], [0.46, 0.88, 0.2], [0.76, 0.44, 0.2]] }],
	]));
	if (on('bank')) tasks.push(strip('bank', 520, [
		[-120, 210, { seed: 31, w: 760, h: 350, palette: BANK, tops: [[0.14, 0.4, 0.14], [0.32, 0.88, 0.17], [0.5, 0.6, 0.18], [0.68, 0.72, 0.15], [0.86, 0.34, 0.14]] }],
		[520, 330, { seed: 37, w: 560, h: 210, palette: BANK, tops: [[0.16, 0.4, 0.16], [0.4, 0.8, 0.2], [0.64, 0.5, 0.18], [0.84, 0.36, 0.14]] }],
		[880, 10, { seed: 44, w: 820, h: 570, palette: BANK, tops: [[0.12, 0.26, 0.12], [0.28, 0.5, 0.15], [0.46, 0.92, 0.17], [0.62, 0.74, 0.16], [0.78, 0.46, 0.14], [0.9, 0.24, 0.1]] }],
	]));
	if (on('mountains')) tasks.push((async () => {
		const H = 560, W = 1600 * S, img = new Float32Array(W * H * S * 4), bands = 16, h0 = 62; // h0: how much farmland sits below the mountains
		const Y = ['#d9c659', '#e8d768', '#f3e582'].map(hex), G1 = ['#6fb35a', '#8cc860', '#a9d86c'].map(hex), G2 = ['#58a565', '#74ba66', '#92cc6a'].map(hex), G3 = ['#9ccb5c', '#b8dc68', '#d0e87c'].map(hex);
		const hills = [
			{ y: 92, w: 330, amp: 90, seed: 11, wood: true, haze: 0.42 }, { y: 70, w: 260, amp: 70, seed: 23, wood: true, haze: 0.22 },
			{ y: 58, w: 420, amp: 44, seed: 35, fields: [G2, Y, G1, G3], haze: 0.2 }, { y: 34, w: 480, amp: 42, seed: 47, fields: [Y, G1, G3, G1, Y], haze: 0.06 },
		];
		const r = rngFrom(77), trees = [];
		for (const [i, n, size] of [[2, 60, 12], [3, 46, 21]]) for (let j = 0, x = 0; j < n; j++) {
			x = r() < 0.72 ? x + size * mix(0.4, 0.9, r()) : r() * 1600;
			const down = r() < 0.6 ? 0 : r() * r() * 22, s = size * mix(0.6, 1.25, r());
			trees.push({ x: x % 1600, y: crestOf(hills[i], i, H, x % 1600) + 1 + down, s: s * (1 + down / 40), kind: r() < 0.36 ? 'fir' : 'round', seed: r() * 1e6 | 0, haze: hills[i].haze });
		}
		trees.sort((a, b) => a.y - b.y);
		const far = trees.filter(t => t.haze > 0.1), nearT = trees.filter(t => t.haze <= 0.1);
		const layers = [
			['renderRange', { seed: 5, steep: 1.35, palette: ROCK, snow: 165, haze: 0.5, hazeTop: 0.8, peaks: [[70, 262, 330], [300, 178, 270], [520, 218, 290], [760, 170, 260], [1540, 240, 330]] }],
			['renderRange', { seed: 21, steep: 1.75, palette: ROCK, snow: 225, haze: 0.06, hazeTop: 0.6, peaks: [[1070, 424, 560], [1275, 318, 400], [890, 262, 360], [1440, 200, 300]] }],
			['renderHills', { hills: hills.slice(0, 3) }], ['renderTrees', { trees: far }], ['renderHills', { hills: [null, null, null, hills[3]].map((x, i) => x || { ...hills[i], y: -900 }) }], ['renderTrees', { trees: nearT }],
		];
		const parts = await Promise.all(layers.map(([fn, a]) => Promise.all(Array.from({ length: bands }, (_, b) => p.run(fn, { ...a, H: H, x0: b * 100, x1: b * 100 + 100 })))));
		parts.forEach((row, l) => row.forEach((part, b) => blend(img, W, H * S, part, b * 100 * S, l < 2 ? -h0 * S : 0)));
		save('mountains', W, H * S, img);
	})());
	await Promise.all(tasks);
	p.end();
}
