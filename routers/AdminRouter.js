const express = require("express");
const { FigureController } = require("../controllers/FigureController.js");
const { checkRefreshToken } = require("../middlewares/index.js");

const adminRouter = express.Router();

adminRouter.use(checkRefreshToken);
adminRouter.put("/figures", FigureController.updateFigures);

module.exports = { adminRouter };
