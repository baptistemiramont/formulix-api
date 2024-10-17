"use strict";

const teams = require("../data/teams.json");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface) {
		const date = new Date();

		await queryInterface.bulkInsert("Teams", teams.map(team => ({
			id: team.id,
			name: team.name,
			fullName: team.fullName,
			slug: team.slug,
			worldChampionships: team.worldChampionships,
			firstTeamEntry: team.firstTeamEntry,
			favicon: team.favicon ? team.favicon : "default-team-favicon.png",
			color: team.color,
			createdAt: date,
			updatedAt: date
		})));
	},

	async down(queryInterface) {
		await queryInterface.bulkDelete("Teams", null, {});
	}
};
