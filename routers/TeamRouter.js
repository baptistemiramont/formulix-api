const express = require("express");
const { TeamController } = require("../controllers/TeamController.js");

const teamRouter = express.Router();

teamRouter.get("/", TeamController.index);
teamRouter.get("/:id", TeamController.show);
teamRouter.post("/", TeamController.store);
teamRouter.patch("/:id", TeamController.update);
teamRouter.delete("/:id", TeamController.delete);

module.exports = { teamRouter };