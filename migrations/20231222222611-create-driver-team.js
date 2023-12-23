'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("Driver_Teams", {
			driverId: {
				type: Sequelize.INTEGER.UNSIGNED,
				primaryKey: true,
				references: { model: "Drivers", key: "id" },
			},
			teamId: {
				type: Sequelize.INTEGER.UNSIGNED,
				primaryKey: true,
				references: { model: "Teams", key: "id" },
			},
			isActive: {
				type: Sequelize.BOOLEAN,
				allowNull: false,
				defaultValue: false
			}
		});
	},
	async down(queryInterface, Sequelize) {
		await queryInterface.dropTable("Driver_Teams");
	}
};