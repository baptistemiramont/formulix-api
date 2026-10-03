const express = require("express");
const { StandingController } = require("../controllers/StandingController.js");

const standingRouter = express.Router();

standingRouter.get("/drivers", StandingController.getDriverStandings);
standingRouter.get("/teams", StandingController.getTeamStandings);

module.exports = { standingRouter };
