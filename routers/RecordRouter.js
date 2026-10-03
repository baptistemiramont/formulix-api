const express = require("express");
const { RecordController } = require("../controllers/RecordController.js");

const recordRouter = express.Router();

recordRouter.get("/", RecordController.getRecords);

module.exports = { recordRouter };
