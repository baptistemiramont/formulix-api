const express = require("express");
const { CircuitController } = require("../controllers/CircuitController.js");
const { DriverController } = require("../controllers/DriverController.js");
const { TeamController } = require("../controllers/TeamController.js");
const { checkRefreshToken } = require("../middlewares/index.js");
const { ADMIN_BODY_LIMIT } = require("../utils/constants.js");

const adminRouter = express.Router();

adminRouter.use(checkRefreshToken);
// Only the refreshes send a body: it is read once the token is checked
adminRouter.use(express.json({ limit: ADMIN_BODY_LIMIT }));
adminRouter.put("/drivers", DriverController.replaceDrivers);
adminRouter.put("/circuits", CircuitController.replaceCircuits);
adminRouter.put("/standings", TeamController.replaceStandings);
adminRouter.put("/driver-standings", DriverController.replaceStandings);

module.exports = { adminRouter };
