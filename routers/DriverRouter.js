const express = require("express");
const { DriverController } = require("../controllers/DriverController.js");

const driverRouter = express.Router();

driverRouter.get("/", DriverController.getDrivers);
driverRouter.get("/filter", DriverController.getDriversByFilter);
driverRouter.get("/:id", DriverController.getDriver);
driverRouter.post("/", DriverController.createDriver);
driverRouter.patch("/:id", DriverController.updateDriver);
driverRouter.delete("/:id", DriverController.deleteDriver);

module.exports = { driverRouter };