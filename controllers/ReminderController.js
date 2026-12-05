const { deleteSubscription, saveSubscription } = require("../services/reminders.js");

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
	async saveSubscription(req, res, next) {
		try {
			const refusal = await saveSubscription(req.body);

			if (refusal) {
				return res.status(400).json({ message: refusal.error });
			}

			return res.status(200).json({ message: "ok" });
		} catch (error) {
			return next(error);
		}
	},
	async deleteSubscription(req, res, next) {
		try {
			const refusal = await deleteSubscription(req.body?.endpoint);

			if (refusal) {
				return res.status(400).json({ message: refusal.error });
			}

			return res.status(200).json({ message: "ok" });
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { ReminderController };
