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

		const slugToId = {};

		for (const { slug, id } of insertedDrivers) {
			slugToId[slug] = id;
		}

		const teams = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.TEAM_DETAILS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);

		for (const driver of drivers) {
			const driverId = slugToId[driver.slug];
			if (!driverId) continue;

			for (const teamSlug of driver.teams) {
				if (!teamSlug) continue;

				const team = teams.find((team) => team.slug === teamSlug);

				if (!team) continue;

				await queryInterface.bulkInsert(TABLE_NAMES.DRIVER_TEAM_DETAILS, [{
					driverId: driverId,
					teamDetailId: team.id
				}], {});
			}
		}
	},

	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVER_TEAM_DETAILS, null, {});
	}
};
