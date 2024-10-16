const express = require("express");
const { driverRouter } = require("./DriverRouter.js");
const { teamRouter } = require("./TeamRouter.js");
const { checkToken } = require("../middlewares/index.js");

const router = express.Router();

router.use(checkToken);
router.use("/drivers", driverRouter);
router.use("/teams", teamRouter);

module.exports = { router };