const { findRecords } = require("../services/records.js");
const { CACHE } = require("../utils/constants.js");

const RecordController = {
	async getRecords(req, res, next) {
		try {
			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: await findRecords()
			});
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { RecordController };
