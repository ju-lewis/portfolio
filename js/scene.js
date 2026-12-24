/* Draws the whole illustration as SVG strings: parallax layers, tower and street level.
 * Everything is seeded, so the city looks the same on every visit.
 * Light comes from the right (that's where the sun is).
 */
const Scene = (() => {
	// ---------- helpers ----------
	function rngFrom(seed) {
		return () => {
			seed = (seed + 0x6D2B79F5) | 0;
			let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}
	const between = (r, a, b) => a + (b - a) * r();
	const pick = (r, list) => list[Math.floor(r() * list.length)];
	const n = v => Math.round(v * 10) / 10;
	const rect = (x, y, w, h, fill, extra = '') =>
		`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`;
	const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
	const disc = (x, y, r) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`;
	const svg = (w, h, body, attrs = '') =>
		`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false" ${attrs}>${body}</svg>`;

	function mix(a, b, t) {
		const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
		const [x, y] = [p(a), p(b)];
		return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
	}

	const BASE = {
		wall: '#f1f0df', wallWarm: '#ecd9b0', shade: '#b9c8b8', trim: '#fffdf0',
		glass: '#3f9c9c', glassLit: '#a9e0d2', glassDark: '#1f6470',
		leafDark: '#17573f', leaf: '#2f8a4a', leafLight: '#8cc63f',
		solar: '#203a86', wood: '#8a5a34', bloom: '#ff8f6b',
	};
	const HAZE = '#cfe9d6';
	// The further away a layer is, the more its colours fade into the haze.
	const palette = haze => Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, mix(v, HAZE, haze)]));

	// ---------- plants ----------
	// A hedge/canopy: three passes of discs, the lighter ones shifted towards the sun.
	function foliage(r, x, y, w, size, p) {
		const count = Math.max(2, Math.round(w / (size * 0.75)));
		let dark = '', mid = '', light = '';
		for (let i = 0; i < count; i++) {
			const cx = x + (w * (i + 0.5)) / count, cy = y - size * between(r, 0.1, 0.6), s = size * between(r, 0.6, 1);
			dark += disc(cx, cy, s);
			mid += disc(cx + s * 0.16, cy - s * 0.16, s * 0.76);
			light += disc(cx + s * 0.42, cy - s * 0.42, s * 0.3) + disc(cx + s * 0.02, cy - s * 0.55, s * 0.17);
		}
		return path(dark, p.leafDark) + path(mid, p.leaf) + path(light, p.leafLight);
	}

	function flowers(r, x, y, w, size, p) {
		let d = '';
		for (let i = 0; i < w / 16; i++) d += disc(x + r() * w, y - r() * size, between(r, 2, 3.6));
		return path(d, p.bloom);
	}

	// Hanging strands, drawn as round-dotted strokes so they read as leaves.
	function vines(r, x, y, w, len, p, size = 7) {
		let a = '', b = '';
		for (let cx = x + size / 2; cx < x + w; cx += size * between(r, 0.8, 1.9)) {
			const l = len * (0.15 + 0.85 * r() * r());
			const d = `M${n(cx)} ${n(y)}q${n(between(r, -size, size))} ${n(l / 2)} 0 ${n(l)}`;
			if (r() < 0.6) a += d; else b += d;
		}
		const st = (c, s) => `stroke="${c}" stroke-width="${s}" stroke-dasharray="0 ${n(s * 0.8)}" stroke-linecap="round"`;
		return path(a, 'none', st(p.leafDark, size)) + path(b, 'none', st(p.leaf, size * 0.85));
	}

	function tree(r, x, y, h, p) {
		const s = h * 0.24;
		return path(`M${n(x - h * 0.035)} ${n(y)}Q${n(x)} ${n(y - h * 0.4)} ${n(x - h * 0.14)} ${n(y - h * 0.62)}L${n(x)} ${n(y - h * 0.5)}L${n(x + h * 0.14)} ${n(y - h * 0.66)}Q${n(x + h * 0.02)} ${n(y - h * 0.35)} ${n(x + h * 0.045)} ${n(y)}Z`, p.wood) +
			foliage(r, x - h * 0.34, y - h * 0.52, h * 0.68, s, p) + foliage(r, x - h * 0.2, y - h * 0.72, h * 0.4, s, p);
	}

	const poplar = (x, y, h, p) =>
		`<ellipse cx="${n(x)}" cy="${n(y - h / 2)}" rx="${n(h * 0.17)}" ry="${n(h / 2)}" fill="${p.leafDark}"/>` +
		`<ellipse cx="${n(x + h * 0.045)}" cy="${n(y - h / 2)}" rx="${n(h * 0.1)}" ry="${n(h * 0.42)}" fill="${p.leaf}"/>`;

	function person(x, y, h, shirt, skin) {
		return rect(x - h * 0.09, y - h * 0.42, h * 0.18, h * 0.42, '#26415a', `rx="${n(h * 0.06)}"`) +
			rect(x - h * 0.14, y - h * 0.8, h * 0.28, h * 0.45, shirt, `rx="${n(h * 0.12)}"`) +
			`<circle cx="${n(x)}" cy="${n(y - h * 0.9)}" r="${n(h * 0.105)}" fill="${skin}"/>`;
	}

	// ---------- small city buildings ----------
	const FLOOR = 21;

	function windows(r, x, y, w, h, p) {
		let glass = '', lit = '';
		const cols = Math.max(2, Math.round(w / 15)), cw = w / cols;
		for (let fy = y + 7; fy + 12 < y + h; fy += FLOOR)
			for (let i = 0; i < cols; i++) {
				const d = `M${n(x + i * cw + cw * 0.2)} ${n(fy + 12)}v-8q0 -4 ${n(cw * 0.3)} -4t${n(cw * 0.3)} 4v8z`;
				if (r() < 0.24) lit += d; else glass += d;
			}
		return path(glass, p.glass) + path(lit, p.glassLit);
	}

	function solarRoof(x, y, w, p) {
		let out = '';
		for (let i = 0; i + 26 <= w; i += 30)
			out += path(`M${n(x + i)} ${n(y)}l7 -14h19l-7 14z`, p.solar) +
				path(`M${n(x + i + 3.5)} ${n(y - 7)}h19M${n(x + i + 9.5)} ${n(y)}l7 -14`, 'none', `stroke="${p.glassLit}" stroke-width=".8" opacity=".6"`);
		return out;
	}

	const body = (x, y, w, h, p, wall, round = 6) =>
		`<path d="M${n(x)} ${n(y + h)}V${n(y + round)}q0 ${-round} ${round} ${-round}h${n(w - 2 * round)}q${round} 0 ${round} ${round}V${n(y + h)}z" fill="${wall}"/>` +
		rect(x, y + round, w * 0.2, h - round, p.shade, 'opacity=".75"');

	const BUILDINGS = {
		terraced(r, x, base, w, h, p) {
			let out = '', y = base, cur = w, cx = x;
			const steps = 3 + Math.floor(r() * 2), sh = h / steps, wall = pick(r, [p.wall, p.wallWarm]);
			for (let i = 0; i < steps; i++) {
				y -= sh;
				const next = cur * 0.76, nx = cx + (cur - next) * 0.35;
				out += body(cx, y, cur, sh + 2, p, wall, 5) + windows(r, cx + 6, y + 4, cur - 12, sh - 4, p) +
					rect(cx - 3, y, cur + 6, 4, p.trim) +
					vines(r, cx, y + 3, cur, sh * 0.6, p, 5) + foliage(r, cx, y, cur, 8, p);
				cur = next; cx = nx;
			}
			return out;
		},
		slab(r, x, base, w, h, p) {
			const y = base - h;
			return body(x, y, w, h, p, pick(r, [p.wall, p.wallWarm])) + windows(r, x + 5, y + 6, w - 10, h - 6, p) +
				(r() < 0.6 ? solarRoof(x + 5, y, w - 8, p) : foliage(r, x + 3, y + 2, w - 6, 9, p)) +
				vines(r, x + w * 0.55, y + 4, w * 0.42, h * 0.55, p, 6);
		},
		forest(r, x, base, w, h, p) { // vertical forest: planted balconies on alternating sides
			const y = base - h;
			let out = body(x, y, w, h, p, p.wall, 9) + windows(r, x + 5, y + 6, w - 10, h - 6, p), side = 0;
			for (let fy = y + FLOOR + 5; fy < base - 8; fy += FLOOR) {
				const bw = w * between(r, 0.4, 0.62), bx = side ? x + w - bw + 6 : x - 6;
				out += foliage(r, bx + 2, fy + 1, bw - 4, 6.5, p) + rect(bx, fy, bw, 4, p.trim);
				side ^= 1;
			}
			return out + foliage(r, x + 2, y + 3, w - 4, 11, p);
		},
		dome(r, x, base, w) {
			const p = arguments[5], R = w / 2, cx = x + R, wallH = 26, y = base - wallH;
			let ribs = '';
			for (const k of [0.35, 0.72]) ribs += `M${n(cx - R * k)} ${n(y)}A${n(R * k)} ${n(R)} 0 0 1 ${n(cx + R * k)} ${n(y)}`;
			ribs += `M${n(cx)} ${n(y)}V${n(y - R)}M${n(cx - R * 0.87)} ${n(y - R * 0.5)}H${n(cx + R * 0.87)}`;
			return `<path d="M${n(x)} ${y}A${n(R)} ${n(R)} 0 0 1 ${n(x + w)} ${y}z" fill="${p.glassLit}"/>` +
				foliage(r, x + R * 0.25, y, R * 1.5, R * 0.3, p) + foliage(r, x + R * 0.6, y - R * 0.3, R * 0.8, R * 0.24, p) +
				path(ribs, 'none', `stroke="${p.trim}" stroke-width="2.4"`) +
				`<path d="M${n(x)} ${y}A${n(R)} ${n(R)} 0 0 1 ${n(x + w)} ${y}" fill="none" stroke="${p.trim}" stroke-width="4"/>` +
				rect(x - 3, y, w + 6, wallH, p.wall) + windows(r, x + 4, y + 2, w - 8, wallH, p);
		},
		spire(r, x, base, w, h, p) {
			const y = base - h, cx = x + w / 2;
			let bands = '';
			for (let fy = y + 34; fy < base; fy += 46)
				bands += foliage(r, x - 1, fy, w + 2, 7, p) + rect(x - 4, fy, w + 8, 5, p.trim) + vines(r, x, fy + 5, w, 22, p, 5);
			return `<path d="M${n(x)} ${base}V${n(y + 20)}Q${n(x)} ${n(y - 26)} ${n(cx)} ${n(y - 58)}Q${n(x + w)} ${n(y - 26)} ${n(x + w)} ${n(y + 20)}V${base}z" fill="${p.wall}"/>` +
				`<path d="M${n(x)} ${base}V${n(y + 20)}Q${n(x)} ${n(y - 26)} ${n(cx)} ${n(y - 58)}Q${n(x + w * 0.18)} ${n(y - 20)} ${n(x + w * 0.24)} ${n(y + 24)}V${base}z" fill="${p.shade}" opacity=".75"/>` +
				path(`M${n(cx - 8)} ${n(y + 8)}q0 -24 10 -38q10 14 10 38z`, p.glass) +
				windows(r, x + 5, y + 36, w - 10, h - 36, p) + bands +
				path(`M${n(cx)} ${n(y - 56)}v-26`, 'none', `stroke="${p.trim}" stroke-width="3"`);
		},
	};

	function city(seed, { w, base, minH, maxH, haze, order }) {
		const r = rngFrom(seed), p = palette(haze);
		let out = '', x = -30, i = 0;
		while (x < w) {
			const type = order[i++ % order.length];
			const bw = { dome: between(r, 110, 150), spire: between(r, 48, 62), forest: between(r, 62, 86) }[type] || between(r, 80, 130);
			const h = between(r, minH, maxH) * (type === 'spire' ? 1.2 : 1);
			out += BUILDINGS[type](r, x, base, bw, h, p);
			x += bw + between(r, 4, 26);
			if (r() < 0.6) { out += poplar(x, base, between(r, 40, 85), p); x += 16; }
		}
		return out + foliage(r, -20, base + 6, w + 40, 20, p) + foliage(r, -20, base + 26, w + 40, 17, p);
	}

	// ---------- landscape ----------
	function ridge(seed, w, y, amp, bottom, fill) {
		const r = rngFrom(seed), a = r() * 9, b = r() * 9;
		let d = `M0 ${bottom}`;
		for (let x = 0; x <= w; x += 20)
			d += `L${x} ${n(y - amp * (0.5 + 0.32 * Math.sin(x / 210 + a) + 0.18 * Math.sin(x / 83 + b)))}`;
		return path(`${d}L${w} ${bottom}Z`, fill);
	}

	function hills() {
		const r = rngFrom(12);
		let far = '';
		// The next town over, just a pale skyline on the horizon.
		for (let x = 1010; x < 1330; x += between(r, 12, 26)) {
			const h = between(r, 14, 40) + 46 * Math.exp(-(((x - 1170) / 60) ** 2));
			far += `<path d="M${n(x)} 215v${n(-h)}q8 -10 16 0v${n(h)}z" fill="#b4dad6"/>`;
		}
		return svg(1600, 520,
			ridge(3, 1600, 175, 120, 520, '#a9d5da') + ridge(8, 1600, 200, 85, 520, '#97cbbf') + far +
			ridge(21, 1600, 222, 50, 520, '#83bf9c'));
	}

	// Patchwork fields on a ground plane, projected so rows converge on the horizon.
	function fields() {
		const r = rngFrom(77), W = 1600, H = 1000, K = 900;
		const X = (wx, z) => 800 + (wx * 800) / z, Y = z => K / z;
		const crops = [['#7fb850', '#8cc45a'], ['#a5cc55', '#b5d764'], ['#d9cf62', '#e6dc78'], ['#5da552', '#69b05c'], ['#c3d35c', '#d0de6d'], ['#4c9650', '#57a359']];
		let out = rect(0, 0, W, H, '#63a84f') + rect(0, 0, W, 16, '#a3cf96');
		for (let z = 60; z > 0.8; z *= 0.72) {
			const z2 = z * 0.735, haze = Math.min(0.55, z / 80), size = 0.95 * Math.pow(z, 0.62), limit = z * 1.05;
			for (let wx = -limit - r() * size; wx < limit;) {
				const fw = size * between(r, 0.7, 1.5), stripes = 6, colours = pick(r, crops);
				for (let s = 0; s < stripes; s++) {
					const a = wx + (fw * 0.96 * s) / stripes, b = wx + (fw * 0.96 * (s + 1)) / stripes;
					out += path(`M${n(X(a, z))} ${n(Y(z))}L${n(X(b, z))} ${n(Y(z))}L${n(X(b, z2))} ${n(Y(z2))}L${n(X(a, z2))} ${n(Y(z2))}Z`, mix(colours[s % 2], HAZE, haze));
				}
				wx += fw;
			}
			// Hedgerow with the odd tree between bands.
			const s = Math.min(16, 26 / z + 1.2), p = palette(haze);
			for (let x = r() * 60; x < W; x += between(r, 30, 160)) out += foliage(r, x, Y(z2) + s * 0.4, s * between(r, 2, 9), s, p);
		}
		// A river winding down from the hills.
		const left = [], right = [];
		for (let z = 60; z > 0.85; z *= 0.93) {
			const c = 8 + 5.5 * Math.sin(Math.log(z) * 2.6) * Math.pow(z / 20, 0.7) - 6 * Math.exp(-z / 6), hw = 0.32 + z * 0.004;
			left.push(`${n(X(c - hw, z))} ${n(Y(z))}`);
			right.unshift(`${n(X(c + hw, z))} ${n(Y(z))}`);
		}
		out += path(`M${left.concat(right).join('L')}Z`, '#8fd6dc', 'stroke="#dff3dc" stroke-width="2"');
		// Turbine masts; the blades are separate elements so only they repaint.
		for (const t of TURBINES) out += path(`M${t.x - t.s * 0.03} ${t.y + t.s}L${t.x - t.s * 0.012} ${t.y}h${t.s * 0.024}L${t.x + t.s * 0.03} ${t.y + t.s}z`, '#f6f9ee');
		return svg(W, H, out, 'overflow="visible"') + TURBINES.map(blades).join('');
	}

	const TURBINES = [
		{ x: 690, y: -62, s: 100 }, { x: 800, y: -38, s: 76 }, { x: 905, y: -84, s: 130 },
		{ x: 1400, y: -50, s: 92 }, { x: 1500, y: -92, s: 146 },
	];
	function blades(t, i) {
		const blade = a => `<path transform="rotate(${a})" d="M-2 0Q-7 -20 0 -48Q3 -20 2 0z" fill="#fbfdf4"/>`;
		return `<svg class="blades" viewBox="-50 -50 100 100" aria-hidden="true" style="left:${n(t.x / 16)}%;top:${n(t.y / 10)}%;width:${n((t.s * 1.3) / 16)}%;animation-duration:${9 + i * 1.7}s">` +
			`${blade(0)}${blade(120)}${blade(240)}<circle r="4" fill="#dfe8dc"/></svg>`;
	}

	function clouds() {
		const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}">` +
			path('M0 60Q-6 36 26 36Q34 4 74 14Q100 -22 146 4Q186 -8 196 28Q240 24 246 60Z', '#ffffff') +
			path('M0 60Q-3 46 22 48Q90 34 128 50Q190 38 246 60Z', '#d6ecec') + '</g>';
		return svg(1600, 900, cloud(1220, 90, 1.15, 0.95) + cloud(640, 40, 0.6, 0.8) + cloud(1010, 640, 0.9, 0.85) +
			cloud(1360, 560, 0.7, 0.8) + cloud(330, 400, 0.65, 0.7) + cloud(150, 210, 0.9, 0.8));
	}

	function airship() {
		const p = BASE;
		return svg(260, 130,
			path('M196 34L246 8Q252 48 246 88L196 66z', p.leaf) + path('M206 46h44v8h-44z', p.leafDark) +
			`<ellipse cx="116" cy="50" rx="112" ry="42" fill="${p.wall}"/>` +
			path('M5 56Q60 100 130 91.600Q210 84 227 54Q120 74 5 56z', p.shade) +
			path('M56 15Q116 -4 176 15L186 28Q116 8 46 28z', p.solar) +
			path('M4 48Q116 36 228 48V54Q116 44 4 54z', p.leafLight) +
			path('M84 90v14M146 90v14', 'none', `stroke="${p.wood}" stroke-width="3"`) +
			path('M74 102h84q-4 20 -22 20h-40q-18 0 -22 -20z', p.wood) + path('M88 107h12v7h-12zM108 107h12v7h-12zM128 107h12v7h-12z', p.glassLit));
	}

	// ---------- the tower ----------
	// Units: one module is 420 tall (three storeys + a terrace) and 620 wide.
	const T = { w: 620, h: 420, left: 40, right: 540, storey: 132 };
	const P = BASE;

	const defs = id => `<defs>
		<linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd6cc"/><stop offset=".55" stop-color="#3f9c9c"/><stop offset="1" stop-color="#1f6470"/></linearGradient>
		<linearGradient id="s${id}"><stop offset="0" stop-color="#14485a" stop-opacity=".5"/><stop offset=".55" stop-color="#14485a" stop-opacity=".12"/><stop offset=".82" stop-color="#fff6c8" stop-opacity=".12"/><stop offset=".95" stop-color="#fff6c8" stop-opacity=".3"/><stop offset="1" stop-color="#14485a" stop-opacity=".1"/></linearGradient>
	</defs>`;

	function archWindow(id, r, x, y, w, h) {
		const d = `M${n(x)} ${n(y + h)}V${n(y + w / 2)}a${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(w)} 0V${n(y + h)}z`;
		let inside = '';
		const k = r();
		if (k < 0.45) inside = foliage(r, x + w * 0.2, y + h - 8, w * 0.6, w * 0.17, { ...P, leafLight: P.leaf });
		else if (k < 0.65) inside = path(`M${n(x + w / 2)} ${n(y)}v${n(h * 0.3)}`, 'none', 'stroke="#fff6c8" stroke-width="1.5"') + `<circle cx="${n(x + w / 2)}" cy="${n(y + h * 0.33)}" r="7" fill="#fff0ae"/>`;
		return path(d, P.trim, `stroke="${P.trim}" stroke-width="9"`) + path(d, `url(#g${id})`) + path(d, '#ffd873', 'class="glow"') + inside +
			path(`M${n(x + w * 0.62)} ${n(y + 4)}L${n(x + w * 0.2)} ${n(y + h)}h${n(w * 0.22)}L${n(x + w * 0.84)} ${n(y + 10)}z`, '#fff', 'opacity=".16"') +
			path(`M${n(x + w / 2)} ${n(y)}V${n(y + h)}M${n(x)} ${n(y + w / 2)}H${n(x + w)}`, 'none', `stroke="${P.trim}" stroke-width="3.500"`);
	}

	const thinSlab = (y, x = T.left, w = T.right - T.left) =>
		rect(x - 9, y, w + 18, 11, P.trim, 'rx="4"') + rect(x, y + 11, w, 6, '#14485a', 'opacity=".22"');

	const STOREYS = {
		arches(id, r, x, y, w, h) {
			let out = rect(x, y, w, h, P.wall);
			const c = Math.round(w / 84), cw = w / c;
			for (let i = 0; i < c; i++) out += archWindow(id, r, x + i * cw + cw * 0.17, y + 28, cw * 0.66, h - 40);
			return out + rect(x, y, w, h, `url(#s${id})`) + vines(r, x + w * between(r, 0.5, 0.75), y + 8, w * 0.26, h * 0.95, P, 9);
		},
		balcony(id, r, x, y, w, h) {
			let out = rect(x, y, w, h, P.wallWarm);
			const c = Math.round(w / 100), cw = w / c;
			for (let i = 0; i < c; i++) out += archWindow(id, r, x + i * cw + cw * 0.12, y + 22, cw * 0.76, h - 22);
			out += rect(x, y, w, h, `url(#s${id})`) + rect(x, y, w, 22, '#14485a', 'opacity=".2"');
			if (r() < 0.7) out += person(x + w * between(r, 0.6, 0.9), y + h, 78, pick(r, ['#e7654a', '#f4b53c', '#5b6fc4']), pick(r, ['#8d5a3b', '#d9a27a', '#5f3b28']));
			let rail = '';
			for (let bx = x - 8; bx <= x + w + 8; bx += 13) rail += `M${n(bx)} ${n(y + h - 40)}v40`;
			out += path(rail, 'none', `stroke="${P.trim}" stroke-width="3"`) + rect(x - 14, y + h - 44, w + 28, 7, P.wood, 'rx="3"');
			for (let bx = x + 14; bx < x + w - 60; bx += between(r, 90, 150)) {
				const pw = between(r, 50, 88);
				out += vines(r, bx, y + h - 32, pw, 60, P, 8) + foliage(r, bx, y + h - 34, pw, 13, P) + flowers(r, bx, y + h - 32, pw, 20, P);
			}
			return out;
		},
		garden(id, r, x, y, w, h) { // an open storey: you can see the sky through it
			let out = '';
			for (const k of [0.16, 0.44, 0.72, 0.97]) {
				const cx = x + w * k;
				out += path(`M${n(cx - 40)} ${y}Q${n(cx - 8)} ${n(y + 22)} ${n(cx - 8)} ${n(y + h)}h16Q${n(cx + 8)} ${n(y + 22)} ${n(cx + 40)} ${y}z`, P.wall) +
					path(`M${n(cx - 40)} ${y}Q${n(cx - 8)} ${n(y + 22)} ${n(cx - 8)} ${n(y + h)}h6Q${n(cx - 2)} ${n(y + 22)} ${n(cx - 16)} ${y}z`, P.shade);
			}
			out += tree(r, x + w * 0.3, y + h, h * 0.86, P) + tree(r, x + w * 0.59, y + h, h * 0.94, P) + tree(r, x + w * 0.85, y + h, h * 0.76, P);
			return out + foliage(r, x + 4, y + h + 2, w - 8, 15, P) + flowers(r, x, y + h, w, 18, P) + vines(r, x, y + 6, w, 46, P, 8);
		},
		solar(id, r, x, y, w, h) {
			let out = rect(x, y, w, h, P.wall) + rect(x + 14, y + 46, w - 28, h - 62, `url(#g${id})`, 'rx="8"') +
				rect(x + 14, y + 46, w - 28, h - 62, '#ffd873', 'rx="8" class="glow"');
			for (let i = 1; i < 9; i++) out += rect(x + (w * i) / 9 - 3, y + 46, 6, h - 62, P.trim);
			out += rect(x, y, w, h, `url(#s${id})`);
			const c = Math.round(w / 72), cw = w / c;
			for (let i = 0; i < c; i++) {
				const px = x + i * cw + 3, pw = cw - 6;
				out += path(`M${n(px + 4)} ${n(y + 16)}h${n(pw - 8)}l4 46h${n(-pw)}z`, P.solar, `stroke="${P.trim}" stroke-width="2.500"`) +
					path(`M${n(px + pw / 3)} ${n(y + 16)}v46M${n(px + (pw * 2) / 3)} ${n(y + 16)}v46M${n(px + 3)} ${n(y + 31)}h${n(pw - 6)}M${n(px + 1)} ${n(y + 46)}h${n(pw - 2)}`, 'none', 'stroke="#7f9be0" stroke-width="1.200" opacity=".7"') +
					path(`M${n(px + pw * 0.6)} ${n(y + 17)}h${n(pw * 0.22)}l${n(-pw * 0.3)} 44h${n(-pw * 0.22)}z`, '#fff', 'opacity=".14"');
			}
			return out + foliage(r, x + 20, y + h + 1, w - 40, 10, P);
		},
		green(id, r, x, y, w, h) { // living wall with porthole windows
			let out = rect(x, y, w, h, P.leafDark);
			for (let row = 0; row < 4; row++) out += foliage(r, x + 6, y + 40 + row * 30, w - 12, 17, P);
			out += flowers(r, x + 8, y + h - 6, w - 16, h - 20, P) + rect(x, y, w, h, `url(#s${id})`);
			const c = Math.round(w / 125), cw = w / c;
			for (let i = 0; i < c; i++) {
				const cx = n(x + (i + 0.5) * cw), cy = y + h / 2 + 6;
				out += `<circle cx="${cx}" cy="${cy}" r="36" fill="url(#g${id})" stroke="${P.trim}" stroke-width="9"/><circle class="glow" cx="${cx}" cy="${cy}" r="32" fill="#ffd873"/>` +
					path(`M${cx} ${cy - 34}v68M${cx - 34} ${cy}h68`, 'none', `stroke="${P.trim}" stroke-width="3.500"`);
			}
			return out;
		},
	};

	const terrace = (y, x = 12, w = T.w - 10) => rect(x, y, w, 24, P.trim) + rect(x, y + 15, w, 9, '#cfd8c0');

	const PLANS = [
		['arches', 'garden', 'balcony'], ['solar', 'arches', 'green'], ['balcony', 'arches', 'garden'],
		['green', 'solar', 'balcony'], ['arches', 'garden', 'solar'], ['balcony', 'green', 'arches'],
	];

	function towerModule(i) {
		const r = rngFrom(400 + i * 17), id = 'm' + i, w = T.right - T.left;
		let out = defs(id);
		PLANS[i % PLANS.length].forEach((type, k) => {
			out += STOREYS[type](id, r, T.left, k * T.storey, w, T.storey);
			if (k) out += thinSlab(k * T.storey - 5);
		});
		// The terrace at the bottom carries on under the project panel.
		out += path(`M${T.right} 418H760Q610 432 ${T.right} 520z`, P.shade) + path(`M${T.right} 418H690Q590 434 ${T.right} 494z`, P.leafDark);
		out += foliage(r, T.right + 6, 397, 66, 17, P) + flowers(r, T.right + 6, 392, 60, 18, P) +
			vines(r, 30, 418, 590, 74, P, 9) + terrace(396);
		// Shadow from the terrace above.
		out += rect(T.left, 0, w, 16, '#14485a', 'opacity=".2"');
		return svg(T.w, T.h, out, 'preserveAspectRatio="none" overflow="visible"');
	}

	function towerTop() {
		const r = rngFrom(91), id = 'top';
		const cx = 290, R = 118, y = 236;
		let out = defs(id);
		// Mast with a vertical-axis turbine.
		out += rect(cx - 3, 8, 6, 120, P.trim) +
			path(`M${cx - 4} 20Q${cx - 44} 52 ${cx - 4} 84Q${cx - 22} 52 ${cx - 4} 20zM${cx + 4} 20Q${cx + 44} 52 ${cx + 4} 84Q${cx + 22} 52 ${cx + 4} 20z`, P.leafLight, `stroke="${P.leaf}" stroke-width="2"`);
		// Greenhouse dome.
		let ribs = `M${cx} ${y}V${y - R}M${cx - R * 0.87} ${y - R / 2}H${cx + R * 0.87}`;
		for (const k of [0.34, 0.7]) ribs += `M${n(cx - R * k)} ${y}A${n(R * k)} ${R} 0 0 1 ${n(cx + R * k)} ${y}`;
		const dome = `M${cx - R} ${y}A${R} ${R} 0 0 1 ${cx + R} ${y}z`;
		out += path(dome, '#bdeadd') + path(dome, '#ffd873', 'class="glow"') + tree(r, cx - 48, y, 82, P) + tree(r, cx + 34, y, 100, P) + foliage(r, cx - R + 14, y, R * 2 - 28, 17, P) +
			path(`M${cx + 20} ${y - R + 8}Q${cx + 88} ${y - 80} ${cx + 98} ${y - 16}h-16Q${cx + 74} ${y - 74} ${cx + 20} ${y - R + 8}z`, '#fff', 'opacity=".55"') +
			path(ribs, 'none', `stroke="${P.trim}" stroke-width="4"`) + path(dome, 'none', `stroke="${P.trim}" stroke-width="7"`);
		// Two stepped tiers, wider towards the bottom.
		out += STOREYS.arches(id, r, 130, 236, 320, 112) + foliage(r, 112, 238, 60, 15, P) + foliage(r, 408, 238, 60, 15, P) + thinSlab(230, 122, 336);
		out += STOREYS.solar(id, r, 76, 348, 428, 112) + foliage(r, 58, 350, 82, 19, P) + tree(r, 482, 350, 78, P) + foliage(r, 450, 350, 74, 16, P) + thinSlab(343, 66, 448);
		out += foliage(r, 20, 462, 70, 18, P) + foliage(r, 490, 462, 118, 18, P) + flowers(r, 490, 458, 110, 18, P) + person(556, 460, 74, '#f4b53c', '#8d5a3b') +
			vines(r, 30, 478, 580, 70, P, 9) + terrace(460);
		return svg(T.w, 484, out, 'overflow="visible"');
	}

	function towerBase() {
		const r = rngFrom(58), id = 'base', w = T.right - T.left;
		let out = defs(id) + STOREYS.arches(id, r, T.left, 0, w, 130) + rect(T.left, 0, w, 16, '#14485a', 'opacity=".2"');
		// Lobby: tall arches between buttresses.
		out += rect(T.left - 14, 130, w + 28, 330, P.wallWarm);
		for (let i = 0; i < 3; i++) out += archWindow(id, r, 66 + i * 156, 176, 124, 284);
		out += rect(T.left - 14, 130, w + 28, 330, `url(#s${id})`);
		for (let i = 0; i < 4; i++) out += path(`M${38 + i * 156} 460V160h20V460l8 0z`, P.trim);
		out += vines(r, 40, 146, 520, 130, P, 10) + foliage(r, 20, 132, 550, 16, P) + rect(16, 126, 550, 20, P.trim, 'rx="5"');
		out += foliage(r, 0, 464, 150, 24, P) + foliage(r, 500, 464, 110, 26, P) + flowers(r, 500, 458, 100, 24, P);
		return svg(T.w, 460, out, 'overflow="visible"');
	}

	// Plants hanging from the project panel's ledge.
	function ledge(i) {
		const r = rngFrom(900 + i), p = P;
		return svg(1400, 100,
			vines(r, 0, 0, 1400, 58, p, 9), 'preserveAspectRatio="xMinYMin slice"');
	}

	// Street-level planting; sits on the solid ground of the footer.
	function street() {
		const r = rngFrom(33);
		let out = rect(0, 196, 1600, 46, P.leafDark) + foliage(r, -20, 214, 1640, 34, { ...P, leafLight: '#5fae48' });
		for (const [x, h] of [[600, 190], [735, 140], [1010, 165], [1290, 200], [1420, 150], [1560, 185]]) out += tree(r, x, 236, h, P);
		out += person(862, 236, 54, '#f4b53c', '#5f3b28') + person(890, 236, 50, '#e7654a', '#d9a27a') + person(1150, 236, 54, '#5b6fc4', '#8d5a3b');
		return svg(1600, 240, out + foliage(r, -20, 246, 1640, 15, P) + flowers(r, 0, 236, 1600, 14, P), 'overflow="visible"');
	}

	return {
		hills, fields, clouds, airship, towerModule, towerTop, towerBase, ledge, street,
		midCity: () => svg(1600, 420, city(5, { w: 1600, base: 330, minH: 70, maxH: 190, haze: 0.42, order: ['slab', 'dome', 'forest', 'terraced', 'spire', 'slab', 'forest'] }), 'overflow="visible"'),
		nearCity: () => svg(1600, 460, city(19, { w: 1600, base: 390, minH: 110, maxH: 270, haze: 0.14, order: ['terraced', 'forest', 'dome', 'slab', 'spire', 'terraced', 'slab', 'forest', 'dome'] }), 'overflow="visible"'),
	};
})();
