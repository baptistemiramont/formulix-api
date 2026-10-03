"use strict";

const teams = require("../data/teams.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { findTeamLogo } = require("../utils/functions.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const teamDetailsToInsert = [];

		for (const { name, slug, yearOfStart, yearOfEnd, formerNames } of teams) {
			const { id: teamId } = await queryInterface.sequelize.query(
				`SELECT id
				 FROM ${TABLE_NAMES.TEAMS}
				 WHERE slug LIKE '${slug}'`,
				{
					type: Sequelize.QueryTypes.SELECT,
					plain: true
				}
			);

			// Here we push the current team identity
			formerNames.push({
				name,
				slug,
				yearOfStart: formerNames.length > 0 ? formerNames.at(-1).yearOfEnd + 1 : yearOfStart,
				yearOfEnd: yearOfEnd ? yearOfEnd : null
			});

			const teamDetails = formerNames.map((team) => ({
				teamId,
				name: team.name,
				slug: team.slug,
				logo: findTeamLogo(team.slug),
				yearOfStart: team.yearOfStart,
				yearOfEnd: team.yearOfEnd
			}));

			teamDetailsToInsert.push(...teamDetails);
		}

		await queryInterface.bulkInsert(TABLE_NAMES.TEAM_DETAILS, teamDetailsToInsert);
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.TEAM_DETAILS, null, {});
	}
};
