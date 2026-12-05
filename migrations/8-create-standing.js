"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

// The tables a later migration renamed keep here the name they had when this one ran

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("Standings", {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
			teamId: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				references: {
					model: TABLE_NAMES.TEAMS,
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

		// A team has one standing per season
		await queryInterface.addIndex("Standings", ["teamId", "season"], { unique: true });
	},
	async down(queryInterface) {
		await queryInterface.dropTable("Standings");
	}
};
