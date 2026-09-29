"use strict";

const driverStandings = require("../data/driver-standings.json");
const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const insertedDrivers = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.DRIVERS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const driverIds = new Map(insertedDrivers.map(({ id, slug }) => [slug, id]));

		await queryInterface.bulkInsert(TABLE_NAMES.DRIVER_STANDINGS, driverStandings.flatMap(({ slug, standings }) => {
			// Inserted without the model, the teams go in as the JSON text the column holds
			return standings.map(({ teams, ...standing }) => ({ ...standing, teams: JSON.stringify(teams), driverId: driverIds.get(slug) }));
		}));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVER_STANDINGS, null, {});
	}
};
