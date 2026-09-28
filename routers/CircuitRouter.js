const express = require("express");
const { CircuitController } = require("../controllers/CircuitController.js");

const circuitRouter = express.Router();

circuitRouter.get("/", CircuitController.getCircuits);
circuitRouter.get("/:slug", CircuitController.getCircuit);

module.exports = { circuitRouter };
