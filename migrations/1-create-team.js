"use strict";

const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAMES.Teams, {
			id: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: false,
				autoIncrement: true,
				primaryKey: true,
			},
			isActive: {
				type: Sequelize.BOOLEAN,
				defaultValue: true,
				allowNull: false,
			},
			name: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			fullName: {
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
			logoFilename: {
				type: Sequelize.STRING,
				allowNull: false,
				validate: {
					notEmpty: true,
				},
			},
			color: {
				type: Sequelize.STRING(6),
				allowNull: false,
				validate: {
					is: {
						args: /^[A-Fa-f0-9]{6}$/,
					},
					notEmpty: true,
				},
			},
			worldChampionships: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					min: 0
				},
			},
			yearOfStart: {
				type: Sequelize.INTEGER.UNSIGNED,
				validate: {
					isInt: true,
					max: new Date().getFullYear(),
				},
			},
			yearOfEnd: {
				type: Sequelize.INTEGER.UNSIGNED,
				allowNull: true,
				validate: {
					isInt: true,
					max: new Date().getFullYear(),
				},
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
		await queryInterface.dropTable(TABLE_NAMES.Teams);
	}
};