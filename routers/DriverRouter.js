const express = require("express");
const { DriverController } = require("../controllers/DriverController.js");

const driverRouter = express.Router();

driverRouter.get("/", DriverController.getDrivers);
driverRouter.get("/:slug", DriverController.getDriver);

module.exports = { driverRouter };