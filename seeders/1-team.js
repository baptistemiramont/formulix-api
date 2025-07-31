"use strict";

const teams = require("../data/teams.json");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface) {
		await queryInterface.bulkInsert("Teams", teams.map(team => ({
			isActive: Boolean(!team.yearOfEnd),
			name: team.name,
			fullName: team.fullName,
			slug: team.slug,
			worldChampionships: team.worldChampionships,
			logoFilename: `${team.slug}.png`,
			color: team.color,
			yearOfStart: team.yearOfStart,
			yearOfEnd: team.yearOfEnd
		})));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete("Teams", null, {});
	}
};
