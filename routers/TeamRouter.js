const express = require("express");
const { TeamController } = require("../controllers/TeamController.js");

const teamRouter = express.Router();

teamRouter.get("/", TeamController.getTeams);
teamRouter.get("/:slug", TeamController.getTeam);

module.exports = { teamRouter };