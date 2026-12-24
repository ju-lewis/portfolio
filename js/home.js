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

const ship = document.querySelector('.ship');
startMeadow(document.querySelector('.meadow.behind'), ship, 'back');
startMeadow(document.querySelector('.meadow.before'), ship, 'front');

// Frost the text side of the scene as the intro gives way to the projects.
const frost = document.querySelector('.frost');
let frostQueued = false;
function setFrost() {
	frostQueued = false;
	// In screen heights. Sooner on phones, where the first project scrolls up over the ship.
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
