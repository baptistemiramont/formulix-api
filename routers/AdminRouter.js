const express = require("express");
const { FigureController } = require("../controllers/FigureController.js");
const { CircuitController } = require("../controllers/CircuitController.js");
const { checkRefreshToken } = require("../middlewares/index.js");
const { ADMIN_BODY_LIMIT } = require("../utils/constants.js");

const adminRouter = express.Router();

adminRouter.use(checkRefreshToken);
// Only the refreshes send a body: it is read once the token is checked
adminRouter.use(express.json({ limit: ADMIN_BODY_LIMIT }));
adminRouter.put("/figures", FigureController.updateFigures);
adminRouter.put("/circuits", CircuitController.replaceCircuits);

module.exports = { adminRouter };
