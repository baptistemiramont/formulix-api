const express = require("express");

const { router } = require("./router/routes.js");

const app = express();

app.use(express.json())
	.use("/api/v1", router);

module.exports = { app };