/* Builds the project list and starts the scene. */
const years = p => { // 'Aug 2025 – Dec 2025' is just 2025
	const [from, to = from] = p.date.split(' – ').map(d => d.replace(/^\w+ (?=\d)/, ''));
	return from === to ? from : `${from} – ${to}`;
};
const project = ([id, p]) => `
	<li id="${id}">
		${p.cover ? `<div class="cover"><img src="${p.cover.src}" alt="${p.cover.alt}" loading="lazy"></div>` : ''}
		<h3><a href="${p.url}" target="_blank" rel="noopener"><span>${p.title}</span></a></h3><span class="date">${years(p)}</span>
		<p>${p.summary}</p>
	</li>`;
const projects = Object.entries(PROJECTS);
document.getElementById('projects-list').innerHTML = projects.filter(([, p]) => p.cover).map(project).join('');
document.getElementById('more-list').innerHTML = projects.filter(([, p]) => !p.cover).map(project).join('');

// The email button opens out to show the address, which can then be copied.
const email = document.querySelector('.email'), address = email.querySelector('.address a'), copy = email.querySelector('.copy');
email.querySelector('.email-toggle').addEventListener('click', e => e.currentTarget.setAttribute('aria-expanded', email.classList.toggle('open')));
copy.addEventListener('click', async () => {
	try {
		await navigator.clipboard.writeText(address.textContent);
		copy.classList.add('copied'); email.querySelector('[role=status]').textContent = 'Copied';
		setTimeout(() => { copy.classList.remove('copied'); email.querySelector('[role=status]').textContent = ''; }, 1600);
	} catch { getSelection().selectAllChildren(address); } // not allowed to copy: select it instead
});

// What's standing in the meadow, and where it meets the ground: middle x and y, half width, half depth,
// as fractions of its image. Swap the class in index.html to change which one is shown.
const FOOTPRINTS = { ship: [0.52, 0.91, 0.46, 0.13], workshop: [0.5, 0.87, 0.5, 0.15] };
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
