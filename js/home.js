/* Builds the project list, draws the scene and moves the backdrop on scroll. */

// One tower module per project, so every entry lines up with a floor whatever the screen size.
document.getElementById('floors').innerHTML = Object.entries(PROJECTS).map(([id, p], i) => `
	<li class="floor" style="z-index:${100 - i}">
		<div class="tower" data-module="${i}" aria-hidden="true"></div>
		<div class="bay">
			<a class="entry" id="${id}" href="${p.url}" target="_blank" rel="noopener">
				<div class="entry-head">
					<h3>${p.title}</h3>
					<span class="date">${p.date}</span>
				</div>
				<p class="summary">${p.summary}</p>
				<span class="key"><i class="play" aria-hidden="true"></i>View project</span>
			</a>
			<div class="level" aria-hidden="true"></div>
		</div>
	</li>`).join('');

// ---------- painting ----------
// Each drawing is painted once onto a canvas (cheap to scroll) with a little grain and
// weathering, so flat colours read as concrete, plaster and paint.
function noiseTile(w, h, blur, strength) {
	const small = document.createElement('canvas'), tile = document.createElement('canvas');
	small.width = Math.ceil(w / blur[0]); small.height = Math.ceil(h / blur[1]);
	tile.width = w; tile.height = h;
	const sc = small.getContext('2d'), image = sc.createImageData(small.width, small.height);
	for (let i = 0; i < image.data.length; i += 4) {
		image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.random() * 255;
		image.data[i + 3] = 255 * strength;
	}
	sc.putImageData(image, 0, 0);
	const tc = tile.getContext('2d');
	tc.drawImage(small, 0, 0, w, h);
	return tile;
}
const GRAIN = noiseTile(256, 256, [1, 1], 0.16);
const MOTTLE = noiseTile(512, 512, [22, 14], 0.2);
const STREAKS = noiseTile(512, 512, [5, 130], 0.2);

async function paint(markup, cssW, cssH, { lit = false, textures = [GRAIN] } = {}) {
	const scale = Math.min(devicePixelRatio || 1, 2, 3200 / cssW);
	const w = Math.max(1, Math.round(cssW * scale)), h = Math.max(1, Math.round(cssH * scale));
	const source = markup
		.replace(/ preserveAspectRatio="[^"]*"/, '')
		.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" preserveAspectRatio="none" `)
		.replace('>', `><style>.glow{opacity:${lit ? 0.9 : 0}}</style>`);
	const img = new Image();
	img.src = 'data:image/svg+xml,' + encodeURIComponent(source);
	await img.decode();

	const canvas = document.createElement('canvas');
	canvas.width = w; canvas.height = h;
	canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
	const ctx = canvas.getContext('2d');
	ctx.drawImage(img, 0, 0, w, h);
	// Textures only land on what's already painted.
	ctx.globalCompositeOperation = 'source-atop';
	for (const t of textures) {
		const layer = document.createElement('canvas');
		layer.width = w; layer.height = h;
		const lc = layer.getContext('2d');
		lc.drawImage(canvas, 0, 0);
		lc.globalCompositeOperation = 'soft-light';
		lc.fillStyle = lc.createPattern(t, 'repeat');
		lc.fillRect(0, 0, w, h);
		ctx.drawImage(layer, 0, 0);
	}
	return canvas;
}

// ---------- scene ----------
const backdrop = document.querySelector('.backdrop');
const layers = [...document.querySelectorAll('.layer')].map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to, x: 0, up: 0 }));
const LAYER_SIZE = { clouds: 900, hills: 520, fields: 1000 + Scene.HEADROOM, midCity: 420, nearCity: 460, street: 240 }; // drawing heights, all 1600 wide
const TOWER_SIZE = { towerTop: 484, towerBase: 460 };
let drawing = 0;

async function drawScene() {
	const run = ++drawing;
	const vw = document.documentElement.clientWidth, small = vw <= 820;
	const sceneW = Math.max(vw, small ? 1100 : 1400);
	const jobs = [];
	const put = (el, ...canvases) => jobs.push(Promise.all(canvases).then(list => { if (run === drawing) el.replaceChildren(...list); }));

	put(document.querySelector('.sky'), paint(Scene.sky(vw, backdrop.clientHeight), vw, backdrop.clientHeight));
	for (const layer of layers) {
		const art = layer.el.dataset.art;
		layer.x = Math.round((vw - sceneW) / 2);
		layer.up = art === 'fields' ? (Scene.HEADROOM * sceneW) / 1600 : 0;
		const list = [paint(Scene[art](), sceneW, (LAYER_SIZE[art] * sceneW) / 1600)];
		if (art === 'fields') list.push(...Scene.TURBINES.map((t, i) => turbine(t, i, sceneW / 1600)));
		put(layer.el, ...list);
	}
	const street = document.querySelector('.street');
	put(street, paint(Scene.street(), sceneW, (LAYER_SIZE.street * sceneW) / 1600));

	if (!small) {
		const unit = document.querySelector('.floor').offsetHeight && parseFloat(getComputedStyle(document.querySelector('.unit')).width) / 420;
		for (const [art, h] of Object.entries(TOWER_SIZE))
			put(document.querySelector(`[data-art="${art}"]`), paint(Scene[art](), unit * 620, unit * h, { textures: [GRAIN, MOTTLE, STREAKS] }));
		for (const el of document.querySelectorAll('[data-module]')) {
			const art = Scene.towerModule(+el.dataset.module), textures = [GRAIN, MOTTLE, STREAKS];
			put(el, paint(art, unit * 620, unit * 420, { textures }), paint(art, unit * 620, unit * 420, { textures, lit: true }).then(c => (c.className = 'lit', c)));
		}
	}
	moveLayers();
	await Promise.all(jobs);
}

async function turbine(t, i, scale) {
	const size = t.s * 1.3 * scale, rotor = await paint(Scene.blades(), size, size);
	rotor.className = 'blades';
	rotor.style.left = t.x * scale - size / 2 + 'px';
	rotor.style.top = (t.y + Scene.HEADROOM) * scale - size / 2 + 'px';
	rotor.style.animationDuration = 9 + i * 1.7 + 's';
	return rotor;
}

// ---------- parallax ----------
// Each layer moves linearly between its two positions over the length of the page.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let queued = false;

function moveLayers() {
	queued = false;
	const max = document.documentElement.scrollHeight - innerHeight;
	// With reduced motion the backdrop holds still, part way down.
	const t = reduceMotion.matches ? 0.6 : Math.min(1, Math.max(0, scrollY / max));
	const vh = backdrop.clientHeight / 100;
	for (const { el, from, to, x, up } of layers)
		el.style.transform = `translate3d(${x}px, ${((from + (to - from) * t) * vh - up).toFixed(1)}px, 0)`;
}
function queueMove() {
	if (!queued) { queued = true; requestAnimationFrame(moveLayers); }
}
addEventListener('scroll', queueMove, { passive: true });
reduceMotion.addEventListener('change', queueMove);

// Redraw when the width changes, or the height by more than a mobile browser bar.
let drawnW = innerWidth, drawnH = innerHeight, timer;
addEventListener('resize', () => {
	queueMove();
	if (innerWidth === drawnW && Math.abs(innerHeight - drawnH) < 160) return;
	clearTimeout(timer);
	timer = setTimeout(() => { drawnW = innerWidth; drawnH = innerHeight; drawScene(); }, 200);
});
drawScene();
