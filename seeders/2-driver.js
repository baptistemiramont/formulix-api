"use strict";

const drivers = require("../data/drivers.json");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const driversToInsert = [];

		for (const driver of drivers) {
			const team = await queryInterface.sequelize.query(
				`SELECT id
				 FROM Teams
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

		await queryInterface.bulkInsert("Drivers", driversToInsert);
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete("Drivers", null, {});
	}
};
