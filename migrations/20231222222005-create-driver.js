'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("Drivers", {
			firstName: {
				type: Sequelize.STRING,
				validate: {
					notEmpty: true,
				},
			},
			lastName: {
				type: Sequelize.STRING,
				validate: {
					notEmpty: true,
				},
			},
			country: {
				type: Sequelize.STRING,
				validate: {
					notEmpty: true,
				},
			},
			worldChampionshipsTitle: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					min: 0
				},
			},
			podiums: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					min: 0
				},
			},
			grandPrixParticipation: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					min: 0
				},
			}
		});
	},
	async down(queryInterface, Sequelize) {
		await queryInterface.dropTable("Drivers");
	}
};