const { Op } = require("sequelize");
const { Circuit, GrandPrix, GrandPrixWinner, sequelize } = require("../models/index.js");
const { CACHE } = require("../utils/constants.js");
const { computeCircuitRecord, isValidCircuit, toCircuitRow, fromGrandPrixRow } = require("../utils/circuits.js");
const { LIST_SPECS, listItems } = require("../utils/lists.js");

/**
 * Leaves the Jolpica id out of a driver, only used to tell drivers apart
 * @param {{ jolpicaId: string, name: string, slug: string|null }} driver - The driver
 * @returns {{ name: string, slug: string|null }} The driver, as the app sees them
 */
function withoutJolpicaId({ name, slug }) {
	return { name, slug };
}

/**
 * Lists every circuit, in the order the app shows them: the active ones first, then by name
 * @returns {Promise<object[]>} The circuits, each with the count and span of the Grands Prix it hosted
 */
async function listCircuits() {
	// The database counts the Grands Prix of each circuit: a row per circuit comes back, not one per Grand Prix
	const circuits = await Circuit.findAll({
		attributes: {
			include: [
				[sequelize.fn("COUNT", sequelize.col("grandsPrix.id")), "grandsPrixCount"],
				[sequelize.fn("MIN", sequelize.col("grandsPrix.season")), "firstSeason"],
				[sequelize.fn("MAX", sequelize.col("grandsPrix.season")), "lastSeason"]
			]
		},
		include: [
			{
				model: GrandPrix,
				as: "grandsPrix",
				attributes: []
			}
		],
		group: ["Circuit.id"]
	});

	return circuits.map((circuit) => {
		const { id, isActive, name, slug, locality, country, countryCode, latitude, longitude, grandsPrixCount, firstSeason, lastSeason } = circuit.toJSON();

		return {
			id,
			isActive,
			name,
			slug,
			locality,
			country,
			countryCode,
			latitude,
			longitude,
			grandsPrixCount,
			firstSeason,
			lastSeason
		};
	}).sort((a, b) => {
		if (a.isActive && !b.isActive) return -1;
		if (!a.isActive && b.isActive) return 1;
		return a.name.localeCompare(b.name);
	});
}

/**
 * Finds what a circuit's page shows: its record and every Grand Prix it hosted
 * @param {string} circuitSlug - The circuit's slug
 * @returns {Promise<object|null>} The circuit, or null when no circuit has this slug
 */
async function findCircuit(circuitSlug) {
	const circuit = await Circuit.findOne({
		where: { slug: circuitSlug },
		include: [
			{
				model: GrandPrix,
				as: "grandsPrix",
				include: [
					{
						model: GrandPrixWinner,
						as: "winners"
					}
				]
			}
		],
		order: [
			[{ model: GrandPrix, as: "grandsPrix" }, "season", "ASC"],
			[{ model: GrandPrix, as: "grandsPrix" }, "round", "ASC"],
			[{ model: GrandPrix, as: "grandsPrix" }, { model: GrandPrixWinner, as: "winners" }, "id", "ASC"]
		]
	});

	if (circuit === null) return null;

	const { id, isActive, name, slug, locality, country, countryCode, latitude, longitude, grandsPrix: grandPrixRows } = circuit.toJSON();
	const grandsPrix = grandPrixRows.map(fromGrandPrixRow);
	const { mostWins, mostPoles, ...record } = computeCircuitRecord(grandsPrix);

	return {
		id,
		isActive,
		name,
		slug,
		locality,
		country,
		countryCode,
		latitude,
		longitude,
		...record,
		mostWins,
		mostPoles,
		// The latest first, as the app lists them
		grandsPrix: grandsPrix.reverse().map(({ season, round, name, pole, winners }) => ({
			season,
			round,
			name,
			pole: pole && withoutJolpicaId(pole),
			winners: winners.map((winner) => ({ ...withoutJolpicaId(winner), team: winner.team }))
		}))
	};
}

/**
 * Finds the Grands Prix a driver or a team won or started from pole position
 * @param {{ winner: object, pole: object }} where - The winners and the pole positions that count, e.g. { winner: { driverSlug }, pole: { poleSlug } }
 * @returns {Promise<object[]>} The Grands Prix, as fromGrandPrixRow returns them, each with its circuit's name, slug and countryCode
 */
async function findWonOrPoleGrandsPrix({ winner, pole }) {
	const wins = await GrandPrixWinner.findAll({ attributes: ["grandPrixId"], where: winner, raw: true });
	const grandsPrix = await GrandPrix.findAll({
		where: { [Op.or]: [{ id: wins.map(({ grandPrixId }) => grandPrixId) }, pole] },
		include: [
			{
				model: GrandPrixWinner,
				as: "winners"
			},
			{
				model: Circuit,
				attributes: ["name", "slug", "countryCode"]
			}
		],
		order: [[{ model: GrandPrixWinner, as: "winners" }, "id", "ASC"]]
	});

	return grandsPrix.map((grandPrix) => {
		const { Circuit: { name, slug, countryCode }, ...row } = grandPrix.toJSON();

		return { ...fromGrandPrixRow(row), circuit: { name, slug, countryCode } };
	});
}

const CircuitController = {
	async getCircuits(req, res, next) {
		try {
			const circuits = await listCircuits();

			if (!circuits.length) {
				return res.status(404).json({ message: "No circuit found" });
			}

			const list = listItems(circuits, req.query, LIST_SPECS.circuits);

			if (list.error) {
				return res.status(400).json({ message: list.error });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				...list
			});
		} catch (error) {
			return next(error);
		}
	},
	async getCircuit(req, res, next) {
		try {
			const circuit = await findCircuit(req.params.slug);

			if (circuit === null) {
				return res.status(404).json({ message: "No circuit found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: circuit
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceCircuits(req, res, next) {
		try {
			const { circuits } = req.body || {};

			// An empty list would wipe the circuits out: a failed fetch, not a season without circuits
			if (!Array.isArray(circuits) || !circuits.length || !circuits.every(isValidCircuit)) {
				return res.status(400).json({
					message: "Circuits must be a non-empty list of { slug, name, locality, country, countryCode, latitude, longitude, isActive, grandsPrix }"
				});
			}

			const before = {
				circuits: await Circuit.count(),
				grandsPrix: await GrandPrix.count()
			};

			await sequelize.transaction(async (transaction) => {
				await GrandPrixWinner.destroy({ where: {}, transaction });
				await GrandPrix.destroy({ where: {}, transaction });
				await Circuit.destroy({ where: {}, transaction });
				await Circuit.bulkCreate(circuits.map(toCircuitRow), {
					include: [
						{
							model: GrandPrix,
							as: "grandsPrix",
							include: [
								{
									model: GrandPrixWinner,
									as: "winners"
								}
							]
						}
					],
					transaction
				});
			});

			return res.status(200).json({
				message: "ok",
				data: {
					circuits: [before.circuits, circuits.length],
					grandsPrix: [before.grandsPrix, circuits.reduce((count, { grandsPrix }) => count + grandsPrix.length, 0)]
				}
			});
		} catch (error) {
			return next(error);
		}
	},
};

module.exports = { CircuitController, listCircuits, findCircuit, findWonOrPoleGrandsPrix };
