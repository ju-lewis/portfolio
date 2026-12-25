/* Builds the project list and starts the scene. */
const icon = p => `<span class="icon">${p.logo ? `<img src="${p.logo}" alt="">` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p.icon}"/></svg>`}</span>`;
const link = p => `<h3><a class="name" href="${p.url}" target="_blank" rel="noopener"><span>${p.title}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 14.5l9-9M7.5 5.5h7v7"/></svg></a></h3>`;
const shot = (s, p) => `<li>${s.src ? `<img src="${s.src}" width="${s.width}" height="${s.height}" alt="${s.alt}" loading="lazy">` : `<div class="empty">${icon({ icon: p.icon })}</div>`}</li>`;
const projects = Object.entries(PROJECTS);
document.getElementById('projects-list').innerHTML = projects.filter(([, p]) => p.shots).map(([id, p]) => `
	<li class="entry" id="${id}">
		<div class="entry-head">${icon(p)}<div class="entry-title">${link(p)}<span class="date">${p.date}</span></div></div>
		<p class="summary">${p.summary}</p>
		<ul class="shots${p.shots.every(s => s.height > s.width * 1.5) ? ' tall' : ''}">${p.shots.map(s => shot(s, p)).join('')}</ul>
	</li>`).join('');
document.getElementById('more-list').innerHTML = projects.filter(([, p]) => !p.shots).map(([id, p]) => `
	<li id="${id}">${link(p)}<span class="date">${p.date}</span><p>${p.summary}</p></li>`).join('');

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
