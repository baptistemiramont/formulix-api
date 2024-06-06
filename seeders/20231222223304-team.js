"use strict";

const teams = require("../data/teams.json");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const date = new Date();

		await queryInterface.bulkInsert("Teams", teams.map(team => ({
			id: team.id,
			name: team.name,
			fullName: team.fullName,
			slug: team.slug,
			worldChampionships: team.worldChampionships,
			firstTeamEntry: team.firstTeamEntry,
			favicon: team.favicon,
			color: team.color,
			createdAt: date,
			updatedAt: date
		})), {});
	},

	async down(queryInterface, Sequelize) {
		await queryInterface.bulkDelete("Teams", null, {});
	}
};
