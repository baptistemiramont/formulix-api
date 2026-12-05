const { findDriver, replaceDriverStandings, replaceDrivers, searchDrivers } = require("../services/drivers.js");
const { CACHE } = require("../utils/constants.js");

const DriverController = {
	async getDrivers(req, res, next) {
		try {
			const list = await searchDrivers(req.query);

			if (list === null) {
				return res.status(404).json({ message: "No driver found" });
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
	async getDriver(req, res, next) {
		try {
			const driver = await findDriver(req.params.slug);

			if (driver === null) {
				return res.status(404).json({ message: "No driver found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: driver
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceDrivers(req, res, next) {
		try {
			const report = await replaceDrivers(req.body?.drivers);

			if (report.error) {
				return res.status(400).json({ message: report.error });
			}

			return res.status(200).json({ message: "ok", data: report });
		} catch (error) {
			return next(error);
		}
	},
	async replaceDriverStandings(req, res, next) {
		try {
			const report = await replaceDriverStandings(req.body?.drivers);

			if (report.error) {
				return res.status(400).json({ message: report.error });
			}

			return res.status(200).json({ message: "ok", data: report });
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { DriverController };
