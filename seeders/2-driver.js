"use strict";

const drivers = require("../data/drivers.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { findDriverAvatar } = require("../utils/functions.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const driversToInsert = [];

		for (const driver of drivers) {
			const team = await queryInterface.sequelize.query(
				`SELECT id
				 FROM ${TABLE_NAMES.TEAMS}
				 WHERE slug LIKE '${driver.activeTeam}'`,
				{
					type: Sequelize.QueryTypes.SELECT,
					plain: true
				}
			);

			const currentTeamId = driver.activeTeam ? team.id : null;

			driversToInsert.push({
				currentTeamId,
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
			});
		}

		await queryInterface.bulkInsert(TABLE_NAMES.DRIVERS, driversToInsert);
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.DRIVERS, null, {});
	}
};
