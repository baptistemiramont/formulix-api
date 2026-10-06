const express = require("express");
const { OfflineController } = require("../controllers/OfflineController.js");

const offlineRouter = express.Router();

offlineRouter.get("/", OfflineController.getOfflineCopy);

module.exports = { offlineRouter };
