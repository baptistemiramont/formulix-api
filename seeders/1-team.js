"use strict";

const teams = require("../data/teams.json");
const standings = require("../data/standings.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { countConstructorsTitles } = require("../utils/standings.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface) {
		const standingsBySlug = new Map(standings.map(({ slug, standings }) => [slug, standings]));

		await queryInterface.bulkInsert(TABLE_NAMES.TEAMS, teams.map(team => ({
			isActive: Boolean(!team.yearOfEnd),
			name: team.name,
			fullName: team.fullName,
			slug: team.slug,
			worldChampionships: countConstructorsTitles(standingsBySlug.get(team.slug) ?? []),
			logo: `${team.slug}.png`,
			color: team.color,
			yearOfStart: team.yearOfStart,
			yearOfEnd: team.yearOfEnd
		})));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.TEAMS, null, {});
	}
};
