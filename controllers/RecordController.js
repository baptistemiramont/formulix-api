const { Op, col, fn } = require("sequelize");
const { Circuit, Driver, GrandPrix, GrandPrixWinner, Team } = require("../models/index.js");
const { CACHE } = require("../utils/constants.js");
const { formatDriverAvatar, formatTeamLogo } = require("../utils/functions.js");
const { findAvatarCredit } = require("../utils/portraits.js");
const { computeSharesOfWins, findRecord } = require("../utils/records.js");

/**
 * Counts the rows of a model by the value of a column
 * @param {object} model - The model
 * @param {string} column - The column the rows are counted by
 * @param {object} [where] - The rows counted
 * @returns {Promise<Map<*, number>>} The count of each value
 */
async function countBy(model, column, where = {}) {
	const rows = await model.findAll({ attributes: [column, [fn("COUNT", col("id")), "count"]], where, group: [column], raw: true });

	return new Map(rows.map((row) => [row[column], Number(row.count)]));
}

/**
 * Keeps of a Record what the app shows of its holders
 * @param {{ count: number, holders: object[] }|null} record - The Record, as findRecord gives it
 * @param {(holder: object) => object} describe - What the app shows of a holder
 * @returns {{ count: number, holders: object[] }|null} The Record, or null when nobody holds it
 */
function describeRecord(record, describe) {
	return record && { count: record.count, holders: record.holders.map(describe) };
}

const describeDriver = ({ firstName, lastName, slug, avatar }) => ({
	firstName,
	lastName,
	slug,
	avatar: formatDriverAvatar(avatar),
	avatarCredit: findAvatarCredit(avatar)
});
const describeTeam = ({ name, slug, logo, color }) => ({ name, slug, logo: formatTeamLogo(logo), color });
const describeCircuit = ({ name, slug, locality, country, countryCode }) => ({ name, slug, locality, country, countryCode });

/**
 * Finds Formula 1 since 1950 in numbers, its Records and each Team's Share of wins season by season
 * @returns {Promise<{ totals: object, records: object, sharesOfWins: object }>} The totals, the Records and the Shares of wins
 */
async function findRecords() {
	const [drivers, teams, circuits, winsByDriver, grandsPrixByCircuit, seasons, wonGrandsPrix] = await Promise.all([
		Driver.findAll({
			attributes: ["firstName", "lastName", "slug", "avatar", "currentTeamId", "worldChampionshipsTitle", "podiums", "grandPrixParticipation"],
			order: [["lastName", "ASC"], ["firstName", "ASC"]],
			raw: true
		}),
		Team.findAll({ attributes: ["name", "slug", "logo", "color", "isActive", "worldChampionships"], order: [["name", "ASC"]], raw: true }),
		Circuit.findAll({ attributes: ["id", "name", "slug", "locality", "country", "countryCode", "isActive"], order: [["name", "ASC"]], raw: true }),
		countBy(GrandPrixWinner, "driverSlug", { driverSlug: { [Op.ne]: null } }),
		countBy(GrandPrix, "circuitId"),
		GrandPrix.count({ distinct: true, col: "season" }),
		GrandPrix.findAll({
			attributes: ["id", "season"],
			include: [{ model: GrandPrixWinner, as: "winners", attributes: ["teamSlug"] }]
		})
	]);

	const driverRecord = (mark) => describeRecord(findRecord(drivers, mark), describeDriver);

	return {
		totals: {
			drivers: drivers.length,
			// The drivers with a Current team raced the latest Grand Prix
			gridDrivers: drivers.filter(({ currentTeamId }) => currentTeamId !== null).length,
			teams: teams.length,
			activeTeams: teams.filter(({ isActive }) => isActive).length,
			circuits: circuits.length,
			activeCircuits: circuits.filter(({ isActive }) => isActive).length,
			grandsPrix: [...grandsPrixByCircuit.values()].reduce((total, count) => total + count, 0),
			seasons
		},
		records: {
			worldTitles: driverRecord(({ worldChampionshipsTitle }) => worldChampionshipsTitle),
			grandPrixWins: driverRecord(({ slug }) => winsByDriver.get(slug) ?? 0),
			podiums: driverRecord(({ podiums }) => podiums),
			grandPrixStarts: driverRecord(({ grandPrixParticipation }) => grandPrixParticipation),
			constructorsTitles: describeRecord(findRecord(teams, ({ worldChampionships }) => worldChampionships), describeTeam),
			grandsPrixHosted: describeRecord(findRecord(circuits, ({ id }) => grandsPrixByCircuit.get(id) ?? 0), describeCircuit)
		},
		sharesOfWins: computeSharesOfWins(
			wonGrandsPrix.map(({ season, winners }) => ({ season, teamSlugs: winners.map(({ teamSlug }) => teamSlug) })),
			teams
		)
	};
}

const RecordController = {
	async getRecords(req, res, next) {
		try {
			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: await findRecords()
			});
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { RecordController, findRecords };
