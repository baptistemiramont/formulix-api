"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.DRIVERS, {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
			currentTeamId: {
				type: Sequelize.INTEGER.UNSIGNED,
				references: {
					model: TABLE_NAMES.TEAMS,
					key: "id"
				},
			},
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
			slug: {
				type: Sequelize.STRING,
				unique: true,
				validate: {
					notEmpty: true,
				},
			},
			avatar: {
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
			},
			raceNumber: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: true,
			},
			code: {
				type: Sequelize.STRING(3),
				allowNull: true,
			},
			dateOfBirth: {
				type: Sequelize.DATEONLY,
				allowNull: true,
			},
			wikipediaUrl: {
				type: Sequelize.STRING,
				allowNull: true,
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
		await queryInterface.dropTable(TABLE_NAMES.DRIVERS);
	}
};