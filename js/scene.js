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
		wall: '#e6e8e3', wallWarm: '#d8cdb9', shade: '#8fa3a6', trim: '#f7f6ef',
		glass: '#5d8794', glassLit: '#b5d0d4', steel: '#46565a',
		leafDark: '#234a35', leaf: '#3f7443', leafLight: '#86a552',
		solar: '#22314f', wood: '#a8754a', trunk: '#66503f',
	};
	const HAZE = '#cfe9d6';
	// The further away a layer is, the more its colours fade into the haze.
	const palette = haze => Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, mix(v, HAZE, haze)]));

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

	// Body with a shaded left side, ribbon windows and slab edges.
	function block(r, x, y, w, h, p, wall) {
		const side = w * 0.24;
		let glass = '', lit = '', mullions = '';
		for (let fy = y + 6; fy + 11 < y + h; fy += FLOOR) {
			glass += `M${n(x + 3)} ${n(fy)}h${n(w - 6)}v10h${n(6 - w)}z`;
			for (let wx = x + 6; wx < x + w - 10; wx += 9) {
				mullions += `M${n(wx)} ${n(fy)}v10`;
				if (r() < 0.2) lit += `M${n(wx)} ${n(fy)}h9v10h-9z`;
			}
		}
		return rect(x, y, w, h, wall) + path(glass, p.glass) + path(lit, p.glassLit) +
			path(mullions, 'none', `stroke="${wall}" stroke-width="1.300"`) +
			rect(x, y, side, h, p.shade, 'opacity=".5"') + rect(x - 1.500, y - 2, w + 3, 4, p.trim);
	}

	function solarRoof(x, y, w, p) {
		let out = '';
		for (let i = 0; i + 16 <= w; i += 19)
			out += path(`M${n(x + i)} ${n(y - 2)}l14 -7v1.500l-12 7z`, p.solar) + path(`M${n(x + i + 12)} ${n(y - 2)}v-5`, 'none', `stroke="${p.steel}" stroke-width="1"`);
		return out;
	}

	const BUILDINGS = {
		terraced(r, x, base, w, h, p) {
			let out = '', y = base, cur = w;
			const wall = pick(r, [p.wall, p.wallWarm]), steps = 3;
			for (let i = 0; i < steps; i++) {
				const sh = Math.max(FLOOR * 2, Math.round(h / steps / FLOOR) * FLOOR);
				y -= sh;
				out += block(r, x, y, cur, sh, p, wall);
				if (i < steps - 1) { out += foliage(r, x + cur * 0.76, y - 1, cur * 0.22, 7, p); cur *= 0.74; }
			}
			return out + solarRoof(x + 4, y, cur - 8, p);
		},
		slab(r, x, base, w, h, p) {
			const y = base - h;
			return block(r, x, y, w, h, p, pick(r, [p.wall, p.wallWarm])) +
				(r() < 0.65 ? solarRoof(x + 4, y, w - 8, p) : foliage(r, x + 3, y - 1, w - 6, 6, p));
		},
		planted(r, x, base, w, h, p) { // apartments with planted balconies, staggered floor to floor
			const y = base - h;
			let out = block(r, x, y, w, h, p, p.wall), i = 0;
			for (let fy = y + FLOOR; fy < base - 8; fy += FLOOR, i++) {
				const bw = w * between(r, 0.26, 0.4), bx = x + (i % 2 ? w * 0.56 : w * 0.12) + between(r, -4, 4);
				out += rect(bx, fy, bw, 3, p.trim) + foliage(r, bx + 1, fy, bw - 2, 5, p);
			}
			return out + foliage(r, x + 3, y - 1, w - 6, 7, p);
		},
		greenhouse(r, x, base, w, h, p) { // low building with a glasshouse on the roof
			const bh = FLOOR * 3, y = base - bh, bays = 5, bw = w / bays;
			let roof = `M${n(x)} ${y}v-16`, lines = '';
			for (let i = 0; i < bays; i++) {
				roof += `l${n(bw / 2)} -9l${n(bw / 2)} 9`;
				lines += `M${n(x + i * bw)} ${y}v-16M${n(x + (i + 0.5) * bw)} ${y}v-25`;
			}
			return foliage(r, x + 4, y, w - 8, 10, p) + path(`${roof}V${y}z`, p.glassLit, 'opacity=".72"') +
				path(roof + lines, 'none', `stroke="${p.trim}" stroke-width="1.500"`) + block(r, x, y, w, bh, p, p.wallWarm);
		},
		highrise(r, x, base, w, h, p) {
			const y = base - h, mid = y + h * 0.45;
			let fins = '';
			for (let fx = x + w * 0.3; fx < x + w; fx += 6) fins += `M${n(fx)} ${n(y)}V${base}`;
			return block(r, x, y, w, h, p, p.wall) + path(fins, 'none', `stroke="${p.trim}" stroke-width="1" opacity=".7"`) +
				rect(x, mid, w, 13, p.steel) + foliage(r, x + 2, mid + 13, w - 4, 8, p) +
				rect(x + w * 0.25, y - 12, w * 0.5, 11, p.shade) + solarRoof(x + w * 0.22, y - 12, w * 0.6, p);
		},
	};

	function city(seed, { w, base, minH, maxH, haze, order }) {
		const r = rngFrom(seed), p = palette(haze);
		let out = '', x = -30, i = 0;
		while (x < w) {
			const type = order[i++ % order.length];
			const bw = { greenhouse: between(r, 100, 130), highrise: between(r, 50, 64), planted: between(r, 62, 86) }[type] || between(r, 80, 130);
			const h = between(r, minH, maxH) * (type === 'highrise' ? 1.35 : 1);
			out += BUILDINGS[type](r, x, base, bw, h, p);
			x += bw + between(r, 4, 26);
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
			far += `<path d="M${n(x)} 215v${n(-h)}h15v${n(h)}z" fill="#b4dad6"/>`;
		}
		return svg(1600, 520,
			ridge(3, 1600, 175, 120, 520, '#a9d5da') + ridge(8, 1600, 200, 85, 520, '#97cbbf') + far +
			ridge(21, 1600, 222, 50, 520, '#83bf9c'));
	}

	// Patchwork fields on a ground plane, projected so rows converge on the horizon.
	function fields() {
		const r = rngFrom(77), W = 1600, H = 1000, K = 900;
		const X = (wx, z) => 800 + (wx * 800) / z, Y = z => K / z;
		const crops = [['#7fb850', '#8cc45a'], ['#a5cc55', '#b5d764'], ['#d9cf62', '#e6dc78'], ['#6fb563', '#7abf6c'], ['#c3d35c', '#d0de6d'], ['#66ad66', '#70b76f']];
		let out = rect(0, 0, W, H, '#74b562') + rect(0, 0, W, 16, '#a3cf96');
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

	// ---------- the tower ----------
	// A mass-timber and glass high-rise, seen corner-on: a wide front face and a narrower
	// sunlit side face. Units: one module is 420 tall and 620 wide, with four office/apartment
	// storeys above a double-height sky garden. A storey (3.6 m) is 66 units.
	const T = { w: 620, h: 420, left: 40, corner: 412, right: 540, storey: 66 };
	const P = BASE;
	const FRONT = T.corner - T.left, SIDE = T.right - T.corner, BAYS = 6, BAY = FRONT / BAYS;

	const gradient = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') =>
		`<linearGradient id="${id}" ${dir}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
	const defs = id => '<defs>' +
		gradient('f' + id, [[0, '#8fb0ba'], [0.5, '#6c919d'], [1, '#48697a']]) +          // front glass
		gradient('s' + id, [[0, '#d3e4e2'], [0.55, '#a9c7cb'], [1, '#7ea3ab']]) +         // side glass
		gradient('r' + id, [[0, '#2b3b42'], [1, '#52676c']]) +                            // recesses
		gradient('w' + id, [[0, '#7d5535'], [0.6, '#b27f52'], [1, '#c99a69']], 'x1="0" y1="0" x2="1" y2="0"') + // timber
		'</defs>';

	const figure = (r, x, y) => person(x, y, 31, pick(r, ['#b5533f', '#d9a441', '#4d6285', '#e4e2da', '#5f7d6a']), pick(r, ['#8d5a3b', '#d9a27a', '#5f3b28']));

	// Slab edge wrapping the corner, with its shadow on the glass below.
	const slab = (y, t = 7) =>
		rect(T.left, y + t, T.right - T.left, 5, '#1d2f36', 'opacity=".28"') +
		rect(T.left - 3, y, FRONT + 3, t, '#d5d9d5') + rect(T.corner, y, SIDE + 3, t, '#f8f5ea') +
		rect(T.left - 3, y, T.right - T.left + 6, 1.200, '#ffffff', 'opacity=".8"');

	function balustrade(x, y, w) { // y is floor level
		return rect(x, y - 20, w, 20, '#d9ecec', 'opacity=".32"') + rect(x, y - 21, w, 1.600, '#eef1ee');
	}

	function storey(id, r, y, { left = T.left, loggias = 2 } = {}) {
		const h = T.storey, floor = y + h, bays = Math.round((T.corner - left) / BAY);
		let glass = '', dim = '', bright = '', blinds = '', warm = '', mullions = '', over = '';
		const open = new Set();
		while (open.size < Math.min(loggias, bays)) open.add(Math.floor(r() * bays));

		for (let i = 0; i < bays; i++) {
			const x = left + i * BAY;
			if (open.has(i)) {
				// Recessed balcony: timber reveal, set-back glazing, planter and glass balustrade.
				over += rect(x, y, BAY, h, `url(#r${id})`) + rect(x + 13, y + 14, BAY - 13, h - 14, '#7b9ba3') +
					path(`M${n(x)} ${y}h13v14V${floor}h-13z`, P.wood) + rect(x + 13, y, BAY - 13, 14, '#8c613d') +
					rect(x + 13, y + 14, BAY - 13, h - 14, '#ffdf9e', 'class="glow"') +
					path(`M${n(x + 37)} ${y + 14}V${floor}`, 'none', `stroke="${P.steel}" stroke-width="1.600"`);
				if (r() < 0.3) over += figure(r, x + BAY * 0.62, floor);
				over += (r() < 0.4 ? tree(r, x + BAY * between(r, 0.3, 0.75), floor - 4, 50, P) : '') +
					foliage(r, x + 5, floor - 3, BAY - 12, 11, P) + balustrade(x, floor, BAY);
				continue;
			}
			for (const k of [0, 1]) {
				const px = x + (k * BAY) / 2, d = `M${n(px)} ${y}h${n(BAY / 2)}v${h}h${n(-BAY / 2)}z`, t = r();
				glass += d;
				if (t < 0.22) dim += d; else if (t < 0.42) bright += d;
				if (r() < 0.2) blinds += `M${n(px)} ${y}h${n(BAY / 2)}v${n(h * between(r, 0.3, 0.75))}h${n(-BAY / 2)}z`;
				if (r() < 0.72) warm += d;
				mullions += `M${n(px)} ${y}v${h}`;
			}
		}
		let out = path(glass, `url(#f${id})`) + path(dim, '#243c46', 'opacity=".3"') + path(bright, '#e4f1f0', 'opacity=".2"') +
			rect(left, y + 7, T.corner - left, 6, P.wood, 'opacity=".55"') + // timber ceilings, seen through the glass
			path(blinds, '#edeee6', 'opacity=".45"') + path(warm, '#ffdf9e', 'class="glow"') +
			path(`M${left} ${y + h - 21}H${T.corner}`, 'none', 'stroke="#dbe5e3" stroke-width="1" opacity=".55"') +
			path(mullions, 'none', `stroke="${P.steel}" stroke-width="1.400"`) + over;
		for (let i = 0; i <= bays; i++) // glulam columns, two bays apart, between slim fins
			out += i % 2 ? rect(left + i * BAY - 1.200, y, 2.400, h, '#e9ebe6') : rect(left + i * BAY - 3.500, y, 7, h, `url(#w${id})`);

		// Sunlit side: glazing above solar cladding.
		const pv = floor - 23;
		out += rect(T.corner, y, SIDE, h, `url(#s${id})`) + rect(T.corner, y + 7, SIDE, 5, '#d7a873', 'opacity=".6"') +
			rect(T.corner, y, SIDE, h, '#ffdf9e', 'class="glow"') + rect(T.corner, pv, SIDE, 23, '#2b3d60');
		let cells = `M${T.corner} ${n(pv + 11.500)}h${SIDE}`, posts = '';
		for (let i = 1; i < 16; i++) cells += `M${T.corner + i * 8} ${pv}v23`;
		for (let i = 1; i < 4; i++) posts += `M${T.corner + i * 32} ${y}v${h}`;
		out += path(cells, 'none', 'stroke="#7d93b8" stroke-width=".7" opacity=".55"') +
			path(`M${T.corner + 40} ${pv}h26l-14 23h-26z`, '#ffffff', 'opacity=".12"') +
			path(posts, 'none', 'stroke="#f3f1e6" stroke-width="2.200"');
		return out + rect(T.corner - 3, y, 6, h, '#f1efe5') + slab(y);
	}

	// Double-height planted floor, open to the air at the corner. Projects line up with these.
	function skyGarden(id, r, y, h) {
		const floor = y + h, back = 372;
		let out = rect(T.left, y, back - T.left, h, `url(#r${id})`) + rect(T.left, y + 24, back - T.left, h - 24, `url(#f${id})`, 'opacity=".75"') +
			rect(T.left, y + 24, back - T.left, h - 24, '#ffdf9e', 'class="glow"');
		let m = `M${T.left} ${y + 78}H${back}`;
		for (let x = T.left; x <= back; x += 41.500) m += `M${n(x)} ${y + 24}V${floor}`;
		out += path(m, 'none', `stroke="${P.steel}" stroke-width="1.600"`);
		// Slatted timber soffit.
		out += path(`M${T.left} ${y}H${T.right}V${y + 9}L${back} ${y + 24}H${T.left}z`, '#9a6a42');
		let slats = '';
		for (let x = T.left + 8; x < T.right; x += 10) slats += `M${x} ${y + 2}v${x < back ? 21 : 8}`;
		out += path(slats, 'none', 'stroke="#6f4a2d" stroke-width="1.500" opacity=".6"');
		const spots = [0.1, 0.3, 0.5, 0.7, 0.92];
		for (const k of spots) if (r() < 0.8) out += tree(r, T.left + (T.right - T.left) * k + between(r, -14, 14), floor - 2, between(r, 78, 118), P);
		for (let i = 0; i < 3; i++) out += figure(r, between(r, 90, 520), floor);
		// Glulam columns.
		for (const x of [T.left, T.left + 2 * BAY, T.left + 4 * BAY, T.corner, T.right - 9]) out += rect(x - 4, y, 11, h, `url(#w${id})`);
		return out + foliage(r, T.left + 4, floor - 2, 190, 13, P) + foliage(r, T.left + 270, floor - 2, 220, 14, P) +
			balustrade(T.left, floor, T.right - T.left) + slab(y);
	}

	function towerModule(i) {
		const r = rngFrom(400 + i * 17), id = 'm' + i;
		let out = defs(id);
		for (let k = 0; k < 4; k++) out += storey(id, r, k * T.storey, { loggias: 1 + Math.floor(r() * 3) });
		out += skyGarden(id, r, 264, 142) + slab(406, 14);
		return svg(T.w, T.h, out, 'preserveAspectRatio="none" overflow="visible"');
	}

	function towerTop() {
		const r = rngFrom(91), id = 'top', roof = 206, upper = roof - 2 * T.storey, setback = T.left + 2 * BAY;
		let out = defs(id);
		// Plant room, mast and a solar canopy over the roof.
		out += rect(262, upper - 34, 130, 34, '#b9a58a');
		let louvres = '';
		for (let x = 266; x < 392; x += 5) louvres += `M${x} ${upper - 34}v34`;
		out += path(louvres, 'none', 'stroke="#7d6a52" stroke-width="1.600"') + rect(318, 0, 2.400, upper - 34, '#dfe3e0') + rect(311, 18, 16, 1.600, '#dfe3e0');
		for (const x of [setback + 8, 250, 330, T.corner, 474, T.right - 8]) out += rect(x, upper - 46, 3, 46, '#eceee9');
		out += path(`M${setback - 14} ${upper - 46}L${T.right + 12} ${upper - 54}v5L${setback - 14} ${upper - 40}z`, P.solar) +
			path(`M${setback - 14} ${upper - 46}L${T.right + 12} ${upper - 54}`, 'none', 'stroke="#93a8cb" stroke-width="1.500"');
		out += foliage(r, setback + 6, upper, 80, 12, P) + tree(r, 446, upper, 44, P) + foliage(r, 420, upper, 112, 12, P) + figure(r, 500, upper) + balustrade(setback, upper, T.right - setback);
		// Two set-back floors, then a roof terrace on the shoulder.
		for (let k = 0; k < 2; k++) out += storey(id, r, upper + k * T.storey, { left: setback, loggias: 1 });
		out += tree(r, 66, roof, 78, P) + tree(r, 128, roof, 62, P) + figure(r, 98, roof) + foliage(r, 44, roof, 116, 14, P) + balustrade(T.left, roof, setback - T.left);
		for (let k = 0; k < 2; k++) out += storey(id, r, roof + k * T.storey, { loggias: 2 });
		out += skyGarden(id, r, roof + 2 * T.storey, 132) + slab(470, 14);
		return svg(T.w, 484, out, 'overflow="visible"');
	}

	function towerBase() {
		const r = rngFrom(58), id = 'base', y = 3 * T.storey, floor = 452;
		let out = defs(id);
		for (let k = 0; k < 3; k++) out += storey(id, r, k * T.storey, { loggias: 2 });
		// Triple-height timber lobby behind clear glass.
		out += rect(T.left, y, FRONT, floor - y, '#6d6250') + rect(T.left, y, FRONT, floor - y, `url(#f${id})`, 'opacity=".5"') +
			rect(T.corner, y, SIDE, floor - y, `url(#s${id})`) + rect(T.left, y, T.right - T.left, 22, '#9a6a42');
		out += rect(T.left, y + 118, 230, 7, '#d9d3c4') + balustrade(T.left, y + 118, 230) + figure(r, 120, y + 118) + figure(r, 190, y + 118); // mezzanine
		out += tree(r, 330, floor, 150, P) + tree(r, 478, floor, 120, P);
		for (const x of [90, 170, 245, 385, 452, 510]) out += figure(r, x, floor);
		let m = `M${T.left} ${y + 70}H${T.right}M${T.left} ${y + 190}H${T.right}`;
		for (let x = T.left; x <= T.corner; x += BAY / 2) m += `M${n(x)} ${y}V${floor}`;
		for (let x = T.corner; x <= T.right; x += 32) m += `M${x} ${y}V${floor}`;
		out += path(m, 'none', 'stroke="#dfe5e2" stroke-width="1.500" opacity=".8"') +
			path(`M110 ${y}h70L70 ${floor}H40v-90zM300 ${y}h30L220 ${floor}h-30z`, '#ffffff', 'opacity=".1"');
		for (const x of [T.left, T.left + 2 * BAY, T.left + 4 * BAY, T.corner, T.right - 11]) out += rect(x - 5, y, 14, floor - y, `url(#w${id})`);
		// Entrance canopy.
		out += rect(150, floor - 74, 330, 7, P.wood) + rect(150, floor - 76, 330, 3, '#f3f1e6');
		return svg(T.w, 460, out + slab(y, 12) + rect(0, floor, T.w, 10, '#c9cbc2'), 'overflow="visible"');
	}

	// Street level: a footpath, low planting and street trees above the solid ground of the footer.
	function street() {
		const r = rngFrom(33);
		let out = rect(0, 226, 1600, 16, '#c9cbc2') + rect(0, 226, 1600, 1.500, '#eceade') + foliage(r, 560, 228, 1040, 16, P);
		for (const [x, h] of [[610, 170], [745, 135], [1010, 155], [1290, 180], [1420, 140], [1550, 168]]) out += tree(r, x, 232, h, P);
		for (const x of [500, 668, 690, 862, 905, 1120, 1190, 1360, 1490]) out += figure(r, x, 236);
		return svg(1600, 240, out + rect(0, 237, 1600, 5, P.leafDark), 'overflow="visible"');
	}

	return {
		hills, fields, clouds, towerModule, towerTop, towerBase, street,
		midCity: () => svg(1600, 420, city(5, { w: 1600, base: 330, minH: 70, maxH: 190, haze: 0.74, order: ['slab', 'greenhouse', 'planted', 'terraced', 'highrise', 'slab', 'planted'] }), 'overflow="visible"'),
		nearCity: () => svg(1600, 460, city(19, { w: 1600, base: 390, minH: 110, maxH: 270, haze: 0.6, order: ['terraced', 'planted', 'greenhouse', 'slab', 'highrise', 'terraced', 'slab', 'planted', 'greenhouse'] }), 'overflow="visible"'),
	};
})();
