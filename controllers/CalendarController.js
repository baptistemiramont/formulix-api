const { CALENDAR } = require("../utils/constants.js");
const { findNextGrandPrix, readRaces } = require("../utils/calendar.js");

const CalendarController = {
	async getNextGrandPrix(req, res, next) {
		try {
			const now = new Date();
			const grandPrix = findNextGrandPrix(await readRaces(), now);

			if (!grandPrix) {
				return res.status(404).json({ message: "No Grand Prix to come" });
			}

			// Never kept past its race start: the next Grand Prix takes its place then
			const maxAge = grandPrix.startsAt
				? Math.min(CALENDAR.NEXT_GRAND_PRIX_MAX_AGE_S, Math.ceil((grandPrix.startsAt - now) / 1000))
				: CALENDAR.NEXT_GRAND_PRIX_MAX_AGE_S;

			return res.status(200).set("Cache-Control", `private, max-age=${maxAge}`).json({
				message: "ok",
				data: grandPrix
			});
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { CalendarController };
