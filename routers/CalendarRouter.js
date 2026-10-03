const express = require("express");
const { CalendarController } = require("../controllers/CalendarController.js");

const calendarRouter = express.Router();

calendarRouter.get("/next", CalendarController.getNextGrandPrix);

module.exports = { calendarRouter };
