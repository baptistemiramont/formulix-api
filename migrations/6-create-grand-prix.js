"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.GRANDS_PRIX, {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
			circuitId: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				references: {
					model: TABLE_NAMES.CIRCUITS,
					key: "id",
				},
			},
			season: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
			},
			round: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
			},
			name: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			poleJolpicaId: {
				type: Sequelize.STRING,
				allowNull: true,
			},
			poleName: {
				type: Sequelize.STRING,
				allowNull: true,
			},
			poleSlug: {
				type: Sequelize.STRING,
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
	},
	async down(queryInterface) {
		await queryInterface.dropTable(TABLE_NAMES.GRANDS_PRIX);
	}
};
