const express = require("express");
const { CircuitController } = require("../controllers/CircuitController.js");
const { DriverController } = require("../controllers/DriverController.js");
const { forgetOfflineCopy } = require("../services/offline.js");
const { StandingController } = require("../controllers/StandingController.js");
const { TeamController } = require("../controllers/TeamController.js");
const { checkRefreshToken } = require("../middlewares/index.js");
const { ADMIN_BODY_LIMIT } = require("../utils/constants.js");

const adminRouter = express.Router();

adminRouter.use(checkRefreshToken);
// A refresh that went through changes what the Offline copy holds: the next one is built from the new data
adminRouter.use((req, res, next) => {
	res.on("finish", () => {
		if (res.statusCode === 200) forgetOfflineCopy();
	});
	next();
});
// Only the refreshes send a body: it is read once the token is checked
adminRouter.use(express.json({ limit: ADMIN_BODY_LIMIT }));
adminRouter.put("/drivers", DriverController.replaceDrivers);
adminRouter.put("/circuits", CircuitController.replaceCircuits);
adminRouter.put("/constructors-standings", TeamController.replaceConstructorsStandings);
adminRouter.put("/driver-standings", DriverController.replaceDriverStandings);
adminRouter.put("/round-standings", StandingController.replaceRoundStandings);
adminRouter.put("/race-results", StandingController.replaceRaceResults);

module.exports = { adminRouter };
