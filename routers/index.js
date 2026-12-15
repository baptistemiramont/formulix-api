const express = require("express");
const { driverRouter } = require("./DriverRouter.js");
const { teamRouter } = require("./TeamRouter.js");
const { circuitRouter } = require("./CircuitRouter.js");
const { standingRouter } = require("./StandingRouter.js");
const { calendarRouter } = require("./CalendarRouter.js");
const { recordRouter } = require("./RecordRouter.js");
const { reminderRouter } = require("./ReminderRouter.js");
const { offlineRouter } = require("./OfflineRouter.js");
const { adminRouter } = require("./AdminRouter.js");
const { healthRouter } = require("./HealthRouter.js");
const { checkToken } = require("../middlewares/index.js");

const router = express.Router();

// Protected by its own token, not by the API key the app ships
router.use("/admin", adminRouter);
// Open to anyone, the container's healthcheck holding no key: it tells nothing of the data
router.use("/health", healthRouter);
router.use(checkToken);
router.use("/drivers", driverRouter);
router.use("/teams", teamRouter);
router.use("/circuits", circuitRouter);
router.use("/standings", standingRouter);
router.use("/calendar", calendarRouter);
router.use("/records", recordRouter);
router.use("/reminders", reminderRouter);
router.use("/offline", offlineRouter);

module.exports = { router };
