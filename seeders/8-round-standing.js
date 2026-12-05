"use strict";

const driverRoundStandings = require("../data/driver-round-standings.json");
const constructorsRoundStandings = require("../data/constructors-round-standings.json");
const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const [insertedTeams, insertedDrivers] = await Promise.all([TABLE_NAMES.TEAMS, TABLE_NAMES.DRIVERS].map((table) => {
			return queryInterface.sequelize.query(
				`SELECT id, slug
				 FROM ${table}`,
				{ type: Sequelize.QueryTypes.SELECT }
			);
		}));
		const teamIds = new Map(insertedTeams.map(({ id, slug }) => [slug, id]));
		const driverIds = new Map(insertedDrivers.map(({ id, slug }) => [slug, id]));

		await queryInterface.bulkInsert(TABLE_NAMES.CONSTRUCTORS_ROUND_STANDINGS, constructorsRoundStandings.flatMap(({ slug, standings }) => {
			return standings.map((standing) => ({ ...standing, teamId: teamIds.get(slug) }));
		}));
		// A rookie the snapshot knows before data/drivers.json does is left out until the drivers' snapshot lists them
		await queryInterface.bulkInsert(TABLE_NAMES.DRIVER_ROUND_STANDINGS, driverRoundStandings.filter(({ slug }) => driverIds.has(slug)).flatMap(({ slug, standings }) => {
			return standings.map((standing) => ({ ...standing, driverId: driverIds.get(slug) }));
		}));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVER_ROUND_STANDINGS, null, {});
		await queryInterface.bulkDelete(TABLE_NAMES.CONSTRUCTORS_ROUND_STANDINGS, null, {});
	}
};
