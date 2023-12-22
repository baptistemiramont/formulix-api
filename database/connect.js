const { sequelize } = require("../models/index.js");

async function connect() {
	try {
		await sequelize.authenticate();

		console.log("Connection has been established successfully ✅");
	} catch (error) {
		throw new Error("Unable to connect to the database:", error);
	}
}

module.exports = { connect };