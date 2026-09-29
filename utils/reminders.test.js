const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildCalendar, findDueReminders, isPushServiceEndpoint, isValidSubscription, buildReminderPayload } = require("./reminders.js");

/**
 * Builds a race as Jolpica lists it in a season's calendar
 * @param {string} round - The round
 * @param {string} raceName - The Grand Prix name
 * @param {string} circuitId - The circuit's Jolpica id
 * @param {string} date - The race day, in UTC
 * @param {string} [time] - The race start, in UTC, left out until Jolpica knows it
 * @returns {object} The race
 */
function race(round, raceName, circuitId, date, time) {
	return { season: "2026", round, raceName, date, ...(time && { time }), Circuit: { circuitId } };
}

const CALENDAR = buildCalendar([
	race("21", "Las Vegas Grand Prix", "vegas", "2026-11-22", "04:00:00Z"),
	race("17", "Singapore Grand Prix", "marina_bay", "2026-10-11", "12:00:00Z"),
	race("18", "United States Grand Prix", "americas", "2026-10-25", "20:00:00Z"),
	race("19", "Mexico City Grand Prix", "rodriguez", "2026-11-01", "20:00:00Z")
]);

/**
 * Builds a Subscription as the database holds it
 * @param {string} timeZone - The device's time zone
 * @param {number[]} [reminded] - The season and round of the Grand Prix last reminded of
 * @returns {object} The Subscription
 */
function subscription(timeZone, [remindedSeason, remindedRound] = [null, null]) {
	return { timeZone, remindedSeason, remindedRound };
}

/**
 * Lists the Grands Prix due at an instant, by time zone
 * @param {object[]} subscriptions - The Subscriptions
 * @param {string} now - The instant, in ISO format
 * @returns {string[]} "time zone: Grand Prix" for each Reminder due
 */
function due(subscriptions, now) {
	return findDueReminders({ calendar: CALENDAR, subscriptions, now: new Date(now) })
		.map(({ subscription, grandPrix }) => `${subscription.timeZone}: ${grandPrix.name}`);
}

describe("buildCalendar", () => {
	it("keeps the races with a start time, in start order, with their circuit slug", () => {
		const calendar = buildCalendar([
			race("2", "Chinese Grand Prix", "shanghai", "2026-03-15", "07:00:00Z"),
			race("1", "Australian Grand Prix", "albert_park", "2026-03-08", "04:00:00Z"),
			race("3", "Japanese Grand Prix", "suzuka", "2026-03-29")
		]);

		assert.deepEqual(calendar, [
			{ season: 2026, round: 1, name: "Australian Grand Prix", circuitSlug: "albert-park", startsAt: new Date("2026-03-08T04:00:00Z") },
			{ season: 2026, round: 2, name: "Chinese Grand Prix", circuitSlug: "shanghai", startsAt: new Date("2026-03-15T07:00:00Z") }
		]);
	});
});

describe("findDueReminders", () => {
	it("reminds a device at 10 am in its time zone, three days before the race day", () => {
		// Singapore starts on Sunday at 14:00 in Paris: the Reminder comes on Thursday at 10:00, 08:00 UTC in summer time
		assert.deepEqual(due([subscription("Europe/Paris")], "2026-10-08T07:59:00Z"), []);
		assert.deepEqual(due([subscription("Europe/Paris")], "2026-10-08T08:00:00Z"), ["Europe/Paris: Singapore Grand Prix"]);
	});

	it("counts the race day as each time zone sees it", () => {
		// Las Vegas starts on Saturday at 20:00 there, on Sunday at 05:00 in Paris
		const devices = [subscription("America/Los_Angeles"), subscription("Europe/Paris")];

		assert.deepEqual(due(devices, "2026-11-18T18:00:00Z"), ["America/Los_Angeles: Las Vegas Grand Prix"]);
		assert.deepEqual(due(devices, "2026-11-19T09:00:00Z"), [
			"America/Los_Angeles: Las Vegas Grand Prix",
			"Europe/Paris: Las Vegas Grand Prix"
		]);
	});

	it("follows time zones offset by half an hour", () => {
		// Singapore starts on Sunday at 17:30 in Kolkata: Thursday at 10:00 there is 04:30 UTC
		assert.deepEqual(due([subscription("Asia/Kolkata")], "2026-10-08T04:29:00Z"), []);
		assert.deepEqual(due([subscription("Asia/Kolkata")], "2026-10-08T04:30:00Z"), ["Asia/Kolkata: Singapore Grand Prix"]);
	});

	it("goes back over the end of summer time and the start of a month", () => {
		// The United States race is on Sunday 25 October at 21:00 in Paris, in winter time: the Reminder comes on Thursday 22 in summer time
		assert.deepEqual(due([subscription("Europe/Paris", [2026, 17])], "2026-10-22T07:59:00Z"), []);
		assert.deepEqual(due([subscription("Europe/Paris", [2026, 17])], "2026-10-22T08:00:00Z"), ["Europe/Paris: United States Grand Prix"]);
		// Mexico City is on Sunday 1 November: the Reminder comes on Thursday 29 October
		assert.deepEqual(due([subscription("Europe/Paris", [2026, 18])], "2026-10-29T09:00:00Z"), ["Europe/Paris: Mexico City Grand Prix"]);
	});

	it("reminds of each Grand Prix once", () => {
		assert.deepEqual(due([subscription("Europe/Paris", [2026, 17])], "2026-10-09T12:00:00Z"), []);
	});

	it("still reminds a device that subscribed after the Reminder time, until the race starts", () => {
		assert.deepEqual(due([subscription("Europe/Paris")], "2026-10-11T11:59:00Z"), ["Europe/Paris: Singapore Grand Prix"]);
		assert.deepEqual(due([subscription("Europe/Paris")], "2026-10-11T12:00:00Z"), []);
	});
});

describe("buildReminderPayload", () => {
	it("gives the Grand Prix, its race start in UTC and its circuit, for the device to write the text", () => {
		assert.deepEqual(buildReminderPayload(CALENDAR[0]), {
			grandPrix: "Singapore Grand Prix",
			startsAt: "2026-10-11T12:00:00.000Z",
			circuitSlug: "marina-bay"
		});
	});
});

describe("isPushServiceEndpoint", () => {
	it("accepts the push services of Chrome, Chromium, Safari, Firefox and Edge", () => {
		assert.equal(isPushServiceEndpoint("https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ:APA91b"), true);
		assert.equal(isPushServiceEndpoint("https://jmt17.google.com/fcm/send/erT1qE3xk8A:APA91b"), true);
		assert.equal(isPushServiceEndpoint("https://web.push.apple.com/QGuQyavXutnMH"), true);
		assert.equal(isPushServiceEndpoint("https://updates.push.services.mozilla.com/wpush/v2/gAAAAABm"), true);
		assert.equal(isPushServiceEndpoint("https://wns2-par02p.notify.windows.com/w/?token=BQYAAAB"), true);
	});

	it("refuses any other host, and plain http", () => {
		assert.equal(isPushServiceEndpoint("http://fcm.googleapis.com/fcm/send/abc"), false);
		assert.equal(isPushServiceEndpoint("https://fcm.googleapis.com.example.org/fcm/send/abc"), false);
		assert.equal(isPushServiceEndpoint("https://jmt17.google.com.example.org/fcm/send/abc"), false);
		assert.equal(isPushServiceEndpoint("https://evilpush.apple.com/abc"), false);
		assert.equal(isPushServiceEndpoint("https://localhost:3000/admin"), false);
		assert.equal(isPushServiceEndpoint("not a url"), false);
	});
});

describe("isValidSubscription", () => {
	const valid = {
		endpoint: "https://web.push.apple.com/QGuQyavXutnMH",
		keys: {
			p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
			auth: "tBHItJI5svbpez7KI4CCXg"
		},
		timeZone: "Europe/Paris"
	};

	it("accepts a push subscription with its time zone", () => {
		assert.equal(isValidSubscription(valid), true);
	});

	it("refuses a subscription without its keys, with an unknown time zone or an endpoint too long to store", () => {
		assert.equal(isValidSubscription({ ...valid, keys: { auth: valid.keys.auth } }), false);
		assert.equal(isValidSubscription({ ...valid, timeZone: "Mars/Olympus_Mons" }), false);
		assert.equal(isValidSubscription({ ...valid, timeZone: undefined }), false);
		assert.equal(isValidSubscription({ ...valid, endpoint: `${valid.endpoint}${"a".repeat(760)}` }), false);
		assert.equal(isValidSubscription(undefined), false);
	});
});
