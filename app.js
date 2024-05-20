const express = require("express");
const cors = require("cors");
const path = require("path");
const { router } = require("./routers/index.js");

const app = express();

app.use(express.json())
	.use(cors("*"))
	.use("/api/v1", router)
	.use("/assets/images", express.static(path.join(__dirname, "assets/images")));

module.exports = { app };