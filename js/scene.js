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
		wall: '#e2dfd4', wallWarm: '#c79a82', shade: '#6f6a66', trim: '#f6f4ea',
		glass: '#567a7d', glassLit: '#f3dc9c', steel: '#4a4340',
		leafDark: '#2b4a36', leaf: '#4f7a42', leafLight: '#9aab52',
		solar: '#2b3856', wood: '#b9632f', trunk: '#5f4a3a', bloom: '#d9653b',
	};
	const HAZE = '#dfe9e2';
	const STRIPES = ['#f0b23e', '#de7430', '#a63f27'];
	// The further away a layer is, the more its colours fade into the haze.
	const palette = haze => ({
		...Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, mix(v, HAZE, haze)])),
		tint: c => mix(c, HAZE, haze),
	});

	// ---------- plants ----------
	// Planting built from lots of small leaf clumps; the lighter ones sit towards the sun.
	function clumps(r, count, size, place) {
		let d = '';
		for (let i = 0; i < count; i++) { const [x, y] = place(); d += disc(x, y, size * between(r, 0.6, 1.2)); }
		return d;
	}

	function foliage(r, x, y, w, size, p) {
		const k = (w / size) * (size < 12 ? 1.6 : 4);
		const at = (lo, hi, dx) => () => [x + w * r() + dx, y - size * between(r, lo, hi)];
		return path(clumps(r, Math.max(2, w / size * 1.6), size * 0.55, at(0, 0.5, 0)), p.leafDark) +
			path(clumps(r, k, size * 0.27, at(0.1, 1.1, 0)), p.leaf) +
			path(clumps(r, k * 0.5, size * 0.17, at(0.5, 1.25, size * 0.15)), p.leafLight);
	}

	function crown(r, cx, cy, rx, ry, p) {
		const at = (dx, dy, k) => () => {
			const a = r() * Math.PI * 2, q = Math.sqrt(r()) * k;
			return [cx + rx * (dx + q * Math.cos(a)), cy + ry * (dy + q * Math.sin(a))];
		};
		return path(clumps(r, 34, rx * 0.24, at(0, 0.04, 0.84)), p.leafDark) +
			path(clumps(r, 52, rx * 0.13, at(0.06, -0.06, 0.9)), p.leaf) +
			path(clumps(r, 40, rx * 0.075, at(0.2, -0.26, 0.72)), p.leafLight);
	}

	function tree(r, x, y, h, p) {
		const t = h * 0.022, lean = h * between(r, -0.04, 0.04);
		return path(`M${n(x - t)} ${n(y)}L${n(x + lean - t * 0.6)} ${n(y - h * 0.6)}h${n(t * 1.2)}L${n(x + t)} ${n(y)}z`, p.trunk) +
			path(`M${n(x + lean * 0.5)} ${n(y - h * 0.3)}l${n(-h * 0.13)} ${n(-h * 0.2)}M${n(x + lean * 0.6)} ${n(y - h * 0.36)}l${n(h * 0.14)} ${n(-h * 0.2)}`, 'none', `stroke="${p.trunk}" stroke-width="${n(t)}"`) +
			crown(r, x + lean, y - h * 0.66, h * between(r, 0.24, 0.31), h * 0.34, p);
	}

	const poplar = (r, x, y, h, p) => crown(r, x, y - h / 2, h * 0.15, h / 2, p);

	function person(x, y, h, shirt, skin) {
		return rect(x - h * 0.09, y - h * 0.42, h * 0.18, h * 0.42, '#26415a', `rx="${n(h * 0.06)}"`) +
			rect(x - h * 0.14, y - h * 0.8, h * 0.28, h * 0.45, shirt, `rx="${n(h * 0.12)}"`) +
			`<circle cx="${n(x)}" cy="${n(y - h * 0.9)}" r="${n(h * 0.105)}" fill="${skin}"/>`;
	}

	// ---------- small city buildings ----------
	const FLOOR = 18;
	const FACADES = ['#dfdccf', '#c08a72', '#ab6d5a', '#d6c596', '#aeb2ad', '#8aa6a8', '#ecebe2', '#9fb0ba'];

	// Rooftops collect things: stair heads, water tanks, aerials, vents, panels, gardens.
	function rooftop(r, x, y, w, p) {
		let out = rect(x - 1.500, y - 4, w + 3, 5, p.trim) + rect(x - 1.500, y + 1, w + 3, 1.500, p.shade, 'opacity=".5"');
		let cx = x + between(r, 3, 9);
		while (cx < x + w - 12) {
			const k = r(), top = y - 4;
			if (k < 0.2) { // stair head
				out += rect(cx, top - 13, 17, 13, p.wall) + rect(cx, top - 13, 6, 13, p.shade, 'opacity=".4"') + rect(cx + 9, top - 9, 5, 9, p.steel) + rect(cx - 1, top - 14.500, 19, 2, p.trim);
				cx += 22;
			} else if (k < 0.36) { // water tank
				out += path(`M${n(cx + 2)} ${top}v-7M${n(cx + 12)} ${top}v-7M${n(cx + 2)} ${top - 1}l10 -5`, 'none', `stroke="${p.steel}" stroke-width="1.200"`) +
					rect(cx, top - 20, 14, 13, p.wood) + rect(cx, top - 20, 4, 13, p.shade, 'opacity=".45"') + path(`M${n(cx - 1)} ${top - 20}l8 -5l8 5z`, p.steel) + rect(cx, top - 15, 14, 1, p.steel);
				cx += 19;
			} else if (k < 0.52) { // aerials
				const h = between(r, 14, 26);
				out += path(`M${n(cx + 3)} ${top}v${n(-h)}M${n(cx - 1)} ${n(top - h + 3)}h8M${n(cx)} ${n(top - h + 6)}h6M${n(cx + 1)} ${n(top - h + 9)}h4`, 'none', `stroke="${p.steel}" stroke-width=".9"`);
				cx += 10;
			} else if (k < 0.7) { // air conditioning
				out += rect(cx, top - 7, 11, 7, p.tint('#cfc6b2')) + `<circle cx="${n(cx + 5.500)}" cy="${n(top - 3.500)}" r="2.500" fill="${p.steel}"/>`;
				cx += 14;
			} else if (k < 0.86) {
				for (let i = 0; i < 2 && cx < x + w - 12; i++, cx += 15) out += path(`M${n(cx)} ${top}l11 -8v1.500l-9 6.500z`, p.solar) + path(`M${n(cx + 10)} ${top}v-6`, 'none', `stroke="${p.steel}" stroke-width=".9"`);
			} else {
				out += foliage(r, cx, top, 20, 7, p);
				cx += 24;
			}
			cx += between(r, 0, 9);
		}
		return out;
	}

	// One building: individual windows, some curtained or lit, with balconies, pipes and stains.
	function block(r, x, y, w, h, p, wall = p.tint(pick(r, FACADES))) {
		const cols = Math.max(3, Math.round((w - 6) / between(r, 9, 12))), cw = (w - 6) / cols, floors = Math.floor((h - 5) / FLOOR);
		const ww = cw * between(r, 0.5, 0.68), wh = between(r, 8.500, 11);
		const balc = new Set(r() < 0.75 ? [1 + Math.floor(r() * (cols - 1)), Math.floor(r() * cols)] : []);
		let glass = '', lit = '', curtain = '', sills = '', slabs = '', rails = '', stains = '', bands = '', shadows = '', out = '';
		for (let f = 0; f < floors; f++) {
			const fy = y + 6 + f * FLOOR;
			bands += `M${n(x)} ${n(fy + 14)}h${n(w)}`;
			for (let c = 0; c < cols; c++) {
				const wx = x + 3 + c * cw + (cw - ww) / 2, d = `M${n(wx)} ${n(fy)}h${n(ww)}v${n(wh)}h${n(-ww)}z`;
				if (r() < 0.12) lit += d; else glass += d;
				shadows += `M${n(wx)} ${n(fy)}h${n(ww)}v1.500h${n(-ww)}z`;
				if (r() < 0.32) curtain += `M${n(wx)} ${n(fy)}h${n(ww * between(r, 0.3, 1))}v${n(wh * between(r, 0.4, 1))}H${n(wx)}z`;
				if (balc.has(c)) {
					slabs += `M${n(wx - 2)} ${n(fy + wh)}h${n(ww + 4)}v2h${n(-ww - 4)}z`;
					rails += `M${n(wx - 2)} ${n(fy + wh - 5)}h${n(ww + 4)}`;
					for (let b = wx - 1.500; b < wx + ww + 2; b += 1.800) rails += `M${n(b)} ${n(fy + wh - 5)}v5`;
					if (r() < 0.35) out += foliage(r, wx, fy + wh, ww, 3.500, p);
				} else {
					sills += `M${n(wx - 0.8)} ${n(fy + wh + 0.5)}h${n(ww + 1.600)}`;
					if (r() < 0.1) stains += `M${n(wx + ww * 0.3)} ${n(fy + wh + 1)}h2v${n(between(r, 8, 24))}h-2z`;
					if (r() < 0.07) out += rect(wx, fy + wh + 1.500, 5, 3.500, p.trim) + rect(wx + 1, fy + wh + 2.500, 3, 1.500, p.steel);
				}
			}
		}
		const pipe = x + 3 + cw * Math.ceil(cols * between(r, 0.3, 0.8));
		return rect(x, y, w, h, wall) + path(stains, p.shade, 'opacity=".22"') + path(bands, 'none', `stroke="${p.shade}" stroke-width=".6" opacity=".35"`) +
			path(glass, p.glass) + path(lit, p.glassLit) + path(curtain, p.trim, 'opacity=".55"') + path(shadows, p.steel, 'opacity=".5"') +
			path(sills, 'none', `stroke="${p.trim}" stroke-width="1"`) + path(`M${n(pipe)} ${n(y)}v${n(h)}`, 'none', `stroke="${p.shade}" stroke-width="1.100" opacity=".7"`) +
			path(slabs, p.trim) + path(rails, 'none', `stroke="${p.steel}" stroke-width=".6"`) + out +
			rect(x, y, w * 0.2, h, p.steel, 'opacity=".22"') + rect(x + w - 2, y, 2, h, p.trim, 'opacity=".5"') + rect(x, y, w, 4, p.steel, 'opacity=".18"');
	}

	const BUILDINGS = {
		terraced(r, x, base, w, h, p) {
			let out = '', y = base, cur = w;
			const wall = p.tint(pick(r, FACADES));
			for (let i = 0; i < 3; i++) {
				const sh = Math.max(FLOOR * 2, Math.round(h / 3 / FLOOR) * FLOOR);
				y -= sh;
				out += block(r, x, y, cur, sh, p, wall) + rect(x - 1.500, y - 3, cur + 3, 4, p.trim);
				if (i < 2) { out += foliage(r, x + cur * 0.76, y - 2, cur * 0.22, 8, p); cur *= 0.74; }
			}
			return out + rooftop(r, x, y, cur, p);
		},
		slab: (r, x, base, w, h, p) => rooftop(r, x, base - h, w, p) + block(r, x, base - h, w, h, p) + rect(x - 1.500, base - h - 3, w + 3, 4, p.trim),
		// Older low-rise with a tiled roof and chimney, squeezed between the towers.
		house(r, x, base, w, h, p) {
			const bh = FLOOR * (3 + Math.floor(r() * 2)), y = base - bh, tile = p.tint(pick(r, ['#a9512f', '#8f4a35', '#6f5a50']));
			let rows = '';
			for (let k = 1; k < 5; k++) rows += `M${n(x - 3 + k * 2.500)} ${n(y - k * 4.500)}H${n(x + w + 3 - k * 2.500)}`;
			return rect(x + w * 0.68, y - 31, 8, 20, p.tint('#a86a4c')) + rect(x + w * 0.68 - 1, y - 32, 10, 3, p.trim) +
				block(r, x, y, w, bh, p) + path(`M${n(x - 4)} ${y + 1}L${n(x + 9)} ${y - 23}H${n(x + w - 9)}L${n(x + w + 4)} ${y + 1}z`, tile) +
				path(rows, 'none', `stroke="${p.steel}" stroke-width=".7" opacity=".45"`) + path(`M${n(x + w * 0.25)} ${y - 6}l3 -11h22l-3 11z`, p.solar);
		},
		// Stacked-capsule block, 1970s style.
		capsules(r, x, base, w, h, p) {
			const cw = w / 4, y = base - h;
			let out = rect(x + cw * 1.500, y - 16, cw, h + 16, p.tint('#9c9484')) + rect(x + cw * 1.500, y - 16, cw * 0.35, h + 16, p.steel, 'opacity=".25"');
			for (let fy = y; fy + FLOOR <= base; fy += FLOOR)
				for (let c = 0; c < 4; c++) {
					const cx = x + c * cw + between(r, -2, 2), lit = r() < 0.16;
					if (r() < 0.06) continue;
					out += rect(cx, fy, cw - 1.500, FLOOR - 1.500, p.tint(pick(r, ['#eae8de', '#dcdad0', '#e4e1d5', '#c9cdc8', '#d8874f'])), 'rx="2"') +
						rect(cx, fy, cw * 0.25, FLOOR - 1.500, p.steel, 'opacity=".2" rx="2"') + rect(cx, fy + FLOOR - 3, cw - 1.500, 1.500, p.steel, 'opacity=".3"') +
						rect(cx + cw * 0.32, fy + 4, cw * 0.42, 8, lit ? p.glassLit : p.glass, 'rx="2.500"');
				}
			return out + path(`M${n(x + cw * 2)} ${y - 16}v-24M${n(x + cw * 2 - 5)} ${y - 32}h10M${n(x + cw * 2 - 3)} ${y - 27}h6`, 'none', `stroke="${p.steel}" stroke-width="1.100"`);
		},
		highrise(r, x, base, w, h, p) {
			const y = base - h, wall = p.tint(pick(r, FACADES)), mid = y + Math.round(h * 0.4 / FLOOR) * FLOOR;
			return rooftop(r, x + 2, y, w - 4, p) + block(r, x, y, w, h, p, wall) + rect(x - 1.500, y - 3, w + 3, 4, p.trim) +
				rect(x, mid, w, 15, p.steel) + foliage(r, x + 2, mid + 15, w - 4, 9, p) +
				STRIPES.map((c, i) => rect(x, y + 6 + i * 3, w, 3, p.tint(c))).join('');
		},
	};

	function city(seed, { w, base, minH, maxH, haze, order }) {
		const r = rngFrom(seed), p = palette(haze);
		let out = '', x = -30, i = 0;
		while (x < w) {
			const type = order[i++ % order.length];
			const bw = { house: between(r, 58, 84), highrise: between(r, 50, 64), capsules: between(r, 60, 76) }[type] || between(r, 80, 130);
			const h = between(r, minH, maxH) * (type === 'highrise' ? 1.35 : 1);
			out += BUILDINGS[type](r, x, base, bw, h, p);
			x += bw + between(r, 1, 14);
			if (r() < 0.6) { out += poplar(r, x, base, between(r, 40, 85), p); x += 16; }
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
			far += `<path d="M${n(x)} 215v${n(-h)}h15v${n(h)}z" fill="#cfe0dc"/>`;
		}
		return svg(1600, 520,
			ridge(3, 1600, 175, 120, 520, '#a3c8d6') + ridge(8, 1600, 200, 85, 520, '#9cc3b8') + far +
			ridge(21, 1600, 222, 50, 520, '#86b57e'));
	}

	// Patchwork fields on a ground plane, projected so rows converge on the horizon.
	function fields() {
		const r = rngFrom(77), W = 1600, H = 1000, K = 900;
		const X = (wx, z) => 800 + (wx * 800) / z, Y = z => K / z;
		const crops = [['#84b45f', '#91bf6b'], ['#d5c86a', '#dfd37a'], ['#a5c266', '#b2cd72'], ['#72a65d', '#7eb168'], ['#bccf80', '#c8d98e'], ['#c9bd78', '#d3c886']];
		let out = rect(0, 0, W, H, '#7fb060') + rect(0, 0, W, 16, '#a9cf9c');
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
			const s = Math.min(16, 26 / z + 1.2), p = palette(0.6 + haze * 0.4);
			for (let x = r() * 60; x < W; x += between(r, 30, 160)) out += foliage(r, x, Y(z2) + s * 0.4, s * between(r, 2, 9), s, p);
		}
		// A river winding down from the hills.
		const left = [], right = [];
		for (let z = 60; z > 0.85; z *= 0.93) {
			const c = 8 + 5.5 * Math.sin(Math.log(z) * 2.6) * Math.pow(z / 20, 0.7) - 6 * Math.exp(-z / 6), hw = 0.32 + z * 0.004;
			left.push(`${n(X(c - hw, z))} ${n(Y(z))}`);
			right.unshift(`${n(X(c + hw, z))} ${n(Y(z))}`);
		}
		out += path(`M${left.concat(right).join('L')}Z`, '#7cc3d6', 'stroke="#eef5e6" stroke-width="2"');
		// Turbine masts; the blades are separate elements so only they repaint.
		for (const t of TURBINES) out += path(`M${t.x - t.s * 0.03} ${t.y + t.s}L${t.x - t.s * 0.012} ${t.y}h${t.s * 0.024}L${t.x + t.s * 0.03} ${t.y + t.s}z`, '#fff2d0');
		return svg(W, H + HEADROOM, `<g transform="translate(0 ${HEADROOM})">${out}</g>`);
	}

	const HEADROOM = 100;
	const TURBINES = [
		{ x: 690, y: -62, s: 100 }, { x: 800, y: -38, s: 76 }, { x: 905, y: -84, s: 130 },
		{ x: 1400, y: -50, s: 92 }, { x: 1500, y: -92, s: 146 },
	];
	function blades() {
		return svg(100, 100, [0, 120, 240].map(a => path('M-1.500 0Q-6 -20 -.5 -48h1Q3.500 -20 1.500 0z', '#fdf4dc', `transform="translate(50 50) rotate(${a})"`)).join('') + '<circle cx="50" cy="50" r="4" fill="#b8a88c"/>');
	}

	// Golden-hour sky with a banded 70s sun. Drawn at the size of the screen.
	function sky(w, h) {
		const stops = [[0, '#62b1d6'], [0.35, '#97cfe2'], [0.6, '#c8e6e8'], [0.8, '#e6f1e6'], [1, '#f3f1dc']];
		const R = Math.max(38, Math.min(75, w * 0.045)), cx = w * 0.87, cy = w < 820 ? R * 1.6 : Math.max(h * 0.16, R * 2);
		const ring = (k, c) => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R * k)}" fill="${c}"/>`;
		return svg(w, h, `<defs>${gradient('sky', stops)}</defs>` + rect(0, 0, w, h, 'url(#sky)') +
			ring(1.75, '#e9efcf') + ring(1.5, '#f6e6a4') + ring(1.25, '#f5cc63') + ring(1, '#fffbe6'));
	}

	function clouds() {
		const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}">` +
			path('M0 60Q-6 36 26 36Q34 4 74 14Q100 -22 146 4Q186 -8 196 28Q240 24 246 60Z', '#ffffff') +
			path('M0 60Q-3 46 22 48Q90 34 128 50Q190 38 246 60Z', '#d3e3e8') + '</g>';
		return svg(1600, 900, cloud(1220, 90, 1.15, 0.95) + cloud(640, 40, 0.6, 0.8) + cloud(1010, 640, 0.9, 0.85) +
			cloud(1360, 560, 0.7, 0.8) + cloud(330, 400, 0.65, 0.7) + cloud(150, 210, 0.9, 0.8));
	}

	// ---------- the tower ----------
	// A precast-concrete megastructure in the spirit of 1970s "city of the future" housing:
	// bolted panels, plug-in capsules, exposed services, and decades of people living in it.
	// Seen corner-on: a wide shaded front and a narrower sunlit side. One module is 420 tall
	// and 620 wide: four storeys of homes above a double-height garden. A storey (3.6 m) is 66.
	const T = { w: 620, h: 420, left: 40, corner: 412, right: 540, storey: 66 };
	const P = BASE;
	const FRONT = T.corner - T.left, SIDE = T.right - T.corner, BAYS = 6, BAY = FRONT / BAYS;
	const INK = '#2a2426';

	const gradient = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') =>
		`<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
	const ACROSS = 'x1="0" y1="0" x2="1" y2="0"';
	const defs = id => '<defs>' +
		gradient('f' + id, [[0, '#7f9c9b'], [0.45, '#4d6f73'], [1, '#2f4a50']]) +          // shaded glass
		gradient('s' + id, [[0, '#d3e8ec'], [0.5, '#8fb7c2'], [1, '#557c8a']]) +            // glass catching the sun
		gradient('r' + id, [[0, '#2b2526'], [1, '#665e59']]) +                              // recesses
		gradient('c' + id, [[0, '#a29e95'], [0.4, '#c8c3b8'], [1, '#d9d4c9']], ACROSS) +    // round concrete
		gradient('d' + id, [[0, '#8f4524'], [0.45, '#d9743a'], [0.7, '#ee9a5c'], [1, '#b9592a']], ACROSS) + // painted duct
		gradient('m' + id, [[0, '#6f6d6a'], [0.5, '#c7c4bd'], [1, '#898683']], ACROSS) +    // metal pipe
		gradient('o' + id, [[0, INK, 0.34], [0.16, INK, 0.05], [0.8, INK, 0], [1, INK, 0.14]]) + // storey shading
		gradient('a' + id, [[0, INK, 0.3], [0.5, INK, 0.1], [1, INK, 0]], ACROSS) +           // front falls away to the left
		'</defs>';

	const figure = (r, x, y) => person(x, y, 31, pick(r, ['#b5533f', '#d9a441', '#4d6285', '#e1dfd7', '#5f7d6a']), pick(r, ['#8d5a3b', '#d9a27a', '#5f3b28']));
	const stain = (r, x, y, len, w = 3) => path(`M${n(x)} ${n(y)}h${w}l${n(-w * 0.3)} ${n(len)}h${n(-w * 0.4)}z`, '#4b4036', `opacity="${n(between(r, 1, 2.6)) / 10}"`);
	const line = (d, c, w, extra = '') => path(d, 'none', `stroke="${c}" stroke-width="${w}" ${extra}`);

	// Precast panel with joints, bolts and slightly mismatched colour.
	function panel(r, x, y, w, h, tones = ['#c4bfb3', '#cbc5ba', '#bcb7aa', '#c1bbaf', '#cfcabf']) {
		return rect(x, y, w, h, pick(r, tones)) + line(`M${n(x)} ${n(y)}v${h}`, '#68635d', 1.2, 'opacity=".7"') + line(`M${n(x + 1.200)} ${n(y)}v${h}`, '#e9e6dd', 0.7, 'opacity=".7"') +
			path([[4, 11], [w - 4, 11], [4, h - 4], [w - 4, h - 4]].map(([a, b]) => disc(x + a, y + b, 0.9)).join(''), '#756f68');
	}

	// A window with something going on behind it.
	function opening(id, r, x, y, w, h, { sun = false, round = 5 } = {}) {
		const rx = `rx="${round}"`, k = r();
		let inside = '';
		if (k < 0.24) { // curtains
			const c = pick(r, ['#d9d2c2', '#d98a55', '#b9c2ab', '#d8b45a', '#c2bbb2']), cw = w * between(r, 0.2, 0.42);
			inside = rect(x, y, cw, h, c, `opacity=".85" ${rx}`) + rect(x + w - cw * 0.7, y, cw * 0.7, h, c, `opacity=".85" ${rx}`) +
				line(`M${n(x + cw * 0.35)} ${n(y + 1)}v${n(h - 2)}M${n(x + cw * 0.7)} ${n(y + 1)}v${n(h - 2)}M${n(x + w - cw * 0.35)} ${n(y + 1)}v${n(h - 2)}`, INK, 0.7, 'opacity=".3"');
		} else if (k < 0.46) { // slatted blind, not always straight
			const bh = h * between(r, 0.3, 0.95), tilt = r() < 0.25 ? 2.5 : 0;
			let slats = '';
			for (let b = 2; b < bh; b += 2.6) slats += `M${n(x + 0.5)} ${n(y + b)}l${n(w - 1)} ${tilt * (b / bh)}`;
			inside = line(slats, '#e1ddd1', 1.5, 'opacity=".75"');
		} else if (k < 0.62) inside = foliage(r, x + 3, y + h - 1, w * 0.6, h * 0.24, { ...P, leafLight: P.leaf }); // windowsill plants
		else if (k < 0.74) inside = line(`M${n(x + w * 0.5)} ${n(y)}v${n(h * 0.25)}`, '#f0ece4', 0.7) + path(`M${n(x + w * 0.5 - 5)} ${n(y + h * 0.4)}q5 -9 10 0z`, '#de7430'); // pendant lamp
		else if (k < 0.84) inside = rect(x + 2, y + h * 0.45, w * 0.45, 1.2, '#b98a5c') + path([0, 1, 2, 3, 4].map(i => `M${n(x + 3 + i * 2.6)} ${n(y + h * 0.45)}v${n(-between(r, 4, 7))}h2v7z`).join(''), pick(r, ['#c9683f', '#d8b45a', '#8fa595'])); // shelf
		return rect(x - 2.5, y - 2.5, w + 5, h + 5, sun ? '#736860' : '#57524e', `rx="${round + 2}"`) +
			rect(x, y, w, h, `url(#${sun ? 's' : 'f'}${id})`, rx) + rect(x, y, w, h, '#f7c766', `class="glow" ${rx}`) + inside +
			path(`M${n(x + w * 0.62)} ${n(y)}h${n(w * 0.2)}L${n(x + w * 0.42)} ${n(y + h)}h${n(-w * 0.2)}z`, '#fff', 'opacity=".13"') +
			rect(x, y, w, 3, INK, `opacity=".4" ${rx}`) + (w > 26 ? rect(x + w / 2 - 0.8, y, 1.6, h, '#57524e') : '') +
			rect(x - 4, y + h + 2.5, w + 8, 2.6, '#e2ddd3') + rect(x - 4, y + h + 5, w + 8, 1.8, INK, 'opacity=".28"');
	}

	const aircon = (r, x, y) => stain(r, x + 4, y + 11, between(r, 8, 16)) + rect(x + 1, y + 1.5, 19, 11, INK, 'opacity=".25" rx="1.5"') + rect(x, y, 19, 11, '#d7d4cb', 'rx="1.5"') +
		`<circle cx="${n(x + 6.5)}" cy="${n(y + 5.5)}" r="4" fill="#6c6864"/><circle cx="${n(x + 6.5)}" cy="${n(y + 5.5)}" r="1.2" fill="#d7d4cb"/>` + line(`M${n(x + 12.5)} ${n(y + 3)}h5M${n(x + 12.5)} ${n(y + 5.5)}h5M${n(x + 12.5)} ${n(y + 8)}h5`, '#87837e', 0.9);

	function awning(r, x, y, w) {
		const c = pick(r, ['#de7430', '#f0b23e', '#a63f27', '#5f8a80']), n6 = 6, sw = w / n6;
		let out = path(`M${n(x)} ${n(y)}h${n(w)}l3 13h${n(-w - 6)}z`, '#e8e4da');
		for (let i = 0; i < n6; i += 2) out += path(`M${n(x + i * sw)} ${n(y)}h${n(sw)}l${n(((i + 1) / n6 - 0.5) * 6)} 13h${n(-sw - 1)}z`, c);
		return out + rect(x - 3, y + 13, w + 6, 2.4, c) + rect(x, y + 15.4, w, 6, INK, 'opacity=".22"');
	}

	function laundry(r, x, y, w) {
		let out = line(`M${n(x)} ${n(y)}q${n(w / 2)} 4 ${n(w)} 0`, '#e9e6dd', 0.7);
		for (let i = 0; i < 4; i++) out += rect(x + 4 + i * (w - 8) / 4, y + 2, between(r, 5, 9), between(r, 8, 14), pick(r, ['#ece8e1', '#d9743a', '#6f8f95', '#d8b45a', '#b9533b', '#e1dfd7']), 'rx=".8"');
		return out;
	}

	const HOMES = {
		window(id, r, x, y) {
			const canopy = r() < 0.3;
			let out = panel(r, x, y, BAY, 66) + stain(r, x + 9, y + 50, 14) + stain(r, x + 50, y + 50, 12, 2) + opening(id, r, x + 10, y + 16, 42, 28);
			if (canopy) out += awning(r, x + 7, y + 11, 48);
			if (r() < 0.32) out += aircon(r, x + between(r, 8, 32), y + 51);
			else if (r() < 0.45) out += rect(x + 9, y + 47, 44, 6, '#8f5a38') + foliage(r, x + 10, y + 47, 42, 7, P);
			return out;
		},
		pair(id, r, x, y) {
			return panel(r, x, y, BAY, 66, ['#b58a76', '#ad8270', '#bb937f']) + stain(r, x + 30, y + 14, 34, 2.5) +
				opening(id, r, x + 9, y + 16, 17, 34, { round: 3 }) + opening(id, r, x + 36, y + 16, 17, 34, { round: 3 }) + (r() < 0.25 ? aircon(r, x + 21, y + 54) : '');
		},
		balcony(id, r, x, y) {
			let out = rect(x, y, BAY, 66, `url(#r${id})`) + rect(x + 7, y + 14, 18, 52, '#4d6f73') + rect(x + 7, y + 14, 18, 52, '#f7c766', 'class="glow"') + rect(x + 28, y + 14, 27, 30, `url(#f${id})`) + rect(x + 28, y + 14, 27, 30, '#f7c766', 'class="glow"') +
				line(`M${n(x + 7)} ${y + 14}h18v52h-18zM${n(x + 28)} ${y + 14}h27v30h-27zM${n(x + 41)} ${y + 14}v30`, '#9a8f82', 1.6) + rect(x, y, 6, 66, '#9d988f');
			const k = r();
			if (k < 0.34) out += laundry(r, x + 6, y + 19, 52);
			else if (k < 0.6) out += figure(r, x + between(r, 20, 46), y + 64);
			else out += tree(r, x + between(r, 16, 46), y + 64, between(r, 38, 48), P);
			if (r() < 0.55) { // solid upstand, painted
				const c = pick(r, ['#cbc5ba', '#d9743a', '#c4bfb3', '#d8a94e', '#7f9a8f']);
				out += rect(x - 1, y + 44, BAY + 2, 22, c) + rect(x - 1, y + 44, BAY + 2, 2.4, '#ebe7df') + line(`M${n(x + 20)} ${y + 47}v19M${n(x + 41)} ${y + 47}v19`, INK, 0.7, 'opacity=".3"') + stain(r, x + 12, y + 47, 16) + stain(r, x + 48, y + 47, 18, 2);
			} else {
				let bars = '';
				for (let b = x + 2; b < x + BAY; b += 4) bars += `M${n(b)} ${y + 45}v21`;
				out += line(bars, '#4a4340', 1) + rect(x - 1, y + 43.5, BAY + 2, 2.4, '#57524e');
			}
			return out + foliage(r, x + between(r, 2, 14), y + 46, between(r, 18, 42), 9, P) + (r() < 0.35 ? path(clumps(r, 9, 1.3, () => [x + 6 + r() * 46, y + 40 + r() * 6]), P.bloom) : '');
		},
		capsule(id, r, x, y) { // plug-in room, bolted on proud of the wall
			const c = pick(r, ['#e2ded4', '#dcd7cc', '#d6d0c4', '#dd8a50']), unit = 100 + Math.floor(r() * 800);
			let vents = '';
			for (let i = 0; i < 4; i++) vents += `M${n(x + 46)} ${y + 46 + i * 2.6}h8`;
			return panel(r, x, y, BAY, 66, ['#8a867e', '#928d85']) + rect(x + 1, y + 9, BAY - 3, 57, INK, 'opacity=".38" rx="8"') +
				rect(x + 2, y + 6, BAY - 4, 55, c, 'rx="7"') + rect(x + 2, y + 6, 9, 55, INK, 'opacity=".14" rx="5"') + rect(x + 4, y + 7, BAY - 9, 2, '#fbfaf6', 'opacity=".8" rx="1"') + rect(x + 4, y + 57, BAY - 8, 3.6, INK, 'opacity=".2" rx="2"') +
				opening(id, r, x + 14, y + 15, 32, 25, { round: 8 }) + line(vents, INK, 1.1, 'opacity=".55"') +
				`<text x="${n(x + 9)}" y="${y + 55}" font-family="monospace" font-weight="700" font-size="7" fill="${INK}" opacity=".7">${unit}</text>` + stain(r, x + 40, y + 46, 12, 2);
		},
		plant(id, r, x, y) { // services bay: louvres, fan and ducting
			let l = '';
			for (let b = y + 14; b < y + 40; b += 3.2) l += `M${n(x + 8)} ${n(b)}h30`;
			return panel(r, x, y, BAY, 66, ['#97928a', '#9d988e']) + rect(x + 6, y + 11, 34, 30, '#3a3230') + line(l, '#ada89f', 1.7) +
				`<circle cx="${n(x + 21)}" cy="${y + 53}" r="8.500" fill="#3a3230" stroke="#ada89f" stroke-width="1.600"/>` + line(`M${n(x + 21)} ${y + 45}v16M${n(x + 13)} ${y + 53}h16`, '#ada89f', 1.2) +
				path(`M${n(x + 47)} ${y}h9v66h-9z`, `url(#m${id})`) + line(`M${n(x + 46)} ${y + 12}h11M${n(x + 46)} ${y + 50}h11`, '#57524e', 2) + stain(r, x + 12, y + 41, 20);
		},
	};
	// Homes stack in columns, as they would for real, with the odd conversion.
	const STACKS = ['window', 'balcony', 'pair', 'capsule', 'balcony', 'window'];

	const slab = (r, y, t = 7) => {
		let out = rect(T.left, y + t, T.right - T.left, 4, INK, 'opacity=".34"') + rect(T.left - 3, y, FRONT + 3, t, '#b7b1a5') + rect(T.corner, y, SIDE + 3, t, '#e6e1d6') +
			rect(T.left - 3, y, T.right - T.left + 6, 1.2, '#f5f3ec', 'opacity=".75"');
		for (let x = T.left + 10; x < T.right; x += between(r, 30, 90)) out += stain(r, x, y + 1, t + between(r, 2, 12), between(r, 2, 5));
		return out;
	};
	// The project floors get a band of 70s stripes.
	const stripes = (y, t) => STRIPES.map((c, i) => rect(T.left - 3, y + (i * t) / 3, FRONT + 3, t / 3 + 0.3, mix(c, INK, 0.12)) + rect(T.corner, y + (i * t) / 3, SIDE + 3, t / 3 + 0.3, c)).join('');

	function railing(x, y, w) { // y is floor level
		let bars = '';
		for (let b = x + 2; b < x + w; b += 5) bars += `M${n(b)} ${n(y - 19)}v19`;
		return line(bars, '#57524e', 0.9) + rect(x, y - 21, w, 2.4, '#d9743a');
	}

	function storey(id, r, y, { left = T.left } = {}) {
		const h = T.storey, first = Math.round((left - T.left) / BAY);
		let out = '';
		for (let i = first; i < BAYS; i++) {
			const k = r(), kind = k < 0.62 ? STACKS[i] : k < 0.7 ? 'plant' : pick(r, ['window', 'balcony', 'pair', 'capsule']);
			out += HOMES[kind](id, r, T.left + i * BAY, y);
		}
		out += rect(left, y, T.corner - left, h, `url(#o${id})`) + rect(left, y, T.corner - left, h, `url(#a${id})`);

		// Sunlit side: brick-coloured panels, small windows, bracketed solar panels as sunshades.
		out += rect(T.corner, y, SIDE, h, pick(r, ['#e6e0d2', '#e1dacb', '#e9e4d8'])) + line(`M${T.corner} ${y + 34}h${SIDE}M${T.corner + 43} ${y}v${h}M${T.corner + 86} ${y}v${h}`, '#8d8a80', 0.9, 'opacity=".6"');
		for (const x of [T.corner + 11, T.corner + 53]) {
			out += opening(id, r, x, y + 22, 23, 26, { sun: true, round: 4 });
			if (r() < 0.7) out += path(`M${x - 3} ${y + 17}h29l5 -7h-29z`, P.solar) + line(`M${x + 4.5} ${y + 17}l5 -7M${x + 12} ${y + 17}l5 -7M${x + 19} ${y + 17}l5 -7`, '#8ea3bd', 0.6) + rect(x - 3, y + 17, 29, 1.3, '#ebe7dd') + path(`M${x - 2} ${y + 18.500}h27l-6 9h-27z`, INK, 'opacity=".2"');
			if (r() < 0.3) out += aircon(r, x + 1, y + 54);
		}
		if (r() < 0.45) { const sx = T.corner + 88; out += line(`M${sx + 6} ${y + 38}v9h7`, '#57524e', 1.3) + `<ellipse cx="${sx + 6}" cy="${y + 36}" rx="6" ry="7.500" fill="#e8e4da" stroke="#968e82" stroke-width=".8" transform="rotate(-18 ${sx + 6} ${y + 36})"/>` + line(`M${sx + 6} ${y + 37}l-5 -2`, '#57524e', 1); }
		out += rect(T.corner, y, SIDE, h, `url(#o${id})`, 'opacity=".75"') + rect(T.corner - 4, y, 8, h, '#e1dbcf') + rect(T.corner - 4, y, 4, h, INK, 'opacity=".16"');
		return out + slab(r, y);
	}

	// Services running the full height of the building: a big painted duct and a pair of pipes.
	function risers(id, y, h) {
		let brackets = '';
		for (let b = y + 20; b < y + h; b += 66) brackets += rect(515, b, 21, 3, '#57524e') + rect(284, b + 8, 13, 2, '#57524e');
		return rect(513, y, 5, h, INK, 'opacity=".2"') + rect(517, y, 17, h, `url(#d${id})`) + rect(285.500, y, 4, h, `url(#m${id})`) + rect(291.500, y, 3, h, `url(#m${id})`) + brackets;
	}

	// Double-height planted floor, open to the air at the corner. Projects line up with these.
	function skyGarden(id, r, y, h, level) {
		const floor = y + h, back = 372;
		let out = rect(T.left, y, back - T.left, h, '#777069');
		// Back wall: common room behind big worn windows.
		for (let i = 0; i < 4; i++) out += opening(id, r, T.left + 12 + i * 82, y + 40, 66, h - 66, { round: 6 });
		out += path(`M${T.left} ${y}H${T.right}V${y + 9}L${back} ${y + 24}H${T.left}z`, '#5b5550');
		// Ceiling services and strip lights.
		out += rect(T.left, y + 9, back - T.left + 30, 9, '#c9683a') + rect(T.left, y + 9, back - T.left + 30, 2.5, '#eda06a') + rect(T.left, y + 16, back - T.left + 30, 2, INK, 'opacity=".35"') + rect(T.left, y + 22, 300, 2.5, '#ada89f');
		for (let x = 74; x < 360; x += 82) out += line(`M${x} ${y + 24}v7M${x + 26} ${y + 24}v7`, '#3a3230', 0.8) + rect(x - 3, y + 31, 32, 3, '#f7e3ad') + rect(x - 3, y + 31, 32, 3, '#f2eedf', 'class="glow"');
		out += rect(T.left, y, back - T.left, h, `url(#a${id})`);
		for (const k of [0.09, 0.3, 0.52, 0.71, 0.92]) if (r() < 0.85) out += tree(r, T.left + (T.right - T.left) * k + between(r, -12, 12), floor - 2, between(r, 76, 116), P);
		// Tables, benches, people.
		for (const x of [150, 330, 465]) if (r() < 0.75) out += rect(x, floor - 13, 24, 2.2, '#b98a5c') + line(`M${x + 12} ${floor - 12}v12M${x + 6} ${floor}h12`, '#4a4340', 1.6) + figure(r, x - 7, floor) + (r() < 0.6 ? figure(r, x + 31, floor) : '');
		for (const x of [T.left - 2, T.left + 2 * BAY - 6, T.left + 4 * BAY - 6, T.corner - 7, T.right - 13])
			out += rect(x, y, 14, h, `url(#c${id})`) + path(`M${x - 9} ${y}h32l-9 15h-14z`, '#b7b1a5') + stain(r, x + 4, y + 14, 40) + rect(x, floor - 30, 14, 5, '#f0b23e') + rect(x, floor - 25, 14, 5, '#2a2426');
		return out + foliage(r, T.left + 4, floor - 1, 170, 15, P) + foliage(r, T.left + 262, floor - 1, 226, 17, P) + railing(T.left, floor, T.right - T.left) + slab(r, y) +
			(level ? rect(T.corner + 8, y + 30, 36, 20, '#f0b23e', 'rx="2"') + `<text x="${T.corner + 26}" y="${y + 45}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="15" fill="${INK}">L${level}</text>` : '');
	}

	function towerModule(i) {
		const r = rngFrom(400 + i * 17), id = 'm' + i;
		let out = defs(id);
		for (let k = 0; k < 4; k++) out += storey(id, r, k * T.storey);
		out += risers(id, 0, 264) + skyGarden(id, r, 264, 136, (7 - i) * 6) + slab(r, 400, 20) + stripes(406, 14);
		return svg(T.w, T.h, out, 'preserveAspectRatio="none" overflow="visible"');
	}

	function towerTop() {
		const r = rngFrom(91), id = 'top', roof = 206, upper = roof - 2 * T.storey, setback = T.left + 2 * BAY;
		let out = defs(id);
		// Roof plant: lift housing, water tank, dish, aerials.
		out += rect(268, upper - 40, 92, 40, '#bcb7aa') + rect(268, upper - 40, 24, 40, INK, 'opacity=".2"') + STRIPES.map((c, i) => rect(268, upper - 34 + i * 4, 92, 4, c)).join('') + rect(265, upper - 43, 98, 4, '#e6e1d6') + rect(330, upper - 18, 11, 18, '#57524e');
		out += line(`M184 ${upper}v-16M214 ${upper}v-16M184 ${upper - 2}l30 -12M214 ${upper - 2}l-30 -12`, '#57524e', 2) + rect(178, upper - 48, 42, 32, `url(#d${id})`) + path(`M175 ${upper - 48}l24 -10l24 10z`, '#7d4528') + line(`M178 ${upper - 38}h42M178 ${upper - 26}h42`, INK, 1, 'opacity=".4"');
		out += line('M314 34V2M302 9h24M305 15h18M308 21h12M344 34V12M338 17h12', '#57524e', 1.6) + `<circle cx="314" cy="3" r="2.500" fill="#d9432b"/>`;
		out += line(`M392 ${upper}l9 -20l9 20`, '#57524e', 2.2) + path(`M382 ${upper - 44}Q386 ${upper - 12} 424 ${upper - 16}z`, '#ece8de') + path(`M382 ${upper - 44}Q390 ${upper - 22} 424 ${upper - 16}z`, '#b1aba0') + line(`M403 ${upper - 30}l10 -14`, '#57524e', 1.4);
		for (let x = 436; x < 520; x += 27) out += path(`M${x} ${upper - 2}l22 -17v3l-19 15z`, P.solar) + line(`M${x + 20} ${upper}v-14`, '#57524e', 1.4) + line(`M${x + 7} ${upper - 7}l1 3M${x + 14} ${upper - 12}l1 3`, '#8ea3bd', 0.8);
		out += foliage(r, setback + 4, upper, 60, 11, P) + foliage(r, 340, upper, 52, 10, P) + figure(r, 372, upper) + railing(setback, upper, T.right - setback);
		for (let k = 0; k < 2; k++) out += storey(id, r, upper + k * T.storey, { left: setback });
		// Roof garden on the shoulder, with a shade sail and washing.
		out += tree(r, 62, roof, 74, P) + tree(r, 140, roof, 56, P) + laundry(r, 78, roof - 32, 50) + figure(r, 98, roof) + foliage(r, 44, roof, 116, 14, P) + railing(T.left, roof, setback - T.left);
		for (let k = 0; k < 2; k++) out += storey(id, r, roof + k * T.storey);
		out += risers(id, upper + 7, roof + 2 * T.storey - upper - 7) + skyGarden(id, r, roof + 2 * T.storey, 126, 48) + slab(r, 464, 20) + stripes(470, 14);
		return svg(T.w, 484, out, 'overflow="visible"');
	}

	function towerBase() {
		const r = rngFrom(58), id = 'base', y = 5 * T.storey, floor = 452, h = floor - y;
		let out = defs(id);
		for (let k = 0; k < 5; k++) out += storey(id, r, k * T.storey);
		out += risers(id, 0, y);
		// Shops at street level.
		out += rect(T.left, y, FRONT, h, '#888178') + rect(T.corner, y, SIDE, h, '#d9d3c4');
		const shop = (x, w, name, colour, sun) => rect(x, y + 34, w, h - 34, `url(#${sun ? 's' : 'f'}${id})`) + rect(x, y + 34, w, h - 34, '#e8b96c', 'opacity=".82"') +
			rect(x + 6, floor - 26, w * 0.3, 3, '#8f5a38') + rect(x + 6, floor - 44, w * 0.3, 2, '#8f5a38') + path([0, 1, 2, 3].map(i => `M${n(x + 9 + i * w * 0.07)} ${floor - 26}v${n(-between(r, 5, 11))}h4v11z`).join(''), '#a63f27') +
			line(`M${n(x)} ${y + 34}h${n(w)}v${h - 34}h${n(-w)}zM${n(x + w * 0.42)} ${y + 34}v${h - 34}M${n(x + w * 0.74)} ${y + 34}v${h - 34}M${n(x)} ${y + 56}h${n(w)}`, '#4a4340', 2.4) +
			rect(x, y + 13, w, 19, colour, 'rx="2"') + rect(x, y + 13, w, 2, '#fff', 'opacity=".3"') + `<text x="${n(x + w / 2)}" y="${y + 27}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="13" letter-spacing="2" fill="#f5f3ec">${name}</text>`;
		out += shop(60, 96, 'BOOKS', '#4f7f78') + shop(178, 100, 'REPAIRS', '#c4602c') + shop(300, 96, 'CAFE', '#a63f27') + shop(426, 84, 'BIKES', '#c98a2e', true) + awning(r, 298, y + 34, 100);
		for (const x of [T.left - 2, T.left + 2 * BAY + 1, T.left + 4 * BAY - 1, T.corner - 6, T.right - 13]) out += rect(x, y, 14, h, `url(#c${id})`) + stain(r, x + 4, y + 4, 50) + rect(x, floor - 26, 14, 26, INK, 'opacity=".12"');
		// Pavement life.
		const bike = x => `<circle cx="${x}" cy="${floor - 6}" r="5.500" fill="none" stroke="${INK}" stroke-width="1.200"/><circle cx="${x + 16}" cy="${floor - 6}" r="5.500" fill="none" stroke="${INK}" stroke-width="1.200"/>` + line(`M${x} ${floor - 6}l5 -8h8l3 8M${x + 5} ${floor - 14}l3 8l5 -8v-3M${x + 3} ${floor - 15}h4`, '#d9743a', 1.4);
		out += bike(440) + bike(464) + bike(488);
		for (const x of [310, 350]) out += rect(x, floor - 13, 18, 2, '#b98a5c') + line(`M${x + 9} ${floor - 12}v12`, '#4a4340', 1.500) + figure(r, x - 5, floor) + figure(r, x + 24, floor);
		for (const x of [120, 168, 236]) out += figure(r, x, floor);
		out += rect(46, floor - 9, 22, 9, '#8f5a38') + foliage(r, 46, floor - 8, 22, 12, P) + rect(274, floor - 9, 22, 9, '#8f5a38') + foliage(r, 274, floor - 8, 22, 14, P);
		out += rect(T.left, y, FRONT, h, `url(#a${id})`) + slab(r, y, 10);
		return svg(T.w, 460, out + rect(0, floor, T.w, 10, '#b1aba0') + line(`M0 ${floor}h${T.w}`, '#e2ddd3', 1.2), 'overflow="visible"');
	}

	// Street level: a footpath, low planting and street trees above the solid ground of the footer.
	function street() {
		const r = rngFrom(33);
		let out = rect(0, 226, 1600, 16, '#c4ab88') + rect(0, 226, 1600, 1.500, '#fff2d0') + foliage(r, 560, 228, 1040, 16, P);
		for (const [x, h] of [[610, 170], [745, 135], [1010, 155], [1290, 180], [1420, 140], [1550, 168]]) out += tree(r, x, 232, h, P);
		for (const x of [500, 668, 690, 862, 905, 1120, 1190, 1360, 1490]) out += figure(r, x, 236);
		return svg(1600, 240, out + rect(0, 237, 1600, 5, P.leafDark), 'overflow="visible"');
	}

	return {
		hills, fields, clouds, towerModule, towerTop, towerBase, street,
		sky, blades, TURBINES, HEADROOM,
		midCity: () => svg(1600, 420, city(5, { w: 1600, base: 330, minH: 70, maxH: 190, haze: 0.7, order: ['slab', 'house', 'capsules', 'terraced', 'highrise', 'house', 'slab'] }), 'overflow="visible"'),
		nearCity: () => svg(1600, 460, city(19, { w: 1600, base: 390, minH: 110, maxH: 270, haze: 0.6, order: ['terraced', 'capsules', 'house', 'slab', 'highrise', 'house', 'slab', 'terraced', 'house'] }), 'overflow="visible"'),
	};
})();
