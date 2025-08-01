"use strict";

const drivers = require("../data/drivers.json");
const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const driversToInsert = [];

		for (const driver of drivers) {
			const team = await queryInterface.sequelize.query(
				`SELECT id
				 FROM ${TABLE_NAMES.Teams}
				 WHERE slug LIKE '${driver.activeTeam}'`,
				{
					type: Sequelize.QueryTypes.SELECT,
					plain: true
				}
			);

			const currentTeamId = driver.activeTeam ? team.id : null;

			driversToInsert.push({
				currentTeamId,
				firstName: driver.firstName,
				lastName: driver.lastName,
				slug: driver.slug,
				avatar: `${driver.slug}.png`,
				country: driver.country,
				worldChampionshipsTitle: driver.worldChampionshipsTitle,
				podiums: driver.podiums,
				grandPrixParticipation: driver.grandPrixParticipation
			});
		}

		await queryInterface.bulkInsert(TABLE_NAMES.Drivers, driversToInsert);
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.Drivers, null, {});
	}
};
