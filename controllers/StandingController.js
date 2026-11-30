const { Op } = require("sequelize");
const { Driver, DriverRoundStanding, DriverStanding, GrandPrix, RaceResult, RoundStanding, Standing, Team, TeamDetail, sequelize } = require("../models/index.js");
const { CACHE } = require("../utils/constants.js");
const { formatDriverAvatar, formatTeamLogo } = require("../utils/functions.js");
const { findAvatarCredit } = require("../utils/portraits.js");
const { alignRaceResults, isValidDriverRaceResults } = require("../utils/results.js");
const { alignRoundStandings, compareStandings, isTitle, isValidRoundStandings } = require("../utils/standings.js");
const { findSeasonColor, findSeasonName } = require("../utils/teams.js");

// A season asked for is a year
const SEASON_PATTERN = /^\d{4}$/;

// A team's names, to tell which one it raced under in a season
const TEAM_NAMES = {
	model: TeamDetail,
	attributes: ["name", "slug", "logo", "yearOfStart", "yearOfEnd"]
};

/**
 * Lists the seasons with standings, the latest first
 * @param {object} model - The standings model: Standing for the constructors, DriverStanding for the drivers
 * @returns {Promise<number[]>} The seasons
 */
async function listSeasons(model) {
	const rows = await model.findAll({ attributes: ["season"], group: ["season"], order: [["season", "DESC"]], raw: true });

	return rows.map(({ season }) => season);
}

/**
 * Finds the season a request asks for among the seasons with standings, the Current season when it asks for none
 * @param {string|number|undefined} askedSeason - The season of the query string, or one the Offline copy asks for
 * @param {number[]} seasons - The seasons with standings, the latest first
 * @returns {number|undefined} The season, or undefined when it has no standings
 */
function findSeason(askedSeason, seasons) {
	const season = askedSeason === undefined ? seasons[0] : Number(askedSeason);

	return seasons.includes(season) ? season : undefined;
}

/**
 * Finds a season's Rounds and the Standings after each of them
 * @param {object} model - The Standings after a round model: RoundStanding for the constructors, DriverRoundStanding for the drivers
 * @param {string} key - The column naming the team or the driver: teamId or driverId
 * @param {number} season - The season
 * @returns {Promise<{ rounds: { round: number, name: string|null }[], findAfterRounds: (id: number) => object[] }>} The Rounds with the name of their Grand Prix, in order, and what lines up a team's or driver's Standings after a round with them
 */
async function findRoundStandings(model, key, season) {
	const [roundStandings, grandsPrix] = await Promise.all([
		model.findAll({ where: { season }, attributes: [key, "round", "position", "points"], raw: true }),
		GrandPrix.findAll({ where: { season }, attributes: ["round", "name"], raw: true })
	]);
	const names = new Map(grandsPrix.map(({ round, name }) => [round, name]));
	const rounds = [...new Set(roundStandings.map(({ round }) => round))].sort((a, b) => a - b);
	const standingsById = Map.groupBy(roundStandings, (standing) => standing[key]);

	return {
		rounds: rounds.map((round) => ({ round, name: names.get(round) ?? null })),
		findAfterRounds: (id) => alignRoundStandings(rounds, standingsById.get(id) ?? [])
	};
}

/**
 * Finds a season's drivers' championship: every Drivers' standing, with the team the driver ended the season with
 * @param {string|number} [askedSeason] - The season, the Current season when none is asked for
 * @returns {Promise<object|null>} The championship and the seasons with standings, or null when the season has none
 */
async function findDriversChampionship(askedSeason) {
	const seasons = await listSeasons(DriverStanding);
	const season = findSeason(askedSeason, seasons);

	if (season === undefined) return null;

	const [standings, { rounds, findAfterRounds }, raceResults] = await Promise.all([
		DriverStanding.findAll({
			where: { season },
			include: [
				{
					model: Driver,
					attributes: ["firstName", "lastName", "slug", "avatar"]
				}
			]
		}).then((rows) => rows.map((standing) => standing.toJSON())),
		findRoundStandings(DriverRoundStanding, "driverId", season),
		RaceResult.findAll({ where: { season }, attributes: ["driverId", "round", "result", "points"], raw: true })
	]);
	const raceResultsByDriver = Map.groupBy(raceResults, ({ driverId }) => driverId);

	// The season goes with the team the driver ended it with
	const seasonTeams = standings.map(({ teams }) => teams.at(-1));
	const teams = await Team.findAll({
		where: { slug: seasonTeams.map(({ slug }) => slug).filter(Boolean) },
		attributes: ["slug", "color"],
		include: [TEAM_NAMES]
	});
	const teamsBySlug = new Map(teams.map((team) => [team.slug, team.get({ plain: true })]));

	const driverStandings = standings.map(({ driverId, position, points, wins, isExcluded, isFinal, isClinched, Driver: driver }, index) => {
		const { name, slug } = seasonTeams[index];
		const team = teamsBySlug.get(slug);

		return {
			position,
			points,
			wins,
			isExcluded,
			isTitle: isTitle({ position, isFinal, isClinched }),
			driver: {
				firstName: driver.firstName,
				lastName: driver.lastName,
				slug: driver.slug,
				avatar: formatDriverAvatar(driver.avatar),
				avatarCredit: findAvatarCredit(driver.avatar)
			},
			team: {
				name,
				slug,
				color: team ? findSeasonColor(team, season) : null
			},
			afterRounds: findAfterRounds(driverId),
			// At each of the same rounds: null where the driver was not entered
			raceResults: alignRaceResults(rounds.map(({ round }) => round), raceResultsByDriver.get(driverId) ?? [])
		};
	}).sort((a, b) => compareStandings(a, b) || a.driver.lastName.localeCompare(b.driver.lastName));

	return {
		season,
		isFinal: standings.every(({ isFinal }) => isFinal),
		seasons,
		rounds,
		standings: driverStandings
	};
}

/**
 * Finds a season's constructors' championship: every Constructors' standing, under the name the team raced under
 * @param {string|number} [askedSeason] - The season, the Current season when none is asked for
 * @returns {Promise<object|null>} The championship and the seasons with standings, or null when the season has none
 */
async function findConstructorsChampionship(askedSeason) {
	const seasons = await listSeasons(Standing);
	const season = findSeason(askedSeason, seasons);

	if (season === undefined) return null;

	const [standings, { rounds, findAfterRounds }] = await Promise.all([
		Standing.findAll({
			where: { season },
			include: [
				{
					model: Team,
					attributes: ["name", "slug", "logo", "color"],
					include: [TEAM_NAMES]
				}
			]
		}).then((rows) => rows.map((standing) => standing.toJSON())),
		findRoundStandings(RoundStanding, "teamId", season)
	]);

	const teamStandings = standings.map(({ teamId, position, points, wins, isExcluded, isFinal, isClinched, Team: team }) => {
		// The name and logo the team raced under that season
		const seasonName = findSeasonName(team.TeamDetails, season) ?? team;

		return {
			position,
			points,
			wins,
			isExcluded,
			isTitle: isTitle({ position, isFinal, isClinched }),
			team: {
				name: seasonName.name,
				slug: team.slug,
				logo: formatTeamLogo(seasonName.logo),
				color: findSeasonColor(team, season)
			},
			afterRounds: findAfterRounds(teamId)
		};
	}).sort((a, b) => compareStandings(a, b) || a.team.name.localeCompare(b.team.name));

	return {
		season,
		isFinal: standings.every(({ isFinal }) => isFinal),
		seasons,
		rounds,
		standings: teamStandings
	};
}

/**
 * Lists the rounds Standings after a round are sent for
 * @param {{ standings: { season: number, round: number }[] }[]} items - The drivers or teams, with their Standings after a round
 * @returns {{ season: number, round: number }[]} Each round once
 */
function listSentRounds(items) {
	const rounds = new Map(items.flatMap(({ standings }) => standings.map(({ season, round }) => [`${season}-${round}`, { season, round }])));

	return [...rounds.values()];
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
 * @returns {Promise<{ results: number[], unknown: string[] }>} The counts before and after, and the drivers the API does not hold
 */
async function replaceRaceResults(drivers) {
	const knownDrivers = await Driver.findAll({ where: { slug: drivers.map(({ slug }) => slug) }, attributes: ["id", "slug"], raw: true });
	const driverIds = new Map(knownDrivers.map(({ id, slug }) => [slug, id]));
	const rows = drivers.filter(({ slug }) => driverIds.has(slug)).flatMap(({ slug, results }) => results.map(({ season, round, result, points, grid, team }) => ({
		driverId: driverIds.get(slug),
		season,
		round,
		result,
		points,
		grid,
		teamName: team.name,
		teamSlug: team.slug
	})));
	const before = await RaceResult.count();

	await sequelize.transaction(async (transaction) => {
		await RaceResult.destroy({ where: {}, transaction });
		await RaceResult.bulkCreate(rows, { transaction });
	});

	return { results: [before, rows.length], unknown: drivers.filter(({ slug }) => !driverIds.has(slug)).map(({ slug }) => slug) };
}

const StandingController = {
	async getDriverStandings(req, res, next) {
		try {
			const { season: askedSeason } = req.query;

			if (askedSeason !== undefined && !SEASON_PATTERN.test(askedSeason)) {
				return res.status(400).json({ message: "Season must be a year" });
			}

			const championship = await findDriversChampionship(askedSeason);

			if (championship === null) {
				return res.status(404).json({ message: "No standing found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: championship
			});
		} catch (error) {
			return next(error);
		}
	},
	async getTeamStandings(req, res, next) {
		try {
			const { season: askedSeason } = req.query;

			if (askedSeason !== undefined && !SEASON_PATTERN.test(askedSeason)) {
				return res.status(400).json({ message: "Season must be a year" });
			}

			const championship = await findConstructorsChampionship(askedSeason);

			if (championship === null) {
				return res.status(404).json({ message: "No standing found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: championship
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceRaceResults(req, res, next) {
		try {
			const { drivers } = req.body || {};

			// Without a single Race result, the refresh failed: the API keeps the ones it holds
			if (!Array.isArray(drivers) || !drivers.every(isValidDriverRaceResults) || !drivers.some(({ results }) => results.length)) {
				return res.status(400).json({
					message: "Drivers must be a list of { slug, results }, each result a { season, round, result, points, grid, team }, with at least one result"
				});
			}

			return res.status(200).json({ message: "ok", data: await replaceRaceResults(drivers) });
		} catch (error) {
			return next(error);
		}
	},
	async replaceRoundStandings(req, res, next) {
		try {
			const { drivers, teams } = req.body || {};

			// Without a driver's standing, the refresh failed: every round raced ranks drivers
			if (!Array.isArray(drivers) || !Array.isArray(teams) || ![...drivers, ...teams].every(isValidRoundStandings) || !drivers.some(({ standings }) => standings.length)) {
				return res.status(400).json({
					message: "Drivers and teams must be lists of { slug, standings }, with at least one driver's standing"
				});
			}

			const [knownDrivers, knownTeams] = await Promise.all([
				Driver.findAll({ where: { slug: drivers.map(({ slug }) => slug) }, attributes: ["id", "slug"], raw: true }),
				Team.findAll({ where: { slug: teams.map(({ slug }) => slug) }, attributes: ["id", "slug"], raw: true })
			]);
			const driverIds = new Map(knownDrivers.map(({ id, slug }) => [slug, id]));
			const teamIds = new Map(knownTeams.map(({ id, slug }) => [slug, id]));
			const unknown = [
				...drivers.filter(({ slug }) => !driverIds.has(slug)),
				...teams.filter(({ slug }) => !teamIds.has(slug))
			].map(({ slug }) => slug);
			const driverRows = drivers.filter(({ slug }) => driverIds.has(slug)).flatMap(({ slug, standings }) => {
				return standings.map((standing) => ({ ...standing, driverId: driverIds.get(slug) }));
			});
			const teamRows = teams.filter(({ slug }) => teamIds.has(slug)).flatMap(({ slug, standings }) => {
				return standings.map((standing) => ({ ...standing, teamId: teamIds.get(slug) }));
			});
			const before = await Promise.all([DriverRoundStanding.count(), RoundStanding.count()]);

			// A refresh only sends the latest rounds: the ones it sends are replaced whole, the others kept
			await sequelize.transaction(async (transaction) => {
				await replaceRounds(DriverRoundStanding, driverRows, listSentRounds(drivers), transaction);
				await replaceRounds(RoundStanding, teamRows, listSentRounds(teams), transaction);
			});

			const after = await Promise.all([DriverRoundStanding.count(), RoundStanding.count()]);

			return res.status(200).json({
				message: "ok",
				data: {
					drivers: [before[0], after[0]],
					teams: [before[1], after[1]],
					unknown
				}
			});
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { StandingController, findDriversChampionship, findConstructorsChampionship };
