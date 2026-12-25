/* The living part of the scene: a meadow of grass and flowers moving in the wind (WebGL 2).
 * Every blade is a bent strip. Gusts are noise travelling over the ground, so they bend the
 * blades and lighten them together, and roll away towards the mountains.
 *
 * Something can stand in the grass: pass its element, and call this once for a canvas behind it
 * (part 'back') and once for a canvas in front ('front'). The footprint is where it meets the ground,
 * as fractions of the element: middle x and y, half width, half depth. The grass is shorter and shaded beneath it.
 */
function startMeadow(canvas, standing, part = 'back', footprint = [0.52, 0.91, 0.46, 0.13]) {
	const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
	if (!gl) return; // the plain green behind the canvas stays

	canvas.style.background = 'none';

	// Shared by ground and grass, so blades grow out of a matching colour.
	const COMMON = `#version 300 es
	precision highp float;
	uniform vec2 size;      // CSS pixels
	uniform float time, unit; // seconds; blade scale in pixels
	uniform vec4 stand;       // what's standing in the grass: middle of its footprint, half its width, half its depth
	float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
	float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
		return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
	// The far edge of the meadow is a gentle rise, not a straight line.
	const float TOP = .2;
	float crest(float x) { float u = x / unit; return size.y * TOP - unit * (.12 * sin(u * .55 + 2.1) + .05 * sin(u * 1.37 + .4)); }
	// v: 0 at the far edge, 1 at the bottom of the screen. Gives a position on the ground.
	vec2 ground(float x, float v) { float d = 1. / (v + .07); return vec2((x - size.x * .5) / unit * d * .62, d * 1.9); }
	float gust(vec2 g) {
		vec2 p = g * vec2(.42, .5) + vec2(-time * .52, time * .1);
		return smoothstep(.42, .86, noise(p) * .7 + noise(p * 2.3 + 7.) * .3);
	}
	float lightAt(vec2 g) { // clumps, plus the shadows of passing clouds
		float clump = noise(g * vec2(1.1, 1.5)) * .6 + noise(g * vec2(3.1, 3.7) + 3.) * .4;
		float shadow = smoothstep(.56, .66, noise(g * vec2(.13, .2) + vec2(-time * .035, 4.)) * .8 + noise(g * vec2(.5, .8) + vec2(-time * .1, 9.)) * .2);
		return .36 + (clump - .5) * .62 - shadow * .24;
	}
	float under(vec2 p) { // 1 beneath it, 0 away from it, with a ragged edge
		vec2 q = (p - stand.xy) / stand.zw;
		return 1. - smoothstep(.8, 1., length(q) + (noise(p * vec2(.035, .12)) - .5) * .45);
	}
	const vec3 TONES[6] = vec3[6](vec3(.271, .569, .357), vec3(.365, .675, .333), vec3(.510, .769, .310), vec3(.667, .835, .322), vec3(.796, .894, .416), vec3(.918, .945, .580));
	vec3 tone(float l) { return TONES[int(clamp(l, 0., .999) * 6.)]; }
	vec3 haze(vec3 c, float v) { return mix(c, vec3(.76, .87, .50), .5 * exp(-v * 11.)); }`;

	const groundProgram = build(COMMON + `
	in vec2 corner; void main() { gl_Position = vec4(corner, 0, 1); }`, COMMON + `
	uniform float ratio; out vec4 colour;
	void main() {
		vec2 p = vec2(gl_FragCoord.x, 0) / ratio; p.y = size.y - gl_FragCoord.y / ratio;
		float top = crest(p.x), v = (p.y - top) / (size.y - top);
		if (v < 0.) discard;
		vec2 g = ground(p.x, v);
		float brush = noise(vec2(p.x / (3. + 26. * v), p.y / (1.2 + 5. * v))) - .5;
		colour = vec4(haze(tone(lightAt(g) + gust(g) * .2 + brush * .16 - .06 * v - under(p) * .4), v), 1);
	}`);

	const grassProgram = build(COMMON + `
	uniform float front; // 1: only blades in front of the standing thing, 0: only those behind
	in vec2 shape;   // x: across, y: along the blade; y > 1 marks the flower head
	in vec4 seed;    // x (0..1), v, random, kind (0 grass, 1 white, 2 yellow, 3 orange)
	out vec3 tint; out vec2 petal; flat out float kind, spin;
	void main() {
		float x = seed.x * (size.x + unit) - unit * .5, v = seed.y, rnd = seed.z, r2 = fract(rnd * 57.31), r3 = fract(rnd * 911.7);
		float top = crest(x), y = top + v * (size.y - top);
		float feet = stand.y + stand.w * .55;
		if ((y > feet ? 1. : 0.) != front) { gl_Position = vec4(2, 2, 2, 1); return; }
		vec2 g = ground(x, v);
		float shade = under(vec2(x, y));
		float wind = gust(g), near = v + .06;
		bool flower = seed.w > .5;
		float tall = unit * near * (flower ? .62 + .3 * r2 : .34 + .5 * r2 * r2 + .2 * noise(g * 1.7)) * (1. - .55 * shade);
		// In front of the standing thing, grass only reaches up to its feet and tall flowers are left out.
		if (front > .5) {
			float close = 1. - smoothstep(1., 1.16, abs(x - stand.x) / stand.z), most = y - feet + stand.w * (.45 + .5 * r3);
			if (flower && close > .3 && tall > most) { gl_Position = vec4(2, 2, 2, 1); return; }
			tall = mix(tall, min(tall, most), close);
		}
		float wide = max(.9, unit * near * (flower ? .012 : .028 + .026 * r3));
		// Resting lean + the gust pushing it over + a quick flutter.
		float bend = (r3 - .5) * .7 + .12 + wind * .85 + sin(time * (1.7 + r2 * 1.6) + rnd * 40. + g.x * 2.) * (.05 + .1 * wind);
		bool head = shape.y > 1.5;
		float t = head ? 1. : shape.y;
		vec2 at = vec2(x + bend * tall * t * t, y - tall * (t - .28 * bend * bend * t * t));
		petal = vec2(0); kind = -1.; spin = rnd * 6.28;
		float l = lightAt(g) + wind * .2 + (r2 - .5) * .22 - .06 * v - shade * .34;
		tint = haze(tone(l + (t > .55 ? .15 : t > .2 ? .02 : -.05)), v);
		if (head) {
			float s = flower ? max(1.5, unit * near * (.048 + .03 * r3)) : 0.;
			petal = vec2(shape.x, shape.y - 3.); kind = seed.w;
			at += petal * s * vec2(1., .62) + vec2(bend * petal.y * s * -.3, 0);
			tint = seed.w < 1.5 ? vec3(1., .985, .93) : seed.w < 2.5 ? vec3(1., .84, .25) : vec3(.98, .62, .2);
		} else at.x += shape.x * wide * (1. - t * t) * .5;
		gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0, 1);
	}`, `#version 300 es
	precision highp float;
	in vec3 tint; in vec2 petal; flat in float kind, spin; out vec4 colour;
	void main() {
		vec3 c = tint;
		if (kind > .5) {
			float d = length(petal), a = atan(petal.y, petal.x) + spin, edge = .8 + .2 * cos(a * (kind < 1.5 ? 9. : 8.));
			if (d > edge) discard;
			if (d < .27) c = kind < 1.5 ? vec3(.98, .75, .2) : vec3(.72, .38, .13);
			else if (petal.y > .15 + .1 * cos(a * 3.)) c *= vec3(.9, .84, .82);
		}
		colour = vec4(c, 1);
	}`);

	function build(vertex, fragment) {
		const program = gl.createProgram();
		for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
			const shader = gl.createShader(type);
			gl.shaderSource(shader, source); gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		const at = {};
		for (const name of ['size', 'time', 'unit', 'ratio', 'stand', 'front']) at[name] = gl.getUniformLocation(program, name);
		return { program, at };
	}
	function attribute(program, name, data, width, each) {
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
		const where = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(where);
		gl.vertexAttribPointer(where, width, gl.FLOAT, false, 0, 0);
		gl.vertexAttribDivisor(where, each);
	}

	const groundShape = gl.createVertexArray();
	gl.bindVertexArray(groundShape);
	attribute(groundProgram.program, 'corner', new Float32Array([-1, -1, 3, -1, -1, 3]), 2, 0);

	// One blade: a strip of four segments, then a square for the flower head.
	const shape = [];
	for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4; shape.push(-1, a, 1, a, -1, b, 1, a, 1, b, -1, b); }
	shape.push(-1, 2, 1, 2, -1, 4, 1, 2, 1, 4, -1, 4);
	const bladeOnly = 24;

	let grass, width, height, ratio, quality = 1, blades = [], stand = [0, 1e6, 1, 1];
	function plant() {
		// More blades where they are small and far away, some rooted below the screen (v > 1); back to front so nearer ones overlap.
		const unit = bladeUnit(), count = Math.round(Math.min(34000, 10500 + width * 12) * (quality < 0.6 ? 0.6 : 1)), a = 0.045, rnd = mulberry(7), list = [];
		for (let i = 0; i < count; i++) {
			const p = rnd(), lo = a ** -0.5, hi = (1.4 + a) ** -0.5, v = (lo + (hi - lo) * p) ** -2 - a, x = rnd();
			// Flowers gather in drifts.
			const d = 1 / (v + 0.07), gx = ((x - 0.5) * width) / unit * d * 0.62, gy = d * 1.9;
			const drift = Math.sin(gx * 1.3 + Math.sin(gy * 0.9) * 1.7) * Math.sin(gy * 0.75 + gx * 0.35 + 1), roll = rnd();
			const kind = drift > 0.3 && roll < 0.15 ? 2 + (rnd() < 0.3) : drift < -0.35 && roll < 0.1 ? 1 : roll < 0.004 ? 1 : 0;
			list.push([x, v, rnd(), kind]);
		}
		list.sort((p, q) => p[1] - q[1]);
		if (grass) gl.deleteVertexArray(grass);
		grass = gl.createVertexArray();
		gl.bindVertexArray(grass);
		attribute(grassProgram.program, 'shape', new Float32Array(shape), 2, 0);
		attribute(grassProgram.program, 'seed', new Float32Array(list.flat()), 4, 1);
		blades = list;
	}
	const bladeUnit = () => Math.max(170, Math.min(width * 0.16, height * 0.62));
	function mulberry(seed) {
		return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
	}

	function resize() {
		width = canvas.clientWidth; height = canvas.clientHeight;
		ratio = Math.min(devicePixelRatio || 1, 2, 3200 / width) * quality;
		canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
		if (standing) {
			const box = standing.getBoundingClientRect(), own = canvas.getBoundingClientRect();
			const [x, y, w, d] = footprint;
			stand = [box.left - own.left + box.width * x, box.top - own.top + box.height * y, box.width * w, box.height * d];
		}
		plant();
	}
	function draw(seconds) {
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
		for (const { program, at } of [groundProgram, grassProgram]) {
			gl.useProgram(program);
			gl.uniform2f(at.size, width, height); gl.uniform1f(at.time, seconds); gl.uniform1f(at.unit, bladeUnit()); gl.uniform1f(at.ratio, ratio); gl.uniform4fv(at.stand, stand); gl.uniform1f(at.front, +(part === 'front'));
			if (program === groundProgram.program) { if (part === 'front') continue; gl.bindVertexArray(groundShape); gl.drawArrays(gl.TRIANGLES, 0, 3); }
			else { gl.bindVertexArray(grass); gl.drawArraysInstanced(gl.TRIANGLES, 0, bladeOnly + 6, blades.length); }
		}
	}

	// Runs every frame; slower machines get fewer pixels, then fewer blades.
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	let frame = 0, last = 0, slow = 0, seen = 0;
	function tick(now) {
		frame = requestAnimationFrame(tick);
		const gap = now - last; last = now;
		if (gap < 200 && ++seen > 30) slow = slow * 0.97 + gap * 0.03;
		if (seen > 120 && slow > 24 && quality > 0.5) { quality -= 0.25; seen = slow = 0; resize(); }
		draw(now / 1000 + 40);
	}
	function start() {
		cancelAnimationFrame(frame);
		if (still.matches) draw(40); else frame = requestAnimationFrame(tick);
	}
	resize(); start();
	still.addEventListener('change', start);
	new ResizeObserver(() => { if (canvas.clientWidth !== width || canvas.clientHeight !== height) { resize(); draw(performance.now() / 1000 + 40); } }).observe(canvas);
	canvas.addEventListener('webglcontextlost', () => cancelAnimationFrame(frame));
}
