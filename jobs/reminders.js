const webpush = require("web-push");
const { Subscription } = require("../models/index.js");
const { readRaces } = require("../utils/calendar.js");
const { buildCalendar, findDueReminders, buildReminderPayload } = require("../utils/reminders.js");
const { REMINDERS } = require("../utils/constants.js");

// The push service no longer knows the subscription: the browser dropped it, the API drops it too
const GONE_STATUSES = [404, 410];

let isChecking = false;

/**
 * Sends the Reminders due now, and records the Grand Prix each Subscription was reminded of
 */
async function sendDueReminders() {
	const now = new Date();
	const [races, subscriptions] = await Promise.all([readRaces(), Subscription.findAll()]);

	for (const { subscription, grandPrix } of findDueReminders({ calendar: buildCalendar(races), subscriptions, now })) {
		const { endpoint, p256dh, auth } = subscription;

		try {
			await webpush.sendNotification(
				{ endpoint, keys: { p256dh, auth } },
				JSON.stringify(buildReminderPayload(grandPrix)),
				// Pointless once the race has started: the push service drops it if the device stays offline until then
				{ TTL: Math.floor((grandPrix.startsAt - now) / 1000) }
			);
			await subscription.update({ remindedSeason: grandPrix.season, remindedRound: grandPrix.round });
		} catch (error) {
			if (GONE_STATUSES.includes(error.statusCode)) {
				await subscription.destroy();
			} else {
				console.error(`Reminder of the ${grandPrix.name} not sent: ${error.message}`);
			}
		}
	}
}

/**
 * Sends the Reminders due, now and then at a steady pace, once the VAPID keys are set
 */
function startReminders() {
	const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;

	if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
		console.warn("Reminders are off: VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not set");
		return;
	}

	webpush.setVapidDetails(REMINDERS.VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

	const check = async () => {
		// A slow push service must not let a second check send the same Reminders again
		if (isChecking) return;

		isChecking = true;

		try {
			await sendDueReminders();
		} catch (error) {
			console.error(`Reminders not checked: ${error.message}`);
		} finally {
			isChecking = false;
		}
	};

	check();
	setInterval(check, REMINDERS.CHECK_INTERVAL_MS);
}

module.exports = { startReminders };
