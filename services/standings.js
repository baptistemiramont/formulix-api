const { Op } = require("sequelize");
const { ConstructorsRoundStanding, ConstructorsStanding, Driver, DriverRoundStanding, DriverStanding, GrandPrix, RaceResult, Team, TeamName, sequelize } = require("../models/index.js");
const { findSeason, findSeasonTeam, isValidSeason, toConstructorsChampionship, toDriversChampionship } = require("../utils/championships.js");
const { listSentRounds, toRaceResultRows, toStandingRows } = require("../utils/refreshes.js");
const { isValidDriverRaceResults } = require("../utils/results.js");
const { isValidRoundStandings } = require("../utils/standings.js");

// A team's Team names, to tell which one it raced under in a season
const TEAM_NAMES_INCLUDE = {
	model: TeamName,
	attributes: ["name", "slug", "logo", "yearOfStart", "yearOfEnd"]
};

/**
 * Lists the seasons with standings, the latest first
 * @param {object} model - The standings model: ConstructorsStanding for the constructors, DriverStanding for the drivers
 * @returns {Promise<number[]>} The seasons
 */
async function listSeasons(model) {
	const rows = await model.findAll({ attributes: ["season"], group: ["season"], order: [["season", "DESC"]], raw: true });

	return rows.map(({ season }) => season);
}

/**
 * Finds a season's Standings after a round and its Grands Prix, to line them up
 * @param {object} model - The Standings after a round model: ConstructorsRoundStanding for the constructors, DriverRoundStanding for the drivers
 * @param {string} key - The column naming the team or the driver: teamId or driverId
 * @param {number} season - The season
 * @returns {Promise<{ roundStandings: object[], grandsPrix: { round: number, name: string }[] }>} The season's Standings after a round and Grands Prix
 */
async function findRoundStandings(model, key, season) {
	const [roundStandings, grandsPrix] = await Promise.all([
		model.findAll({ where: { season }, attributes: [key, "round", "position", "points"], raw: true }),
		GrandPrix.findAll({ where: { season }, attributes: ["round", "name"], raw: true })
	]);

	return { roundStandings, grandsPrix };
}

/**
 * Finds a season's drivers' championship: every Drivers' standing, with the team the driver ended the season with
 * @param {string|number} [askedSeason] - The season, the Current season when none is asked for
 * @returns {Promise<object|null>} The championship and the seasons with standings, { error } for a season that is not a year, or null when the season has no standings
 */
async function findDriversChampionship(askedSeason) {
	if (!isValidSeason(askedSeason)) return { error: "Season must be a year" };

	const seasons = await listSeasons(DriverStanding);
	const season = findSeason(askedSeason, seasons);

	if (season === undefined) return null;

	const [standings, { roundStandings, grandsPrix }, raceResults] = await Promise.all([
		DriverStanding.findAll({
			where: { season },
			include: [
				{
					model: Driver,
					attributes: ["firstName", "lastName", "slug", "portrait"]
				}
			]
		}).then((rows) => rows.map((standing) => standing.toJSON())),
		findRoundStandings(DriverRoundStanding, "driverId", season),
		RaceResult.findAll({ where: { season }, attributes: ["driverId", "round", "result", "points"], raw: true })
	]);
	const teams = await Team.findAll({
		where: { slug: standings.map((standing) => findSeasonTeam(standing).slug).filter(Boolean) },
		attributes: ["slug", "color"],
		include: [TEAM_NAMES_INCLUDE]
	});

	return toDriversChampionship({
		season,
		seasons,
		standings,
		roundStandings,
		grandsPrix,
		raceResults,
		teams: teams.map((team) => team.get({ plain: true }))
	});
}

/**
 * Finds a season's constructors' championship: every Constructors' standing, under the name the team raced under
 * @param {string|number} [askedSeason] - The season, the Current season when none is asked for
 * @returns {Promise<object|null>} The championship and the seasons with standings, { error } for a season that is not a year, or null when the season has no standings
 */
async function findConstructorsChampionship(askedSeason) {
	if (!isValidSeason(askedSeason)) return { error: "Season must be a year" };

	const seasons = await listSeasons(ConstructorsStanding);
	const season = findSeason(askedSeason, seasons);

	if (season === undefined) return null;

	const [standings, { roundStandings, grandsPrix }] = await Promise.all([
		ConstructorsStanding.findAll({
			where: { season },
			include: [
				{
					model: Team,
					attributes: ["name", "slug", "logo", "color"],
					include: [TEAM_NAMES_INCLUDE]
				}
			]
		}).then((rows) => rows.map((standing) => standing.toJSON())),
		findRoundStandings(ConstructorsRoundStanding, "teamId", season)
	]);

	return toConstructorsChampionship({ season, seasons, standings, roundStandings, grandsPrix });
}

/**
 * Finds the ids of the drivers or teams the API holds among the ones a refresh sends
 * @param {object} model - Driver or Team
 * @param {{ slug: string }[]} items - The drivers or teams the refresh sends
 * @returns {Promise<Map<string, number>>} Their ids, by slug
 */
async function findIds(model, items) {
	const rows = await model.findAll({ where: { slug: items.map(({ slug }) => slug) }, attributes: ["id", "slug"], raw: true });

	return new Map(rows.map(({ id, slug }) => [slug, id]));
}

/**
 * Replaces the Standings after a round held for the rounds sent, keeping the others
 * @param {object} model - The Standings after a round model
 * @param {object[]} rows - The standings to hold, each with its team or driver id
 * @param {{ season: number, round: number }[]} rounds - The rounds sent
 * @param {object} transaction - The transaction to run in
 */
async function replaceRounds(model, rows, rounds, transaction) {
	if (!rounds.length) return;

	await model.destroy({ where: { [Op.or]: rounds }, transaction });
	await model.bulkCreate(rows, { transaction });
}

/**
 * Replaces the Race results with the ones a refresh sends, every season at once
 * @param {object[]} drivers - The drivers, each with their slug and Race results
 * @returns {Promise<object>} The counts before and after and the drivers the API does not hold, or { error } for Race results turned down
 */
async function replaceRaceResults(drivers) {
	// Without a single Race result, the refresh failed: the API keeps the ones it holds
	if (!Array.isArray(drivers) || !drivers.every(isValidDriverRaceResults) || !drivers.some(({ results }) => results.length)) {
		return { error: "Drivers must be a list of { slug, results }, each result a { season, round, result, points, grid, team }, with at least one result" };
	}

	const { rows, unknown } = toRaceResultRows(drivers, await findIds(Driver, drivers));
	const before = await RaceResult.count();

	await sequelize.transaction(async (transaction) => {
		await RaceResult.destroy({ where: {}, transaction });
		await RaceResult.bulkCreate(rows, { transaction });
	});

	return { results: [before, rows.length], unknown };
}

/**
 * Replaces the Standings after a round of the rounds a refresh sends, the drivers' and the teams', and keeps the others
 * @param {object[]} drivers - The drivers, each with their slug and Standings after a round
 * @param {object[]} teams - The teams, each with their slug and Standings after a round
 * @returns {Promise<object>} The counts before and after, of the drivers and of the teams, and the ones the API does not hold, or { error } for standings turned down
 */
async function replaceRoundStandings(drivers, teams) {
	// Without a driver's standing, the refresh failed: every round raced ranks drivers
	if (!Array.isArray(drivers) || !Array.isArray(teams) || ![...drivers, ...teams].every(isValidRoundStandings) || !drivers.some(({ standings }) => standings.length)) {
		return { error: "Drivers and teams must be lists of { slug, standings }, with at least one driver's standing" };
	}

	const [driverIds, teamIds] = await Promise.all([findIds(Driver, drivers), findIds(Team, teams)]);
	const driverRows = toStandingRows(drivers, driverIds, "driverId");
	const teamRows = toStandingRows(teams, teamIds, "teamId");
	const before = await Promise.all([DriverRoundStanding.count(), ConstructorsRoundStanding.count()]);

	// A refresh only sends the latest rounds: the ones it sends are replaced whole, the others kept
	await sequelize.transaction(async (transaction) => {
		await replaceRounds(DriverRoundStanding, driverRows.rows, listSentRounds(drivers), transaction);
		await replaceRounds(ConstructorsRoundStanding, teamRows.rows, listSentRounds(teams), transaction);
	});

	const after = await Promise.all([DriverRoundStanding.count(), ConstructorsRoundStanding.count()]);

	return {
		drivers: [before[0], after[0]],
		teams: [before[1], after[1]],
		unknown: [...driverRows.unknown, ...teamRows.unknown]
	};
}

module.exports = { findDriversChampionship, findConstructorsChampionship, replaceRaceResults, replaceRoundStandings };
