const express = require("express");
const { TeamController } = require("../controllers/TeamController.js");

const teamRouter = express.Router();

teamRouter.get("/", TeamController.getTeams);
teamRouter.get("/:slug", TeamController.getTeam);
teamRouter.post("/", TeamController.createTeam);
teamRouter.patch("/:id", TeamController.updateTeam);
teamRouter.delete("/:id", TeamController.deleteTeam);

module.exports = { teamRouter };