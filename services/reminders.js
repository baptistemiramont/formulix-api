const { Subscription } = require("../models/index.js");
const { isValidSubscription } = require("../utils/reminders.js");

/**
 * Saves the subscription a device sends each time the app opens
 * @param {{ endpoint: string, keys: { p256dh: string, auth: string }, timeZone: string }} subscription - The subscription
 * @returns {Promise<{ error: string }|undefined>} { error } for a subscription turned down, nothing once it is saved
 */
async function saveSubscription({ endpoint, keys, timeZone } = {}) {
	if (!isValidSubscription({ endpoint, keys, timeZone })) {
		return { error: "A subscription must be { endpoint, keys: { p256dh, auth }, timeZone }, its endpoint on a known push service" };
	}

	// The app sends it again each time it opens: the keys and time zone follow, the Grand Prix last reminded of stays
	await Subscription.upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, timeZone });
}

/**
 * Deletes the subscription of a device that no longer wants Reminders
 * @param {string} endpoint - The endpoint of the subscription
 * @returns {Promise<{ error: string }|undefined>} { error } without an endpoint, nothing once it is deleted
 */
async function deleteSubscription(endpoint) {
	if (typeof endpoint !== "string" || endpoint === "") {
		return { error: "The endpoint of the subscription is required" };
	}

	// Deleting a subscription the API no longer holds is fine: the device is unsubscribed either way
	await Subscription.destroy({ where: { endpoint } });
}

module.exports = { saveSubscription, deleteSubscription };
