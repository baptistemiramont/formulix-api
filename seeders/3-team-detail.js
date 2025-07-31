"use strict";

const teams = require("../data/teams.json");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const teamDetailsToInsert = [];

		for (const { name, slug, yearOfStart, yearOfEnd, formerNames } of teams) {
			const { id: teamId } = await queryInterface.sequelize.query(
				`SELECT id
				 FROM Teams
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
				logoFilename: `${team.slug}.png`,
				yearOfStart: team.yearOfStart,
				yearOfEnd: team.yearOfEnd
			}));

			teamDetailsToInsert.push(...teamDetails);
		}

		await queryInterface.bulkInsert("TeamDetails", teamDetailsToInsert);
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete("TeamDetails", null, {});
	}
};
