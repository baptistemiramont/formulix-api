"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

// The tables a later migration renamed keep here the name they had when this one ran

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("DriverTeamDetails", {
			driverId: {
				type: Sequelize.INTEGER.UNSIGNED,
				primaryKey: true,
				references: {
					model: TABLE_NAMES.DRIVERS,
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
		await queryInterface.dropTable("DriverTeamDetails");
	}
};