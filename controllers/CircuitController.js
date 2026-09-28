const { Circuit, GrandPrix, GrandPrixWinner, sequelize } = require("../models/index.js");
const { computeCircuitRecord, isValidCircuit, toCircuitRow, fromGrandPrixRow } = require("../utils/circuits.js");

/**
 * Leaves the Jolpica id out of a driver, only used to tell drivers apart
 * @param {{ jolpicaId: string, name: string, slug: string|null }} driver - The driver
 * @returns {{ name: string, slug: string|null }} The driver, as the app sees them
 */
function withoutJolpicaId({ name, slug }) {
	return { name, slug };
}

const CircuitController = {
	async getCircuits(req, res) {
		try {
			const circuits = await Circuit.findAll({
				include: [
					{
						model: GrandPrix,
						as: "grandsPrix",
						attributes: ["season"]
					}
				]
			});

			if (!circuits.length) {
				return res.status(404).json({ message: "No circuit found" });
			}

			const sortedCircuits = circuits.map((circuit) => {
				const { id, isActive, name, slug, locality, country, countryCode, grandsPrix } = circuit.toJSON();
				const seasons = grandsPrix.map(({ season }) => season);

				return {
					id,
					isActive,
					name,
					slug,
					locality,
					country,
					countryCode,
					grandsPrixCount: seasons.length,
					firstSeason: seasons.length ? Math.min(...seasons) : null,
					lastSeason: seasons.length ? Math.max(...seasons) : null
				};
			}).sort((a, b) => {
				if (a.isActive && !b.isActive) return -1;
				if (!a.isActive && b.isActive) return 1;
				return a.name.localeCompare(b.name);
			});

			return res.status(200).json({
				message: "ok",
				data: sortedCircuits
			});
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
	async getCircuit(req, res) {
		try {
			const circuit = await Circuit.findOne({
				where: { slug: req.params.slug },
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

			if (circuit === null) {
				return res.status(404).json({ message: "No circuit found" });
			}

			const { id, isActive, name, slug, locality, country, countryCode, grandsPrix: grandPrixRows } = circuit.toJSON();
			const grandsPrix = grandPrixRows.map(fromGrandPrixRow);
			const { mostWins, mostPoles, ...record } = computeCircuitRecord(grandsPrix);

			return res.status(200).json({
				message: "ok",
				data: {
					id,
					isActive,
					name,
					slug,
					locality,
					country,
					countryCode,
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
				}
			});
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
	async replaceCircuits(req, res) {
		try {
			const { circuits } = req.body || {};

			// An empty list would wipe the circuits out: a failed fetch, not a season without circuits
			if (!Array.isArray(circuits) || !circuits.length || !circuits.every(isValidCircuit)) {
				return res.status(400).json({
					message: "Circuits must be a non-empty list of { slug, name, locality, country, countryCode, isActive, grandsPrix }"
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
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
};

module.exports = { CircuitController };
