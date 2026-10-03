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
		const teamDetails = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.TEAM_DETAILS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const driverIds = new Map(insertedDrivers.map(({ id, slug }) => [slug, id]));
		const teamDetailIds = new Map(teamDetails.map(({ id, slug }) => [slug, id]));
		const rows = drivers.flatMap(({ slug, teams }) => teams.map((teamSlug) => ({
			driverId: driverIds.get(slug),
			teamDetailId: teamDetailIds.get(teamSlug)
		}))).filter(({ driverId, teamDetailId }) => driverId && teamDetailId);

		if (rows.length) {
			await queryInterface.bulkInsert(TABLE_NAMES.DRIVER_TEAM_DETAILS, rows);
		}
	},

	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVER_TEAM_DETAILS, null, {});
	}
};
