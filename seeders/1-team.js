"use strict";

const teams = require("../data/teams.json");
const constructorsStandings = require("../data/constructors-standings.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { countTitles } = require("../utils/standings.js");
const { findTeamLogo } = require("../utils/functions.js");

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface) {
		const standingsBySlug = new Map(constructorsStandings.map(({ slug, standings }) => [slug, standings]));

		await queryInterface.bulkInsert(TABLE_NAMES.TEAMS, teams.map(team => ({
			isActive: Boolean(!team.yearOfEnd),
			name: team.name,
			fullName: team.fullName,
			slug: team.slug,
			constructorsTitles: countTitles(standingsBySlug.get(team.slug) ?? []),
			logo: findTeamLogo(team.slug),
			color: team.color,
			yearOfStart: team.yearOfStart,
			yearOfEnd: team.yearOfEnd
		})));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.TEAMS, null, {});
	}
};
