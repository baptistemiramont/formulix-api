const { QueryTypes } = require("sequelize");
const { Driver, DriverStanding, DriverTeamName, Team, TeamName, sequelize } = require("../models/index.js");
const { TABLE_NAMES } = require("../utils/constants.js");
const { listDriverWinsAndPoles } = require("../utils/circuits.js");
const { isValidDriver } = require("../utils/drivers.js");
const { addFirstWinAndPole } = require("../utils/figures.js");
const { describePortrait, findPortrait } = require("../utils/functions.js");
const { LIST_SPECS, listItems, orderDrivers } = require("../utils/lists.js");
const { planDriversRefresh, toStandingRows } = require("../utils/refreshes.js");
const { listTeammateDuels, readCareerProgression } = require("../utils/results.js");
const { isTitle, isValidDriverStandings } = require("../utils/standings.js");
const { findWonOrPoleGrandsPrix } = require("./circuits.js");

/**
 * Lists every driver, in the order the app shows them
 * @returns {Promise<object[]>} The drivers, each with their Current team
 */
async function listDrivers() {
	const [drivers, standings] = await Promise.all([
		Driver.findAll({
			include: [
				{
					model: Team,
					attributes: ["name", "slug"]
				}
			]
		}),
		DriverStanding.findAll({ attributes: ["driverId", "season", "position"], raw: true })
	]);

	return orderDrivers(drivers.map((driver) => {
		const driverJson = driver.toJSON();

		// The contract with the app keeps its field names for the Nationality, the World titles and the GP starts
		return {
			id: driverJson.id,
			firstName: driverJson.firstName,
			lastName: driverJson.lastName,
			slug: driverJson.slug,
			...describePortrait(driver.portrait),
			country: driverJson.nationality,
			worldChampionshipsTitle: driverJson.worldTitles,
			podiums: driverJson.podiums,
			grandPrixParticipation: driverJson.gpStarts,
			currentTeam: driverJson.Team ? {
				name: driverJson.Team.name,
				slug: driverJson.Team.slug
			} : null
		};
	}), standings);
}

/**
 * Searches, filters and pages the drivers as a request asks
 * @param {object} query - The request query
 * @returns {Promise<object|null>} The page of drivers, { error } for a query turned down, or null without any driver
 */
async function searchDrivers(query) {
	const drivers = await listDrivers();

	return drivers.length ? listItems(drivers, query, LIST_SPECS.drivers) : null;
}

/**
 * Finds every car of a driver's team at each of their Grands Prix, theirs included
 * @param {number} driverId - The driver's id
 * @returns {Promise<object[]>} The cars, each with its Race result, grid, team and driver
 */
async function findTeamCars(driverId) {
	// The database pairs the results itself: a driver's page reads a few hundred rows rather than whole seasons
	const rows = await sequelize.query(
		`SELECT car.season, car.round, car.result, car.points, car.grid, car.teamName, car.teamSlug, driver.firstName, driver.lastName, driver.slug
		 FROM ${TABLE_NAMES.RACE_RESULTS} own
		 JOIN ${TABLE_NAMES.RACE_RESULTS} car ON car.season = own.season AND car.round = own.round AND car.teamName = own.teamName
		 JOIN ${TABLE_NAMES.DRIVERS} driver ON driver.id = car.driverId
		 WHERE own.driverId = :driverId`,
		{ replacements: { driverId }, type: QueryTypes.SELECT }
	);

	return rows.map(({ firstName, lastName, slug, ...car }) => ({ ...car, driver: { firstName, lastName, slug } }));
}

/**
 * Finds what a driver's page shows: their Figures, Firsts, Recent form, identity, teams, Drivers' standings, Teammate duels, Career progression, Grand Prix wins and Pole positions
 * @param {string} slug - The driver's slug
 * @returns {Promise<object|null>} The driver, or null when no driver has this slug
 */
async function findDriver(slug) {
	const driver = await Driver.findOne({
		where: { slug },
		include: [
			{
				model: TeamName,
				attributes: ["id", "name", "slug", "logo"],
				through: {
					model: DriverTeamName,
					attributes: []
				},
				include: [
					{
						model: Team,
						attributes: ["slug"]
					}
				]
			},
			{
				model: Team,
				attributes: ["slug"],
			},
			{
				model: DriverStanding,
				as: "standings",
				// Its own query: joined, every standing would repeat for each of the driver's teams
				separate: true,
				order: [["season", "ASC"]]
			}
		]
	});

	if (driver === null) return null;

	const driverJson = driver.toJSON();
	const currentTeamJson = driverJson.Team && driverJson.Team.toJSON();
	const currentTeamSlug = currentTeamJson ? currentTeamJson.slug : null;
	const [wonOrPoleGrandsPrix, teamCars] = await Promise.all([
		findWonOrPoleGrandsPrix({ winner: { driverSlug: slug }, pole: { poleSlug: slug } }),
		findTeamCars(driverJson.id)
	]);
	const { grandPrixWins, polePositions, winsAndPoles } = listDriverWinsAndPoles(wonOrPoleGrandsPrix, slug);

	return {
		id: driverJson.id,
		firstName: driverJson.firstName,
		lastName: driverJson.lastName,
		slug: driverJson.slug,
		...describePortrait(driver.portrait),
		// The contract with the app keeps its field names for the Nationality, the World titles and the GP starts
		country: driverJson.nationality,
		worldChampionshipsTitle: driverJson.worldTitles,
		podiums: driverJson.podiums,
		grandPrixParticipation: driverJson.gpStarts,
		grandPrixWins,
		polePositions,
		fastestLaps: driverJson.fastestLaps,
		retirements: driverJson.retirements,
		bestFinish: driverJson.bestFinish,
		firsts: addFirstWinAndPole(driverJson.firsts, winsAndPoles),
		recentForm: driverJson.recentForm,
		raceNumber: driverJson.raceNumber,
		code: driverJson.code,
		dateOfBirth: driverJson.dateOfBirth,
		wikipediaUrl: driverJson.wikipediaUrl,
		// The Team names the driver raced under
		teams: driverJson.TeamNames.map((teamName) => {
			const { id, name, slug, logo, Team } = teamName.toJSON();

			return {
				id: id,
				isCurrentTeam: currentTeamSlug === slug,
				name: name,
				slug: slug,
				originalTeamSlug: Team.slug,
				logo: logo
			};
		}),
		standings: driverJson.standings.map(({ season, position, points, wins, isExcluded, isFinal, isClinched, teams }) => ({
			season,
			position,
			points,
			wins,
			isExcluded,
			isFinal,
			isTitle: isTitle({ position, isFinal, isClinched }),
			teams
		})),
		teammateDuels: listTeammateDuels(teamCars, slug),
		// The driver's own cars are among their team's
		careerProgression: readCareerProgression(teamCars.filter(({ driver }) => driver.slug === slug)),
		winsAndPoles
	};
}

/**
 * Brings the drivers up to date with the ones a refresh sends, adding the drivers the API does not hold yet
 * @param {object[]} drivers - The drivers, each with their fields and the Team names they raced under
 * @returns {Promise<object>} What changed, or { error } for drivers turned down
 */
async function replaceDrivers(drivers) {
	// Without any driver, the refresh failed: Formulix never forgets the drivers it holds
	if (!Array.isArray(drivers) || !drivers.length || !drivers.every(isValidDriver) ||
		new Set(drivers.map(({ slug }) => slug)).size !== drivers.length) {
		return {
			error: "Drivers must be a list of { slug, firstName, lastName, nationality, currentTeam, teamNames, podiums, gpStarts, worldTitles, fastestLaps, retirements, bestFinish, firsts, recentForm, raceNumber, code, dateOfBirth, wikipediaUrl }, one per slug"
		};
	}

	const [knownDrivers, teams, teamNames] = await Promise.all([
		Driver.findAll({ include: [{ model: Team, attributes: ["slug"] }] }),
		Team.findAll({ attributes: ["id", "slug"] }),
		TeamName.findAll({ attributes: ["id", "slug"] })
	]);
	const knownDriversBySlug = new Map(knownDrivers.map((driver) => [driver.slug, driver]));
	const { created, updated, unchanged, teamNameLinks, unknownTeams } = planDriversRefresh(
		drivers.map((driver) => ({ ...driver, portrait: findPortrait(driver.slug) })),
		knownDrivers.map((driver) => ({ ...driver.get({ plain: true }), currentTeam: driver.Team?.slug ?? null })),
		new Map(teams.map(({ id, slug }) => [slug, id])),
		new Map(teamNames.map(({ id, slug }) => [slug, id]))
	);
	const teamNameLinksBefore = await DriverTeamName.count();
	let teamNameLinksAfter = 0;

	await sequelize.transaction(async (transaction) => {
		for (const { slug, fields } of created) {
			knownDriversBySlug.set(slug, await Driver.create({ slug, ...fields }, { transaction }));
		}

		for (const { slug, fields } of updated) {
			await knownDriversBySlug.get(slug).update(fields, { transaction });
		}

		// A driver Formulix holds without the refresh sending them keeps their Team names
		const sentIds = drivers.map(({ slug }) => knownDriversBySlug.get(slug).id);
		const rows = teamNameLinks.map(({ slug, teamNameId }) => ({ driverId: knownDriversBySlug.get(slug).id, teamNameId }));

		await DriverTeamName.destroy({ where: { driverId: sentIds }, transaction });
		await DriverTeamName.bulkCreate(rows, { transaction });
		teamNameLinksAfter = await DriverTeamName.count({ transaction });
	});

	return {
		created: created.map(({ slug }) => slug),
		updated: updated.map(({ slug, changes }) => ({ slug, changes })),
		unchanged: unchanged.length,
		teamNameLinks: [teamNameLinksBefore, teamNameLinksAfter],
		unknownTeams
	};
}

/**
 * Replaces the Drivers' standings with the ones a refresh sends, every season at once
 * @param {object[]} drivers - The drivers, each with their slug and Drivers' standings
 * @returns {Promise<object>} The counts before and after and the drivers the API does not hold, or { error } for standings turned down
 */
async function replaceDriverStandings(drivers) {
	// Without any standing, the refresh failed: every followed driver raced some season
	if (!Array.isArray(drivers) || !drivers.every(isValidDriverStandings) || !drivers.some(({ standings }) => standings.length)) {
		return { error: "Drivers must be a list of { slug, standings }, with at least one standing" };
	}

	const knownDrivers = await Driver.findAll({
		where: { slug: drivers.map(({ slug }) => slug) }
	});
	const { rows, unknown } = toStandingRows(drivers, new Map(knownDrivers.map(({ id, slug }) => [slug, id])), "driverId");
	const before = await DriverStanding.count();

	await sequelize.transaction(async (transaction) => {
		await DriverStanding.destroy({ where: {}, transaction });
		await DriverStanding.bulkCreate(rows, { transaction });
	});

	return {
		standings: [before, rows.length],
		unknown
	};
}

module.exports = { listDrivers, searchDrivers, findDriver, replaceDrivers, replaceDriverStandings };
