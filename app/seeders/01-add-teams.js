const teams = require("../data/teams.json");

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.bulkInsert("Teams", teams.map(team => (
			{
				...team,
				createdAt: new Date(),
				updatedAt: new Date()
			}
		)), {});
	},

	async down(queryInterface, Sequelize) {
		await queryInterface.bulkDelete("Teams", null, {});
	}
};
