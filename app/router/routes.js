const express = require("express");
const { TeamController } = require("../controllers/TeamController.js");
const { DriverController } = require("../controllers/DriverController.js");

const router = express.Router();

router.get("/teams", TeamController.index);

router.get("/teams/:id", TeamController.show);

router.post("/teams", TeamController.create);

router.patch("/teams/:id", TeamController.update);

router.delete("/teams/:id", TeamController.delete);

router.get("/drivers", DriverController.index);

router.get("/drivers/:id", DriverController.show);

router.post("/drivers", DriverController.create);

router.patch("/drivers/:id", DriverController.update);

router.delete("/drivers/:id", DriverController.delete);

module.exports = { router };