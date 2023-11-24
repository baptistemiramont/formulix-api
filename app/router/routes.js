const express = require("express");
const { TeamController } = require("../controllers/TeamController.js");

const router = express.Router();

router.get("/teams", TeamController.index);

router.get("/teams/:id", TeamController.show);

router.post("/teams", TeamController.create);

router.patch("/teams/:id", TeamController.update);

router.delete("/teams/:id", TeamController.delete);

module.exports = { router };