"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

// The tables a later migration renamed keep here the name they had when this one ran

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable("TeamDetails", {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
			teamId: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				references: {
					model: TABLE_NAMES.TEAMS,
					key: "id",
				}
			},
			name: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			slug: {
				type: Sequelize.STRING,
				unique: true,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			logo: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			yearOfStart: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				validate: {
					isInt: true,
					max: new Date().getFullYear(),
				},
			},
			yearOfEnd: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					max: new Date().getFullYear(),
				},
			},
			createdAt: {
				type: Sequelize.DATE,
				allowNull: false,
				defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
			},
			updatedAt: {
				type: Sequelize.DATE,
				allowNull: false,
				defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
			}
		});
	},
	async down(queryInterface) {
		await queryInterface.dropTable("TeamDetails");
	}
};