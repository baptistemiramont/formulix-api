"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.DriverTeamDetails, {
			driverId: {
				type: Sequelize.INTEGER.UNSIGNED,
				primaryKey: true,
				references: {
					model: TABLE_NAMES.Drivers,
					key: "id"
				},
			},
			teamDetailId: {
				type: Sequelize.INTEGER.UNSIGNED,
				primaryKey: true,
				references: {
					model: TABLE_NAMES.TeamDetails,
					key: "id"
				}
			}
		});
	},
	async down(queryInterface) {
		await queryInterface.dropTable(TABLE_NAMES.DriverTeamDetails);
	}
};