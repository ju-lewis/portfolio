/* Builds the project list, draws the scene and moves the backdrop on scroll. */

// One tower module per project, so every panel sits on a terrace whatever the screen size.
document.getElementById('floors').innerHTML = Object.entries(PROJECTS).map(([id, p], i) => `
	<li class="floor" style="z-index:${100 - i}">
		<div class="tower" aria-hidden="true">${Scene.towerModule(i)}</div>
		<div class="bay">
			<a class="panel" id="${id}" href="${p.url}" target="_blank" rel="noopener">
				<div class="panel-head">
					<h3>${p.title}</h3>
					<span class="date">${p.date}</span>
				</div>
				<p class="summary">${p.summary}</p>
				<span class="more">View project
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M12.500 5.500 19 12l-6.500 6.500"/></svg>
				</span>
			</a>
			<div class="ledge" aria-hidden="true">${Scene.ledge(i)}</div>
		</div>
	</li>`).join('');

for (const el of document.querySelectorAll('[data-art]')) el.innerHTML = Scene[el.dataset.art]();

// Parallax. Each layer moves linearly between its two positions over the length of the page.
const layers = [...document.querySelectorAll('.layer')].map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let queued = false;

function moveLayers() {
	queued = false;
	const max = document.documentElement.scrollHeight - innerHeight;
	// With reduced motion the backdrop holds still, part way down.
	const t = reduceMotion.matches ? 0.6 : Math.min(1, Math.max(0, scrollY / max));
	const vh = document.querySelector('.backdrop').clientHeight / 100;
	for (const { el, from, to } of layers)
		el.style.transform = `translate3d(-50%, ${((from + (to - from) * t) * vh).toFixed(1)}px, 0)`;
}
function queueMove() {
	if (!queued) { queued = true; requestAnimationFrame(moveLayers); }
}
addEventListener('scroll', queueMove, { passive: true });
addEventListener('resize', queueMove);
reduceMotion.addEventListener('change', queueMove);
moveLayers();
