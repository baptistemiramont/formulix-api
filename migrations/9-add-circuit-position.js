"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		// The circuits already hold rows: the columns stay nullable, the seed fills them right after
		await queryInterface.addColumn(TABLE_NAMES.CIRCUITS, "latitude", {
			type: Sequelize.DOUBLE,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.CIRCUITS, "longitude", {
			type: Sequelize.DOUBLE,
			allowNull: true,
		});
	},
	async down(queryInterface) {
		await queryInterface.removeColumn(TABLE_NAMES.CIRCUITS, "longitude");
		await queryInterface.removeColumn(TABLE_NAMES.CIRCUITS, "latitude");
	}
};
