const { findTeam, replaceConstructorsStandings, searchTeams } = require("../services/teams.js");
const { CACHE } = require("../utils/constants.js");

const TeamController = {
	async getTeams(req, res, next) {
		try {
			const list = await searchTeams(req.query);

			if (list === null) {
				return res.status(404).json({ message: "No team found" });
			}

			if (list.error) {
				return res.status(400).json({ message: list.error });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				...list
			});
		} catch (error) {
			return next(error);
		}
	},
	async getTeam(req, res, next) {
		try {
			const team = await findTeam(req.params.slug);

			if (team === null) {
				return res.status(404).json({ message: "No team found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: team
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceConstructorsStandings(req, res, next) {
		try {
			const report = await replaceConstructorsStandings(req.body?.teams);

			if (report.error) {
				return res.status(400).json({ message: report.error });
			}

			return res.status(200).json({ message: "ok", data: report });
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { TeamController };
