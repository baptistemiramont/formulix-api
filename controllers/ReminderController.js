const { Subscription } = require("../models/index.js");
const { isValidSubscription } = require("../utils/reminders.js");

const ReminderController = {
	getKey(req, res) {
		const publicKey = process.env.VAPID_PUBLIC_KEY;

		if (!publicKey) {
			return res.status(503).json({ message: "Reminders are not configured" });
		}

		return res.status(200).json({
			message: "ok",
			data: { publicKey }
		});
	},
	async saveSubscription(req, res) {
		try {
			const { endpoint, keys, timeZone } = req.body || {};

			if (!isValidSubscription({ endpoint, keys, timeZone })) {
				return res.status(400).json({
					message: "A subscription must be { endpoint, keys: { p256dh, auth }, timeZone }, its endpoint on a known push service"
				});
			}

			// The app sends it again each time it opens: the keys and time zone follow, the Grand Prix last reminded of stays
			await Subscription.upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, timeZone });

			return res.status(200).json({ message: "ok" });
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
	async deleteSubscription(req, res) {
		try {
			const { endpoint } = req.body || {};

			if (typeof endpoint !== "string" || endpoint === "") {
				return res.status(400).json({ message: "The endpoint of the subscription is required" });
			}

			// Deleting a subscription the API no longer holds is fine: the device is unsubscribed either way
			await Subscription.destroy({ where: { endpoint } });

			return res.status(200).json({ message: "ok" });
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
};

module.exports = { ReminderController };
