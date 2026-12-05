"use strict";

const drivers = require("../data/drivers.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { findPortrait } = require("../utils/functions.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const teams = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.TEAMS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const teamIds = new Map(teams.map(({ id, slug }) => [slug, id]));

		await queryInterface.bulkInsert(TABLE_NAMES.DRIVERS, drivers.map((driver) => ({
			currentTeamId: teamIds.get(driver.currentTeam) ?? null,
			firstName: driver.firstName,
			lastName: driver.lastName,
			slug: driver.slug,
			portrait: findPortrait(driver.slug),
			nationality: driver.nationality,
			worldTitles: driver.worldTitles,
			podiums: driver.podiums,
			gpStarts: driver.gpStarts,
			fastestLaps: driver.fastestLaps ?? null,
			retirements: driver.retirements ?? null,
			// Inserted without the model, the career goes in as the JSON text the columns hold
			bestFinish: JSON.stringify(driver.bestFinish ?? null),
			firsts: JSON.stringify(driver.firsts ?? null),
			recentForm: JSON.stringify(driver.recentForm ?? null),
			raceNumber: driver.raceNumber ?? null,
			code: driver.code ?? null,
			dateOfBirth: driver.dateOfBirth ?? null,
			wikipediaUrl: driver.wikipediaUrl ?? null
		})));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVERS, null, {});
	}
};
