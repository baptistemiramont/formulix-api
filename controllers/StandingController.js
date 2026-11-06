const { Op } = require("sequelize");
const { Driver, DriverRoundStanding, DriverStanding, RoundStanding, Standing, Team, TeamDetail, sequelize } = require("../models/index.js");
const { CACHE } = require("../utils/constants.js");
const { formatDriverAvatar, formatTeamLogo } = require("../utils/functions.js");
const { findAvatarCredit } = require("../utils/portraits.js");
const { compareStandings, isTitle, isValidRoundStandings } = require("../utils/standings.js");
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
 * Finds a season's drivers' championship: every Drivers' standing, with the team the driver ended the season with
 * @param {string|number} [askedSeason] - The season, the Current season when none is asked for
 * @returns {Promise<object|null>} The championship and the seasons with standings, or null when the season has none
 */
async function findDriversChampionship(askedSeason) {
	const seasons = await listSeasons(DriverStanding);
	const season = findSeason(askedSeason, seasons);

	if (season === undefined) return null;

	const standings = (await DriverStanding.findAll({
		where: { season },
		include: [
			{
				model: Driver,
				attributes: ["firstName", "lastName", "slug", "avatar"]
			}
		]
	})).map((standing) => standing.toJSON());

	// The season goes with the team the driver ended it with
	const seasonTeams = standings.map(({ teams }) => teams.at(-1));
	const teams = await Team.findAll({
		where: { slug: seasonTeams.map(({ slug }) => slug).filter(Boolean) },
		attributes: ["slug", "color"],
		include: [TEAM_NAMES]
	});
	const teamsBySlug = new Map(teams.map((team) => [team.slug, team.get({ plain: true })]));

	const driverStandings = standings.map(({ position, points, wins, isExcluded, isFinal, Driver: driver }, index) => {
		const { name, slug } = seasonTeams[index];
		const team = teamsBySlug.get(slug);

		return {
			position,
			points,
			wins,
			isExcluded,
			isTitle: isTitle({ position, isFinal }),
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
			}
		};
	}).sort((a, b) => compareStandings(a, b) || a.driver.lastName.localeCompare(b.driver.lastName));

	return {
		season,
		isFinal: standings.every(({ isFinal }) => isFinal),
		seasons,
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

	const standings = (await Standing.findAll({
		where: { season },
		include: [
			{
				model: Team,
				attributes: ["name", "slug", "logo", "color"],
				include: [TEAM_NAMES]
			}
		]
	})).map((standing) => standing.toJSON());

	const teamStandings = standings.map(({ position, points, wins, isExcluded, isFinal, Team: team }) => {
		// The name and logo the team raced under that season
		const seasonName = findSeasonName(team.TeamDetails, season) ?? team;

		return {
			position,
			points,
			wins,
			isExcluded,
			isTitle: isTitle({ position, isFinal }),
			team: {
				name: seasonName.name,
				slug: team.slug,
				logo: formatTeamLogo(seasonName.logo),
				color: findSeasonColor(team, season)
			}
		};
	}).sort((a, b) => compareStandings(a, b) || a.team.name.localeCompare(b.team.name));

	return {
		season,
		isFinal: standings.every(({ isFinal }) => isFinal),
		seasons,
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
