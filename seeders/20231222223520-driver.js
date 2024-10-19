"use strict";

const drivers = require("../data/drivers.json");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const date = new Date();

		await queryInterface.bulkInsert("Drivers", drivers.map(driver => ({
			firstName: driver.firstName,
			lastName: driver.lastName,
			avatar: driver.avatar ? driver.avatar : "default-driver-avatar.avif",
			country: driver.country,
			worldChampionshipsTitle: driver.worldChampionshipsTitle,
			podiums: driver.podiums,
			grandPrixParticipation: driver.grandPrixParticipation,
			createdAt: date,
			updatedAt: date
		})));

		const insertedDriverIds = await queryInterface.sequelize.query(
			`SELECT id
			 FROM Drivers`,
			{ type: Sequelize.QueryTypes.SELECT }
		);

		const driversWithIds = drivers.map((driver, index) => ({
			...driver,
			id: insertedDriverIds[index].id
		}));


		const teams = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM Teams`,
			{ type: Sequelize.QueryTypes.SELECT }
		);

		for (const driver of driversWithIds) {
			for (const teamSlug of driver.teams) {
				if (teamSlug === "none") continue;

				const { id: teamId } = teams.find((team) => team.slug === teamSlug);

				await queryInterface.bulkInsert("Driver_Teams", [{
					teamId: teamId,
					driverId: driver.id,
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
