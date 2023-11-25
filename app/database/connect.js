/* eslint-disable no-unused-vars */
const { sequelize } = require("./index.js");
const { Driver, Team, Driver_Team } = require("../models/index.js");

async function connect() {
	try {
		await sequelize.authenticate();

		await sequelize.sync();

		console.log("Connection has been established successfully ✅");
	} catch (error) {
		throw new Error("Unable to connect to the database:", error);
	}
}

module.exports = { connect };