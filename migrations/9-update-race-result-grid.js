"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		// The results already hold rows: the column stays nullable, the seed fills it right after
		await queryInterface.addColumn(TABLE_NAMES.RACE_RESULTS, "grid", {
			type: Sequelize.INTEGER.UNSIGNED,
			allowNull: true,
		});
	},
	async down(queryInterface) {
		await queryInterface.removeColumn(TABLE_NAMES.RACE_RESULTS, "grid");
	}
};
