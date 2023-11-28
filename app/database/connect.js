const { db } = require("../models/index.js");

async function connect() {
	try {
		await db.sequelize.authenticate();

		await db.sequelize.sync();

		console.log("Connection has been established successfully ✅");
	} catch (error) {
		throw new Error("Unable to connect to the database:", error);
	}
}

module.exports = { connect };