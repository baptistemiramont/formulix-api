"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.DRIVER_TEAM_DETAILS, {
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
					model: TABLE_NAMES.TEAM_DETAILS,
					key: "id"
				}
			}
		});
	},
	async down(queryInterface) {
		await queryInterface.dropTable(TABLE_NAMES.DRIVER_TEAM_DETAILS);
	}
};