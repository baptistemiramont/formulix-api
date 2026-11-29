"use strict";

const circuits = require("../data/circuits.json");
const { TABLE_NAMES } = require("../utils/constants.js");
const { toCircuitRow } = require("../utils/circuits.js");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const rows = circuits.map(toCircuitRow);

		await queryInterface.bulkInsert(TABLE_NAMES.CIRCUITS, rows.map(({ slug, name, locality, country, countryCode, latitude, longitude, isActive }) => {
			return { slug, name, locality, country, countryCode, latitude, longitude, isActive };
		}));

		const insertedCircuits = await queryInterface.sequelize.query(
			`SELECT id, slug
			 FROM ${TABLE_NAMES.CIRCUITS}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const circuitIds = new Map(insertedCircuits.map(({ id, slug }) => [slug, id]));
		const grandsPrix = rows.flatMap(({ slug, grandsPrix }) => grandsPrix.map((grandPrix) => ({ ...grandPrix, circuitId: circuitIds.get(slug) })));

		await queryInterface.bulkInsert(TABLE_NAMES.GRANDS_PRIX, grandsPrix.map(({ circuitId, season, round, name, poleJolpicaId, poleName, poleSlug, poleTeamName, poleTeamSlug }) => {
			return { circuitId, season, round, name, poleJolpicaId, poleName, poleSlug, poleTeamName, poleTeamSlug };
		}));

		const insertedGrandsPrix = await queryInterface.sequelize.query(
			`SELECT id, season, round
			 FROM ${TABLE_NAMES.GRANDS_PRIX}`,
			{ type: Sequelize.QueryTypes.SELECT }
		);
		const grandPrixIds = new Map(insertedGrandsPrix.map(({ id, season, round }) => [`${season}-${round}`, id]));

		await queryInterface.bulkInsert(TABLE_NAMES.GRAND_PRIX_WINNERS, grandsPrix.flatMap(({ season, round, winners }) => {
			return winners.map((winner) => ({ ...winner, grandPrixId: grandPrixIds.get(`${season}-${round}`) }));
		}));
	},
	async down(queryInterface) {
		await queryInterface.bulkDelete(TABLE_NAMES.GRAND_PRIX_WINNERS, null, {});
		await queryInterface.bulkDelete(TABLE_NAMES.GRANDS_PRIX, null, {});
		await queryInterface.bulkDelete(TABLE_NAMES.CIRCUITS, null, {});
	}
};
