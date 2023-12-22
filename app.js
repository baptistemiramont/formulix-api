const express = require("express");
const cors = require("cors");
const { router } = require("./routers/index.js");

const app = express();

app.use(express.json())
	.use(cors("*"))
	.use("/api/v1", router);

module.exports = { app };