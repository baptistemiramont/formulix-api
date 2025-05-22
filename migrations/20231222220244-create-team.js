"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("Teams", {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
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
			slug: {
				type: Sequelize.STRING,
				unique: true,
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
			favicon: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			color: {
				type: Sequelize.STRING(6),
				allowNull: false,
				validate: {
					is: {
						args: /^[A-Fa-f0-9]{6}$/,
					},
					notEmpty: true,
				},
			},
			createdAt: {
				type: Sequelize.DATE,
				allowNull: false,
				defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
			},
			updatedAt: {
				type: Sequelize.DATE,
				allowNull: false,
				defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
			},
		});
	},
	async down(queryInterface) {
		await queryInterface.dropTable("Teams");
	}
};