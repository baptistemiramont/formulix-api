"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		// The team of the car first on the grid: nullable, as the pole position itself is unknown for a car shared in the 1950s
		await queryInterface.addColumn(TABLE_NAMES.GRANDS_PRIX, "poleTeamName", {
			type: Sequelize.STRING,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.GRANDS_PRIX, "poleTeamSlug", {
			type: Sequelize.STRING,
			allowNull: true,
		});
	},
	async down(queryInterface) {
		await queryInterface.removeColumn(TABLE_NAMES.GRANDS_PRIX, "poleTeamSlug");
		await queryInterface.removeColumn(TABLE_NAMES.GRANDS_PRIX, "poleTeamName");
	}
};
