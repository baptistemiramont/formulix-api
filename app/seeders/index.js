const teams = require("../data/teams.json");
const drivers = require("../data/drivers.json");

module.exports = {
	async up(queryInterface, Sequelize) {
		const date = new Date();

		await queryInterface.bulkInsert("Drivers", drivers.map(driver => ({
			id: driver.id,
			firstName: driver.firstName,
			lastName: driver.lastName,
			country: driver.country,
			worldChampionshipsTitle: driver.worldChampionshipsTitle,
			podiums: driver.podiums,
			grandPrixParticipation: driver.grandPrixParticipation,
			createdAt: date,
			updatedAt: date
		})), {});

		await queryInterface.bulkInsert("Teams", teams.map(team => ({
			id: team.id,
			name: team.name,
			fullName: team.fullName,
			worldChampionships: team.worldChampionships,
			firstTeamEntry: team.firstTeamEntry,
			createdAt: date,
			updatedAt: date
		})), {});

		for (const driver of drivers) {
			for (const teamId of driver["teams"]) {
				await queryInterface.bulkInsert("Driver_Teams", [{
					teamId: teamId,
					driverId: driver.id,
					isActive: teamId === driver.activeTeam,
				}], {});
			}
		}
	},

	async down(queryInterface, Sequelize) {
		await queryInterface.bulkDelete("Drivers", null, {});
		await queryInterface.bulkDelete("Teams", null, {});
		await queryInterface.bulkDelete("Driver_Teams", null, {});
	}
};