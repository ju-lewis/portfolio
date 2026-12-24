/* Project content. Strings are HTML.
 * The list on the home page uses title, date, summary and url.
 * tagline, overview, details, logo and photos aren't shown yet: they're kept for the project detail view.
 */
const PROJECTS = {
	ilybyidiom: {
		date: '2026 – now',
		summary: 'A personal alarm re-imagined, supporting older Australians who live alone. A wearable pendant calls for help, and a voice assistant dock handles calls, reminders and company.',
		title: 'ILY by Idiom', url: 'https://idiom.technology', logo: 'imgs/ily-logo.png',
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
		date: '2025 – 2026', // TODO: confirm
		summary: 'An app that saves social media posts to a map. It works out where a post was taken, so you can browse saved places instead of scrolling a list.',
		title: 'Lai', url: 'https://apps.apple.com/au/app/lai/id6751134068', logo: 'imgs/lai-logo.webp',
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
		date: 'From January 2024', // TODO: confirm end date
		summary: 'Automatic scoring for yacht racing, built on a custom RTK GNSS system. Covers the tracking hardware, the embedded software and the web app.',
		title: 'PosTrax', url: 'https://postrax.com.au/', logo: null,
		tagline: 'Automatic scoring for yacht racing.',
		overview: `<p>PosTrax automatically scores yacht races using a custom RTK GNSS system.</p>
			<p>TODO: more detail.</p>`,
		details: { Role: 'TODO', Type: 'Hardware + software', Stack: 'RTK GNSS, TODO', Status: 'TODO' },
		photos: [],
	},
	microqwen: {
		date: 'From January 2025',
		summary: 'An inference engine for the Qwen2.5 0.5B language model, written from scratch in C to learn how language models work under the hood.',
		title: 'MicroQwen', url: 'https://github.com/ju-lewis/MicroQwen', logo: null,
		tagline: 'Qwen2.5 0.5B inference, from scratch in C.',
		overview: `<p>A simple inference engine for the Qwen2.5 0.5B language model, written from scratch in C.</p>
			<p>TODO: more detail.</p>`,
		details: { Type: 'Inference engine', Stack: 'C', Status: 'TODO' },
		photos: [],
	},
	helium: {
		date: '2025', // TODO: confirm
		summary: 'A small and simple HTTP server library, written in Rust.',
		title: 'Helium', url: 'https://github.com/ju-lewis/helium', logo: null,
		tagline: 'A small HTTP server library in Rust.',
		overview: `<p>A small and simple HTTP server library written in Rust.</p>
			<p>TODO: more detail.</p>`,
		details: { Type: 'Library', Stack: 'Rust', Status: 'TODO' },
		photos: [],
	},
	startbase: {
		date: 'From May 2023', // TODO: confirm end date
		summary: 'A CRM and booking platform for small businesses. Bookings, reminders, Google reviews and ad campaigns, all in one place.',
		title: 'Startbase', url: 'https://startbase.site', logo: null,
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
		date: 'From 2024',
		summary: 'Small web-native experiments, including a handwritten digit classifier that trains in your browser and a game of Asteroids.',
		title: 'Playground', url: 'experiments.html', logo: null,
		tagline: 'Small web-native experiments.',
		overview: `<p>A collection of small web-native projects I've worked on.</p>`,
		details: { Type: 'Web experiments', Stack: 'HTML, CSS, JS' },
		photos: [],
	},
};
