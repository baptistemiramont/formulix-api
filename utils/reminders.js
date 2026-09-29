const { toCircuitSlug } = require("./circuits.js");
const { REMINDERS } = require("./constants.js");

// base64url, as push subscriptions encode their keys
const KEY_PATTERN = /^[A-Za-z0-9_-]{1,255}={0,2}$/;
const TIME_ZONE_MAX_LENGTH = 64;

/**
 * Lists the Grands Prix of a calendar whose race start is known
 * @param {object[]} races - The races, as Jolpica lists them in a season's calendar
 * @returns {{ season: number, round: number, name: string, circuitSlug: string, startsAt: Date }[]} The Grands Prix, in race start order
 */
function buildCalendar(races) {
	return races
		// Jolpica leaves the time out until it is known: no Reminder can give it yet
		.filter(({ time }) => time)
		.map(({ season, round, raceName, date, time, Circuit }) => ({
			season: Number(season),
			round: Number(round),
			name: raceName,
			circuitSlug: toCircuitSlug(Circuit.circuitId),
			startsAt: new Date(`${date}T${time}`)
		}))
		.filter(({ startsAt }) => !Number.isNaN(startsAt.getTime()))
		.sort((a, b) => a.startsAt - b.startsAt);
}

/**
 * Reads the date and time a time zone shows at an instant
 * @param {Date} date - The instant
 * @param {string} timeZone - The IANA time zone, e.g. "Europe/Paris"
 * @returns {{ year: number, month: number, day: number, hour: number, minute: number }} The local date and time
 */
function readLocalTime(date, timeZone) {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone,
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		hourCycle: "h23"
	}).formatToParts(date);
	const read = (type) => Number(parts.find((part) => part.type === type).value);

	return { year: read("year"), month: read("month"), day: read("day"), hour: read("hour"), minute: read("minute") };
}

/**
 * Writes a local date and time so that two of the same time zone compare as text
 * @param {{ year: number, month: number, day: number, hour: number, minute: number }} localTime - The local date and time
 * @returns {string} The local date and time, e.g. "2026-10-08T10:00"
 */
function toSortableText({ year, month, day, hour, minute }) {
	const pad = (number) => String(number).padStart(2, "0");

	return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
}

/**
 * Tells when a device gets the Reminder of a race: three days before the race day as its time zone sees it, at 10 am
 * @param {Date} startsAt - The race start
 * @param {string} timeZone - The device's time zone
 * @returns {string} The Reminder's local date and time, as toSortableText writes it
 */
function getReminderTime(startsAt, timeZone) {
	const { year, month, day } = readLocalTime(startsAt, timeZone);
	// Only the calendar date counts here: UTC carries it over months and years without any time zone shift
	const reminderDay = new Date(Date.UTC(year, month - 1, day - REMINDERS.DAYS_BEFORE));

	return toSortableText({
		year: reminderDay.getUTCFullYear(),
		month: reminderDay.getUTCMonth() + 1,
		day: reminderDay.getUTCDate(),
		hour: REMINDERS.LOCAL_HOUR,
		minute: 0
	});
}

/**
 * Picks the Reminders due at an instant: for each Subscription, the next Grand Prix it was not reminded of, once its Reminder time has come
 * @param {object} sources - The data to pick from
 * @param {object[]} sources.calendar - The Grands Prix, as buildCalendar returns them
 * @param {object[]} sources.subscriptions - The Subscriptions, with their time zone and the season and round they were last reminded of
 * @param {Date} sources.now - The instant
 * @returns {{ subscription: object, grandPrix: object }[]} The Reminders to send, one Grand Prix at most per Subscription
 */
function findDueReminders({ calendar, subscriptions, now }) {
	const upcoming = calendar.filter(({ startsAt }) => startsAt > now);

	return subscriptions.flatMap((subscription) => {
		const { timeZone, remindedSeason, remindedRound } = subscription;
		const localNow = toSortableText(readLocalTime(now, timeZone));
		const grandPrix = upcoming.find(({ season, round, startsAt }) =>
			!(season === remindedSeason && round === remindedRound) && localNow >= getReminderTime(startsAt, timeZone));

		return grandPrix ? [{ subscription, grandPrix }] : [];
	});
}

/**
 * Builds what a Reminder carries: the device writes the text, with the race start in its own time zone
 * @param {{ name: string, startsAt: Date, circuitSlug: string }} grandPrix - The Grand Prix, as buildCalendar returns it
 * @returns {{ grandPrix: string, startsAt: string, circuitSlug: string }} The payload
 */
function buildReminderPayload({ name, startsAt, circuitSlug }) {
	return { grandPrix: name, startsAt: startsAt.toISOString(), circuitSlug };
}

/**
 * Tells whether an endpoint belongs to a known push service, the only hosts the API sends to
 * @param {string} endpoint - The push endpoint
 * @returns {boolean} Whether it is an https URL of a known push service
 */
function isPushServiceEndpoint(endpoint) {
	try {
		const { protocol, hostname } = new URL(endpoint);

		return protocol === "https:" && REMINDERS.PUSH_SERVICES.some((host) => hostname === host || hostname.endsWith(`.${host}`));
	} catch {
		return false;
	}
}

/**
 * Tells whether a time zone is one the API can read times in
 * @param {string} timeZone - The time zone, e.g. "Europe/Paris"
 * @returns {boolean} Whether it is a known time zone
 */
function isValidTimeZone(timeZone) {
	if (typeof timeZone !== "string" || timeZone === "" || timeZone.length > TIME_ZONE_MAX_LENGTH) return false;

	try {
		new Intl.DateTimeFormat("en-US", { timeZone });

		return true;
	} catch {
		return false;
	}
}

/**
 * Tells whether a subscription key is set, as push subscriptions encode them
 * @param {string} key - The key
 * @returns {boolean} Whether it is a base64url string
 */
function isKey(key) {
	return typeof key === "string" && KEY_PATTERN.test(key);
}

/**
 * Checks a Subscription as the app sends it
 * @param {object} subscription - The push subscription and the device's time zone
 * @param {string} subscription.endpoint - The push endpoint
 * @param {{ p256dh: string, auth: string }} subscription.keys - The keys that encrypt the Reminders
 * @param {string} subscription.timeZone - The device's time zone
 * @returns {boolean} Whether the endpoint is a known push service's, the keys are set and the time zone is known
 */
function isValidSubscription({ endpoint, keys, timeZone } = {}) {
	return typeof endpoint === "string" && endpoint.length <= REMINDERS.ENDPOINT_MAX_LENGTH && isPushServiceEndpoint(endpoint) &&
		isKey(keys?.p256dh) && isKey(keys?.auth) &&
		isValidTimeZone(timeZone);
}

module.exports = {
	buildCalendar,
	findDueReminders,
	buildReminderPayload,
	isPushServiceEndpoint,
	isValidSubscription
};
