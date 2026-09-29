"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.DRIVER_STANDINGS, {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
			driverId: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				references: {
					model: TABLE_NAMES.DRIVERS,
					key: "id",
				},
			},
			season: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
			},
			position: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: true,
			},
			points: {
				type: Sequelize.FLOAT,
				allowNull: false,
			},
			wins: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
			},
			isExcluded: {
				type: Sequelize.BOOLEAN,
				allowNull: false,
			},
			isFinal: {
				type: Sequelize.BOOLEAN,
				allowNull: false,
			},
			teams: {
				type: Sequelize.JSON,
				allowNull: false,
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

		// A driver has one standing per season
		await queryInterface.addIndex(TABLE_NAMES.DRIVER_STANDINGS, ["driverId", "season"], { unique: true });
	},
	async down(queryInterface) {
		await queryInterface.dropTable(TABLE_NAMES.DRIVER_STANDINGS);
	}
};
