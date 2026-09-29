const { Driver, sequelize } = require("../models/index.js");
const { FIGURE_FIELDS, isValidDriverFigures } = require("../utils/figures.js");
const { IDENTITY_FIELDS, isValidDriverIdentity } = require("../utils/identity.js");

// The refresh brings a driver's identity along with their figures
const REFRESHED_FIELDS = [...FIGURE_FIELDS, ...IDENTITY_FIELDS];

const FigureController = {
	async updateFigures(req, res) {
		try {
			const { figures } = req.body || {};

			if (!Array.isArray(figures) || !figures.every((entry) => isValidDriverFigures(entry) && isValidDriverIdentity(entry))) {
				return res.status(400).json({
					message: "Figures must be a list of { slug, podiums, grandPrixParticipation, worldChampionshipsTitle, raceNumber, code, dateOfBirth, wikipediaUrl }"
				});
			}

			const drivers = await Driver.findAll({
				where: { slug: figures.map(({ slug }) => slug) }
			});
			const driversBySlug = new Map(drivers.map((driver) => [driver.slug, driver]));

			const updated = [];
			const unchanged = [];
			const unknown = [];

			await sequelize.transaction(async (transaction) => {
				for (const entry of figures) {
					const driver = driversBySlug.get(entry.slug);

					if (!driver) {
						unknown.push(entry.slug);
						continue;
					}

					const changes = REFRESHED_FIELDS.filter((field) => driver[field] !== entry[field]);

					if (!changes.length) {
						unchanged.push(entry.slug);
						continue;
					}

					updated.push({
						slug: entry.slug,
						changes: Object.fromEntries(changes.map((field) => [field, [driver[field], entry[field]]]))
					});

					await driver.update(
						Object.fromEntries(REFRESHED_FIELDS.map((field) => [field, entry[field]])),
						{ transaction }
					);
				}
			});

			return res.status(200).json({
				message: "ok",
				data: { updated, unchanged, unknown }
			});
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
};

module.exports = { FigureController };
