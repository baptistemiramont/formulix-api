const driversTeams = require("../data/drivers-teams.json");

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.bulkInsert("Driver_Teams", driversTeams, {});
	},

	async down(queryInterface, Sequelize) {
		await queryInterface.bulkDelete("Driver_Teams", null, {});
	}
};