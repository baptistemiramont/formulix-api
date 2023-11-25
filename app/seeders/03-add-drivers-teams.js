const driversTeams = require("../data/drivers-teams.json");

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.bulkInsert("DriverTeams", driversTeams, {});
	},

	async down(queryInterface, Sequelize) {
		await queryInterface.bulkDelete("DriverTeams", null, {});
	}
};