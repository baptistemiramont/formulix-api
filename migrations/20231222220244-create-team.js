'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("Teams", {
			name: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			fullName: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			worldChampionships: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					min: 0
				},
			},
			firstTeamEntry: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					min: 0
				},
			},
		});
	},
	async down(queryInterface, Sequelize) {
		await queryInterface.dropTable("Teams");
	}
};