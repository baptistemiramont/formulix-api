const express = require("express");
const { HealthController } = require("../controllers/HealthController.js");

const healthRouter = express.Router();

healthRouter.get("/", HealthController.getHealth);

module.exports = { healthRouter };
