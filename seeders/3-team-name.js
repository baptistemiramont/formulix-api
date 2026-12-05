"use strict";

const teams = require("../data/teams.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { findTeamLogo } = require("../utils/functions.js");
const { listTeamNames } = require("../utils/teams.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const insertedTeams = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.TEAMS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const teamIds = new Map(insertedTeams.map(({ id, slug }) => [slug, id]));
		const teamNames = listTeamNames(teams).map(({ teamSlug, name, slug, yearOfStart, yearOfEnd }) => ({
			teamId: teamIds.get(teamSlug),
			name,
			slug,
			logo: findTeamLogo(slug),
			yearOfStart,
			yearOfEnd
		}));

		await queryInterface.bulkInsert(TABLE_NAMES.TEAM_NAMES, teamNames);
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.TEAM_NAMES, null, {});
	}
};
