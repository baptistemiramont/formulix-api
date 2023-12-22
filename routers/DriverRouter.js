const express = require("express");
const { DriverController } = require("../controllers/DriverController.js");

const driverRouter = express.Router();

driverRouter.get("/", DriverController.index);
driverRouter.get("/:id", DriverController.show);
driverRouter.post("/", DriverController.store);
driverRouter.patch("/:id", DriverController.update);
driverRouter.delete("/:id", DriverController.delete);

module.exports = { driverRouter };