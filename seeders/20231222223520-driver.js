"use strict";

const drivers = require("../data/drivers.json");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const date = new Date();

		await queryInterface.bulkInsert("Drivers", drivers.map(driver => ({
			firstName: driver.firstName,
			lastName: driver.lastName,
			slug: driver.slug,
			avatar: driver.avatar ? driver.avatar : "default-driver-avatar.avif",
			country: driver.country,
			worldChampionshipsTitle: driver.worldChampionshipsTitle,
			podiums: driver.podiums,
			grandPrixParticipation: driver.grandPrixParticipation,
			createdAt: date,
			updatedAt: date
		})));

		const insertedDrivers = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM Drivers`,
			{ type: Sequelize.QueryTypes.SELECT }
		);

		const slugToId = {};

		for (const d of insertedDrivers) {
			slugToId[d.slug] = d.id;
		}

		const teams = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM Teams`,
			{ type: Sequelize.QueryTypes.SELECT }
		);

		for (const driver of drivers) {
			const driverId = slugToId[driver.slug];
			if (!driverId) continue;

			for (const teamSlug of driver.teams) {
				if (!teamSlug) continue;

				const team = teams.find((team) => team.slug === teamSlug);

				if (!team) continue;

				await queryInterface.bulkInsert("Driver_Teams", [{
					teamId: team.id,
					driverId: driverId,
					isActive: driver.activeTeam === teamSlug
				}], {});
			}
		}
	},

	async down(queryInterface) {
		await queryInterface.bulkDelete("Driver_Teams", null, {});
		await queryInterface.bulkDelete("Drivers", null, {});
	}
};
