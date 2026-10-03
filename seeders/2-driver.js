"use strict";

const drivers = require("../data/drivers.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { findDriverAvatar } = require("../utils/functions.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const teams = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.TEAMS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const teamIds = new Map(teams.map(({ id, slug }) => [slug, id]));

		await queryInterface.bulkInsert(TABLE_NAMES.DRIVERS, drivers.map((driver) => ({
			currentTeamId: teamIds.get(driver.currentTeam) ?? null,
			firstName: driver.firstName,
			lastName: driver.lastName,
			slug: driver.slug,
			avatar: findDriverAvatar(driver.slug),
			country: driver.country,
			worldChampionshipsTitle: driver.worldChampionshipsTitle,
			podiums: driver.podiums,
			grandPrixParticipation: driver.grandPrixParticipation,
			raceNumber: driver.raceNumber ?? null,
			code: driver.code ?? null,
			dateOfBirth: driver.dateOfBirth ?? null,
			wikipediaUrl: driver.wikipediaUrl ?? null
		})));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVERS, null, {});
	}
};
