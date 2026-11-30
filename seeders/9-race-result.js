"use strict";

const raceResults = require("../data/race-results.json");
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

		// A rookie the snapshot knows before data/drivers.json does is left out until the drivers' snapshot lists them
		await queryInterface.bulkInsert(TABLE_NAMES.RACE_RESULTS, raceResults.filter(({ slug }) => driverIds.has(slug)).flatMap(({ slug, results }) => {
			return results.map(({ season, round, result, points, grid, team }) => ({
				driverId: driverIds.get(slug),
				season,
				round,
				result,
				points,
				grid,
				teamName: team.name,
				teamSlug: team.slug
			}));
		}));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.RACE_RESULTS, null, {});
	}
};
