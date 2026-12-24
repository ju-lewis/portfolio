/* Builds the project list and starts the scene. */
document.getElementById('projects-list').innerHTML = Object.entries(PROJECTS).map(([id, p]) => `
	<li>
		<a class="entry" id="${id}" href="${p.url}" target="_blank" rel="noopener">
			<div class="entry-head">
				<h3>${p.title}</h3>
				<span class="date">${p.date}</span>
			</div>
			<p class="summary">${p.summary}</p>
			<span class="key"><i class="play" aria-hidden="true"></i>View project</span>
		</a>
	</li>`).join('');

startMeadow(document.querySelector('.meadow'));
