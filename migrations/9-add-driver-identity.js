"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		// The drivers already hold rows: every column stays nullable
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "raceNumber", {
			type: Sequelize.INTEGER.UNSIGNED,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "code", {
			type: Sequelize.STRING(3),
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "dateOfBirth", {
			type: Sequelize.DATEONLY,
			allowNull: true,
		});
		await queryInterface.addColumn(TABLE_NAMES.DRIVERS, "wikipediaUrl", {
			type: Sequelize.STRING,
			allowNull: true,
		});
	},
	async down(queryInterface) {
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "wikipediaUrl");
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "dateOfBirth");
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "code");
		await queryInterface.removeColumn(TABLE_NAMES.DRIVERS, "raceNumber");
	}
};
