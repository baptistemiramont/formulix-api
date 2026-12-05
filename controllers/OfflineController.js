const { getOfflineCopy } = require("../services/offline.js");
const { CACHE } = require("../utils/constants.js");

const OfflineController = {
	async getOfflineCopy(req, res, next) {
		try {
			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).type("json").send(await getOfflineCopy());
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { OfflineController };
