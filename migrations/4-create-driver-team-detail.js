"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("Driver_Team_Details", {
			driverId: {
				type: Sequelize.INTEGER.UNSIGNED,
				primaryKey: true,
				references: {
					model: "Drivers",
					key: "id"
				},
			},
			teamDetailId: {
				type: Sequelize.INTEGER.UNSIGNED,
				primaryKey: true,
				references: {
					model: "TeamDetails",
					key: "id"
				}
			}
		});
	},
	async down(queryInterface) {
		await queryInterface.dropTable("Driver_Team_Details");
	}
};