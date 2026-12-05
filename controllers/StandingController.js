const { findConstructorsChampionship, findDriversChampionship, replaceRaceResults, replaceRoundStandings } = require("../services/standings.js");
const { CACHE } = require("../utils/constants.js");

/**
 * Answers a request for a season's championship
 * @param {object} res - The response
 * @param {object|null} championship - The championship, { error } for a season that is not a year, or null when the season has no standings
 * @returns {object} The response, sent
 */
function sendChampionship(res, championship) {
	if (championship === null) {
		return res.status(404).json({ message: "No standing found" });
	}

	if (championship.error) {
		return res.status(400).json({ message: championship.error });
	}

	return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
		message: "ok",
		data: championship
	});
}

const StandingController = {
	async getDriverStandings(req, res, next) {
		try {
			return sendChampionship(res, await findDriversChampionship(req.query.season));
		} catch (error) {
			return next(error);
		}
	},
	async getTeamStandings(req, res, next) {
		try {
			return sendChampionship(res, await findConstructorsChampionship(req.query.season));
		} catch (error) {
			return next(error);
		}
	},
	async replaceRaceResults(req, res, next) {
		try {
			const report = await replaceRaceResults(req.body?.drivers);

			if (report.error) {
				return res.status(400).json({ message: report.error });
			}

			return res.status(200).json({ message: "ok", data: report });
		} catch (error) {
			return next(error);
		}
	},
	async replaceRoundStandings(req, res, next) {
		try {
			const report = await replaceRoundStandings(req.body?.drivers, req.body?.teams);

			if (report.error) {
				return res.status(400).json({ message: report.error });
			}

			return res.status(200).json({ message: "ok", data: report });
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { StandingController };
