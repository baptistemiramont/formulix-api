"use strict";

const { TABLE_NAMES, REMINDERS } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.SUBSCRIPTIONS, {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
			endpoint: {
				type: Sequelize.STRING(REMINDERS.ENDPOINT_MAX_LENGTH),
				allowNull: false,
			},
			p256dh: {
				type: Sequelize.STRING,
				allowNull: false,
			},
			auth: {
				type: Sequelize.STRING,
				allowNull: false,
			},
			timeZone: {
				type: Sequelize.STRING(64),
				allowNull: false,
			},
			remindedSeason: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: true,
			},
			remindedRound: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: true,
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

		// A device subscribes once: sending its subscription again updates it
		await queryInterface.addIndex(TABLE_NAMES.SUBSCRIPTIONS, ["endpoint"], { unique: true });
	},
	async down(queryInterface) {
		await queryInterface.dropTable(TABLE_NAMES.SUBSCRIPTIONS);
	}
};
