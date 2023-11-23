const drivers = require("../data/drivers.json");

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.bulkInsert("Drivers", drivers.map(driver => (
			{
				...driver,
				createdAt: new Date(),
				updatedAt: new Date()
			}
		)), {});
	},

	async down(queryInterface, Sequelize) {
		await queryInterface.bulkDelete("Drivers", null, {});
	}
};