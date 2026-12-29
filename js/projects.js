/* Project content. Strings are HTML.
 * The home page uses title, date (only the years are shown), summary, url, disciplines (what I did on it) and cover: one picture, shown at 8:5.
 * Projects without a cover go in the text-only row at the end.
 * Everything else isn't shown yet: it's kept for the project detail view.
 */
const PROJECTS = {
	ilybyidiom: {
		date: '2026',
		summary: 'My startup\'s personal alarm and advanced voice assistant built with and for elderly Australians living at home.',
		disciplines: ['Electronics', 'Firmware', 'Backend', 'Mobile app'],
		cover: { src: 'imgs/projects/ily-cover.webp', alt: 'The ILY pendant and its voice assistant dock' },
		facts: { Role: 'Co-founder, CTO', Built: 'Pendant, voice dock, mobile app', Stack: 'C++ on FreeRTOS, Rust, React Native', Status: 'Pre-orders open' },
		title: 'ILY by Idiom', url: 'https://idiom.technology', logo: 'imgs/ily-logo.png',
		shots: [
			{ src: 'imgs/projects/ily-pendant.webp', width: 960, height: 704, alt: 'The ILY pendant and its charging dock' },
			{ src: 'imgs/projects/ily-wrist.webp', width: 960, height: 704, alt: 'The alarm worn on a wrist' },
			{ src: 'imgs/projects/ily-family.webp', width: 960, height: 704, alt: 'A grandmother wearing the pendant, looking at a phone with her granddaughter' },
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
		summary: 'Mobile app that works out where a social media post was taken and pins it to a map.',
		disciplines: ['Backend', 'Cloud hosting'],
		cover: { src: 'imgs/projects/lai-cover.webp', alt: 'Sharing a food video to Lai, and saved places on its map' },
		facts: { Role: 'Backend lead', Built: 'Mobile app that works out where a post was taken', Stack: 'React Native, Bun, MariaDB, AWS', Status: 'Released, service discontinued' },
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
		date: '2024 – 2025',
		summary: 'Scores yacht races using satellite trackers I designed and built.',
		disciplines: ['Electronics', 'Hardware design', 'Firmware', 'Web app'],
		cover: { src: 'imgs/projects/postrax-cover.webp', alt: 'A PosTrax tracker circuit board on a cutting mat' },
		facts: { Role: 'Sole engineer', Built: 'Tracking hardware, embedded software, web app', Positioning: 'Custom RTK GNSS' },
		title: 'PosTrax', url: 'https://postrax.com.au/', logo: 'imgs/projects/postrax-icon.webp', icon: 'M12 3v13M12 4l6.5 9.5H12M9.5 7.5 5.5 13.5h4M3.5 16.5h17L18 20.5H6z', // sailing boat
		shots: [
			{ src: 'imgs/projects/postrax-board.webp', width: 960, height: 704, alt: 'A PosTrax tracker circuit board on a cutting mat, powered over USB-C' },
			{ src: 'imgs/projects/postrax-back.webp', width: 960, height: 704, alt: 'The back of the tracker, with its processor and battery' },
			{ src: 'imgs/projects/postrax-screen.webp', width: 960, height: 704, alt: 'The tracker held in one hand, listing Wi-Fi networks on its screen' },
		],
		tagline: 'Automatic scoring for yacht racing.',
		overview: `<p>PosTrax automatically scores yacht races using a custom RTK GNSS system.</p>
			<p>TODO: more detail.</p>`,
		details: { Role: 'Sole engineer', Type: 'Hardware + software', Stack: 'RTK GNSS, TODO', Status: 'TODO' },
		photos: [],
	},
	spektrum: {
		date: '2026',
		summary: 'Turns my RC transmitter into a Bluetooth joystick for drone simulators.',
		disciplines: ['Electronics', 'Firmware'],
		cover: { src: 'imgs/projects/spektrum-cover.webp', alt: 'A Spektrum DX8e transmitter beside the adapter on a breadboard, with a drone simulator on the monitor behind' },
		facts: { Built: 'Wireless adapter and its firmware', Stack: 'C++ on Arduino Nano and ESP32', Updates: 'About 91 Hz' },
		title: 'Spektrum Adapter', url: 'https://github.com/ju-lewis/spektrum-ble-adapter',
		shots: [
			{ src: 'imgs/projects/spektrum-board.webp', width: 960, height: 704, alt: 'The receiver wired to an Arduino Nano and an ESP32 on a breadboard' },
		],
		tagline: 'A Bluetooth joystick from an RC transmitter.',
		overview: `<p>I built a wireless adapter that turns my Spektrum DX8e, a transmitter with no built-in computer support, into a
			Bluetooth joystick for drone simulators like Liftoff. An Arduino Nano reads up to eight PWM channels from an AR8010T
			receiver, timing each pulse with a 0.5µs hardware timer, and sends them over a checksummed serial link to an ESP32,
			which appears as a standard Bluetooth joystick on Windows, macOS and Linux with no drivers or companion software.
			Splitting the work across two boards meant I only had to level-shift one signal instead of eight.</p>
			<p>While test flying I noticed the throttle was jittery, and recording the raw frames showed that every stick was
			wobbling in sync, which pointed to the firmware rather than the transmitter. The cause was the main loop briefly
			disabling interrupts, so some pulses were timestamped late. Moving to a lock-free ring buffer cut throttle jitter by
			about 9x (5.6µs to 0.6µs standard deviation) without any smoothing filter or added lag, and the adapter now updates
			at about 91Hz.</p>`,
		details: { Type: 'Hardware + firmware', Stack: 'C++, Arduino Nano, ESP32', Year: '2026' },
		photos: [],
	},
	microqwen: {
		date: '2025',
		summary: 'A language model engine written from scratch in C.',
		title: 'MicroQwen', url: 'https://github.com/ju-lewis/MicroQwen', icon: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM10 10h4v4h-4zM9.5 6V3M14.5 6V3M9.5 21v-3M14.5 21v-3M6 9.5H3M6 14.5H3M21 9.5h-3M21 14.5h-3', // chip
		tagline: 'Qwen2.5 0.5B inference, from scratch in C.',
		overview: `<p>A simple inference engine for the Qwen2.5 0.5B language model, written from scratch in C.</p>
			<p>TODO: more detail.</p>`,
		details: { Type: 'Inference engine', Stack: 'C', Status: 'TODO' },
		photos: [],
	},
	helium: {
		date: '2025',
		summary: 'A small HTTP server library written in Rust.',
		title: 'Helium', url: 'https://github.com/ju-lewis/helium', icon: 'M12 2.5c3.3 0 5.8 2.6 5.8 6 0 3.7-2.9 7-5.8 7s-5.8-3.3-5.8-7c0-3.4 2.5-6 5.8-6zM10.7 17.5 12 15.5l1.3 2zM12 17.5c0 1.5-1.5 1.5-1.5 2.7s1.5 1 1.5 2M14.7 7.8A2.8 2.8 0 0 0 12.5 5.5', // balloon
		tagline: 'A small HTTP server library in Rust.',
		overview: `<p>A small and simple HTTP server library written in Rust.</p>
			<p>TODO: more detail.</p>`,
		details: { Type: 'Library', Stack: 'Rust', Status: 'TODO' },
		photos: [],
	},
	startbase: {
		date: 'May 2023 – Nov 2025',
		summary: 'Bookings, reminders and reviews in one place for small businesses.',
		disciplines: ['Frontend', 'Backend', 'Cloud hosting'],
		cover: { src: 'imgs/projects/startbase-cover.webp', alt: 'Startbase dashboard with a chart of bookings' },
		facts: { Built: 'CRM and booking web app', Handles: 'Bookings, reminders, Google reviews, ad campaigns', Stack: 'React, Rust (Axum)' },
		title: 'Startbase', url: 'https://startbase.site', icon: 'M6 5h12a2 2 0 0 1 2 2v11.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 3v4M16 3v4M4 10h16M9 15.2l2.2 2.2L15.2 13.2', // calendar
		shots: [
			{ src: 'imgs/projects/startbase-overview.webp', width: 960, height: 704, alt: 'Performance chart of bookings over the last week' },
			{ src: 'imgs/projects/startbase-reviews.webp', at: '23%', width: 960, height: 704, alt: 'Pending bookings and Google review ratings' },
			{ src: 'imgs/projects/startbase-bookings.webp', at: '14.5%', width: 960, height: 704, alt: 'Booking management table' },
		],
		tagline: 'CRM and booking platform for small businesses.',
		overview: `<p>Startbase gives small businesses one place to run the day-to-day: bookings, reminders,
			Google reviews and ad campaigns, with an overview dashboard showing how the business is tracking.</p>
			<p>TODO: why you built it, who uses it, what you learned.</p>`,
		details: { Role: 'TODO', Type: 'Web app', Stack: 'React frontend, Rust (Axum) backend', Status: 'TODO', Year: '2024' },
		photos: [
			{ src: 'imgs/startbase1.png', caption: 'Overview dashboard' },
			{ src: 'imgs/startbase2.png', caption: 'TODO caption' },
		],
	},
	playground: {
		date: 'Ongoing',
		summary: 'Small experiments that run in your browser.',
		title: 'Playground', url: 'experiments.html', icon: 'M9 3h6M10 3v6.5L4.8 18.3A1.8 1.8 0 0 0 6.3 21h11.4a1.8 1.8 0 0 0 1.5-2.7L14 9.5V3M7.3 15h9.4', // flask
		tagline: 'Small web-native experiments.',
		overview: `<p>A collection of small web-native projects I've worked on.</p>`,
		details: { Type: 'Web experiments', Stack: 'HTML, CSS, JS' },
		photos: [],
	},
};
