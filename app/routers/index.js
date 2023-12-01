const express = require("express");
const { driverRouter } = require("./DriverRouter.js");
const { teamRouter } = require("./TeamRouter.js");

const router = express.Router();

router.use("/drivers", driverRouter);
router.use("/teams", teamRouter);

module.exports = { router };