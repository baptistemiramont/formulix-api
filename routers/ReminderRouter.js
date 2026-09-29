const express = require("express");
const { ReminderController } = require("../controllers/ReminderController.js");
const { REMINDERS } = require("../utils/constants.js");

const reminderRouter = express.Router();

reminderRouter.use(express.json({ limit: REMINDERS.BODY_LIMIT }));
reminderRouter.get("/key", ReminderController.getKey);
reminderRouter.put("/subscription", ReminderController.saveSubscription);
reminderRouter.delete("/subscription", ReminderController.deleteSubscription);

module.exports = { reminderRouter };
