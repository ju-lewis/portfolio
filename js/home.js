/* Builds the project list and starts the scene. */
document.getElementById('projects-list').innerHTML = Object.entries(PROJECTS).map(([id, p]) => `
	<li>
		<a class="entry" id="${id}" href="${p.url}" target="_blank" rel="noopener">
			<div class="entry-head">
				<span class="icon">${p.logo ? `<img src="${p.logo}" alt="">` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p.icon}"/></svg>`}</span>
				<div class="entry-title">
					<h3>${p.title}</h3>
					<span class="date">${p.date}</span>
				</div>
			</div>
			<p class="summary">${p.summary}</p>
			<span class="button">View project<svg class="arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg></span>
		</a>
	</li>`).join('');

// What's standing in the meadow, and where it meets the ground: middle x and y, half width, half depth,
// as fractions of its image. Swap the class in index.html to change which one is shown.
const FOOTPRINTS = { ship: [0.52, 0.91, 0.46, 0.13], workshop: [0.5, 0.84, 0.5, 0.18] };
const standing = document.querySelector('.ship, .workshop'), footprint = FOOTPRINTS[standing.className];
startMeadow(document.querySelector('.meadow.behind'), standing, 'back', footprint);
startMeadow(document.querySelector('.meadow.before'), standing, 'front', footprint);

// Frost the text side of the scene as the intro gives way to the projects.
const frost = document.querySelector('.frost');
let frostQueued = false;
function setFrost() {
	frostQueued = false;
	// In screen heights. Sooner on phones, where the first project scrolls up over the workshop.
	const [from, to] = innerWidth <= 820 ? [0.02, 0.3] : [0.08, 0.75];
	const t = Math.min(1, Math.max(0, (scrollY / innerHeight - from) / (to - from)));
	const amount = t * t * (3 - 2 * t);
	frost.style.setProperty('--frost', amount.toFixed(3));
	frost.style.visibility = amount ? 'visible' : 'hidden'; // costs nothing while clear
}
function queueFrost() {
	if (!frostQueued) { frostQueued = true; requestAnimationFrame(setFrost); }
}
addEventListener('scroll', queueFrost, { passive: true });
addEventListener('resize', queueFrost);
setFrost();
