/* Project content. Strings are HTML.
 * The home page uses title, date, summary, url, logo (an image) or icon (an SVG path, 24 x 24), and shots.
 * shots are the row of pictures under an entry, about three of them: 560 px tall, widths adding up to at most 1880 px.
 * Phone screenshots are 9:16; a row of upright pictures like those is shown taller.
 * A shot without a src is drawn as an empty placeholder. Projects with no shots go in the short list at the end.
 * tagline, overview, details and photos aren't shown yet: they're kept for the project detail view.
 */
const PROJECTS = {
	ilybyidiom: {
		date: 'Jan 2026 – now',
		summary: 'A personal alarm re-imagined, supporting older Australians who live alone. A wearable pendant calls for help, and a voice assistant dock handles calls, reminders and company.',
		title: 'ILY by Idiom', url: 'https://idiom.technology', logo: 'imgs/ily-logo.png',
		shots: [
			{ src: 'imgs/projects/ily-pendant.webp', width: 452, height: 560, alt: 'The ILY pendant and its charging dock' },
			{ src: 'imgs/projects/ily-wrist.webp', width: 632, height: 560, alt: 'The alarm worn on a wrist' },
			{ src: 'imgs/projects/ily-family.webp', width: 724, height: 560, alt: 'A grandmother wearing the pendant, looking at a phone with her granddaughter' },
		],
		tagline: 'The personal alarm re-imagined.',
		overview: `<p>ILY is a modern re-imagining of a personal alarm, designed to support independent living 
		    for older Australians living in isolation at home.</p>

		    <p>ILY takes form in two parts, a smart-speaker charging dock and a personal alarm pendant (which acts as a remote 
		    for the dock). The pendant provides a layer of physical safety, allowing the wearer to quickly call their emergency
		    contacts when they need help, as well as providing a familiar method to interact with the dock. </p>

		    <p>The ILY dock is a voice assistant designed from the ground up as a care companion and support tool. 
		    It enables easy communication to friends and family, scheduling and communicating the completion of reminders, and 
		    other daily activities like asking questions, listening to audiobooks, and more.</p>`,
		details: { Role: 'Co-founder, CTO', Type: 'Hardware + Mobile app + Internal web tools', Stack: 'FreeRTOS (C++), Rust (Axum framework), React Native (typescript)', Status: 'Pre-orders open', Year: '2026-ongoing' },
		photos: [
			{ src: 'imgs/ily1.webp', caption: 'ILY Pendant and Dock' },
			{ src: 'imgs/ily2.webp', caption: 'Worn on the wrist' },
			{ src: 'imgs/ily3.webp', caption: 'ILY Pendant' },
			{ src: 'imgs/ily4.webp', caption: 'Made for everyday life' },
		],
	},
	lai: {
		date: 'Aug 2025 – Dec 2025',
		summary: 'An app that saves social media posts to a map. It works out where a post was taken, so you can browse saved places instead of scrolling a list.',
		title: 'Lai', url: 'https://apps.apple.com/au/app/lai/id6751134068', logo: 'imgs/lai-logo.webp',
		shots: [
			{ src: 'imgs/projects/lai-share.webp', width: 251, height: 446, alt: 'Sharing a food video to Lai' },
			{ src: 'imgs/projects/lai-map.webp', width: 251, height: 446, alt: 'Saved places pinned on a map of Melbourne' },
		],
		tagline: 'Save social media posts to a map.',
		overview: `<p>Lai saves posts from social media onto a map, so you can browse saved content by place
			instead of scrolling through an endless list.</p>
			<p>Lai pulls metadata from links (information from a webpage link, social media post information APIs, etc.) 
		    to form an estimate for the location (e.g. a particular cafe or tourist destination) depicted in a post.</p>`,
		details: { Role: 'Backend lead', Type: 'Mobile app', Stack: 'React Native frontend, Bun (Typescript) backend, AWS EC2 hosting, MariaDB', Status: 'Released, service discountinued' },
		photos: [
			{ src: 'imgs/lai1.webp', caption: 'Share a post to Lai' },
			{ src: 'imgs/lai2.webp', caption: 'Saved posts pinned to a map, with filters' },
		],
	},
	postrax: {
		date: '2023',
		summary: 'Automatic scoring for yacht racing, built on a custom RTK GNSS system. Covers the tracking hardware, the embedded software and the web app.',
		title: 'PosTrax', url: 'https://postrax.com.au/', logo: 'imgs/projects/postrax-icon.webp', icon: 'M12 3v13M12 4l6.5 9.5H12M9.5 7.5 5.5 13.5h4M3.5 16.5h17L18 20.5H6z', // sailing boat
		shots: [
			{}, // TODO: photo
			{}, // TODO: photo
			{}, // TODO: photo
		],
		tagline: 'Automatic scoring for yacht racing.',
		overview: `<p>PosTrax automatically scores yacht races using a custom RTK GNSS system.</p>
			<p>TODO: more detail.</p>`,
		details: { Role: 'TODO', Type: 'Hardware + software', Stack: 'RTK GNSS, TODO', Status: 'TODO' },
		photos: [],
	},
	microqwen: {
		date: '2025',
		summary: 'An inference engine for the Qwen2.5 0.5B language model, written from scratch in C to learn how language models work under the hood.',
		title: 'MicroQwen', url: 'https://github.com/ju-lewis/MicroQwen', icon: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM10 10h4v4h-4zM9.5 6V3M14.5 6V3M9.5 21v-3M14.5 21v-3M6 9.5H3M6 14.5H3M21 9.5h-3M21 14.5h-3', // chip
		tagline: 'Qwen2.5 0.5B inference, from scratch in C.',
		overview: `<p>A simple inference engine for the Qwen2.5 0.5B language model, written from scratch in C.</p>
			<p>TODO: more detail.</p>`,
		details: { Type: 'Inference engine', Stack: 'C', Status: 'TODO' },
		photos: [],
	},
	helium: {
		date: '2025',
		summary: 'A small and simple HTTP server library, written in Rust.',
		title: 'Helium', url: 'https://github.com/ju-lewis/helium', icon: 'M12 2.5c3.3 0 5.8 2.6 5.8 6 0 3.7-2.9 7-5.8 7s-5.8-3.3-5.8-7c0-3.4 2.5-6 5.8-6zM10.7 17.5 12 15.5l1.3 2zM12 17.5c0 1.5-1.5 1.5-1.5 2.7s1.5 1 1.5 2M14.7 7.8A2.8 2.8 0 0 0 12.5 5.5', // balloon
		tagline: 'A small HTTP server library in Rust.',
		overview: `<p>A small and simple HTTP server library written in Rust.</p>
			<p>TODO: more detail.</p>`,
		details: { Type: 'Library', Stack: 'Rust', Status: 'TODO' },
		photos: [],
	},
	startbase: {
		date: 'May 2023 – Nov 2025',
		summary: 'A CRM and booking platform for small businesses. Bookings, reminders, Google reviews and ad campaigns, all in one place.',
		title: 'Startbase', url: 'https://startbase.site', icon: 'M6 5h12a2 2 0 0 1 2 2v11.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 3v4M16 3v4M4 10h16M9 15.2l2.2 2.2L15.2 13.2', // calendar
		shots: [
			{ src: 'imgs/projects/startbase-overview.webp', width: 698, height: 560, alt: 'Dashboard with booking totals and a performance chart' },
			{ src: 'imgs/projects/startbase-reviews.webp', width: 544, height: 560, alt: 'Pending bookings and Google review ratings' },
			{ src: 'imgs/projects/startbase-bookings.webp', width: 660, height: 560, alt: 'Booking management table' },
		],
		tagline: 'CRM and booking platform for small businesses.',
		overview: `<p>Startbase gives small businesses one place to run the day-to-day: bookings, reminders,
			Google reviews and ad campaigns, with an overview dashboard showing how the business is tracking.</p>
			<p>TODO: why you built it, who uses it, what you learned.</p>`,
		details: { Role: 'TODO', Type: 'Web app', Stack: 'TODO', Status: 'TODO', Year: '2024' },
		photos: [
			{ src: 'imgs/startbase1.png', caption: 'Overview dashboard' },
			{ src: 'imgs/startbase2.png', caption: 'TODO caption' },
		],
	},
	playground: {
		date: 'Ongoing',
		summary: 'Small web-native experiments, including a handwritten digit classifier that trains in your browser and a game of Asteroids.',
		title: 'Playground', url: 'experiments.html', icon: 'M9 3h6M10 3v6.5L4.8 18.3A1.8 1.8 0 0 0 6.3 21h11.4a1.8 1.8 0 0 0 1.5-2.7L14 9.5V3M7.3 15h9.4', // flask
		tagline: 'Small web-native experiments.',
		overview: `<p>A collection of small web-native projects I've worked on.</p>`,
		details: { Type: 'Web experiments', Stack: 'HTML, CSS, JS' },
		photos: [],
	},
};
