"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.RACE_RESULTS, {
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
			round: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
			},
			result: {
				type: Sequelize.STRING(3),
				allowNull: false,
			},
			points: {
				type: Sequelize.FLOAT,
				allowNull: false,
			},
			teamName: {
				type: Sequelize.STRING,
				allowNull: false,
			},
			teamSlug: {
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

		// A driver has one Race result per Grand Prix; a season's results are read together
		await queryInterface.addIndex(TABLE_NAMES.RACE_RESULTS, ["season", "round", "driverId"], { unique: true });
	},
	async down(queryInterface) {
		await queryInterface.dropTable(TABLE_NAMES.RACE_RESULTS);
	}
};
