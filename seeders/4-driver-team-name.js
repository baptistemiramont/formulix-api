"use strict";

const drivers = require("../data/drivers.json");
const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const insertedDrivers = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.DRIVERS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const teamNames = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.TEAM_NAMES}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const driverIds = new Map(insertedDrivers.map(({ id, slug }) => [slug, id]));
		const teamNameIds = new Map(teamNames.map(({ id, slug }) => [slug, id]));
		const rows = drivers.flatMap(({ slug, teamNames: teamNameSlugs }) => teamNameSlugs.map((teamNameSlug) => ({
			driverId: driverIds.get(slug),
			teamNameId: teamNameIds.get(teamNameSlug)
		}))).filter(({ driverId, teamNameId }) => driverId && teamNameId);

		if (rows.length) {
			await queryInterface.bulkInsert(TABLE_NAMES.DRIVER_TEAM_NAMES, rows);
		}
	},

	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVER_TEAM_NAMES, null, {});
	}
};
