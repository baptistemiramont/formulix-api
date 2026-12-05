"use strict";

// The tables and columns whose names strayed from the glossary (CONTEXT.md), each with its name there
const TABLES = [
	["TeamDetails", "TeamNames"],
	["DriverTeamDetails", "DriverTeamNames"],
	["Standings", "ConstructorsStandings"],
	["RoundStandings", "ConstructorsRoundStandings"]
];
const COLUMNS = [
	["Drivers", "avatar", "portrait"],
	["Drivers", "country", "nationality"],
	["Drivers", "worldChampionshipsTitle", "worldTitles"],
	["Drivers", "grandPrixParticipation", "gpStarts"],
	["Teams", "worldChampionships", "constructorsTitles"],
	["DriverTeamNames", "teamDetailId", "teamNameId"]
];
// Named after their table or their column when they were added
const INDEXES = [
	["ConstructorsStandings", "standings_team_id_season", "constructors_standings_team_id_season"],
	["ConstructorsRoundStandings", "round_standings_season_round_team_id", "constructors_round_standings_season_round_team_id"],
	["DriverTeamNames", "teamDetailId", "teamNameId"]
];

/** @type {import('sequelize-cli').Migration} */

module.exports = {
	async up(queryInterface) {
		for (const [from, to] of TABLES) {
			await queryInterface.renameTable(from, to);
		}
		// RENAME COLUMN keeps each column's type, keys and constraints as they are
		for (const [table, from, to] of COLUMNS) {
			await queryInterface.sequelize.query(`ALTER TABLE \`${table}\` RENAME COLUMN \`${from}\` TO \`${to}\``);
		}
		for (const [table, from, to] of INDEXES) {
			await queryInterface.sequelize.query(`ALTER TABLE \`${table}\` RENAME INDEX \`${from}\` TO \`${to}\``);
		}
	},
	async down(queryInterface) {
		for (const [table, from, to] of INDEXES) {
			await queryInterface.sequelize.query(`ALTER TABLE \`${table}\` RENAME INDEX \`${to}\` TO \`${from}\``);
		}
		for (const [table, from, to] of COLUMNS) {
			await queryInterface.sequelize.query(`ALTER TABLE \`${table}\` RENAME COLUMN \`${to}\` TO \`${from}\``);
		}
		for (const [from, to] of [...TABLES].reverse()) {
			await queryInterface.renameTable(to, from);
		}
	}
};
