"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

// The tables a later migration renamed keep here the name they had when this one ran

const STANDING_TABLES = ["Standings", TABLE_NAMES.DRIVER_STANDINGS];

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		// The standings already hold rows: none is clinched until a refresh tells a running season's leader can no longer be caught
		for (const table of STANDING_TABLES) {
			await queryInterface.addColumn(table, "isClinched", {
				type: Sequelize.BOOLEAN,
				allowNull: false,
				defaultValue: false,
			});
		}
	},
	async down(queryInterface) {
		for (const table of STANDING_TABLES) {
			await queryInterface.removeColumn(table, "isClinched");
		}
	}
};
