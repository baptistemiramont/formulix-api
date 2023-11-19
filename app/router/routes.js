const express = require("express");

const router = express.Router();

router.get("/teams", (req, res) => {
	res.json({ message: "Get all teams" });
});

module.exports = { router };