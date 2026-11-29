"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		// The drivers already hold rows: every column stays nullable, the seed fills them right after
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "fastestLaps", {
			type: Sequelize.INTEGER.UNSIGNED,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "retirements", {
			type: Sequelize.INTEGER.UNSIGNED,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "bestFinish", {
			type: Sequelize.JSON,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "firsts", {
			type: Sequelize.JSON,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "recentForm", {
			type: Sequelize.JSON,
			allowNull: true,
		});
	},
	async down(queryInterface) {
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "recentForm");
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "firsts");
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "bestFinish");
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "retirements");
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "fastestLaps");
	}
};
