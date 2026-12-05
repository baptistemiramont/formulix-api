"use strict";

const constructorsStandings = require("../data/constructors-standings.json");
const { TABLE_NAMES } = require("../utils/constants.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const insertedTeams = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.TEAMS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const teamIds = new Map(insertedTeams.map(({ id, slug }) => [slug, id]));

		await queryInterface.bulkInsert(TABLE_NAMES.CONSTRUCTORS_STANDINGS, constructorsStandings.flatMap(({ slug, standings }) => {
			return standings.map((standing) => ({ ...standing, teamId: teamIds.get(slug) }));
		}));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.CONSTRUCTORS_STANDINGS, null, {});
	}
};
